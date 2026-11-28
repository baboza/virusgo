"use client";

import React, { useEffect, useState, useMemo } from 'react';
import { collection, query, where, getDocs, doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { Card } from '@/components/ui/Card';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { 
  Trophy, 
  ShieldAlert, 
  Zap, 
  User as UserIcon, 
  Users as UsersIcon, 
  Globe, 
  Crown, 
  Medal, 
  Flame, 
  Sparkles, 
  ChevronRight,
  Shield,
  Activity,
  Award,
  Compass,
  MapPin,
  Globe2,
  Eye,
  ArrowLeft,
  RefreshCw,
  Search,
  X
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { SVGVirus, familyToVirusType } from '@/components/ui/SVGVirus';
import Link from 'next/link';
import { Guild, StudentCohortYear } from '@/types';
import {
  CONTINENTS,
  resolveGuildContinent,
  resolveUserContinent,
  resolveUserYear,
  yearToContinent,
} from '@/lib/empireConstants';
import { getEffectivePetStats } from '@/lib/petBalance';
import { ACHIEVEMENTS } from '@/app/student/profile/page';
import dynamic from 'next/dynamic';
import { sfx } from '@/utils/sound';

const AmbientBioCanvas3D = dynamic(() => import('@/components/ui/AmbientBioCanvas3D'), {
  ssr: false,
});

const VirusViewer3D = dynamic(() => import('@/components/ui/VirusViewer3D'), {
  ssr: false,
  loading: () => <div className="w-full h-full flex items-center justify-center text-slate-500 font-mono text-[9px]">3D...</div>
});

export default function Leaderboard() {
  const { appUser } = useAuth();
  const [allLeaders, setAllLeaders] = useState<any[]>([]);
  const [allGuilds, setAllGuilds] = useState<Guild[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'global' | 'solo' | 'team' | 'guild'>('global');
  const [cohortTab, setCohortTab] = useState<StudentCohortYear | 'all'>(3);
  const [hasInitializedCohort, setHasInitializedCohort] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<any | null>(null);
  const [profileImgError, setProfileImgError] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [refreshCooldown, setRefreshCooldown] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(25);

  // Cooldown ticker for Refresh button (prevents Refresh Storm)
  useEffect(() => {
    if (refreshCooldown <= 0) return;
    const t = setInterval(() => {
      setRefreshCooldown((c) => (c > 1 ? c - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [refreshCooldown]);

  // Escape key closes Cadet Dossier
  useEffect(() => {
    if (!selectedProfile) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedProfile(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedProfile]);

  // Reset pagination when switching tabs or searching
  useEffect(() => {
    setVisibleCount(25);
  }, [activeTab, cohortTab, searchQuery]);

  const myYear = resolveUserYear(appUser);

  // Default cohort tab to the logged-in student's own year once auth loads
  useEffect(() => {
    if (appUser && !hasInitializedCohort) {
      setCohortTab(resolveUserYear(appUser));
      setHasInitializedCohort(true);
    }
  }, [appUser, hasInitializedCohort]);

  const LB_SESSION_CACHE_KEY = 'virusgo_leaderboard_cache_v3';
  const LB_SESSION_TTL_MS = 5 * 60 * 1000; // 5 minutes session cache
  const LB_SUMMARY_TTL_MS = 10 * 60 * 1000; // 10 minutes Firestore 1-read summary doc
  const LB_FORCE_REBUILD_COOLDOWN_MS = 60 * 1000; // 60s server-wide guard against Refresh Storms

  const fetchData = async (forceLive: boolean = false) => {
    if (forceLive) {
      if (refreshCooldown > 0) return;
      setRefreshing(true);
    }
    try {
      // 1. Check browser sessionStorage cache first (0 Firestore Reads!)
      if (!forceLive && typeof window !== 'undefined') {
        const cachedRaw = sessionStorage.getItem(LB_SESSION_CACHE_KEY);
        if (cachedRaw) {
          try {
            const parsed = JSON.parse(cachedRaw);
            if (Date.now() - (parsed.timestamp || 0) < LB_SESSION_TTL_MS && Array.isArray(parsed.leaders)) {
              setAllLeaders(parsed.leaders);
              setAllGuilds(parsed.guilds || []);
              setLastUpdatedAt(parsed.updatedAtMs || parsed.timestamp || Date.now());
              setLoading(false);
              setRefreshing(false);
              return;
            }
          } catch (_) {}
        }
      }

      // 2. Check Firestore 1-Read Summary Document (`leaderboard/summary_v2`)
      // Even on forceLive, reuse summary_v2 if rebuilt within the last 60s (prevents 50-100x full-scan storms!)
      try {
        const summarySnap = await getDoc(doc(db, 'leaderboard', 'summary_v2'));
        if (summarySnap.exists()) {
          const sData = summarySnap.data();
          const ageMs = Date.now() - Number(sData.updatedAtMs || 0);
          const ttlToCheck = forceLive ? LB_FORCE_REBUILD_COOLDOWN_MS : LB_SUMMARY_TTL_MS;
          if (
            ageMs < ttlToCheck &&
            Array.isArray(sData.leaders) &&
            sData.leaders.length > 0
          ) {
            setAllLeaders(sData.leaders);
            setAllGuilds(sData.guilds || []);
            setLastUpdatedAt(Number(sData.updatedAtMs || Date.now()));
            if (typeof window !== 'undefined') {
              sessionStorage.setItem(
                LB_SESSION_CACHE_KEY,
                JSON.stringify({
                  timestamp: Date.now(),
                  updatedAtMs: Number(sData.updatedAtMs || Date.now()),
                  leaders: sData.leaders,
                  guilds: sData.guilds || [],
                })
              );
            }
            if (forceLive) setRefreshCooldown(60);
            setLoading(false);
            setRefreshing(false);
            return;
          }
        }
      } catch (_) {}

      // 3. Full Refresh: Fetch Students + Guilds and rebuild 1-Read Summary Doc
      const q = query(collection(db, 'users'), where('role', '==', 'student'));
      const snapshot = await getDocs(q);
      const users = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));

      let gList: Guild[] = [];
      const guildTilesMap: Record<string, number> = {};

      try {
        const guildSnap = await getDocs(collection(db, 'guilds'));
        const guildMembersCount: Record<string, number> = {};
        users.forEach((u: any) => {
          const gId = u.guildId;
          if (gId) {
            guildMembersCount[gId] = (guildMembersCount[gId] || 0) + 1;
          }
        });

        guildSnap.forEach((d) => {
          const rawGuild = d.data() as Guild;
          const totalTiles = rawGuild.totalTiles || 0;
          const membersCount = guildMembersCount[d.id] ?? (rawGuild.membersCount || 1);
          const continentId = resolveGuildContinent(rawGuild);
          guildTilesMap[d.id] = totalTiles;

          gList.push({
            ...rawGuild,
            id: d.id,
            continentId,
            totalTiles,
            membersCount,
          });
        });

        gList.sort((a, b) => (b.totalTiles || 0) - (a.totalTiles || 0) || (b.membersCount || 0) - (a.membersCount || 0));
      } catch (ge) {
        console.error('Error fetching guilds:', ge);
      }

      const enrichedUsers = users.map((u: any) => {
        const validGlobalExp = Number(u.exp || 0);
        const savedSolo = typeof u.soloExp === 'number' ? u.soloExp : Math.round(validGlobalExp * 0.7);
        const savedTeam = typeof u.teamExp === 'number' ? u.teamExp : Math.round(validGlobalExp * 0.3);
        const cohortYear = resolveUserYear(u);
        const continentId = resolveUserContinent(u);

        return {
          id: u.id,
          uid: u.uid || u.id,
          fullname: u.fullname || u.displayName || 'Cadet',
          photoURL: u.photoURL || '',
          year: cohortYear,
          continentId,
          level: Number(u.level || 1),
          exp: validGlobalExp,
          globalExp: validGlobalExp,
          soloExp: Math.min(savedSolo, validGlobalExp),
          teamExp: Math.min(savedTeam, validGlobalExp),
          guildId: u.guildId || null,
          guildName: u.guildName || null,
          conqueredTiles: Number(u.conqueredTiles || 0),
          guildTiles: u.guildId ? (guildTilesMap[u.guildId] || 0) : 0,
          badges: Array.isArray(u.badges) ? u.badges : [],
          exploredCount: Array.isArray(u.exploredTiles) ? u.exploredTiles.length : 0,
          pet: u.pet
            ? {
                nickname: u.pet.nickname || '',
                virusName: u.pet.virusName || '',
                family: u.pet.family || 'corona',
                stage: u.pet.stage || 1,
                stats: u.pet.stats || null,
              }
            : null,
        };
      });

      const nowMs = Date.now();
      setAllLeaders(enrichedUsers);
      setAllGuilds(gList);
      setLastUpdatedAt(nowMs);
      if (forceLive) setRefreshCooldown(60);

      if (typeof window !== 'undefined') {
        sessionStorage.setItem(
          LB_SESSION_CACHE_KEY,
          JSON.stringify({
            timestamp: nowMs,
            updatedAtMs: nowMs,
            leaders: enrichedUsers,
            guilds: gList,
          })
        );
      }

      // Persist compact 1-Read summary doc for other students (passes firestore.rules `isOwner(request.resource.data.uid)`)
      if (appUser?.uid) {
        setDoc(doc(db, 'leaderboard', 'summary_v2'), {
          uid: appUser.uid,
          updatedAtMs: nowMs,
          leaders: enrichedUsers,
          guilds: gList,
        }).catch(() => {});
      }
    } catch (error) {
      console.error('Error fetching leaderboard data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData(false);
  }, [appUser?.uid]);

  // Filter leaders & guilds by selected cohort tab
  const leaders = useMemo(() => {
    if (cohortTab === 'all') return allLeaders;
    return allLeaders.filter((u) => resolveUserYear(u) === cohortTab);
  }, [allLeaders, cohortTab]);

  const guilds = useMemo(() => {
    if (cohortTab === 'all') return allGuilds;
    const targetContinent = yearToContinent(cohortTab);
    return allGuilds.filter((g) => resolveGuildContinent(g) === targetContinent);
  }, [allGuilds, cohortTab]);

  // Aggregate Continent Stats for the Tri-Continent Overview
  const continentTotals = useMemo(() => {
    const summary: Record<3 | 4 | 5, { count: number; totalExp: number; totalTiles: number }> = {
      3: { count: 0, totalExp: 0, totalTiles: 0 },
      4: { count: 0, totalExp: 0, totalTiles: 0 },
      5: { count: 0, totalExp: 0, totalTiles: 0 },
    };
    allLeaders.forEach((u) => {
      const y = resolveUserYear(u);
      summary[y].count += 1;
      summary[y].totalExp += Number(u.globalExp || 0);
      summary[y].totalTiles += Number(u.conqueredTiles || 0);
    });
    return summary;
  }, [allLeaders]);

  const getRankTitle = (exp: number) => {
    if (exp < 600) return { title: 'Rookie', subtitle: 'นิสิตฝึกหัด', color: 'text-slate-400', border: 'border-slate-500/40', bg: 'bg-slate-500/10', icon: '🔰' };
    if (exp < 2000) return { title: 'Virus Hunter', subtitle: 'นักล่าไวรัส', color: 'text-blue-400', border: 'border-blue-500/40', bg: 'bg-blue-500/10', icon: '⚔️' };
    if (exp < 5000) return { title: 'Lab Expert', subtitle: 'ผู้เชี่ยวชาญแล็บ', color: 'text-purple-400', border: 'border-purple-500/40', bg: 'bg-purple-500/10', icon: '🔬' };
    if (exp < 12000) return { title: 'Bio-Detective', subtitle: 'ยอดนักสืบชีวภาพ', color: 'text-emerald-400', border: 'border-emerald-500/40', bg: 'bg-emerald-500/10', icon: '🕵️' };
    return { title: 'Virology Master', subtitle: 'ปรมาจารย์ไวรัส', color: 'text-yellow-400', border: 'border-yellow-500/40', bg: 'bg-yellow-500/10', icon: '👑' };
  };

  const currentLeaders = useMemo(() => {
    const sorted = [...leaders];
    if (activeTab === 'global') sorted.sort((a, b) => b.globalExp - a.globalExp);
    else if (activeTab === 'solo') sorted.sort((a, b) => b.soloExp - a.soloExp);
    else if (activeTab === 'team') sorted.sort((a, b) => b.teamExp - a.teamExp);
    return sorted;
  }, [leaders, activeTab]);

  const topThree = currentLeaders.slice(0, 3);

  // Current user ranking (always computed on full cohort list)
  const myIndex = currentLeaders.findIndex(l => l.uid === appUser?.uid || l.id === appUser?.uid);
  const myLeaderData = myIndex !== -1 ? currentLeaders[myIndex] : null;

  // Filtered list for client-side search (0 Firestore reads)
  const filteredLeaders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return currentLeaders.map((leader, idx) => ({ leader, rank: idx + 1 }));
    return currentLeaders
      .map((leader, idx) => ({ leader, rank: idx + 1 }))
      .filter(({ leader }) =>
        (leader.fullname || '').toLowerCase().includes(q) ||
        (leader.guildName || '').toLowerCase().includes(q) ||
        (leader.pet?.nickname || '').toLowerCase().includes(q) ||
        (leader.pet?.virusName || '').toLowerCase().includes(q)
      );
  }, [currentLeaders, searchQuery]);

  const displayedLeaders = filteredLeaders.slice(0, visibleCount);

  const handleOpenProfile = (profile: any) => {
    setProfileImgError(false);
    setSelectedProfile(profile);
  };

  const container: Variants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.06 }
    }
  };

  const item: Variants = {
    hidden: { opacity: 0, y: 15 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 120 } }
  };

  /* ── FULL PAGE CADET DOSSIER VIEW (NO MODAL, NO TRUNCATION) ─────────────── */
  if (selectedProfile) {
    const pExp = Number(selectedProfile.globalExp || selectedProfile.exp || 0);
    const rTitle = getRankTitle(pExp);
    const uBadges = Array.isArray(selectedProfile.badges) ? selectedProfile.badges : [];
    const expCount = typeof selectedProfile.exploredCount === 'number'
      ? selectedProfile.exploredCount
      : Array.isArray(selectedProfile.exploredTiles) ? selectedProfile.exploredTiles.length : 0;
    const expPct = Math.min(100, Math.round((expCount / 2500) * 100));

    return (
      <div className="space-y-6 pb-28 pt-4 px-3 sm:px-4 max-w-4xl mx-auto min-h-screen">
        {/* Prominent Sticky/Top Navigation Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-slate-900/90 border border-slate-700/80 backdrop-blur-md sticky top-4 z-30 shadow-xl">
          <button
            type="button"
            onClick={() => {
              window.scrollTo({ top: 0, behavior: 'smooth' });
              setSelectedProfile(null);
            }}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold text-sm sm:text-base flex items-center gap-2.5 shadow-lg shadow-cyan-900/30 active:scale-95 transition-all cursor-pointer border border-cyan-400/40"
          >
            <ArrowLeft className="w-5 h-5 text-white" />
            <span>ย้อนกลับสู่ตารางอันดับ (Back to Leaderboard)</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-mono text-cyan-300">
            <Medal className="w-4 h-4 text-cyan-400" />
            <span className="font-bold">แฟ้มประวัตินิสิต (Cadet Dossier)</span>
          </div>
        </div>

        {/* Profile Card Header */}
        <div className="p-5 sm:p-6 rounded-3xl bg-slate-900/90 border border-slate-700/80 shadow-2xl flex flex-col sm:flex-row items-center sm:items-start gap-5">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-gradient-to-br from-cyan-600 via-blue-700 to-indigo-900 border-2 border-cyan-400/50 p-0.5 flex items-center justify-center overflow-hidden shrink-0 shadow-xl text-white font-black text-3xl">
            {selectedProfile.photoURL && !profileImgError ? (
              <img 
                src={selectedProfile.photoURL} 
                alt={selectedProfile.fullname} 
                className="w-full h-full object-cover rounded-[14px]"
                onError={() => setProfileImgError(true)}
              />
            ) : (
              <span className="text-3xl font-black text-cyan-200 select-none">
                {(selectedProfile.fullname || 'U').charAt(0).toUpperCase()}
              </span>
            )}
          </div>

          <div className="flex-1 text-center sm:text-left min-w-0">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-white truncate">
                {selectedProfile.fullname}
              </h1>
              {(() => {
                const pCont = CONTINENTS[resolveUserContinent(selectedProfile)];
                const pYear = resolveUserYear(selectedProfile);
                return (
                  <span className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border ${pCont.badgeClass}`}>
                    {pCont.emoji} ปี {pYear} • {pCont.code}
                  </span>
                );
              })()}
              {selectedProfile.guildName && (
                <span className="text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2.5 py-0.5 rounded-full">
                  [{selectedProfile.guildName}]
                </span>
              )}
            </div>
            {selectedProfile.email && (
              <p className="text-xs sm:text-sm text-slate-400 font-mono mt-1 truncate">
                {selectedProfile.email}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 mt-3.5">
              <span className="text-xs px-3 py-1.5 rounded-xl bg-cyan-950 text-cyan-300 border border-cyan-500/40 font-mono font-bold shadow-sm">
                LEVEL {selectedProfile.level || 1}
              </span>
              <span className="text-xs px-3 py-1.5 rounded-xl bg-amber-950/90 text-amber-300 border border-amber-500/40 font-mono font-bold shadow-sm">
                {pExp.toLocaleString()} EXP
              </span>
              <span className="text-xs px-3 py-1.5 rounded-xl bg-cyan-900/60 text-cyan-200 border border-cyan-400/40 font-mono font-bold shadow-sm flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                ครอง {selectedProfile.conqueredTiles || 0} เซกเตอร์
              </span>
              <span className={`text-xs px-3 py-1.5 rounded-xl border font-bold flex items-center gap-1.5 shadow-sm ${rTitle.bg} ${rTitle.border} ${rTitle.color}`}>
                <span>{rTitle.icon}</span> {rTitle.title} ({rTitle.subtitle})
              </span>
            </div>
          </div>
        </div>

        {/* Pet Info (Holographic 3D) */}
        {selectedProfile.pet && (() => {
          const pStats = getEffectivePetStats(selectedProfile.pet.stats, pExp);
          const virusType = familyToVirusType(selectedProfile.pet.family || 'corona');
          const virusColor = pStats.rankBadgeColor || '#8b5cf6';

          return (
            <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-br from-purple-950/40 via-slate-900 to-slate-950 border border-purple-500/30 space-y-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-purple-500/20 pb-3">
                <div className="flex items-center gap-2 text-sm font-mono font-bold text-purple-300">
                  <Activity className="w-5 h-5 text-purple-400" />
                  <span>สัตว์เลี้ยงคู่หูประจำกาย (Holographic 3D Companion)</span>
                </div>
                <span 
                  className="text-xs font-mono font-black px-3 py-1 rounded-full border shadow-sm"
                  style={{ 
                    borderColor: `${pStats.rankBadgeColor}70`,
                    backgroundColor: `${pStats.rankBadgeColor}20`,
                    color: pStats.rankBadgeColor 
                  }}
                >
                  {pStats.rankTitle}
                </span>
              </div>

              <div className="flex flex-col md:flex-row items-center gap-6 pt-2">
                {/* 3D Hologram Box */}
                <div className="w-48 h-48 sm:w-56 sm:h-56 rounded-3xl bg-slate-950/90 border border-purple-500/40 overflow-hidden relative shadow-[inset_0_0_30px_rgba(139,92,246,0.3)] shrink-0 flex items-center justify-center">
                  <VirusViewer3D 
                    type={virusType} 
                    color={virusColor}
                    interactive={true}
                    className="w-full h-full scale-125"
                  />
                  <span className="absolute bottom-2 right-3 text-[9px] font-mono text-purple-300/70 uppercase tracking-widest pointer-events-none bg-slate-950/60 px-2 py-0.5 rounded-md border border-purple-500/30">
                    3D Interactive
                  </span>
                </div>

                {/* Pet Combat & Family Details */}
                <div className="flex-1 w-full min-w-0 text-center md:text-left space-y-3">
                  <div>
                    <div className="text-xl sm:text-2xl font-black text-white flex items-center justify-center md:justify-start gap-3">
                      <span>{selectedProfile.pet.nickname || selectedProfile.pet.virusName}</span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40 font-mono font-bold">
                        Stage {selectedProfile.pet.stage || 1}
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm text-slate-400 font-mono mt-1">
                      สายพันธุ์ {selectedProfile.pet.family} • HP {pStats.maxHp} • ATK {pStats.atk} • DEF {pStats.def}
                    </div>
                  </div>

                  {/* Pet Combat Gauge */}
                  <div className="grid grid-cols-3 gap-3 text-center text-xs font-mono pt-2">
                    <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block mb-0.5">พลังชีวิต (HP)</span>
                      <span className="text-emerald-400 font-black text-base">{pStats.maxHp}</span>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block mb-0.5">พลังโจมตี (ATK)</span>
                      <span className="text-rose-400 font-black text-base">{pStats.atk}</span>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block mb-0.5">ป้องกัน (DEF)</span>
                      <span className="text-cyan-400 font-black text-base">{pStats.def}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Badges & Achievements Collection */}
        <div className="p-5 sm:p-6 rounded-3xl bg-slate-900/90 border border-slate-700/80 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <h3 className="text-sm sm:text-base font-mono font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-400" />
              <span>เหรียญตราเกียรติยศที่ปลดล็อค (Achievements & Badges)</span>
            </h3>
            {(() => {
              const unlockedCount = ACHIEVEMENTS.filter(a => {
                if (a.type === 'explore') return uBadges.includes(a.badgeKey!) || expPct >= (a.reqPercent || 0);
                return pExp >= (a.reqExp || 0);
              }).length;

              return (
                <span className="text-xs font-mono font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 px-3 py-1 rounded-full">
                  {unlockedCount} / {ACHIEVEMENTS.length} เหรียญ
                </span>
              );
            })()}
          </div>

          {/* Badges Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {ACHIEVEMENTS.map((ach) => {
              const isUnlocked = ach.type === 'explore'
                ? (uBadges.includes(ach.badgeKey!) || expPct >= (ach.reqPercent || 0))
                : pExp >= (ach.reqExp || 0);

              const Icon = ach.icon;

              return (
                <div 
                  key={ach.id}
                  className={`p-3.5 rounded-2xl border transition-all flex items-center gap-3.5 ${
                    isUnlocked 
                      ? 'bg-slate-950/80 border-slate-700/80 shadow-md' 
                      : 'bg-slate-950/30 border-slate-800/40 opacity-40 grayscale'
                  }`}
                >
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border ${
                    isUnlocked ? `${ach.bg} ${ach.border} shadow-sm` : 'bg-slate-900 border-slate-800'
                  }`}>
                    <Icon className={`w-6 h-6 ${isUnlocked ? ach.color : 'text-slate-600'}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className={`text-xs sm:text-sm font-bold truncate ${isUnlocked ? 'text-white' : 'text-slate-500'}`}>
                        {ach.title}
                      </span>
                      {isUnlocked ? (
                        <span className="text-[9px] font-mono text-emerald-400 font-bold bg-emerald-950/80 border border-emerald-500/30 px-2 py-0.5 rounded-full shrink-0">
                          ปลดล็อคแล้ว
                        </span>
                      ) : (
                        <span className="text-[9px] font-mono text-slate-500 shrink-0">
                          ยังไม่ปลดล็อค
                        </span>
                      )}
                    </div>
                    <p className={`text-xs truncate mt-0.5 ${isUnlocked ? 'text-slate-400' : 'text-slate-600'}`}>
                      {ach.subtitle}
                    </p>
                    <p className="text-[10px] text-slate-500 truncate mt-0.5">
                      {ach.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Large Bottom Return Button */}
        <div className="pt-2 text-center">
          <button
            type="button"
            onClick={() => {
              window.scrollTo({ top: 0, behavior: 'smooth' });
              setSelectedProfile(null);
            }}
            className="w-full py-4 rounded-2xl bg-gradient-to-r from-slate-800 via-slate-700 to-slate-800 hover:from-cyan-900/80 hover:via-slate-800 hover:to-cyan-900/80 border border-slate-600/80 text-white font-bold text-sm sm:text-base transition-all flex items-center justify-center gap-2.5 active:scale-98 shadow-xl cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5 text-cyan-400" />
            <span>ย้อนกลับสู่ตารางอันดับ (Back to Leaderboard)</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen space-y-8 pb-28 pt-2 px-2 sm:px-4 max-w-5xl mx-auto">
      
      {/* 3D Bio-Capsid Ambient Background */}
      <AmbientBioCanvas3D />

      {/* ── TOP NAVIGATION & HEADER HUD ──────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-5 pt-2">
        <div className="flex items-center gap-3.5">
          <Link
            href="/student"
            onClick={() => sfx.click()}
            className="p-2.5 rounded-2xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-amber-500/50 text-slate-300 hover:text-amber-400 transition-all shrink-0 shadow-md group"
            title="กลับหน้าหลัก Dashboard"
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-0.5 transition-transform" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase tracking-widest font-bold shadow-[0_0_10px_rgba(245,158,11,0.2)]">
                HALL OF FAME
              </span>
              <span className="text-xs text-slate-400 font-mono hidden sm:inline">
                ทำเนียบเกียรติยศยอดนักไวรัสวิทยา
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-wide mt-1 flex items-center gap-2">
              <span>ตารางอันดับเกียรติยศ</span>
              <span className="text-xs sm:text-sm font-mono px-2 py-0.5 rounded-lg bg-slate-800/80 text-amber-400 border border-slate-700 font-semibold">
                LEADERBOARD
              </span>
            </h1>
          </div>
        </div>

        {/* Telemetry Status Pills */}
        <div className="flex items-center gap-2.5 overflow-x-auto py-1">
          <div className="px-3.5 py-2 rounded-2xl bg-slate-900/80 border border-slate-800/80 flex items-center gap-2 text-xs font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-slate-400">นิสิตในระบบ:</span>
            <span className="text-white font-bold">{leaders.length} นาย</span>
          </div>
          <div className="px-3.5 py-2 rounded-2xl bg-slate-900/80 border border-slate-800/80 flex items-center gap-2 text-xs font-mono">
            <Shield className="w-4 h-4 text-emerald-400" />
            <span className="text-slate-400">กิลด์:</span>
            <span className="text-emerald-300 font-bold">{guilds.length} พันธมิตร</span>
          </div>
          <Link
            href={cohortTab === 'all' ? '/student/empire' : `/student/empire?continent=${yearToContinent(cohortTab)}`}
            onClick={() => sfx.click()}
            className="px-3.5 py-2 rounded-2xl bg-cyan-950/80 hover:bg-cyan-900/90 border border-cyan-500/40 hover:border-cyan-400 flex items-center gap-2 text-xs font-mono transition-all hover:scale-105 active:scale-95 shadow-md group cursor-pointer"
            title="คลิกเพื่อส่องแผนที่ทวีปนี้ใน Virus Empire"
          >
            <MapPin className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
            <span className="text-slate-300">เซกเตอร์ครองรวม:</span>
            <span className="text-cyan-300 font-bold">
              {leaders.reduce((sum, l) => sum + (l.conqueredTiles || 0), 0)} ช่อง
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-cyan-400 group-hover:translate-x-0.5 transition-transform" />
          </Link>
          <button
            type="button"
            disabled={refreshing || refreshCooldown > 0}
            onClick={() => {
              sfx.click();
              fetchData(true);
            }}
            className="px-3 py-2 rounded-2xl bg-slate-900/80 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/40 text-slate-300 hover:text-cyan-300 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 text-xs font-mono shrink-0"
            title={
              lastUpdatedAt
                ? `อัปเดตล่าสุดเมื่อ ${new Date(lastUpdatedAt).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}`
                : 'รีเฟรชข้อมูลคะแนนล่าสุด'
            }
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-cyan-400' : ''}`} />
            {refreshCooldown > 0 ? (
              <span>{refreshCooldown}s</span>
            ) : lastUpdatedAt ? (
              <span className="hidden md:inline text-[11px] text-slate-400">
                {new Date(lastUpdatedAt).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}
              </span>
            ) : null}
          </button>
        </div>
      </div>

      {/* ── COHORT / CONTINENT SWITCHER BAR (ส่องรุ่นตัวเอง / รุ่นน้อง / รุ่นพี่ / รวมคณะ) ── */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {([3, 4, 5] as StudentCohortYear[]).map((yr) => {
            const cMeta = CONTINENTS[yearToContinent(yr)];
            const isSelected = cohortTab === yr;
            const isMyCohort = myYear === yr;
            const cStats = continentTotals[yr];

            return (
              <button
                key={yr}
                type="button"
                onClick={() => {
                  sfx.click();
                  setCohortTab(yr);
                }}
                className={`px-3.5 sm:px-4 py-2.5 rounded-2xl border text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  isSelected
                    ? `${cMeta.badgeClass} ring-2 ring-white/20 scale-[1.02] shadow-lg`
                    : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                }`}
              >
                <span className="text-base">{cMeta.emoji}</span>
                <span>ชั้นปีที่ {yr}</span>
                <span className="font-mono text-[10px] opacity-80 hidden sm:inline">({cMeta.code})</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-slate-950/60 text-slate-300">
                  {cStats.count}
                </span>
                {isMyCohort && (
                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-emerald-500 text-slate-950">
                    รุ่นของเรา
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              sfx.click();
              setCohortTab('all');
            }}
            className={`px-3.5 sm:px-4 py-2.5 rounded-2xl border text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
              cohortTab === 'all'
                ? 'bg-yellow-500/20 text-yellow-300 border-yellow-400/60 ring-2 ring-yellow-400/30 scale-[1.02] shadow-lg'
                : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
            }`}
          >
            <Globe2 className="w-4 h-4 text-yellow-400" />
            <span>รวมทั้งคณะ (3 ทวีป)</span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-slate-950/60 text-slate-300">
              {allLeaders.length}
            </span>
          </button>
        </div>

        {/* Continent Banner Info / Quick Reconnaissance Link */}
        {cohortTab !== 'all' ? (
          <div className="max-w-3xl mx-auto px-4 py-2.5 rounded-2xl bg-slate-900/80 border border-slate-800/90 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-base">{CONTINENTS[yearToContinent(cohortTab)].emoji}</span>
              <span className="font-bold text-white">
                {CONTINENTS[yearToContinent(cohortTab)].thaiName} ({CONTINENTS[yearToContinent(cohortTab)].code})
              </span>
              <span className="text-slate-400 hidden sm:inline">
                — {cohortTab === myYear ? 'ตารางคะแนนชั้นเรียนของคุณ' : cohortTab < myYear ? 'กำลังส่องอันดับรุ่นน้อง' : 'กำลังส่องอันดับรุ่นพี่'}
              </span>
            </div>
            <Link
              href={`/student/empire?continent=${yearToContinent(cohortTab)}`}
              onClick={() => sfx.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 font-bold transition-all"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{cohortTab === myYear ? 'เข้าสู่ทวีปของเรา' : `ส่องแผนที่ทวีป ${CONTINENTS[yearToContinent(cohortTab)].code}`}</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 max-w-4xl mx-auto">
            {([3, 4, 5] as StudentCohortYear[]).map((yr) => {
              const cMeta = CONTINENTS[yearToContinent(yr)];
              const st = continentTotals[yr];
              return (
                <div
                  key={yr}
                  onClick={() => setCohortTab(yr)}
                  className="p-3 rounded-2xl bg-slate-900/85 border border-slate-800 hover:border-slate-600 transition-all cursor-pointer flex items-center justify-between"
                >
                  <div>
                    <div className="text-xs font-black text-white flex items-center gap-1.5">
                      <span>{cMeta.emoji}</span>
                      <span>ปี {yr} • {cMeta.code}</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                      {st.count} คน • ครอง {st.totalTiles} ช่อง
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-sm font-black text-amber-300">{st.totalExp.toLocaleString()}</div>
                    <div className="text-[9px] text-slate-500">EXP รวมทวีป</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── CATEGORY TABS ────────────────────────────────────────────────────── */}
      <div className="flex justify-center">
        <div className="bg-slate-900/90 p-1.5 rounded-2xl border border-slate-800/90 inline-flex flex-wrap justify-center gap-1.5 shadow-xl backdrop-blur-md">
          {[
            { id: 'global', label: 'ทั้งหมด (Global)', icon: Globe },
            { id: 'solo', label: 'โหมดเดี่ยว (Solo)', icon: UserIcon },
            { id: 'team', label: 'โหมดทีม (Team)', icon: UsersIcon },
            { id: 'guild', label: 'พันธมิตรกิลด์ (Guilds)', icon: Shield }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                sfx.click();
                setActiveTab(tab.id as any);
              }}
              className={`flex items-center gap-2 px-4 sm:px-6 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all duration-300 ${
                activeTab === tab.id 
                  ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 shadow-[0_0_20px_rgba(245,158,11,0.4)] font-black scale-[1.02]' 
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-400"></div>
          <p className="text-xs text-slate-400 font-mono uppercase tracking-wider">กำลังประมวลผลคะแนนเกียรติยศ...</p>
        </div>
      ) : activeTab === 'guild' ? (
        
        /* ── GUILD LEADERBOARD VIEW ────────────────────────────────────────── */
        <motion.div
          key="guild-tab"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          <div className="flex items-center justify-between px-2">
            <h2 className="text-sm font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-400" /> อันดับพันธมิตรกิลด์ใน Virus Empire ({guilds.length} กิลด์)
            </h2>
            <Link 
              href="/student/empire"
              onClick={() => sfx.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg shadow-emerald-950/40 border border-emerald-400/30 transition-all hover:scale-105 active:scale-95 cursor-pointer z-20 shrink-0"
            >
              <span>เข้าสู่แผนที่ Empire</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {guilds.map((g, idx) => {
              const isFirst = idx === 0;
              const isSecond = idx === 1;
              const isThird = idx === 2;

              let rankBadge = `${idx + 1}`;
              let rankStyle = "text-slate-400";
              let cardGlow = "glass border-slate-800";

              if (isFirst) {
                rankBadge = "👑 #1";
                rankStyle = "text-yellow-400 font-black text-glow-accent";
                cardGlow = "glass-neon border-yellow-500/50 shadow-[0_0_25px_rgba(234,179,8,0.2)]";
              } else if (isSecond) {
                rankBadge = "🥈 #2";
                rankStyle = "text-slate-300 font-black";
                cardGlow = "glass border-slate-400/50 shadow-md";
              } else if (isThird) {
                rankBadge = "🥉 #3";
                rankStyle = "text-amber-600 font-black";
                cardGlow = "glass border-amber-700/50 shadow-md";
              }

              return (
                <Card key={g.id} className={`p-4 sm:p-5 flex items-center justify-between transition-all hover:scale-[1.01] ${cardGlow}`}>
                  <div className="flex items-center gap-4 sm:gap-6">
                    <div className={`text-xl sm:text-2xl font-black w-14 text-center ${rankStyle} font-mono italic shrink-0`}>
                      {rankBadge}
                    </div>

                    <div 
                      className="w-12 h-12 rounded-2xl flex items-center justify-center font-black text-white text-base shadow-lg shrink-0 border border-white/20"
                      style={{ backgroundColor: g.color || '#10b981' }}
                    >
                      {g.tag || 'GUILD'}
                    </div>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base sm:text-lg font-black text-white tracking-wide">
                          {g.name}
                        </h3>
                        <span 
                          className="text-[10px] font-mono font-black px-2 py-0.5 rounded-full text-white border border-white/20 shadow-sm"
                          style={{ backgroundColor: g.color || '#10b981' }}
                        >
                          [{g.tag}]
                        </span>
                        {(() => {
                          const gCont = CONTINENTS[resolveGuildContinent(g)];
                          return (
                            <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${gCont.badgeClass}`}>
                              {gCont.emoji} {gCont.code}
                            </span>
                          );
                        })()}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 mt-0.5">
                        <span>หัวหน้า: <strong className="text-slate-200">{g.leaderName}</strong></span>
                        <span>•</span>
                        <span>สมาชิก: <strong className="text-emerald-400">{g.membersCount || 1} คน</strong></span>
                        <span className="inline sm:hidden">•</span>
                        <span className="text-emerald-400 font-bold inline sm:hidden">
                          {g.totalTiles || 0} เซกเตอร์
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="flex items-center gap-1.5 text-emerald-400 font-black text-xl sm:text-3xl font-mono justify-end">
                      <span>{Number(g.totalTiles || 0).toLocaleString()}</span>
                      <MapPin className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400" />
                    </div>
                    <p className="text-[10px] sm:text-xs text-slate-400 font-mono uppercase tracking-wider mt-0.5">
                      เซกเตอร์ที่ครอบครอง
                    </p>
                  </div>
                </Card>
              );
            })}

            {guilds.length === 0 && (
              <div className="text-center py-16 text-slate-500 font-mono glass rounded-3xl border border-slate-800">
                ยังไม่มีการก่อตั้งกิลด์ในระบบ — ก่อตั้งกิลด์แรกได้ในโหมด Virus Empire!
              </div>
            )}
          </div>
        </motion.div>

      ) : (

        /* ── STUDENT LEADERBOARD VIEW ───────────────────────────────────────── */
        <div className="space-y-8">
          
          {/* Current User Sticky Banner */}
          {myLeaderData && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-blue-950/80 via-slate-900/90 to-blue-950/80 border-2 border-primary/50 shadow-[0_0_25px_rgba(59,130,246,0.25)] flex flex-col sm:flex-row items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4 text-center sm:text-left">
                <div className="text-2xl sm:text-3xl font-black text-primary font-mono shrink-0 px-3 py-1 bg-primary/20 rounded-xl border border-primary/40">
                  #{myIndex + 1}
                </div>
                <div>
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary">อันดับของคุณ</span>
                    <span className="text-xs bg-primary text-white font-bold px-2 py-0.2 rounded-full">YOU</span>
                  </div>
                  <h4 className="text-base sm:text-lg font-black text-white">{myLeaderData.fullname}</h4>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center sm:justify-end gap-4 sm:gap-6">
                {myLeaderData.pet && (() => {
                  const myPetCombat = getEffectivePetStats(myLeaderData.pet.stats, myLeaderData.globalExp || 0);
                  return (
                    <div className="flex items-center gap-2.5 bg-slate-950/70 border border-purple-500/40 px-3 py-1.5 rounded-xl shadow-inner">
                      <div className="w-9 h-9 rounded-lg bg-purple-950/80 border border-purple-500/40 p-1 flex items-center justify-center shrink-0">
                        <SVGVirus 
                          type={familyToVirusType(myLeaderData.pet.family || 'corona')}
                          className="w-full h-full text-purple-300"
                          glowColor={myPetCombat.rankBadgeColor}
                        />
                      </div>
                      <div className="text-left">
                        <div className="text-xs font-bold text-white truncate max-w-[120px]">
                          {myLeaderData.pet.nickname || myLeaderData.pet.virusName}
                        </div>
                        <div 
                          className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded border inline-block mt-0.5"
                          style={{ 
                            borderColor: `${myPetCombat.rankBadgeColor}60`,
                            backgroundColor: `${myPetCombat.rankBadgeColor}15`,
                            color: myPetCombat.rankBadgeColor 
                          }}
                        >
                          {myPetCombat.rankTitle.split(' (')[0]}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <div className="text-center sm:text-right">
                  <div className="text-xs text-slate-400 font-mono">ยศนิสิต</div>
                  <div className="text-xs font-bold text-amber-300">
                    {getRankTitle(myLeaderData.globalExp).icon} {getRankTitle(myLeaderData.globalExp).title}
                  </div>
                </div>
                <Link
                  href="/student/empire"
                  onClick={() => sfx.click()}
                  className="text-center sm:text-right group/emp p-1 rounded-xl hover:bg-slate-800/60 transition-all cursor-pointer"
                  title="คลิกเพื่อเข้าสู่แผนที่ Virus Empire"
                >
                  <div className="text-xs text-slate-400 font-mono flex items-center justify-center sm:justify-end gap-1 group-hover/emp:text-cyan-300">
                    <span>ดินแดนที่ครอบครอง</span>
                    <ChevronRight className="w-3 h-3 text-cyan-400 group-hover/emp:translate-x-0.5 transition-transform" />
                  </div>
                  <div className="text-xs font-bold text-cyan-300 font-mono flex items-center justify-center sm:justify-end gap-1">
                    <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{myLeaderData.conqueredTiles || 0} เซกเตอร์</span>
                  </div>
                  {myLeaderData.guildId && (
                    <div className="text-[10px] text-amber-300/80 font-mono">
                      (กิลด์: {myLeaderData.guildTiles || 0} ช่อง)
                    </div>
                  )}
                </Link>
                <div className="text-center sm:text-right">
                  <div className="text-xl sm:text-2xl font-black text-accent font-mono">
                    {activeTab === 'global' ? myLeaderData.globalExp : activeTab === 'solo' ? myLeaderData.soloExp : myLeaderData.teamExp} EXP
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono uppercase">
                    Level {myLeaderData.level || 1}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* ── TOP 3 PODIUM (PEDESTAL) ──────────────────────────────────────── */}
          {topThree.length >= 3 && (
            <div className="pt-8 pb-4">
              <div className="grid grid-cols-3 gap-2 sm:gap-4 items-end max-w-2xl mx-auto">
                
                {/* 2nd Place (Silver) */}
                <motion.div 
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                  onClick={() => handleOpenProfile(topThree[1])}
                  className="flex flex-col items-center cursor-pointer group hover:scale-[1.03] transition-transform"
                  title={`คลิกเพื่อดูโปรไฟล์และเหรียญตราของ ${topThree[1].fullname}`}
                >
                  <div className="relative mb-3">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-slate-900 border-2 border-slate-400 overflow-hidden shadow-[0_0_20px_rgba(148,163,184,0.4)] group-hover:border-cyan-400 transition-colors">
                      {topThree[1].photoURL ? (
                        <img src={topThree[1].photoURL} alt={topThree[1].fullname} className="w-full h-full object-cover" />
                      ) : (
                        <ShieldAlert className="w-8 h-8 text-slate-400 m-auto mt-4" />
                      )}
                    </div>
                    <div className="absolute -top-3 -right-2 bg-slate-300 text-slate-950 font-black text-xs px-2 py-0.5 rounded-full border border-slate-950 shadow">
                      #2
                    </div>
                  </div>

                  <p className="font-bold text-white text-xs sm:text-sm text-center truncate w-full px-1">
                    {topThree[1].fullname}
                  </p>
                  <p className="text-[10px] sm:text-xs font-mono font-bold text-slate-300">
                    {activeTab === 'global' ? topThree[1].globalExp : activeTab === 'solo' ? topThree[1].soloExp : topThree[1].teamExp} EXP
                  </p>
                  <div className="flex items-center gap-1 text-[10px] font-mono text-cyan-300 bg-cyan-950/60 px-2 py-0.5 rounded-full border border-cyan-500/30 mt-0.5 shadow-sm">
                    <MapPin className="w-3 h-3 text-cyan-400" />
                    <span>ครอง {topThree[1].conqueredTiles || 0} เซกเตอร์</span>
                  </div>

                  {/* 2nd Place Pet & Pet Rank */}
                  {topThree[1].pet && (() => {
                    const pCombat = getEffectivePetStats(topThree[1].pet.stats, topThree[1].globalExp || 0);
                    return (
                      <div className="mt-1 flex flex-col items-center">
                        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-purple-950/70 border border-purple-500/40 p-1 flex items-center justify-center shadow-inner relative">
                          <SVGVirus 
                            type={familyToVirusType(topThree[1].pet.family || 'corona')}
                            className="w-full h-full text-purple-300"
                            glowColor={pCombat.rankBadgeColor}
                          />
                        </div>
                        <span className="text-[10px] text-white font-bold truncate max-w-[85px] mt-0.5">
                          {topThree[1].pet.nickname || topThree[1].pet.virusName}
                        </span>
                        <span 
                          className="text-[8px] font-mono font-black px-1.5 py-0.2 rounded border mt-0.5 text-center leading-tight shadow-sm"
                          style={{ 
                            borderColor: `${pCombat.rankBadgeColor}70`,
                            backgroundColor: `${pCombat.rankBadgeColor}15`,
                            color: pCombat.rankBadgeColor 
                          }}
                        >
                          {pCombat.rankTitle.split(' (')[0]}
                        </span>
                      </div>
                    );
                  })()}

                  {/* Pedestal Box */}
                  <div className="w-full h-24 sm:h-28 bg-gradient-to-t from-slate-900 to-slate-800/90 rounded-t-2xl border-t-2 border-x-2 border-slate-500/50 flex flex-col items-center justify-center mt-3 shadow-lg">
                    <span className="text-2xl sm:text-3xl font-black text-slate-300 font-mono">2</span>
                    <span className="text-[9px] font-mono uppercase text-slate-400 tracking-wider">SILVER</span>
                  </div>
                </motion.div>

                {/* 1st Place (Gold) - Taller */}
                <motion.div 
                  initial={{ opacity: 0, y: 40 }}
                  animate={{ opacity: 1, y: 0 }}
                  onClick={() => handleOpenProfile(topThree[0])}
                  className="flex flex-col items-center relative z-10 cursor-pointer group hover:scale-[1.03] transition-transform"
                  title={`คลิกเพื่อดูโปรไฟล์และเหรียญตราของ ${topThree[0].fullname}`}
                >
                  <div className="relative mb-3">
                    <Crown className="w-8 h-8 text-yellow-400 absolute -top-8 left-1/2 -translate-x-1/2 animate-bounce drop-shadow-[0_0_10px_rgba(234,179,8,0.8)]" />
                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-slate-900 border-2 border-yellow-400 overflow-hidden shadow-[0_0_30px_rgba(234,179,8,0.5)] group-hover:border-white transition-colors">
                      {topThree[0].photoURL ? (
                        <img src={topThree[0].photoURL} alt={topThree[0].fullname} className="w-full h-full object-cover" />
                      ) : (
                        <ShieldAlert className="w-10 h-10 text-yellow-400 m-auto mt-5" />
                      )}
                    </div>
                    <div className="absolute -top-3 -right-2 bg-yellow-400 text-slate-950 font-black text-xs px-2 py-0.5 rounded-full border border-slate-950 shadow">
                      #1
                    </div>
                  </div>

                  <p className="font-black text-white text-sm sm:text-base text-center truncate w-full px-1">
                    {topThree[0].fullname}
                  </p>
                  <p className="text-xs sm:text-sm font-mono font-black text-yellow-400">
                    {activeTab === 'global' ? topThree[0].globalExp : activeTab === 'solo' ? topThree[0].soloExp : topThree[0].teamExp} EXP
                  </p>
                  <div className="flex items-center gap-1 text-[10px] sm:text-xs font-mono text-cyan-300 bg-cyan-950/60 px-2.5 py-0.5 rounded-full border border-cyan-500/40 mt-0.5 shadow-sm">
                    <MapPin className="w-3 h-3 text-cyan-400" />
                    <span>ครอง {topThree[0].conqueredTiles || 0} เซกเตอร์</span>
                  </div>

                  {/* 1st Place Pet & Pet Rank */}
                  {topThree[0].pet && (() => {
                    const pCombat = getEffectivePetStats(topThree[0].pet.stats, topThree[0].globalExp || 0);
                    return (
                      <div className="mt-1 flex flex-col items-center">
                        <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-yellow-950/70 border border-yellow-500/50 p-1 flex items-center justify-center shadow-inner relative">
                          <SVGVirus 
                            type={familyToVirusType(topThree[0].pet.family || 'corona')}
                            className="w-full h-full text-yellow-300"
                            glowColor={pCombat.rankBadgeColor}
                          />
                        </div>
                        <span className="text-[10px] sm:text-xs text-white font-bold truncate max-w-[95px] mt-0.5">
                          {topThree[0].pet.nickname || topThree[0].pet.virusName}
                        </span>
                        <span 
                          className="text-[8px] sm:text-[9px] font-mono font-black px-1.5 py-0.2 rounded border mt-0.5 text-center leading-tight shadow-sm"
                          style={{ 
                            borderColor: `${pCombat.rankBadgeColor}70`,
                            backgroundColor: `${pCombat.rankBadgeColor}15`,
                            color: pCombat.rankBadgeColor 
                          }}
                        >
                          {pCombat.rankTitle.split(' (')[0]}
                        </span>
                      </div>
                    );
                  })()}

                  {/* Pedestal Box */}
                  <div className="w-full h-32 sm:h-36 bg-gradient-to-t from-yellow-950/60 via-slate-900 to-amber-900/60 rounded-t-2xl border-t-2 border-x-2 border-yellow-400 flex flex-col items-center justify-center mt-3 shadow-[0_0_30px_rgba(234,179,8,0.2)]">
                    <span className="text-3xl sm:text-4xl font-black text-yellow-400 font-mono">1</span>
                    <span className="text-[10px] font-mono uppercase text-yellow-300 tracking-wider">CHAMPION</span>
                  </div>
                </motion.div>

                {/* 3rd Place (Bronze) */}
                <motion.div 
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 }}
                  onClick={() => handleOpenProfile(topThree[2])}
                  className="flex flex-col items-center cursor-pointer group hover:scale-[1.03] transition-transform"
                  title={`คลิกเพื่อดูโปรไฟล์และเหรียญตราของ ${topThree[2].fullname}`}
                >
                  <div className="relative mb-3">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-slate-900 border-2 border-amber-700 overflow-hidden shadow-[0_0_20px_rgba(180,83,9,0.4)] group-hover:border-amber-400 transition-colors">
                      {topThree[2].photoURL ? (
                        <img src={topThree[2].photoURL} alt={topThree[2].fullname} className="w-full h-full object-cover" />
                      ) : (
                        <ShieldAlert className="w-8 h-8 text-amber-600 m-auto mt-4" />
                      )}
                    </div>
                    <div className="absolute -top-3 -right-2 bg-amber-600 text-slate-950 font-black text-xs px-2 py-0.5 rounded-full border border-slate-950 shadow">
                      #3
                    </div>
                  </div>

                  <p className="font-bold text-white text-xs sm:text-sm text-center truncate w-full px-1">
                    {topThree[2].fullname}
                  </p>
                  <p className="text-[10px] sm:text-xs font-mono font-bold text-amber-500">
                    {activeTab === 'global' ? topThree[2].globalExp : activeTab === 'solo' ? topThree[2].soloExp : topThree[2].teamExp} EXP
                  </p>
                  <div className="flex items-center gap-1 text-[10px] font-mono text-cyan-300 bg-cyan-950/60 px-2 py-0.5 rounded-full border border-cyan-500/30 mt-0.5 shadow-sm">
                    <MapPin className="w-3 h-3 text-cyan-400" />
                    <span>ครอง {topThree[2].conqueredTiles || 0} เซกเตอร์</span>
                  </div>

                  {/* 3rd Place Pet & Pet Rank */}
                  {topThree[2].pet && (() => {
                    const pCombat = getEffectivePetStats(topThree[2].pet.stats, topThree[2].globalExp || 0);
                    return (
                      <div className="mt-1 flex flex-col items-center">
                        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-purple-950/70 border border-purple-500/40 p-1 flex items-center justify-center shadow-inner relative">
                          <SVGVirus 
                            type={familyToVirusType(topThree[2].pet.family || 'corona')}
                            className="w-full h-full text-purple-300"
                            glowColor={pCombat.rankBadgeColor}
                          />
                        </div>
                        <span className="text-[10px] text-white font-bold truncate max-w-[85px] mt-0.5">
                          {topThree[2].pet.nickname || topThree[2].pet.virusName}
                        </span>
                        <span 
                          className="text-[8px] font-mono font-black px-1.5 py-0.2 rounded border mt-0.5 text-center leading-tight shadow-sm"
                          style={{ 
                            borderColor: `${pCombat.rankBadgeColor}70`,
                            backgroundColor: `${pCombat.rankBadgeColor}15`,
                            color: pCombat.rankBadgeColor 
                          }}
                        >
                          {pCombat.rankTitle.split(' (')[0]}
                        </span>
                      </div>
                    );
                  })()}

                  {/* Pedestal Box */}
                  <div className="w-full h-20 sm:h-24 bg-gradient-to-t from-slate-900 to-slate-800/90 rounded-t-2xl border-t-2 border-x-2 border-amber-700/60 flex flex-col items-center justify-center mt-3 shadow-lg">
                    <span className="text-2xl sm:text-3xl font-black text-amber-600 font-mono">3</span>
                    <span className="text-[9px] font-mono uppercase text-amber-500 tracking-wider">BRONZE</span>
                  </div>
                </motion.div>

              </div>
            </div>
          )}

          {/* ── CLIENT-SIDE SEARCH BAR (0 Firestore Reads) ─────────────────── */}
          <div className="flex items-center gap-2 max-w-md mx-auto">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อนิสิต, กิลด์, หรือสัตว์เลี้ยง..."
                className="w-full bg-slate-900/90 border border-slate-800 focus:border-amber-400/60 rounded-2xl pl-10 pr-9 py-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* ── LEADERBOARD LIST TABLE (Paginated 25/page for 60 FPS) ──────── */}
          <AnimatePresence mode="wait">
            <motion.div 
              key={`${activeTab}-${cohortTab}`}
              variants={container}
              initial="hidden"
              animate="show"
              exit={{ opacity: 0, y: -20 }}
              className="space-y-3"
            >
              {displayedLeaders.map(({ leader, rank }) => {
                const index = rank - 1;
                const isCurrentUser = appUser?.uid === leader.uid || appUser?.uid === leader.id;
                const displayExp = activeTab === 'global' ? leader.globalExp : activeTab === 'solo' ? leader.soloExp : leader.teamExp;
                const rankInfo = getRankTitle(leader.globalExp);
                
                // Rank styling
                let rankStyle = "text-slate-400";
                let CardBg = "glass border-slate-800/80 hover:border-slate-700";
                
                if (index === 0) {
                  rankStyle = "text-yellow-400 text-glow-accent";
                  CardBg = "glass-neon border-yellow-500/50 shadow-[0_0_20px_rgba(234,179,8,0.2)]";
                } else if (index === 1) {
                  rankStyle = "text-slate-300";
                  CardBg = "glass border-slate-400/50";
                } else if (index === 2) {
                  rankStyle = "text-amber-500";
                  CardBg = "glass border-amber-700/50";
                }

                if (isCurrentUser) {
                  CardBg += " ring-2 ring-primary bg-primary/10";
                }

                return (
                  <motion.div variants={item} key={leader.id}>
                    <Card 
                      onClick={() => handleOpenProfile(leader)}
                      className={`p-3.5 sm:p-5 flex items-center justify-between transition-all duration-300 hover:scale-[1.01] cursor-pointer group hover:border-cyan-400/60 ${CardBg}`}
                      title={`คลิกเพื่อดูโปรไฟล์และเหรียญตราของ ${leader.fullname}`}
                    >
                      
                      <div className="flex items-center gap-3 sm:gap-5 min-w-0">
                        {/* Rank Position */}
                        <div className={`text-xl sm:text-3xl font-black w-10 text-center ${rankStyle} font-mono italic shrink-0`}>
                          #{index + 1}
                        </div>
                        
                        {/* Avatar */}
                        <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-slate-900 border border-slate-700 flex items-center justify-center overflow-hidden shrink-0 shadow-md">
                          {leader.photoURL ? (
                            <img src={leader.photoURL} alt={leader.fullname} className="w-full h-full object-cover" />
                          ) : (
                            <ShieldAlert className={`w-6 h-6 ${index === 0 ? 'text-yellow-400' : 'text-slate-500'}`} />
                          )}
                        </div>

                        {/* Player Details */}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm sm:text-base font-bold text-white tracking-wide truncate">
                              {leader.fullname}
                            </h3>
                            {isCurrentUser && (
                              <span className="text-[9px] bg-primary text-white font-black px-1.5 py-0.5 rounded-full uppercase tracking-wider">
                                คุณ
                              </span>
                            )}
                            {cohortTab === 'all' && (() => {
                              const lCont = CONTINENTS[resolveUserContinent(leader)];
                              const lYear = resolveUserYear(leader);
                              return (
                                <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border ${lCont.badgeClass}`}>
                                  {lCont.emoji} ปี {lYear}
                                </span>
                              );
                            })()}
                            {leader.guildName && (
                              <span className="text-[10px] font-mono font-bold bg-amber-500/10 text-amber-300 border border-amber-500/30 px-2 py-0.2 rounded-full">
                                [{leader.guildName}]
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-3 mt-1">
                            <span className="text-[11px] sm:text-xs text-slate-400 font-mono">
                              LV.{leader.level || 1}
                            </span>
                            <span className="text-slate-600">•</span>
                            <span className={`text-[11px] sm:text-xs font-bold flex items-center gap-1 ${rankInfo.color}`}>
                              <span>{rankInfo.icon}</span> {rankInfo.title}
                            </span>
                            <span className="text-slate-600">•</span>
                            <span className="text-[10px] sm:text-[11px] font-mono text-cyan-300 flex items-center gap-1 bg-cyan-950/40 px-2 py-0.5 rounded-md border border-cyan-500/20">
                              <MapPin className="w-3 h-3 text-cyan-400 shrink-0" />
                              <span>ครอง {leader.conqueredTiles || 0} เซกเตอร์</span>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Pet & EXP Score */}
                      <div className="flex items-center gap-2.5 sm:gap-6 shrink-0">
                        {leader.pet ? (
                          (() => {
                            const pCombat = getEffectivePetStats(leader.pet.stats, leader.globalExp || 0);
                            return (
                              <div className="flex items-center gap-2 bg-slate-950/70 px-2 sm:px-3 py-1.5 rounded-xl border border-purple-500/30 shadow-sm">
                                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-purple-950/80 border border-purple-500/40 p-1 flex items-center justify-center shrink-0 relative">
                                  <SVGVirus 
                                    type={familyToVirusType(leader.pet.family || 'corona')} 
                                    className="w-full h-full text-purple-300" 
                                    glowColor={pCombat.rankBadgeColor} 
                                  />
                                  {leader.pet.stage >= 2 && (
                                    <span className="absolute -bottom-1 -right-1 text-[7px] px-1 rounded-full bg-slate-900 border border-purple-400 font-mono text-purple-300">
                                      S{leader.pet.stage}
                                    </span>
                                  )}
                                </div>
                                <div className="min-w-0 text-left hidden xs:block">
                                  <div className="text-[10px] sm:text-xs font-bold text-white truncate max-w-[85px] sm:max-w-[130px]">
                                    {leader.pet.nickname || leader.pet.virusName}
                                  </div>
                                  <div 
                                    className="text-[8px] sm:text-[9px] font-mono font-black px-1.5 py-0.2 rounded border inline-flex items-center gap-1 mt-0.5 whitespace-nowrap shadow-sm"
                                    style={{ 
                                      borderColor: `${pCombat.rankBadgeColor}70`,
                                      backgroundColor: `${pCombat.rankBadgeColor}15`,
                                      color: pCombat.rankBadgeColor 
                                    }}
                                  >
                                    <span>{pCombat.rankTitle.split(' (')[0]}</span>
                                  </div>
                                </div>
                              </div>
                            );
                          })()
                        ) : null}

                        <div className="text-right">
                          <div className="flex items-center gap-1 text-accent font-black text-lg sm:text-2xl text-glow-accent justify-end font-mono">
                            {displayExp.toLocaleString()} <Zap className="w-4 h-4 hidden sm:block text-accent fill-accent" />
                          </div>
                          <p className="text-[9px] sm:text-[10px] text-slate-500 font-mono tracking-widest uppercase mt-0.5">
                            EXP ({activeTab})
                          </p>
                        </div>
                      </div>

                    </Card>
                  </motion.div>
                );
              })}

              {filteredLeaders.length > visibleCount && (
                <div className="pt-3 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      sfx.click();
                      setVisibleCount((v) => v + 25);
                    }}
                    className="px-6 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-amber-400/50 text-xs sm:text-sm font-bold text-amber-300 transition-all cursor-pointer shadow-md"
                  >
                    แสดงเพิ่มเติม (+25 คน) • แสดงแล้ว {displayedLeaders.length}/{filteredLeaders.length}
                  </button>
                </div>
              )}

              {filteredLeaders.length === 0 && (
                <div className="text-center text-slate-500 py-16 font-mono glass rounded-3xl border border-slate-800">
                  {searchQuery ? `ไม่พบนิสิตที่ตรงกับ "${searchQuery}"` : 'ยังไม่มีข้อมูลการจัดอันดับสำหรับโหมดนี้'}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      )}

    </div>
  );
}
