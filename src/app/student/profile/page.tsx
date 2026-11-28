"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { Card } from '@/components/ui/Card';
import { motion } from 'framer-motion';
import { ShieldAlert, Award, Medal, Zap, Star, Target, Crown, Compass, MapPin, Globe2, ArrowLeft } from 'lucide-react';
import { db } from '@/lib/firebase/config';
import { doc, getDoc, updateDoc, arrayUnion } from 'firebase/firestore';
import { CONTINENTS, isExemptStudentTesterEmail, resolveUserContinent, resolveUserYear, yearToContinent } from '@/lib/empireConstants';
import { StudentCohortYear } from '@/types';

export const ACHIEVEMENTS = [
  {
    id: 'a1',
    title: 'Rookie',
    subtitle: 'นิสิตฝึกหัด',
    desc: 'เริ่มต้นการเดินทางในฐานะนักไวรัสวิทยา',
    icon: Star,
    color: 'text-slate-400',
    bg: 'bg-slate-400/20',
    border: 'border-slate-400/50',
    reqExp: 0,
    type: 'exp'
  },
  {
    id: 'a2',
    title: 'Virus Hunter',
    subtitle: 'นักล่าไวรัส',
    desc: 'สะสม EXP ถึง 600 แต้ม',
    icon: Target,
    color: 'text-blue-400',
    bg: 'bg-blue-400/20',
    border: 'border-blue-400/50',
    reqExp: 600,
    type: 'exp'
  },
  {
    id: 'a3',
    title: 'Lab Expert',
    subtitle: 'ผู้เชี่ยวชาญห้องแล็บ',
    desc: 'สะสม EXP ถึง 2,000 แต้ม',
    icon: Zap,
    color: 'text-purple-400',
    bg: 'bg-purple-400/20',
    border: 'border-purple-400/50',
    reqExp: 2000,
    type: 'exp'
  },
  {
    id: 'a4',
    title: 'Bio-Detective',
    subtitle: 'ยอดนักสืบชีวภาพ',
    desc: 'สะสม EXP ถึง 5,000 แต้ม',
    icon: ShieldAlert,
    color: 'text-emerald-400',
    bg: 'bg-emerald-400/20',
    border: 'border-emerald-400/50',
    reqExp: 5000,
    type: 'exp'
  },
  {
    id: 'a5',
    title: 'Virology Master',
    subtitle: 'ปรมาจารย์ด้านไวรัสวิทยา',
    desc: 'สะสม EXP ถึง 12,000 แต้ม',
    icon: Crown,
    color: 'text-yellow-500',
    bg: 'bg-yellow-500/20',
    border: 'border-yellow-500/50',
    reqExp: 12000,
    type: 'exp'
  },
  // Cartography / Fog of War Badges
  {
    id: 'b1',
    title: 'Junior Explorer',
    subtitle: '🥉 นักสำรวจฝึกหัด',
    desc: 'สำรวจแผนที่อาณาจักร Empire ครบ 25% (625 เซกเตอร์)',
    icon: Compass,
    color: 'text-amber-600',
    bg: 'bg-amber-600/20',
    border: 'border-amber-600/50',
    badgeKey: 'Junior Explorer',
    reqPercent: 25,
    type: 'explore'
  },
  {
    id: 'b2',
    title: 'Master Cartographer',
    subtitle: '🥈 ผู้ชำนาญแผนที่ชีวภาพ',
    desc: 'สำรวจแผนที่อาณาจักร Empire ครบ 50% (1,250 เซกเตอร์)',
    icon: MapPin,
    color: 'text-slate-300',
    bg: 'bg-slate-300/20',
    border: 'border-slate-300/50',
    badgeKey: 'Master Cartographer',
    reqPercent: 50,
    type: 'explore'
  },
  {
    id: 'b3',
    title: 'Grand Conqueror',
    subtitle: '🥇 จอมจักรพรรดิผู้พิชิต',
    desc: 'สำรวจแผนที่อาณาจักร Empire ครบ 100% ทั้งแผนที่ (2,500 เซกเตอร์)',
    icon: Globe2,
    color: 'text-amber-400',
    bg: 'bg-amber-400/20',
    border: 'border-amber-400/50',
    badgeKey: 'Grand Conqueror',
    reqPercent: 100,
    type: 'explore'
  }
];

export default function ProfilePage() {
  const { appUser } = useAuth();
  const [guildTilesCount, setGuildTilesCount] = useState(0);
  const [avatarError, setAvatarError] = useState(false);
  const guildCheckedRef = useRef<string | null>(null);

  const guildId = appUser?.guildId || '';
  const myUid = appUser?.uid || '';

  useEffect(() => {
    if (!guildId || !myUid) return;
    if (guildCheckedRef.current === guildId) return;
    guildCheckedRef.current = guildId;

    const cacheKey = `virusgo_profile_guild_${guildId}`;
    const CACHE_TTL_MS = 5 * 60 * 1000;

    const applyGuildTiles = (gCount: number) => {
      setGuildTilesCount(gCount);

      // Auto-award badges for guild members in Profile page
      const currentBadges = Array.isArray(appUser?.badges) ? appUser.badges : [];
      const personalExplored = Array.isArray(appUser?.exploredTiles) ? appUser.exploredTiles.length : 0;
      const combinedTotal = Math.max(personalExplored, gCount);
      const newBadges: string[] = [];

      if (combinedTotal >= 625 && !currentBadges.includes('Junior Explorer')) newBadges.push('Junior Explorer');
      if (combinedTotal >= 1250 && !currentBadges.includes('Master Cartographer')) newBadges.push('Master Cartographer');
      if (combinedTotal >= 2500 && !currentBadges.includes('Grand Conqueror')) newBadges.push('Grand Conqueror');

      if (newBadges.length > 0) {
        updateDoc(doc(db, 'users', myUid), {
          badges: arrayUnion(...newBadges)
        }).catch(console.error);
      }
    };

    if (typeof window !== 'undefined') {
      try {
        const raw = sessionStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw) as { ts: number; totalTiles: number };
          if (Date.now() - parsed.ts < CACHE_TTL_MS) {
            applyGuildTiles(Number(parsed.totalTiles || 0));
            return;
          }
        }
      } catch {
        // ignore storage errors
      }
    }

    getDoc(doc(db, 'guilds', guildId)).then((gSnap) => {
      const gData = gSnap.data();
      const gCount = Number(gData?.totalTiles || 0);
      if (typeof window !== 'undefined') {
        try {
          sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), totalTiles: gCount }));
        } catch {
          // ignore quota errors
        }
      }
      applyGuildTiles(gCount);
    }).catch(console.error);
  }, [guildId, myUid, appUser]);

  if (!appUser) return null;

  const currentLevel = appUser.level || 1;
  const currentExp = appUser.exp || 0;
  const currentLevelBaseExp = Math.pow(currentLevel - 1, 2) * 40;
  const nextLevelExp = Math.pow(currentLevel, 2) * 40;
  const levelExpSpan = Math.max(1, nextLevelExp - currentLevelBaseExp);
  const progress = Math.min(
    Math.max(0, ((currentExp - currentLevelBaseExp) / levelExpSpan) * 100),
    100
  );

  const completedChaptersCount = Math.min(
    15,
    appUser.completedChapters?.length ?? (appUser.completedLessons?.length || 0)
  );
  const totalSessions = Number((appUser as any)?.sessionsCount || 0);
  const empireBiomass = Number((appUser as any)?.pet?.hero?.biomass || 0);
  const conqueredTiles = Number((appUser as any)?.conqueredTiles || 0);

  const container = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const item = {
    hidden: { opacity: 0, scale: 0.8 },
    show: { opacity: 1, scale: 1 }
  };

  return (
    <div className="space-y-8 pb-24 px-2 pt-4 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <Link
          href="/student"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs sm:text-sm font-bold transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>กลับแดชบอร์ด</span>
        </Link>
      </div>

      <div className="text-center relative mb-10">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 bg-primary/20 blur-[60px] -z-10" />
        <Medal className="w-16 h-16 text-primary mx-auto mb-4 drop-shadow-[0_0_15px_rgba(59,130,246,0.5)]" />
        <h1 className="text-4xl font-black text-white tracking-widest text-glow uppercase mb-2">
          แฟ้มประวัติส่วนตัว
        </h1>
        <p className="text-primary font-mono text-sm uppercase tracking-widest">
          CADET DOSSIER
        </p>
      </div>

      {/* ID Card */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <Card className="p-6 md:p-8 glass-neon relative overflow-hidden border-primary/40">
          <div className="scanlines" />
          <div className="relative z-10 flex flex-col md:flex-row items-center gap-8">
            <div className="w-32 h-32 rounded-2xl bg-gradient-to-br from-primary to-blue-900 flex items-center justify-center border-2 border-primary/50 shadow-[0_0_30px_rgba(59,130,246,0.4)] overflow-hidden shrink-0">
              {appUser.photoURL && !avatarError ? (
                <img
                  src={appUser.photoURL}
                  alt={appUser.fullname}
                  onError={() => setAvatarError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <ShieldAlert className="w-16 h-16 text-white" />
              )}
            </div>
            
            <div className="flex-1 text-center md:text-left w-full">
              <div className="text-primary font-mono text-xs tracking-widest uppercase mb-1">ID: {appUser.uid.substring(0, 8)}</div>
              <h2 className="text-3xl font-black text-white tracking-wide uppercase mb-2 text-glow">{appUser.fullname}</h2>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mb-4">
                <span className="text-slate-400 font-mono text-sm">{appUser.email}</span>
                {(() => {
                  const cMeta = CONTINENTS[resolveUserContinent(appUser)];
                  const yNum = resolveUserYear(appUser);
                  return (
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${cMeta.badgeClass}`}>
                      <span>{cMeta.emoji}</span>
                      <span>ชั้นปีที่ {yNum} • ทวีป {cMeta.code}</span>
                    </span>
                  );
                })()}
              </div>
              
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 mb-2">
                <div className="bg-accent text-slate-900 font-black px-4 py-1 rounded-full text-sm">
                  LEVEL {currentLevel}
                </div>
                <div className="text-primary font-bold flex items-center gap-1 font-mono text-sm">
                  {currentExp.toLocaleString()} / {nextLevelExp.toLocaleString()} EXP
                </div>
                <span className="text-xs font-mono text-slate-400">
                  ({Math.round(progress)}%)
                </span>
              </div>

              <div className="w-full bg-slate-900/80 rounded-full h-3 border border-primary/30 relative overflow-hidden">
                <motion.div 
                  className="absolute top-0 bottom-0 left-0 bg-gradient-to-r from-primary to-blue-400"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 1.2, ease: "easeOut" }}
                />
              </div>
            </div>
          </div>

          {/* 4-Stat Quick Operational Summary (0 Extra Reads — from AuthContext) */}
          <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-slate-800/80 text-center">
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="text-[10px] font-mono text-slate-400 uppercase">บทเรียนที่ผ่าน</div>
              <div className="text-lg font-black font-mono text-cyan-400">{completedChaptersCount}/15</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="text-[10px] font-mono text-slate-400 uppercase">ภารกิจสะสม</div>
              <div className="text-lg font-black font-mono text-purple-400">{totalSessions.toLocaleString()}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/70 border border-emerald-500/20">
              <div className="text-[10px] font-mono text-slate-400 uppercase">Empire Biomass</div>
              <div className="text-lg font-black font-mono text-emerald-300">🧬 {empireBiomass.toLocaleString()}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="text-[10px] font-mono text-slate-400 uppercase">เซกเตอร์ครอบครอง</div>
              <div className="text-lg font-black font-mono text-amber-300">{conqueredTiles.toLocaleString()}</div>
            </div>
          </div>

          {isExemptStudentTesterEmail(appUser.email) && (
            <div className="relative z-10 mt-6 pt-5 border-t border-cyan-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-cyan-300">
                  🧪 โหมดบัญชีอาจารย์/GM ทดลองใช้งานในมุมมองนิสิต
                </p>
                <p className="text-[11px] text-slate-400">
                  สามารถสลับชั้นปีและทวีปสังกัดเพื่อทดสอบหน้าจอของนิสิตปี 3 • ปี 4 • ปี 5 ได้ทันที
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {([3, 4, 5] as StudentCohortYear[]).map((yr) => {
                  const cm = CONTINENTS[yearToContinent(yr)];
                  const isActive = resolveUserYear(appUser) === yr;
                  return (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => {
                        updateDoc(doc(db, 'users', appUser.uid), {
                          year: yr,
                          continentId: yearToContinent(yr),
                          needsCohortSelection: false,
                        }).catch(console.error);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border transition-all cursor-pointer ${
                        isActive
                          ? `${cm.badgeClass} ring-2 ring-cyan-400/30`
                          : 'bg-slate-900/80 border-slate-700 text-slate-400 hover:text-white'
                      }`}
                    >
                      {cm.emoji} ปี {yr} ({cm.code})
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </Card>
      </motion.div>

      {/* Achievements System */}
      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="pt-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <Award className="w-6 h-6 text-accent" />
            <h2 className="text-2xl font-black text-white uppercase tracking-widest text-glow-accent">เหรียญตราเกียรติยศ (Achievements)</h2>
          </div>
          {(() => {
            const userBadges = Array.isArray(appUser.badges) ? appUser.badges : [];
            const personalExplored = Array.isArray(appUser.exploredTiles) ? appUser.exploredTiles.length : 0;
            const effectiveExploredCount = Math.max(personalExplored, guildTilesCount);
            const currentExplorePercent = Math.min(100, Math.round((effectiveExploredCount / 2500) * 100));
            const unlockedTotal = ACHIEVEMENTS.filter((a) =>
              a.type === 'explore'
                ? userBadges.includes(a.badgeKey!) || currentExplorePercent >= (a.reqPercent || 0)
                : currentExp >= (a.reqExp || 0)
            ).length;
            return (
              <span className="text-xs font-mono font-bold text-amber-300 bg-amber-500/15 border border-amber-500/40 px-3 py-1 rounded-full">
                ปลดล็อคแล้ว {unlockedTotal} / {ACHIEVEMENTS.length} เหรียญ
              </span>
            );
          })()}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ACHIEVEMENTS.map((ach) => {
            const userBadges = Array.isArray(appUser.badges) ? appUser.badges : [];
            const personalExplored = Array.isArray(appUser.exploredTiles) ? appUser.exploredTiles.length : 0;
            const effectiveExploredCount = Math.max(personalExplored, guildTilesCount);
            const currentExplorePercent = Math.min(100, Math.round((effectiveExploredCount / 2500) * 100));

            const isUnlocked = ach.type === 'explore'
              ? (userBadges.includes(ach.badgeKey!) || currentExplorePercent >= (ach.reqPercent || 0))
              : currentExp >= (ach.reqExp || 0);

            const Icon = ach.icon;

            return (
              <motion.div variants={item} key={ach.id}>
                <Card className={`p-4 flex items-center gap-4 transition-all duration-300 ${isUnlocked ? 'glass border-slate-700 hover:scale-[1.02]' : 'bg-black/40 border-slate-800 opacity-60 grayscale'}`}>
                  <div className={`w-16 h-16 rounded-xl flex items-center justify-center shrink-0 ${isUnlocked ? `${ach.bg} ${ach.border} border shadow-md` : 'bg-slate-900 border border-slate-800'}`}>
                    <Icon className={`w-8 h-8 ${isUnlocked ? ach.color : 'text-slate-600'}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className={`font-bold text-base sm:text-lg ${isUnlocked ? 'text-white' : 'text-slate-500'}`}>{ach.title} <span className="text-xs sm:text-sm font-normal opacity-80">({ach.subtitle})</span></h3>
                    <p className={`text-xs sm:text-sm ${isUnlocked ? 'text-slate-300' : 'text-slate-600'} leading-relaxed mt-0.5`}>{ach.desc}</p>
                    {!isUnlocked && (
                      <div className="text-[11px] text-danger font-mono mt-1">
                        {ach.type === 'explore' 
                          ? `สำรวจแล้ว ${currentExplorePercent}% (${effectiveExploredCount}/2,500 เซกเตอร์) (ต้องการ ${ach.reqPercent}%)`
                          : `ต้องการ ${ach.reqExp} EXP เพื่อปลดล็อค`}
                      </div>
                    )}
                  </div>
                  {isUnlocked && (
                    <div className="ml-auto text-accent">
                      <Zap className="w-5 h-5 drop-shadow-[0_0_10px_rgba(245,158,11,0.8)]" />
                    </div>
                  )}
                </Card>
              </motion.div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
