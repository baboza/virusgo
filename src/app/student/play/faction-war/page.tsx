"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Users,
  Swords,
  Shield,
  Zap,
  Trophy,
  Clock,
  Copy,
  Check,
  Sparkles,
  Flame,
  Crown,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Play,
  Flag,
  Radio,
  ShieldOff
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { sfx } from '@/utils/sound';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/firebase/config';
import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
  increment
} from 'firebase/firestore';
import { useLiveTracking } from '@/hooks/useLiveTracking';
import { ALL_15_CHAPTER_QUESTIONS, MasterQuestion } from '@/data/veterinaryVirologyContent';
import { awardDailyCappedExp, DAILY_EXP_CAPS, getTodayDateString } from '@/lib/dailyExpCap';

// ── 4 Iconic Veterinary Virology Factions ────────────────────────────────────
type FactionId = 'rna' | 'dna' | 'retro' | 'capsid';

interface FactionMeta {
  id: FactionId;
  name: string;
  nameTh: string;
  viruses: string;
  emoji: string;
  color: string;
  bgClass: string;
  tileClass: string;
  borderClass: string;
  textClass: string;
  barClass: string;
}

const FACTIONS: Record<FactionId, FactionMeta> = {
  rna: {
    id: 'rna',
    name: 'RNA Swarm',
    nameTh: 'ฝูงอาร์เอ็นเอ',
    viruses: 'Corona • Rabies • FMDV • H5N1',
    emoji: '🔴',
    color: '#f43f5e',
    bgClass: 'bg-rose-500/15',
    tileClass: 'bg-rose-500/80 border-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.45)]',
    borderClass: 'border-rose-500/50',
    textClass: 'text-rose-300',
    barClass: 'bg-gradient-to-r from-rose-600 to-rose-400',
  },
  dna: {
    id: 'dna',
    name: 'DNA Fortress',
    nameTh: 'ป้อมดีเอ็นเอ',
    viruses: 'ASFV • CPV-2 • Herpes • CAV-1',
    emoji: '🔵',
    color: '#06b6d4',
    bgClass: 'bg-cyan-500/15',
    tileClass: 'bg-cyan-500/80 border-cyan-300 shadow-[0_0_12px_rgba(6,182,212,0.45)]',
    borderClass: 'border-cyan-500/50',
    textClass: 'text-cyan-300',
    barClass: 'bg-gradient-to-r from-cyan-600 to-cyan-400',
  },
  retro: {
    id: 'retro',
    name: 'Retro Shadow',
    nameTh: 'เงาเรโทรไวรัส',
    viruses: 'FeLV • FIV • EIAV • BLV',
    emoji: '🟣',
    color: '#a855f7',
    bgClass: 'bg-purple-500/15',
    tileClass: 'bg-purple-500/80 border-purple-300 shadow-[0_0_12px_rgba(168,85,247,0.45)]',
    borderClass: 'border-purple-500/50',
    textClass: 'text-purple-300',
    barClass: 'bg-gradient-to-r from-purple-600 to-purple-400',
  },
  capsid: {
    id: 'capsid',
    name: 'Giant Capsid',
    nameTh: 'เกราะแคปซิด',
    viruses: 'Rota • Calici • Circo • Birna',
    emoji: '🟢',
    color: '#10b981',
    bgClass: 'bg-emerald-500/15',
    tileClass: 'bg-emerald-500/80 border-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.45)]',
    borderClass: 'border-emerald-500/50',
    textClass: 'text-emerald-300',
    barClass: 'bg-gradient-to-r from-emerald-600 to-emerald-400',
  },
};

const FACTION_KEYS: FactionId[] = ['rna', 'dna', 'retro', 'capsid'];
const GRID_SIZE = 36; // 6x6 Classroom Territory Battlefield

interface TileState {
  owner: FactionId | null;
  shield: boolean;
}

interface PlayerRecord {
  uid: string;
  name: string;
  faction: FactionId;
  score: number;
  captures: number;
}

interface ActiveEvent {
  type: 'double_energy' | 'double_capture';
  label: string;
  endsAt: number;
}

interface FactionWarRoom {
  id: string;
  gameType: 'faction-war';
  status: 'lobby' | 'active' | 'finished';
  hostId: string;
  durationSec: number;
  chapterFilter: number | 'all';
  startedAt: number | null;
  endsAt: number | null;
  tiles: Record<string, TileState>;
  teamScores: Record<FactionId, number>;
  players: Record<string, PlayerRecord>;
  activeEvent: ActiveEvent | null;
  lastAction?: string;
  createdAt: any;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const generateRoomCode = () => Math.random().toString(36).substring(2, 8).toUpperCase();

function createInitialTiles(): Record<string, TileState> {
  const tiles: Record<string, TileState> = {};
  for (let i = 0; i < GRID_SIZE; i++) {
    tiles[String(i)] = { owner: null, shield: false };
  }
  // 4 Corner Starting Home Bases (shielded)
  tiles['0'] = { owner: 'rna', shield: true };
  tiles['5'] = { owner: 'dna', shield: true };
  tiles['30'] = { owner: 'retro', shield: true };
  tiles['35'] = { owner: 'capsid', shield: true };
  return tiles;
}

export default function FactionWarPage() {
  const { appUser, user } = useAuth();
  const myUid = appUser?.uid || user?.uid || '';
  const initialName = appUser?.fullname || appUser?.displayName || user?.displayName || 'นิสิต';
  const [playerName, setPlayerName] = useState(initialName);

  useEffect(() => {
    if (appUser?.fullname) setPlayerName(appUser.fullname);
    else if (appUser?.displayName) setPlayerName(appUser.displayName);
    else if (user?.displayName) setPlayerName(user.displayName);
  }, [appUser, user]);

  const effectiveName = playerName.trim() || initialName;

  // Zero-Read Daily EXP Cap (from AuthContext)
  const capLimit = DAILY_EXP_CAPS['faction-war'] || 300;
  const todayStr = getTodayDateString();
  const initialEarnedToday = useMemo(() => {
    const rec = (appUser as any)?.dailyGameExp;
    if (rec && rec.date === todayStr) return Number(rec['faction-war']) || 0;
    return 0;
  }, [appUser, todayStr]);
  const [earnedTodayState, setEarnedTodayState] = useState<number | null>(null);
  const earnedToday = earnedTodayState !== null ? earnedTodayState : initialEarnedToday;
  const isCapped = earnedToday >= capLimit;

  // Room & Lobby States
  const [roomCode, setRoomCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [roomData, setRoomData] = useState<FactionWarRoom | null>(null);
  const [isHostMode, setIsHostMode] = useState(false);
  const [durationMin, setDurationMin] = useState<3 | 5 | 7>(5);
  const [chapterFilter, setChapterFilter] = useState<number | 'all'>('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedPin, setCopiedPin] = useState(false);

  // Student Self-Paced Quiz & Batched Action States (0 Firestore writes per question!)
  const [quizDeck, setQuizDeck] = useState<MasterQuestion[]>([]);
  const [quizIdx, setQuizIdx] = useState(0);
  const [pickedChoice, setPickedChoice] = useState<string | null>(null);
  const [bioEnergy, setBioEnergy] = useState(0);
  const [combo, setCombo] = useState(0);
  const [pendingScore, setPendingScore] = useState(0);
  const [localAnswered, setLocalAnswered] = useState(0);
  const [localCorrect, setLocalCorrect] = useState(0);
  const [actionMode, setActionMode] = useState<'none' | 'attack' | 'fortify'>('none');
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  // Timer & Rewards
  const [remainingSec, setRemainingSec] = useState(0);
  const [awardedExp, setAwardedExp] = useState<number | null>(null);
  const rewardSavedRef = useRef(false);
  const autoEndedRef = useRef(false);

  // Available chapters for Host selector
  const availableChapters = useMemo(() => {
    const map = new Map<number, string>();
    ALL_15_CHAPTER_QUESTIONS.forEach((q) => {
      if (q.chapter && !map.has(q.chapter)) {
        map.set(q.chapter, q.chapterTitle || `บทที่ ${q.chapter}`);
      }
    });
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, []);

  // Quota-Conserving 3-Phase Live Tracking (max 3 writes/student)
  const trackingPhase = !roomCode
    ? 'หน้าหลัก'
    : roomData?.status === 'finished'
    ? `จบศึก 4 ตระกูล | ห้อง ${roomCode}`
    : roomData?.status === 'lobby'
    ? `รอเริ่มศึก | ห้อง ${roomCode}`
    : `กำลังชิงพื้นที่ | ห้อง ${roomCode}`;
  useLiveTracking('faction-war', trackingPhase);

  // Real-time Room Sync
  useEffect(() => {
    if (!roomCode) return;
    const unsub = onSnapshot(
      doc(db, 'rooms', roomCode),
      (snap) => {
        if (snap.exists()) {
          setRoomData(snap.data() as FactionWarRoom);
        } else {
          setError('ห้องศึกนี้ถูกปิดหรือไม่มีอยู่จริง');
          setRoomCode('');
          setRoomData(null);
        }
      },
      (err) => {
        console.error('Faction War sync error:', err);
        setError('เกิดข้อผิดพลาดในการเชื่อมต่อห้อง');
      }
    );
    return () => unsub();
  }, [roomCode]);

  // Build Client-Side Quiz Deck when War Starts (0 Firestore Reads!)
  useEffect(() => {
    if (roomData?.status === 'active' && !isHostMode && quizDeck.length === 0) {
      const filtered =
        roomData.chapterFilter === 'all'
          ? ALL_15_CHAPTER_QUESTIONS
          : ALL_15_CHAPTER_QUESTIONS.filter((q) => q.chapter === roomData.chapterFilter);
      const source = filtered.length > 0 ? filtered : ALL_15_CHAPTER_QUESTIONS;
      setQuizDeck(
        shuffle(source).map((q) => ({
          ...q,
          choices: shuffle(q.choices),
        }))
      );
      setQuizIdx(0);
      setPickedChoice(null);
      setBioEnergy(0);
      setCombo(0);
      setPendingScore(0);
      setLocalAnswered(0);
      setLocalCorrect(0);
      setActionMode('none');
    }
  }, [roomData?.status, roomData?.chapterFilter, isHostMode, quizDeck.length]);

  // Synchronized Countdown Timer + Host Auto-Finish
  useEffect(() => {
    if (roomData?.status !== 'active' || !roomData.endsAt) return;
    const endsAt = roomData.endsAt;

    const tick = () => {
      const rem = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setRemainingSec(rem);
      if (rem === 0 && isHostMode && !autoEndedRef.current) {
        autoEndedRef.current = true;
        updateDoc(doc(db, 'rooms', roomCode), { status: 'finished' }).catch(console.error);
      }
    };
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [roomData?.status, roomData?.endsAt, isHostMode, roomCode]);

  // Derived Faction Counts & Territory Standings
  const myPlayer = roomData?.players?.[myUid] || null;
  const myFaction: FactionId = myPlayer?.faction || 'rna';
  const activeEventNow =
    roomData?.activeEvent && roomData.activeEvent.endsAt > Date.now() ? roomData.activeEvent : null;

  const factionStats = useMemo(() => {
    const counts: Record<FactionId, { tiles: number; shields: number; members: number; score: number }> = {
      rna: { tiles: 0, shields: 0, members: 0, score: roomData?.teamScores?.rna || 0 },
      dna: { tiles: 0, shields: 0, members: 0, score: roomData?.teamScores?.dna || 0 },
      retro: { tiles: 0, shields: 0, members: 0, score: roomData?.teamScores?.retro || 0 },
      capsid: { tiles: 0, shields: 0, members: 0, score: roomData?.teamScores?.capsid || 0 },
    };
    if (roomData?.tiles) {
      Object.values(roomData.tiles).forEach((t) => {
        if (t.owner && counts[t.owner]) {
          counts[t.owner].tiles += 1;
          if (t.shield) counts[t.owner].shields += 1;
        }
      });
    }
    if (roomData?.players) {
      Object.values(roomData.players).forEach((p) => {
        if (p.faction && counts[p.faction]) {
          counts[p.faction].members += 1;
        }
      });
    }
    return counts;
  }, [roomData?.tiles, roomData?.players, roomData?.teamScores]);

  const rankedFactions = useMemo(() => {
    return [...FACTION_KEYS].sort((a, b) => {
      if (factionStats[b].tiles !== factionStats[a].tiles) {
        return factionStats[b].tiles - factionStats[a].tiles;
      }
      return factionStats[b].score - factionStats[a].score;
    });
  }, [factionStats]);

  const topPlayers = useMemo(() => {
    if (!roomData?.players) return [];
    return Object.values(roomData.players).sort((a, b) => (b.score || 0) - (a.score || 0));
  }, [roomData?.players]);

  // ── Reward Distribution on Finish (1 single write per student!) ────────────
  useEffect(() => {
    if (isHostMode || roomData?.status !== 'finished' || !myUid || rewardSavedRef.current) return;
    rewardSavedRef.current = true;

    const myTeamRank = rankedFactions.indexOf(myFaction) + 1;
    const myFinalScore = (myPlayer?.score || 0) + pendingScore;
    // Winning faction: 140 EXP, 2nd: 110 EXP, 3rd: 85 EXP, 4th: 60 EXP (+20 MVP bonus if Top 5)
    const isTop5 = topPlayers.slice(0, 5).some((p) => p.uid === myUid);
    let intendedExp =
      myTeamRank === 1 ? 140 : myTeamRank === 2 ? 110 : myTeamRank === 3 ? 85 : 60;
    if (isTop5) intendedExp += 20;

    if (myTeamRank === 1) sfx.victory();
    else sfx.levelUp();

    const saveReward = async () => {
      try {
        const res = await awardDailyCappedExp(
          myUid,
          'faction-war',
          `4-Faction War (${FACTIONS[myFaction].name})`,
          myFinalScore,
          intendedExp
        );
        setAwardedExp(res.awardedExp);
        setEarnedTodayState((prev) => (prev !== null ? prev : initialEarnedToday) + res.awardedExp);
      } catch (err) {
        console.error('Failed to award Faction War EXP:', err);
      }
    };
    saveReward();
  }, [roomData?.status, isHostMode, myUid, myFaction, myPlayer?.score, pendingScore, rankedFactions, topPlayers, initialEarnedToday]);

  // ── Host Actions ───────────────────────────────────────────────────────────
  const handleCreateRoom = async () => {
    if (!myUid || loading) return;
    setLoading(true);
    setError('');
    try {
      sfx.click();
      const code = generateRoomCode();
      const newRoom: FactionWarRoom = {
        id: code,
        gameType: 'faction-war',
        status: 'lobby',
        hostId: myUid,
        durationSec: durationMin * 60,
        chapterFilter,
        startedAt: null,
        endsAt: null,
        tiles: createInitialTiles(),
        teamScores: { rna: 0, dna: 0, retro: 0, capsid: 0 },
        players: {},
        activeEvent: null,
        lastAction: 'ห้องศึก 4 ตระกูลเปิดรับสมัครแล้ว!',
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'rooms', code), newRoom);
      setRoomCode(code);
      setIsHostMode(true);
      autoEndedRef.current = false;
    } catch (err: any) {
      setError(err.message || 'ไม่สามารถสร้างห้องได้');
    } finally {
      setLoading(false);
    }
  };

  const handleStartWar = async () => {
    if (!roomCode || !roomData) return;
    try {
      sfx.countdown();
      const now = Date.now();
      autoEndedRef.current = false;
      await updateDoc(doc(db, 'rooms', roomCode), {
        status: 'active',
        startedAt: now,
        endsAt: now + roomData.durationSec * 1000,
        lastAction: '⚔️ สงครามชิงพื้นที่ 4 ตระกูลเริ่มต้นขึ้นแล้ว!',
      });
    } catch (err) {
      console.error('Failed to start war:', err);
    }
  };

  const handleTriggerEvent = async (eventType: 'double_energy' | 'double_capture' | 'shield_break') => {
    if (!roomCode || !roomData) return;
    try {
      sfx.levelUp();
      if (eventType === 'shield_break') {
        const unshielded: Record<string, any> = {
          lastAction: '💥 อีเวนต์พิเศษ: Shield Break! โล่ป้องกันทุกช่องถูกทำลาย!',
        };
        Object.entries(roomData.tiles || {}).forEach(([k, v]) => {
          if (v.shield) unshielded[`tiles.${k}.shield`] = false;
        });
        await updateDoc(doc(db, 'rooms', roomCode), unshielded);
      } else {
        const label =
          eventType === 'double_energy'
            ? '🔥 Double Energy x2 ⚡ (30 วิ!)'
            : '🧬 Viral Surge: ยึดพื้นที่ +200 แต้มโบนัส (30 วิ!)';
        await updateDoc(doc(db, 'rooms', roomCode), {
          activeEvent: {
            type: eventType,
            label,
            endsAt: Date.now() + 30000,
          },
          lastAction: `📢 อีเวนต์พิเศษ: ${label}`,
        });
      }
    } catch (err) {
      console.error('Failed to trigger event:', err);
    }
  };

  const handleEndWarEarly = async () => {
    if (!roomCode) return;
    autoEndedRef.current = true;
    await updateDoc(doc(db, 'rooms', roomCode), { status: 'finished' }).catch(console.error);
  };

  // ── Student Join (Auto-balanced into smallest faction!) ────────────────────
  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!myUid || code.length !== 6 || loading) return;
    setLoading(true);
    setError('');
    try {
      sfx.click();
      const roomRef = doc(db, 'rooms', code);
      const snap = await getDoc(roomRef);
      if (!snap.exists()) throw new Error('ไม่พบรหัสห้องศึกนี้ กรุณาตรวจสอบอีกครั้ง');

      const data = snap.data() as FactionWarRoom;
      if (data.gameType !== 'faction-war') throw new Error('รหัสนี้ไม่ใช่ห้อง 4-Faction War');
      if (data.status === 'finished') throw new Error('ศึกในห้องนี้จบลงแล้ว');

      // Reconnect if already joined
      if (data.players?.[myUid]) {
        setRoomCode(code);
        setIsHostMode(data.hostId === myUid);
        setLoading(false);
        return;
      }

      // Auto-balance: assign to the faction with fewest members
      const counts: Record<FactionId, number> = { rna: 0, dna: 0, retro: 0, capsid: 0 };
      Object.values(data.players || {}).forEach((p) => {
        if (counts[p.faction] !== undefined) counts[p.faction] += 1;
      });
      const minCount = Math.min(...Object.values(counts));
      const candidates = FACTION_KEYS.filter((k) => counts[k] === minCount);
      const assignedFaction = candidates[Math.floor(Math.random() * candidates.length)];

      const newPlayer: PlayerRecord = {
        uid: myUid,
        name: effectiveName,
        faction: assignedFaction,
        score: 0,
        captures: 0,
      };

      await updateDoc(roomRef, {
        [`players.${myUid}`]: newPlayer,
      });

      setRoomCode(code);
      setIsHostMode(false);
      rewardSavedRef.current = false;
      setAwardedExp(null);
      setQuizDeck([]);
    } catch (err: any) {
      setError(err.message || 'ไม่สามารถเข้าร่วมห้องได้');
    } finally {
      setLoading(false);
    }
  };

  // ── Student Self-Paced Quiz Answer (0 Firestore writes!) ───────────────────
  const currentQ = quizDeck.length > 0 ? quizDeck[quizIdx % quizDeck.length] : null;

  const handlePickAnswer = (choice: string) => {
    if (!currentQ || pickedChoice !== null) return;
    setPickedChoice(choice);
    setLocalAnswered((n) => n + 1);

    const isCorrect = choice === currentQ.answer;
    if (isCorrect) {
      sfx.correct();
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      setLocalCorrect((n) => n + 1);
      const isDoubleEnergy = activeEventNow?.type === 'double_energy';
      const baseEnergy = nextCombo >= 3 ? 50 : 35;
      const gainedEnergy = isDoubleEnergy ? baseEnergy * 2 : baseEnergy;
      const gainedPts = 100 + Math.min(nextCombo, 5) * 20;
      setBioEnergy((e) => Math.min(200, e + gainedEnergy));
      setPendingScore((s) => s + gainedPts);
    } else {
      sfx.wrong();
      setCombo(0);
    }

    setTimeout(() => {
      setPickedChoice(null);
      setQuizIdx((i) => i + 1);
    }, isCorrect ? 550 : 1200);
  };

  // ── Batched Tactical Strike / Fortify (1 atomic updateDoc per 3+ questions!) ──
  const handleTileAction = useCallback(
    async (tileIndex: number) => {
      if (!roomCode || !roomData || busyAction || bioEnergy < 100 || actionMode === 'none') return;
      const tileKey = String(tileIndex);
      const tile = roomData.tiles?.[tileKey] || { owner: null, shield: false };

      if (actionMode === 'attack' && tile.owner === myFaction) {
        setActionBanner('ช่องนี้เป็นของทีมคุณแล้ว! เลือกช่องว่างหรือช่องของทีมอื่นเพื่อบุกยึด');
        return;
      }
      if (actionMode === 'fortify' && (tile.owner !== myFaction || tile.shield)) {
        setActionBanner('เลือกช่องของทีมคุณที่ยังไม่มีโล่ 🛡️ เพื่อเสริมเกราะป้องกัน');
        return;
      }

      setBusyAction(true);
      try {
        const isSurge = activeEventNow?.type === 'double_capture';
        const bonusPts = pendingScore + (isSurge ? 200 : 100);
        const updates: Record<string, any> = {
          [`teamScores.${myFaction}`]: increment(bonusPts),
          [`players.${myUid}.score`]: increment(bonusPts),
        };

        let logMsg = '';
        if (actionMode === 'attack') {
          if (tile.shield && tile.owner && tile.owner !== myFaction) {
            // First hit breaks shield
            updates[`tiles.${tileKey}.shield`] = false;
            logMsg = `${FACTIONS[myFaction].emoji} ${effectiveName} ทำลายโล่ช่อง #${tileIndex + 1} ของ ${FACTIONS[tile.owner].name}!`;
            setActionBanner(`💥 ทำลายโล่ช่อง #${tileIndex + 1} สำเร็จ! (+${bonusPts} แต้ม)`);
          } else {
            updates[`tiles.${tileKey}.owner`] = myFaction;
            updates[`tiles.${tileKey}.shield`] = false;
            updates[`players.${myUid}.captures`] = increment(1);
            logMsg = `${FACTIONS[myFaction].emoji} ${effectiveName} บุกยึดช่อง #${tileIndex + 1} ให้ ${FACTIONS[myFaction].name}!`;
            setActionBanner(`⚔️ ยึดช่อง #${tileIndex + 1} สำเร็จ! (+${bonusPts} แต้มทีม)`);
          }
          sfx.attack();
        } else {
          updates[`tiles.${tileKey}.shield`] = true;
          logMsg = `🛡️ ${effectiveName} เสริมเกราะป้องกันช่อง #${tileIndex + 1} ของ ${FACTIONS[myFaction].name}!`;
          setActionBanner(`🛡️ เสริมเกราะช่อง #${tileIndex + 1} สำเร็จ! (+${bonusPts} แต้มทีม)`);
          sfx.levelUp();
        }

        updates.lastAction = logMsg;
        await updateDoc(doc(db, 'rooms', roomCode), updates);
        setBioEnergy((e) => Math.max(0, e - 100));
        setPendingScore(0);
        setActionMode('none');
        setTimeout(() => setActionBanner(null), 2600);
      } catch (err) {
        console.error('Tile action failed:', err);
        setActionBanner('เกิดข้อผิดพลาดในการส่งคำสั่ง ลองแตะช่องใหม่อีกครั้ง');
      } finally {
        setBusyAction(false);
      }
    },
    [roomCode, roomData, busyAction, bioEnergy, actionMode, myFaction, myUid, pendingScore, activeEventNow, effectiveName]
  );

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // ============================================================================
  // SCREEN 1: JOIN OR CREATE FACTION WAR ROOM
  // ============================================================================
  if (!roomCode || !roomData) {
    return (
      <div className="max-w-5xl mx-auto mt-4 px-4 pb-16 space-y-6">
        <div className="flex items-center justify-between gap-3 bg-slate-900/85 p-3.5 rounded-2xl border border-slate-800 backdrop-blur-md">
          <Link href="/student/play">
            <Button variant="secondary" className="font-bold text-xs sm:text-sm">
              <ArrowLeft className="w-4 h-4 mr-1.5" /> กลับหน้ารวมด่าน
            </Button>
          </Link>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              4-FACTION LIVE WAR • 50–100 คน
            </span>
            <div className="px-3 py-1.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs font-mono flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span className={isCapped ? 'text-emerald-400 font-bold' : 'text-white font-bold'}>
                {earnedToday}/{capLimit} EXP
              </span>
            </div>
          </div>
        </div>

        {error && (
          <div className="p-4 bg-rose-950/80 text-rose-200 border border-rose-500/60 rounded-2xl text-center text-sm font-bold flex items-center justify-center gap-2">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* 4 Factions Preview Banner */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {FACTION_KEYS.map((fid) => {
            const f = FACTIONS[fid];
            return (
              <div
                key={fid}
                className={`p-3 rounded-2xl border ${f.borderClass} ${f.bgClass} backdrop-blur-sm`}
              >
                <div className="flex items-center gap-2 font-black text-sm text-white">
                  <span>{f.emoji}</span>
                  <span className="truncate">{f.name}</span>
                </div>
                <div className={`text-xs font-bold ${f.textClass}`}>{f.nameTh}</div>
                <div className="text-[11px] text-slate-400 font-mono mt-1 truncate">{f.viruses}</div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Student Join */}
          <Card className="p-6 sm:p-8 glass border-emerald-500/40 flex flex-col justify-between space-y-5 shadow-xl">
            <div className="space-y-2 text-center">
              <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center mx-auto">
                <Swords className="w-8 h-8 text-emerald-400" />
              </div>
              <h2 className="text-2xl font-black text-emerald-300 uppercase tracking-wider">
                เข้าร่วมศึก 4 ตระกูล
              </h2>
              <p className="text-slate-400 text-xs sm:text-sm">
                ใส่รหัส PIN 6 หลัก ระบบจะจัดสรรเข้า 1 ใน 4 ตระกูลไวรัสให้สมดุลอัตโนมัติ
              </p>
            </div>

            <form onSubmit={handleJoinRoom} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-400">ชื่อแสดงในสนามรบ</label>
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  maxLength={28}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-white font-bold text-sm focus:border-emerald-400 outline-none"
                />
              </div>
              <input
                type="text"
                placeholder="ENTER 6-CHAR PIN"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                maxLength={6}
                className="w-full bg-slate-950 border-2 border-slate-700 rounded-2xl p-4 text-center font-black tracking-[0.25em] uppercase text-2xl text-emerald-300 focus:border-emerald-400 outline-none"
              />
              <Button
                type="submit"
                disabled={loading || joinCode.trim().length !== 6}
                className="w-full py-4 text-base font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950 uppercase tracking-widest rounded-xl"
              >
                {loading ? 'กำลังเข้าร่วม...' : '⚔️ เข้าสู่สมรภูมิ'}
              </Button>
            </form>
          </Card>

          {/* Teacher Host */}
          <Card className="p-6 sm:p-8 glass border-amber-500/40 flex flex-col justify-between space-y-5 shadow-xl">
            <div className="space-y-2 text-center">
              <div className="w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center mx-auto">
                <Radio className="w-8 h-8 text-amber-400" />
              </div>
              <h2 className="text-2xl font-black text-amber-300 uppercase tracking-wider">
                Teacher War Room
              </h2>
              <p className="text-slate-400 text-xs sm:text-sm">
                เปิดแผนที่ชิงพื้นที่ 36 ช่องขึ้นจอโปรเจกเตอร์ พร้อมปุ่มปล่อย Event สด!
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-400 uppercase block text-center">
                  ระยะเวลาการทำศึก
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {([3, 5, 7] as const).map((min) => (
                    <button
                      key={min}
                      type="button"
                      onClick={() => setDurationMin(min)}
                      className={`py-2.5 rounded-xl text-sm font-black border transition cursor-pointer ${
                        durationMin === min
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {min} นาที
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-400 uppercase block text-center">
                  ขอบเขตบทเรียน (Chapter Filter)
                </label>
                <select
                  value={chapterFilter}
                  onChange={(e) =>
                    setChapterFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-white font-bold focus:border-amber-400 outline-none"
                >
                  <option value="all">ทุกบทเรียน (บทที่ 1–15 • สุ่มรวม 150 ข้อ)</option>
                  {availableChapters.map(([num, title]) => (
                    <option key={num} value={num}>
                      บทที่ {num}: {title}
                    </option>
                  ))}
                </select>
              </div>

              <Button
                onClick={handleCreateRoom}
                disabled={loading}
                className="w-full py-4 text-base font-black bg-amber-500 hover:bg-amber-400 text-slate-950 uppercase tracking-widest rounded-xl"
              >
                {loading ? 'กำลังเปิดห้อง...' : '🚀 เปิดห้องศึก 4 ตระกูล'}
              </Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  // ============================================================================
  // SCREEN 2: LOBBY (4 FACTION ROSTERS)
  // ============================================================================
  if (roomData.status === 'lobby') {
    const totalMembers = Object.keys(roomData.players || {}).length;
    return (
      <div className="max-w-5xl mx-auto mt-6 px-4 pb-16 space-y-6 text-center">
        <Card className="p-6 sm:p-8 glass border-emerald-500/40 space-y-6 shadow-2xl">
          <div>
            <div className="text-xs font-mono font-bold text-emerald-400 uppercase tracking-widest">
              4-FACTION WAR PIN
            </div>
            <div className="inline-flex items-center gap-3 mt-1">
              <div className="text-5xl sm:text-7xl font-black font-mono tracking-[0.2em] text-white text-glow select-all">
                {roomCode}
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(roomCode);
                  setCopiedPin(true);
                  setTimeout(() => setCopiedPin(false), 2000);
                }}
                className="p-3 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-300 cursor-pointer"
                title="คัดลอก PIN"
              >
                {copiedPin ? <Check className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5" />}
              </button>
            </div>
            <div className="mt-2 flex items-center justify-center gap-4 text-sm font-bold text-slate-300">
              <span className="flex items-center gap-1.5 text-emerald-300">
                <Users className="w-4 h-4" /> {totalMembers} คนเข้าร่วมแล้ว
              </span>
              <span className="flex items-center gap-1.5 text-amber-300">
                <Clock className="w-4 h-4" /> {Math.round(roomData.durationSec / 60)} นาที
              </span>
            </div>
          </div>

          {/* 4 Faction Team Columns */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-left">
            {FACTION_KEYS.map((fid) => {
              const f = FACTIONS[fid];
              const members = Object.values(roomData.players || {}).filter((p) => p.faction === fid);
              const isMyTeam = !isHostMode && myFaction === fid;
              return (
                <div
                  key={fid}
                  className={`p-4 rounded-2xl border-2 ${f.borderClass} ${f.bgClass} ${
                    isMyTeam ? 'ring-2 ring-white shadow-lg' : ''
                  } space-y-2`}
                >
                  <div className="flex items-center justify-between">
                    <div className="font-black text-white text-sm flex items-center gap-1.5">
                      <span>{f.emoji}</span>
                      <span>{f.name}</span>
                    </div>
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-slate-950/70 text-white">
                      {members.length} คน
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pt-1">
                    {members.map((m) => (
                      <span
                        key={m.uid}
                        className={`text-xs px-2 py-0.5 rounded-lg font-bold ${
                          m.uid === myUid
                            ? 'bg-white text-slate-950'
                            : 'bg-slate-950/60 text-slate-200'
                        }`}
                      >
                        {m.name} {m.uid === myUid ? '(คุณ)' : ''}
                      </span>
                    ))}
                    {members.length === 0 && (
                      <span className="text-xs text-slate-500 italic">รอสมาชิก...</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {isHostMode ? (
            <Button
              onClick={handleStartWar}
              disabled={totalMembers === 0}
              className="w-full max-w-md mx-auto py-5 text-lg font-black uppercase tracking-widest bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-2xl shadow-[0_0_25px_rgba(16,185,129,0.45)]"
            >
              <Play className="w-5 h-5 mr-2 fill-current" /> เริ่มสงคราม 4 ตระกูล!
            </Button>
          ) : (
            <div className="space-y-2">
              <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border ${FACTIONS[myFaction].borderClass} ${FACTIONS[myFaction].bgClass} text-sm font-black text-white`}>
                <span>{FACTIONS[myFaction].emoji}</span>
                <span>คุณอยู่สังกัด: {FACTIONS[myFaction].name} ({FACTIONS[myFaction].nameTh})</span>
              </div>
              <div className="text-cyan-300 font-bold animate-pulse text-sm">
                ⏳ รออาจารย์กดเริ่มสงคราม...
              </div>
            </div>
          )}
        </Card>
      </div>
    );
  }

  // ============================================================================
  // SCREEN 3: ACTIVE WAR (HOST PROJECTOR VIEW vs STUDENT TACTICAL VIEW)
  // ============================================================================
  if (roomData.status === 'active') {
    // ── 3A. HOST PROJECTOR VIEW ──────────────────────────────────────────────
    if (isHostMode) {
      return (
        <div className="max-w-7xl mx-auto px-4 pt-3 pb-16 space-y-4">
          {/* Projector Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/95 p-4 rounded-2xl border border-slate-800 shadow-xl">
            <div className="flex items-center gap-3">
              <span className="px-3 py-1 rounded-xl bg-emerald-500/20 border border-emerald-500/40 font-mono font-black text-emerald-300 text-sm">
                PIN: {roomCode}
              </span>
              <h1 className="text-lg sm:text-xl font-black text-white">
                4-FACTION BIO-CONQUEST
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <div
                className={`px-4 py-2 rounded-xl border font-mono text-2xl font-black flex items-center gap-2 ${
                  remainingSec <= 30
                    ? 'bg-rose-500/20 border-rose-500 text-rose-300 animate-pulse'
                    : 'bg-slate-950 border-slate-700 text-amber-300'
                }`}
              >
                <Clock className="w-5 h-5" />
                <span>{formatTime(remainingSec)}</span>
              </div>
              <Button
                variant="outline"
                onClick={handleEndWarEarly}
                className="border-rose-500/50 text-rose-300 hover:bg-rose-500/20 font-bold"
              >
                <Flag className="w-4 h-4 mr-1.5" /> จบศึกทันที
              </Button>
            </div>
          </div>

          {/* Live Event & Action Ticker */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-slate-900/90 border border-slate-800 text-xs sm:text-sm">
            <div className="font-bold text-amber-300 truncate">
              {activeEventNow ? `🚨 ${activeEventNow.label}` : roomData.lastAction || 'สงครามกำลังดำเนินอยู่!'}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => handleTriggerEvent('double_energy')}
                className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-xs font-bold cursor-pointer flex items-center gap-1"
              >
                <Zap className="w-3.5 h-3.5" /> x2 Energy (30s)
              </button>
              <button
                onClick={() => handleTriggerEvent('double_capture')}
                className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 text-xs font-bold cursor-pointer flex items-center gap-1"
              >
                <Flame className="w-3.5 h-3.5" /> Viral Surge (+200)
              </button>
              <button
                onClick={() => handleTriggerEvent('shield_break')}
                className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 text-xs font-bold cursor-pointer flex items-center gap-1"
              >
                <ShieldOff className="w-3.5 h-3.5" /> Shield Break!
              </button>
            </div>
          </div>

          {/* Main Projector Split: 6x6 Territory Map + 4-Faction Tug-of-War & MVPs */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* 6x6 Battlefield Grid */}
            <Card className="lg:col-span-7 p-4 sm:p-5 glass border-slate-800 bg-slate-950/90">
              <div className="grid grid-cols-6 gap-2 sm:gap-2.5 aspect-square max-w-[540px] mx-auto">
                {Array.from({ length: GRID_SIZE }).map((_, idx) => {
                  const t = roomData.tiles?.[String(idx)] || { owner: null, shield: false };
                  const f = t.owner ? FACTIONS[t.owner] : null;
                  return (
                    <motion.div
                      key={idx}
                      layout
                      className={`rounded-xl border-2 flex flex-col items-center justify-center relative transition-colors duration-300 ${
                        f ? f.tileClass : 'bg-slate-900/90 border-slate-800 text-slate-600'
                      }`}
                    >
                      <span className="text-[10px] font-mono font-bold opacity-75">#{idx + 1}</span>
                      {f && <span className="text-lg sm:text-xl leading-none">{f.emoji}</span>}
                      {t.shield && (
                        <Shield className="w-3.5 h-3.5 text-white absolute top-1 right-1 drop-shadow" />
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </Card>

            {/* Live Standings & Top 5 MVPs */}
            <div className="lg:col-span-5 space-y-4">
              <Card className="p-5 glass border-slate-800 space-y-3.5">
                <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <Crown className="w-4 h-4 text-amber-400" />
                  <span>อันดับพื้นที่ยึดครอง (36 ช่อง)</span>
                </h2>
                {rankedFactions.map((fid, rank) => {
                  const f = FACTIONS[fid];
                  const st = factionStats[fid];
                  const pct = Math.round((st.tiles / GRID_SIZE) * 100);
                  return (
                    <div key={fid} className="space-y-1">
                      <div className="flex items-center justify-between text-xs sm:text-sm font-bold">
                        <span className="text-white flex items-center gap-1.5">
                          <span className="font-mono text-slate-400">#{rank + 1}</span>
                          <span>{f.emoji}</span>
                          <span>{f.name}</span>
                        </span>
                        <span className="font-mono text-slate-200">
                          <strong className={f.textClass}>{st.tiles} ช่อง</strong> ({pct}%) • {st.score} pts
                        </span>
                      </div>
                      <div className="w-full h-3 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${f.barClass}`}
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </Card>

              <Card className="p-5 glass border-slate-800 space-y-2.5">
                <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-yellow-400" />
                  <span>Top 5 MVP ประจำศึก</span>
                </h2>
                {topPlayers.slice(0, 5).map((p, i) => {
                  const f = FACTIONS[p.faction];
                  return (
                    <div
                      key={p.uid}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 text-xs sm:text-sm"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-black text-amber-400 w-5">#{i + 1}</span>
                        <span>{f.emoji}</span>
                        <span className="font-bold text-white truncate">{p.name}</span>
                      </div>
                      <span className="font-mono font-bold text-emerald-300 shrink-0">
                        {p.score} pts ({p.captures} ยึด)
                      </span>
                    </div>
                  );
                })}
                {topPlayers.length === 0 && (
                  <div className="text-xs text-slate-500 text-center py-3">ยังไม่มีคะแนน...</div>
                )}
              </Card>
            </div>
          </div>
        </div>
      );
    }

    // ── 3B. STUDENT MOBILE/DESKTOP TACTICAL VIEW ─────────────────────────────
    const fMeta = FACTIONS[myFaction];
    const canAct = bioEnergy >= 100;

    return (
      <div className="max-w-3xl mx-auto px-3 pt-2 pb-20 space-y-3.5">
        {/* Student Compact HUD */}
        <div className={`p-3 rounded-2xl border-2 ${fMeta.borderClass} bg-slate-900/95 flex flex-wrap items-center justify-between gap-2 shadow-lg`}>
          <div className="flex items-center gap-2">
            <span className="text-lg">{fMeta.emoji}</span>
            <div>
              <div className="text-xs font-black text-white leading-tight">{fMeta.name}</div>
              <div className="text-[11px] font-mono text-slate-400">
                ครอง {factionStats[myFaction].tiles}/36 ช่อง • แต้มคุณ {(myPlayer?.score || 0) + pendingScore}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono font-black text-amber-300 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5" />
              <span>{bioEnergy}/100</span>
            </div>
            <div
              className={`px-2.5 py-1 rounded-xl border text-xs font-mono font-black flex items-center gap-1 ${
                remainingSec <= 30
                  ? 'bg-rose-500/20 border-rose-500 text-rose-300 animate-pulse'
                  : 'bg-slate-950 border-slate-800 text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{formatTime(remainingSec)}</span>
            </div>
          </div>
        </div>

        {/* Active Event / Action Feedback Banner */}
        {(activeEventNow || actionBanner) && (
          <div className="px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs font-bold text-center">
            {actionBanner || `🚨 อีเวนต์พิเศษ: ${activeEventNow?.label}`}
          </div>
        )}

        {/* Tactical Command Bar (Unlocks at 100 Bio-Energy!) */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={!canAct || busyAction}
            onClick={() => {
              sfx.click();
              setActionMode(actionMode === 'attack' ? 'none' : 'attack');
            }}
            className={`p-3 rounded-2xl border-2 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 transition ${
              actionMode === 'attack'
                ? 'bg-rose-500 text-white border-rose-300 shadow-[0_0_20px_rgba(244,63,94,0.5)] cursor-pointer'
                : canAct
                ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border-rose-500/60 animate-pulse cursor-pointer'
                : 'bg-slate-900/70 text-slate-500 border-slate-800 cursor-not-allowed'
            }`}
          >
            <Swords className="w-4 h-4 shrink-0" />
            <span>{actionMode === 'attack' ? 'เลือกช่องบุกยึดด้านล่าง!' : '⚔️ บุกยึดพื้นที่ (100⚡)'}</span>
          </button>

          <button
            type="button"
            disabled={!canAct || busyAction}
            onClick={() => {
              sfx.click();
              setActionMode(actionMode === 'fortify' ? 'none' : 'fortify');
            }}
            className={`p-3 rounded-2xl border-2 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 transition ${
              actionMode === 'fortify'
                ? 'bg-cyan-500 text-slate-950 border-cyan-200 shadow-[0_0_20px_rgba(6,182,212,0.5)] cursor-pointer'
                : canAct
                ? 'bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border-cyan-500/60 cursor-pointer'
                : 'bg-slate-900/70 text-slate-500 border-slate-800 cursor-not-allowed'
            }`}
          >
            <Shield className="w-4 h-4 shrink-0" />
            <span>{actionMode === 'fortify' ? 'เลือกช่องทีมเราเสริมโล่!' : '🛡️ เสริมเกราะทีม (100⚡)'}</span>
          </button>
        </div>

        {/* Interactive 6x6 Map Picker (Shown when player activates Attack or Fortify!) */}
        <AnimatePresence>
          {actionMode !== 'none' && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="p-3.5 rounded-2xl bg-slate-950/95 border-2 border-amber-400/70 shadow-2xl space-y-2.5"
            >
              <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                <span>
                  {actionMode === 'attack'
                    ? '🎯 แตะช่องว่างหรือช่องศัตรูเพื่อบุกยึด (100⚡)'
                    : '🛡️ แตะช่องของทีมคุณเพื่อติดโล่ป้องกัน (100⚡)'}
                </span>
                <button
                  type="button"
                  onClick={() => setActionMode('none')}
                  className="text-slate-400 hover:text-white px-2 py-0.5 rounded bg-slate-800 cursor-pointer"
                >
                  ยกเลิก
                </button>
              </div>
              <div className="grid grid-cols-6 gap-1.5 max-w-[360px] mx-auto">
                {Array.from({ length: GRID_SIZE }).map((_, idx) => {
                  const t = roomData.tiles?.[String(idx)] || { owner: null, shield: false };
                  const f = t.owner ? FACTIONS[t.owner] : null;
                  const validTarget =
                    actionMode === 'attack'
                      ? t.owner !== myFaction
                      : t.owner === myFaction && !t.shield;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={!validTarget || busyAction}
                      onClick={() => handleTileAction(idx)}
                      className={`aspect-square rounded-lg border text-xs font-mono font-bold flex flex-col items-center justify-center relative transition ${
                        f ? f.tileClass : 'bg-slate-900 border-slate-700 text-slate-400'
                      } ${
                        validTarget
                          ? 'hover:scale-105 ring-2 ring-amber-300/80 cursor-pointer'
                          : 'opacity-35 cursor-not-allowed'
                      }`}
                    >
                      <span className="text-[9px]">{idx + 1}</span>
                      {f && <span className="text-xs leading-none">{f.emoji}</span>}
                      {t.shield && <Shield className="w-2.5 h-2.5 text-white absolute top-0.5 right-0.5" />}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Self-Paced Virology Quiz Card (0 Firestore writes!) */}
        {currentQ && (
          <Card className="p-4 sm:p-6 glass border-slate-800 bg-slate-900/95 space-y-4">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-slate-400">
                ตอบถูก {localCorrect}/{localAnswered} ข้อ
              </span>
              {combo >= 2 && (
                <span className="px-2 py-0.5 rounded-full bg-orange-500/20 border border-orange-500/40 text-orange-300 font-bold">
                  🔥 {combo}x COMBO (+{combo >= 3 ? 50 : 35}⚡)
                </span>
              )}
            </div>

            <div className="text-sm sm:text-base font-bold text-white leading-relaxed">
              {currentQ.q}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {currentQ.choices.map((ch, idx) => {
                const isPicked = pickedChoice === ch;
                const isRight = ch === currentQ.answer;
                let cls =
                  'bg-slate-950/90 border-slate-800 hover:border-emerald-400 text-slate-200 cursor-pointer';
                if (pickedChoice !== null) {
                  if (isRight) cls = 'bg-emerald-500/25 border-emerald-400 text-emerald-100 font-bold';
                  else if (isPicked) cls = 'bg-rose-500/25 border-rose-500 text-rose-100';
                  else cls = 'bg-slate-950/40 border-slate-800/60 text-slate-500 opacity-50';
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={pickedChoice !== null}
                    onClick={() => handlePickAnswer(ch)}
                    className={`p-3 rounded-xl border text-left text-xs sm:text-sm font-semibold transition flex items-center justify-between gap-2 ${cls}`}
                  >
                    <span>
                      <strong className="font-mono text-slate-400 mr-1.5">
                        {String.fromCharCode(65 + idx)}.
                      </strong>
                      {ch}
                    </span>
                    {pickedChoice !== null && isRight && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                    {pickedChoice !== null && isPicked && !isRight && (
                      <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </Card>
        )}
      </div>
    );
  }

  // ============================================================================
  // SCREEN 4: FINAL RESULTS PODIUM
  // ============================================================================
  const winningFactionId = rankedFactions[0];
  const winnerMeta = FACTIONS[winningFactionId];
  const myTeamRank = rankedFactions.indexOf(myFaction) + 1;

  return (
    <div className="max-w-4xl mx-auto mt-6 px-4 pb-20 space-y-6 text-center">
      <Card className={`p-6 sm:p-8 glass border-2 ${winnerMeta.borderClass} space-y-6 shadow-2xl`}>
        <div className="space-y-2">
          <div className="text-5xl animate-bounce">{winnerMeta.emoji}</div>
          <div className="text-xs font-mono font-bold text-amber-400 uppercase tracking-widest">
            4-FACTION WAR CHAMPION
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-white uppercase tracking-wider">
            {winnerMeta.name} ชนะเลิศ!
          </h1>
          <p className="text-slate-300 text-sm">
            ครองพื้นที่สูงสุด {factionStats[winningFactionId].tiles}/36 ช่อง ({factionStats[winningFactionId].score} คะแนนรวม)
          </p>
        </div>

        {/* Final 4 Faction Standings */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
          {rankedFactions.map((fid, idx) => {
            const f = FACTIONS[fid];
            const st = factionStats[fid];
            return (
              <div
                key={fid}
                className={`p-4 rounded-2xl border ${f.borderClass} ${f.bgClass} ${
                  !isHostMode && fid === myFaction ? 'ring-2 ring-white' : ''
                }`}
              >
                <div className="text-xs font-mono font-bold text-slate-300">อันดับ #{idx + 1}</div>
                <div className="font-black text-white text-base mt-0.5">
                  {f.emoji} {f.name}
                </div>
                <div className="text-sm font-mono font-bold text-amber-300 mt-1">
                  {st.tiles} ช่อง
                </div>
                <div className="text-xs font-mono text-slate-300">{st.score} pts</div>
              </div>
            );
          })}
        </div>

        {/* Top 5 Overall MVPs */}
        <div className="max-w-lg mx-auto text-left space-y-2">
          <div className="text-xs font-mono font-bold text-slate-400 uppercase text-center">
            🏆 Top 5 MVPs ประจำศึก
          </div>
          {topPlayers.slice(0, 5).map((p, i) => (
            <div
              key={p.uid}
              className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-slate-900/90 border border-slate-800 text-xs sm:text-sm"
            >
              <span className="font-bold text-white">
                <span className="font-mono text-amber-400 mr-2">#{i + 1}</span>
                {FACTIONS[p.faction].emoji} {p.name}
                {p.uid === myUid && <span className="text-emerald-400 ml-1.5">(คุณ)</span>}
              </span>
              <span className="font-mono font-bold text-emerald-300">
                {p.score} pts • {p.captures} ยึด
              </span>
            </div>
          ))}
        </div>

        {/* Student Personal Reward & Empire Biomass */}
        {!isHostMode && (
          <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-700 max-w-md mx-auto space-y-2">
            <div className="text-xs text-slate-400">
              สังกัดของคุณ: <strong className="text-white">{FACTIONS[myFaction].emoji} {FACTIONS[myFaction].name}</strong> (อันดับ #{myTeamRank})
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <div className="text-sm font-black text-amber-300 bg-amber-950/60 border border-amber-500/40 px-4 py-1.5 rounded-xl">
                🎉 {awardedExp !== null ? (awardedExp > 0 ? `+${awardedExp} EXP` : 'โหมดฝึกฝน (+0 EXP)') : 'กำลังบันทึก EXP...'}
              </div>
              {awardedExp !== null && awardedExp > 0 && (
                <div className="text-sm font-black text-emerald-300 bg-emerald-950/60 border border-emerald-500/40 px-4 py-1.5 rounded-xl">
                  🧬 +{Math.round(awardedExp * 0.8)} Empire Biomass
                </div>
              )}
            </div>
            <div className="text-xs font-mono text-slate-400">
              โควตา 4-Faction War วันนี้: <span className="text-emerald-400 font-bold">{earnedToday}</span>/{capLimit} EXP
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Button
            onClick={() => {
              setRoomCode('');
              setRoomData(null);
              setIsHostMode(false);
              setQuizDeck([]);
              setAwardedExp(null);
              rewardSavedRef.current = false;
              autoEndedRef.current = false;
            }}
            className="w-full sm:w-auto px-8 py-4 font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950 uppercase tracking-wider rounded-xl"
          >
            เล่นศึกใหม่
          </Button>
          <Link href="/student/play" className="w-full sm:w-auto">
            <Button variant="secondary" className="w-full px-8 py-4 font-bold uppercase tracking-wider rounded-xl">
              กลับหน้ารวมด่าน
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
