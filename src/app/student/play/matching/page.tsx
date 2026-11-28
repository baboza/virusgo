"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  GitMerge,
  Trophy,
  RotateCcw,
  Clock,
  Flame,
  CheckCircle2,
  BookOpen,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { sfx } from '@/utils/sound';
import { useAuth } from '@/contexts/AuthContext';
import { useLiveTracking } from '@/hooks/useLiveTracking';
import { awardDailyCappedExp, getDailyExpInfo, DailyExpInfo } from '@/lib/dailyExpCap';
import { SVGVirus, familyToVirusType } from '@/components/ui/SVGVirus';
import { ALL_15_MATCHING_PAIRS, MatchingPair } from '@/data/veterinaryVirologyContent';

interface CardItem {
  id: string;
  matchId: string;
  text: string;
  chapter: number;
}

function fisherYatesShuffle<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildRound(pairCount: number) {
  const picked: MatchingPair[] = fisherYatesShuffle(ALL_15_MATCHING_PAIRS).slice(
    0,
    Math.min(pairCount, ALL_15_MATCHING_PAIRS.length)
  );
  const vList: CardItem[] = picked.map((p, idx) => ({
    id: `v_${p.id}_${idx}`,
    matchId: p.id,
    text: p.virus,
    chapter: p.chapter,
  }));
  const dList: CardItem[] = picked.map((p, idx) => ({
    id: `d_${p.id}_${idx}`,
    matchId: p.id,
    text: p.feature,
    chapter: p.chapter,
  }));
  return {
    pairs: picked,
    viruses: fisherYatesShuffle(vList),
    descriptions: fisherYatesShuffle(dList),
  };
}

export default function MatchingGame() {
  const { appUser } = useAuth();

  const [pairCount, setPairCount] = useState<number>(6);
  const [activePairs, setActivePairs] = useState<MatchingPair[]>(() => ALL_15_MATCHING_PAIRS.slice(0, 6));
  const [viruses, setViruses] = useState<CardItem[]>([]);
  const [descriptions, setDescriptions] = useState<CardItem[]>([]);

  const [selectedVirus, setSelectedVirus] = useState<string | null>(null);
  const [selectedDesc, setSelectedDesc] = useState<string | null>(null);
  const [mismatchPair, setMismatchPair] = useState<{ vId: string; dId: string } | null>(null);
  const [matches, setMatches] = useState<string[]>([]);

  const [score, setScore] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [gameOver, setGameOver] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [dailyInfo, setDailyInfo] = useState<DailyExpInfo | null>(null);
  const [awardedExp, setAwardedExp] = useState<number | null>(null);
  const [awardedBiomass, setAwardedBiomass] = useState<number>(0);

  const hasAwardedRef = useRef(false);

  const startNewRound = useCallback((count: number) => {
    const round = buildRound(count);
    setActivePairs(round.pairs);
    setViruses(round.viruses);
    setDescriptions(round.descriptions);
    setSelectedVirus(null);
    setSelectedDesc(null);
    setMismatchPair(null);
    setMatches([]);
    setScore(0);
    setMistakes(0);
    setStreak(0);
    setMaxStreak(0);
    setElapsedSeconds(0);
    setGameOver(false);
    setAwardedExp(null);
    setAwardedBiomass(0);
    hasAwardedRef.current = false;
  }, []);

  // Hydration-safe initial shuffle on client mount (0 Firestore reads)
  useEffect(() => {
    startNewRound(6);
  }, [startNewRound]);

  // Elapsed timer
  useEffect(() => {
    if (gameOver || viruses.length === 0) return;
    const t = setInterval(() => setElapsedSeconds(prev => prev + 1), 1000);
    return () => clearInterval(t);
  }, [gameOver, viruses.length]);

  useLiveTracking(
    'matching',
    gameOver
      ? `จับคู่สำเร็จ! | คะแนน: ${score}`
      : `จับคู่ได้: ${matches.length}/${activePairs.length} | คะแนน: ${score}`
  );

  // Fetch daily cap once on mount (1 Read)
  useEffect(() => {
    if (appUser) {
      getDailyExpInfo(appUser.uid, 'matching').then(setDailyInfo);
    }
  }, [appUser]);

  const handleGameOver = useCallback(
    async (finalScore: number) => {
      setTimeout(() => setGameOver(true), 600);
      if (!appUser || hasAwardedRef.current) return;
      hasAwardedRef.current = true;
      setIsSaving(true);
      try {
        const intendedExp = Math.max(60, finalScore);
        const res = await awardDailyCappedExp(appUser.uid, 'matching', 'Virus Matching', finalScore, intendedExp);
        setAwardedExp(res.awardedExp);
        setAwardedBiomass(res.awardedExp > 0 ? Math.max(5, Math.round(res.awardedExp * 0.8)) : 0);
        setDailyInfo(prev =>
          prev
            ? {
                ...prev,
                earnedToday: prev.earnedToday + res.awardedExp,
                remainingToday: res.remainingCap,
                isCapped: res.isCapped,
              }
            : null
        );
      } catch (e) {
        console.error('Failed to save matching EXP:', e);
      } finally {
        setIsSaving(false);
      }
    },
    [appUser]
  );

  // Check match when both sides are selected
  useEffect(() => {
    if (!selectedVirus || !selectedDesc || mismatchPair) return;

    const v = viruses.find(item => item.id === selectedVirus);
    const d = descriptions.find(item => item.id === selectedDesc);
    if (!v || !d) return;

    if (v.matchId === d.matchId) {
      sfx.correct();
      const nextMatches = [...matches, v.matchId];
      const nextScore = score + 10;
      setMatches(nextMatches);
      setScore(nextScore);
      setStreak(prev => {
        const next = prev + 1;
        setMaxStreak(m => Math.max(m, next));
        return next;
      });
      setSelectedVirus(null);
      setSelectedDesc(null);

      if (nextMatches.length === viruses.length) {
        handleGameOver(nextScore);
      }
    } else {
      sfx.wrong();
      setMistakes(prev => prev + 1);
      setStreak(0);
      setMismatchPair({ vId: selectedVirus, dId: selectedDesc });
      setTimeout(() => {
        setMismatchPair(null);
        setSelectedVirus(null);
        setSelectedDesc(null);
      }, 550);
    }
  }, [selectedVirus, selectedDesc, mismatchPair, viruses, descriptions, matches, score, handleGameOver]);

  const handleSelect = (id: string, type: 'virus' | 'desc') => {
    if (mismatchPair) return; // Lock input during red shake feedback
    sfx.click();
    if (type === 'virus') {
      setSelectedVirus(prev => (prev === id ? null : id));
    } else {
      setSelectedDesc(prev => (prev === id ? null : id));
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const totalAttempts = matches.length + mistakes;
  const accuracy = totalAttempts > 0 ? Math.round((matches.length / totalAttempts) * 100) : 100;

  if (gameOver) {
    return (
      <div className="max-w-3xl mx-auto space-y-6 py-10 px-3 pb-24">
        <div className="text-center space-y-4">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="w-24 h-24 mx-auto bg-secondary/20 text-secondary border-2 border-secondary rounded-3xl flex items-center justify-center shadow-[0_0_30px_rgba(16,185,129,0.3)]"
          >
            <Trophy className="w-12 h-12" />
          </motion.div>
          <h1 className="text-3xl sm:text-4xl font-black text-white text-glow uppercase">
            เชื่อมต่อข้อมูลสำเร็จ!
          </h1>
        </div>

        {/* Summary Telemetry */}
        <div className="bg-slate-900/85 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-xl">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="text-[11px] font-mono text-slate-400">เวลาที่ใช้</div>
              <div className="text-2xl font-black text-cyan-300 font-mono mt-1">{formatTime(elapsedSeconds)}</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="text-[11px] font-mono text-slate-400">ความแม่นยำ</div>
              <div className="text-2xl font-black text-emerald-400 font-mono mt-1">{accuracy}%</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="text-[11px] font-mono text-slate-400">Max Combo</div>
              <div className="text-2xl font-black text-orange-400 font-mono mt-1 flex items-center justify-center gap-1">
                <Flame className="w-5 h-5" /> {maxStreak}
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="text-[11px] font-mono text-slate-400">จำนวนคู่</div>
              <div className="text-2xl font-black text-amber-300 font-mono mt-1">{activePairs.length} คู่</div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 text-center">
            {isSaving ? (
              <div className="text-xs font-mono text-cyan-300 animate-pulse">กำลังบันทึกผลคะแนน...</div>
            ) : awardedExp !== null && awardedExp > 0 ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-center gap-3 font-mono">
                  <span className="px-4 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black text-base">
                    +{awardedExp} EXP
                  </span>
                  {awardedBiomass > 0 && (
                    <span className="px-4 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 font-black text-base">
                      🧬 +{awardedBiomass} Empire Biomass
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 font-mono">
                  โควตา EXP วันนี้: {dailyInfo?.earnedToday || awardedExp} / {dailyInfo?.cap || 120} EXP
                </p>
              </div>
            ) : (
              <div className="space-y-1 text-xs text-slate-300">
                <span className="inline-block px-3 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold">
                  🎮 โหมดฝึกฝน (Practice Mode)
                </span>
                <p className="text-slate-400">
                  คุณได้รับ EXP โหมดจับคู่ครบโควตาประจำวันแล้ว (120/120 EXP) แต่ยังฝึกทบทวนได้ไม่จำกัด!
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Study Cheat-Sheet of Matched Pairs */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 space-y-3">
          <div className="text-xs font-mono font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-2 border-b border-slate-800 pb-2">
            <BookOpen className="w-4 h-4" />
            <span>ตารางทบทวนคู่ไวรัส–คุณสมบัติรอบนี้ (Study Cheat-Sheet)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {activePairs.map((p, idx) => (
              <div
                key={`${p.id}_${idx}`}
                className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 flex items-start gap-2.5 text-xs"
              >
                <div className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 p-1 shrink-0">
                  <SVGVirus type={familyToVirusType(p.virus)} className="w-full h-full text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <div className="font-black text-emerald-300">{p.virus}</div>
                  <div className="text-slate-300 mt-0.5 leading-snug">{p.feature}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row justify-center gap-3 max-w-md mx-auto">
          <Button
            onClick={() => {
              sfx.click();
              startNewRound(pairCount);
            }}
            size="lg"
            className="font-bold flex-1 uppercase tracking-wider bg-secondary text-black hover:bg-secondary/80 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 mr-2" /> เล่นรอบใหม่ (สุ่มชุดใหม่)
          </Button>
          <Link href="/student/play" className="flex-1">
            <Button variant="outline" size="lg" className="font-bold w-full uppercase tracking-wider text-white border-slate-700 hover:bg-slate-800">
              กลับสู่ฐาน
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-28 pt-4 px-2">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-3">
          <Link href="/student/play" onClick={() => sfx.click()}>
            <Button variant="ghost" size="icon" className="rounded-full hover:bg-white/10">
              <ArrowLeft className="w-5 h-5 text-white" />
            </Button>
          </Link>
          <div>
            <div className="font-black text-secondary text-glow flex items-center gap-2 uppercase tracking-widest text-sm sm:text-base">
              <GitMerge className="w-5 h-5 animate-pulse" /> Matching Algorithm
            </div>
            <p className="text-xs text-slate-400 font-mono">
              จับคู่ชื่อไวรัสและคุณสมบัติจำเพาะให้ถูกต้อง ({matches.length}/{activePairs.length} คู่)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {streak >= 2 && (
            <span className="px-2.5 py-1 rounded-xl bg-orange-500/15 border border-orange-500/40 text-orange-300 text-xs font-mono font-black flex items-center gap-1 animate-pulse">
              <Flame className="w-3.5 h-3.5" /> {streak}x
            </span>
          )}
          <span className="px-3 py-1 rounded-xl bg-slate-900 border border-slate-800 text-cyan-300 text-xs font-mono font-bold flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> {formatTime(elapsedSeconds)}
          </span>
          {dailyInfo && (
            <span className="text-xs font-mono px-3 py-1 rounded-xl bg-slate-900 border border-slate-700 text-slate-300">
              {dailyInfo.isCapped ? 'โหมดฝึกซ้อม' : `โควตา: ${dailyInfo.earnedToday}/${dailyInfo.cap} EXP`}
            </span>
          )}
        </div>
      </div>

      {/* Pair Count Selector (visible before first match) */}
      {matches.length === 0 && mistakes === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/70 border border-slate-800 rounded-2xl p-3 text-xs font-mono">
          <span className="text-slate-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            เลือกระดับความท้าทาย (สุ่มจากคลัง 15 บท):
          </span>
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
            {[6, 8, 10].map(cnt => (
              <button
                key={cnt}
                type="button"
                onClick={() => {
                  sfx.click();
                  setPairCount(cnt);
                  startNewRound(cnt);
                }}
                className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                  pairCount === cnt ? 'bg-secondary text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {cnt} คู่
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Matching Board */}
      <div className="grid grid-cols-2 gap-3 md:gap-6 relative">
        {/* Left Column: Viruses */}
        <div className="space-y-3">
          <h3 className="text-center text-slate-400 font-black uppercase tracking-widest text-xs font-mono pb-1">
            Virus List ({viruses.length - matches.length} เหลือ)
          </h3>
          {viruses.map((v) => {
            const isMatched = matches.includes(v.matchId);
            const isSelected = selectedVirus === v.id;
            const isWrong = mismatchPair?.vId === v.id;

            return (
              <motion.div
                key={v.id}
                layout
                animate={
                  isWrong
                    ? { x: [-6, 6, -6, 6, 0] }
                    : { opacity: isMatched ? 0.25 : 1, x: 0 }
                }
                transition={{ duration: isWrong ? 0.35 : 0.2 }}
                className={isMatched ? 'pointer-events-none' : ''}
              >
                <div
                  onClick={() => !isMatched && handleSelect(v.id, 'virus')}
                  className={`p-3.5 md:p-5 rounded-2xl cursor-pointer transition-all duration-200 font-black text-xs sm:text-sm md:text-base flex items-center gap-3 border-2 shadow-lg ${
                    isWrong
                      ? 'bg-rose-950/60 border-rose-500 text-rose-200 shadow-[0_0_18px_rgba(244,63,94,0.45)]'
                      : isMatched
                        ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-300 grayscale'
                        : isSelected
                          ? 'glass-neon scale-[1.02] border-secondary text-white'
                          : 'glass border-slate-700 text-slate-200 hover:border-secondary/50'
                  }`}
                >
                  <div className="w-8 h-8 rounded-xl bg-slate-950/80 border border-slate-800 p-1 shrink-0 hidden sm:flex items-center justify-center">
                    <SVGVirus type={familyToVirusType(v.text)} className="w-full h-full text-secondary" />
                  </div>
                  <span className="flex-1 text-center sm:text-left leading-snug">{v.text}</span>
                  {isMatched && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Right Column: Characteristics */}
        <div className="space-y-3">
          <h3 className="text-center text-slate-400 font-black uppercase tracking-widest text-xs font-mono pb-1">
            Characteristics
          </h3>
          {descriptions.map((d) => {
            const isMatched = matches.includes(d.matchId);
            const isSelected = selectedDesc === d.id;
            const isWrong = mismatchPair?.dId === d.id;

            return (
              <motion.div
                key={d.id}
                layout
                animate={
                  isWrong
                    ? { x: [-6, 6, -6, 6, 0] }
                    : { opacity: isMatched ? 0.25 : 1, x: 0 }
                }
                transition={{ duration: isWrong ? 0.35 : 0.2 }}
                className={isMatched ? 'pointer-events-none' : ''}
              >
                <div
                  onClick={() => !isMatched && handleSelect(d.id, 'desc')}
                  className={`p-3.5 md:p-5 rounded-2xl cursor-pointer transition-all duration-200 font-bold text-xs md:text-sm flex items-center justify-center text-center border-2 shadow-lg min-h-[64px] ${
                    isWrong
                      ? 'bg-rose-950/60 border-rose-500 text-rose-200 shadow-[0_0_18px_rgba(244,63,94,0.45)]'
                      : isMatched
                        ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-300 grayscale'
                        : isSelected
                          ? 'glass-neon scale-[1.02] border-primary text-white'
                          : 'glass border-slate-700 text-slate-300 hover:border-primary/50'
                  }`}
                >
                  <span className="leading-snug">{d.text}</span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
