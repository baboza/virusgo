"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Timer,
  ArrowLeft,
  Zap,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCcw,
  Trophy,
  BookOpen,
} from 'lucide-react';
import Link from 'next/link';
import { sfx } from '@/utils/sound';
import { useAuth } from '@/contexts/AuthContext';
import { useLiveTracking } from '@/hooks/useLiveTracking';
import { awardDailyCappedExp, getDailyExpInfo, DailyExpInfo } from '@/lib/dailyExpCap';
import { ALL_15_CHAPTER_QUESTIONS } from '@/data/veterinaryVirologyContent';

interface TimeAttackQuestion {
  q: string;
  choices: string[];
  answer: string;
  explanation?: string;
  chapter: number;
  chapterTitle: string;
}

interface MissedQuestion {
  q: string;
  userAnswer: string;
  correctAnswer: string;
  explanation?: string;
  chapter: number;
}

const DEFAULT_QUESTIONS: TimeAttackQuestion[] = ALL_15_CHAPTER_QUESTIONS.map(q => ({
  q: q.q,
  choices: q.choices,
  answer: q.answer,
  explanation: q.explanation,
  chapter: q.chapter,
  chapterTitle: q.chapterTitle,
}));

const TOTAL_TIME = 60;
const TIME_BONUS = 3;
const TIME_PENALTY = 5;

function fisherYatesShuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function TimeAttack() {
  const { appUser } = useAuth();

  const [phase, setPhase] = useState<'intro' | 'playing' | 'result'>('intro');
  const [questions, setQuestions] = useState<TimeAttackQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TOTAL_TIME);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [totalAnswered, setTotalAnswered] = useState(0);
  const [totalCorrect, setTotalCorrect] = useState(0);
  const [missedList, setMissedList] = useState<MissedQuestion[]>([]);

  const [lastPickedChoice, setLastPickedChoice] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; color: string } | null>(null);
  const [isAnswering, setIsAnswering] = useState(false);

  const [dailyInfo, setDailyInfo] = useState<DailyExpInfo | null>(null);
  const [actualAwardedExp, setActualAwardedExp] = useState<number | null>(null);
  const [awardedBiomass, setAwardedBiomass] = useState<number>(0);
  const [personalBest, setPersonalBest] = useState<number>(0);
  const [isNewRecord, setIsNewRecord] = useState<boolean>(false);

  // Refs to guarantee 1 single Firestore write when timer expires (zero React StrictMode double-fire!)
  const scoreRef = useRef(0);
  const correctRef = useRef(0);
  const hasEndedRef = useRef(false);
  const nextTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useLiveTracking(
    'time-attack',
    phase === 'playing'
      ? `ข้อที่: ${currentIndex + 1} | คะแนน: ${score} | เวลา: ${timeLeft}s`
      : phase === 'result'
        ? `จบเกม | คะแนน: ${score}`
        : `รอเริ่มเกม`
  );

  // Load Personal Best from localStorage (0 Firestore reads)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = Number(localStorage.getItem('virusgo_time_attack_pb') || 0);
      if (saved > 0) setPersonalBest(saved);
    }
  }, []);

  // Load Daily EXP info once on mount (1 Read)
  useEffect(() => {
    if (appUser) {
      getDailyExpInfo(appUser.uid, 'time-attack').then(setDailyInfo);
    }
  }, [appUser]);

  const endGame = useCallback(async () => {
    if (hasEndedRef.current) return;
    hasEndedRef.current = true;
    if (nextTimeoutRef.current) clearTimeout(nextTimeoutRef.current);

    const finalScore = scoreRef.current;
    const finalCorrect = correctRef.current;
    setPhase('result');

    // Update Personal Best in localStorage
    if (typeof window !== 'undefined' && finalScore > 0) {
      const prevPb = Number(localStorage.getItem('virusgo_time_attack_pb') || 0);
      if (finalScore > prevPb) {
        localStorage.setItem('virusgo_time_attack_pb', String(finalScore));
        setPersonalBest(finalScore);
        setIsNewRecord(true);
      }
    }

    // Award Capped EXP & Record History ONCE
    if (appUser && finalCorrect > 0) {
      try {
        const intended = finalCorrect * 10;
        const res = await awardDailyCappedExp(appUser.uid, 'time-attack', 'Time Attack', finalScore, intended);
        setActualAwardedExp(res.awardedExp);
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
        console.error('Failed to update Time Attack EXP:', e);
      }
    } else {
      setActualAwardedExp(0);
      setAwardedBiomass(0);
    }
  }, [appUser]);

  // Pure 1-second countdown interval (no side effects inside state updater!)
  useEffect(() => {
    if (phase !== 'playing') return;
    const interval = setInterval(() => {
      setTimeLeft(t => Math.max(0, t - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [phase]);

  // Cleanly trigger endGame once when timeLeft reaches 0
  useEffect(() => {
    if (phase === 'playing' && timeLeft <= 0) {
      endGame();
    }
  }, [phase, timeLeft, endGame]);

  // Cleanup pending answer timeout on unmount
  useEffect(() => {
    return () => {
      if (nextTimeoutRef.current) clearTimeout(nextTimeoutRef.current);
    };
  }, []);

  const startGame = () => {
    sfx.click();
    if (nextTimeoutRef.current) clearTimeout(nextTimeoutRef.current);
    const prepared = fisherYatesShuffle(DEFAULT_QUESTIONS).map(q => ({
      ...q,
      choices: fisherYatesShuffle([...q.choices]),
    }));
    setQuestions(prepared);
    setCurrentIndex(0);
    setTimeLeft(TOTAL_TIME);
    setScore(0);
    scoreRef.current = 0;
    setStreak(0);
    setBestStreak(0);
    setTotalAnswered(0);
    setTotalCorrect(0);
    correctRef.current = 0;
    setMissedList([]);
    setLastPickedChoice(null);
    setFeedback(null);
    setIsAnswering(false);
    setActualAwardedExp(null);
    setAwardedBiomass(0);
    setIsNewRecord(false);
    hasEndedRef.current = false;
    setPhase('playing');
  };

  const handleAnswer = useCallback(
    (choice: string) => {
      if (isAnswering || phase !== 'playing' || timeLeft <= 0) return;
      const activeQ = questions[currentIndex];
      if (!activeQ) return;

      setIsAnswering(true);
      setLastPickedChoice(choice);

      const isCorrect = choice === activeQ.answer;
      setTotalAnswered(prev => prev + 1);

      if (isCorrect) {
        sfx.correct();
        const newStreak = streak + 1;
        const points = 10 * (newStreak >= 3 ? 2 : 1);
        setStreak(newStreak);
        setBestStreak(prev => Math.max(prev, newStreak));
        setTotalCorrect(prev => {
          const next = prev + 1;
          correctRef.current = next;
          return next;
        });
        setScore(prev => {
          const next = prev + points;
          scoreRef.current = next;
          return next;
        });
        setTimeLeft(t => Math.min(TOTAL_TIME, t + TIME_BONUS));
        setFeedback({
          text: `+${TIME_BONUS}s ✓ ${newStreak >= 3 ? `🔥 STREAK x${newStreak} (+${points})` : `+${points} ถูกต้อง!`}`,
          color: 'text-secondary',
        });
      } else {
        sfx.wrong();
        setStreak(0);
        setTimeLeft(t => Math.max(0, t - TIME_PENALTY));
        setFeedback({ text: `-${TIME_PENALTY}s ✗ ผิด!`, color: 'text-danger' });
        setMissedList(prev => [
          ...prev,
          {
            q: activeQ.q,
            userAnswer: choice,
            correctAnswer: activeQ.answer,
            explanation: activeQ.explanation,
            chapter: activeQ.chapter,
          },
        ]);
      }

      nextTimeoutRef.current = setTimeout(() => {
        setFeedback(null);
        setLastPickedChoice(null);
        const nextIndex = currentIndex + 1;
        if (nextIndex >= questions.length) {
          setQuestions(
            fisherYatesShuffle(DEFAULT_QUESTIONS).map(q => ({
              ...q,
              choices: fisherYatesShuffle([...q.choices]),
            }))
          );
          setCurrentIndex(0);
        } else {
          setCurrentIndex(nextIndex);
        }
        setIsAnswering(false);
      }, 550);
    },
    [isAnswering, phase, timeLeft, questions, currentIndex, streak]
  );

  // Keyboard shortcuts (1-4 and A-D) for fast Arcade play
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (isAnswering) return;
      const activeQ = questions[currentIndex];
      if (!activeQ) return;
      const key = e.key.toLowerCase();
      const idxMap: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 };
      if (key in idxMap) {
        const chosen = activeQ.choices[idxMap[key]];
        if (chosen) handleAnswer(chosen);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, isAnswering, questions, currentIndex, handleAnswer]);

  const currentQ = questions[currentIndex];
  const timerPct = (timeLeft / TOTAL_TIME) * 100;
  const timerColor = timeLeft > 20 ? 'bg-secondary' : timeLeft > 10 ? 'bg-accent' : 'bg-danger';

  // ── INTRO SCREEN ──────────────────────────────────────────────────────────
  if (phase === 'intro') {
    return (
      <div className="max-w-2xl mx-auto text-center space-y-8 py-14 px-4 pb-24">
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', duration: 0.6 }}>
          <div className="w-28 h-28 mx-auto rounded-full bg-danger/20 border-2 border-danger flex items-center justify-center mb-6 shadow-[0_0_40px_rgba(239,68,68,0.4)]">
            <Timer className="w-14 h-14 text-danger animate-pulse" />
          </div>
          <h1
            className="text-4xl sm:text-5xl font-black text-white tracking-widest uppercase mb-2"
            style={{ textShadow: '0 0 20px rgba(239,68,68,0.7)' }}
          >
            Time Attack
          </h1>
          <p className="text-danger font-mono text-sm uppercase tracking-widest">โหมดแข่งกับเวลา (60s Arcade)</p>
          {personalBest > 0 && (
            <div className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-mono font-bold">
              <Trophy className="w-3.5 h-3.5" />
              <span>สถิติสูงสุดของคุณ (Personal Best): {personalBest} pts</span>
            </div>
          )}
        </motion.div>

        <Card className="glass border-danger/30 p-6 sm:p-8 text-left space-y-3.5">
          <h2 className="text-lg font-black text-white mb-4 text-center uppercase tracking-widest">กติกาการเล่น</h2>
          {[
            { icon: '⏱️', text: 'เริ่มต้นด้วยเวลา 60 วินาที (รองรับคีย์ลัด 1–4 หรือ A–D)' },
            { icon: '✅', text: `ตอบถูก: +${TIME_BONUS} วินาที และได้คะแนน 10 แต้ม` },
            { icon: '❌', text: `ตอบผิด: -${TIME_PENALTY} วินาที และตัดสาย Streak` },
            { icon: '🔥', text: 'ตอบถูก 3 ครั้งติด → Streak Bonus x2 คะแนน!' },
            { icon: '🧬', text: 'รับ EXP + โบนัส Empire Biomass (+80%) เมื่อจบเกม' },
          ].map((rule, i) => (
            <div key={i} className="flex items-start gap-3 py-2.5 border-b border-slate-800 last:border-0 text-sm">
              <span className="text-xl">{rule.icon}</span>
              <p className="text-slate-200 font-medium">{rule.text}</p>
            </div>
          ))}
          {dailyInfo && (
            <div className="pt-2 text-center text-xs font-mono text-slate-400">
              โควตา EXP วันนี้:{' '}
              <span className="text-yellow-400 font-bold">
                {dailyInfo.earnedToday}/{dailyInfo.cap} EXP
              </span>
              {dailyInfo.isCapped && <span className="text-cyan-400 ml-2">(เข้าสู่โหมดฝึกฝน)</span>}
            </div>
          )}
        </Card>

        <Button
          onClick={startGame}
          size="lg"
          className="px-14 py-5 text-xl font-black uppercase tracking-widest bg-danger hover:bg-red-400 text-white border-0 shadow-[0_0_30px_rgba(239,68,68,0.5)] cursor-pointer"
        >
          <Zap className="w-6 h-6 mr-2" /> เริ่มเกม!
        </Button>
        <div>
          <Link href="/student/play">
            <Button variant="ghost" className="font-bold text-slate-400">
              <ArrowLeft className="w-4 h-4 mr-2" /> กลับ
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  // ── RESULT SCREEN ──────────────────────────────────────────────────────────
  if (phase === 'result') {
    const accuracy = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;
    const expDisplay = actualAwardedExp !== null ? actualAwardedExp : 0;
    const isPractice = actualAwardedExp === 0 && totalCorrect > 0;
    const grade =
      accuracy >= 80
        ? { label: 'S', color: 'text-yellow-400', glow: 'rgba(234,179,8,0.5)' }
        : accuracy >= 60
          ? { label: 'A', color: 'text-secondary', glow: 'rgba(16,185,129,0.5)' }
          : accuracy >= 40
            ? { label: 'B', color: 'text-primary', glow: 'rgba(59,130,246,0.5)' }
            : { label: 'C', color: 'text-slate-400', glow: 'rgba(148,163,184,0.5)' };

    return (
      <div className="max-w-3xl mx-auto text-center space-y-6 py-12 px-4 pb-24">
        <motion.div initial={{ scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', duration: 0.7 }}>
          <div
            className={`w-32 h-32 mx-auto rounded-full border-4 flex items-center justify-center mb-3 ${grade.color} border-current`}
            style={{ boxShadow: `0 0 40px ${grade.glow}` }}
          >
            <span className={`text-6xl font-black ${grade.color}`}>{grade.label}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white uppercase tracking-widest">หมดเวลา!</h1>
          <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
            {isNewRecord && (
              <span className="px-3.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400 text-xs font-mono font-black animate-bounce">
                🏆 NEW PERSONAL BEST!
              </span>
            )}
            {isPractice && (
              <span className="px-3.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-xs font-bold">
                🎮 โหมดฝึกฝน (ครบโควตา 150 EXP วันนี้แล้ว)
              </span>
            )}
          </div>
        </motion.div>

        <Card className="glass border-danger/30 p-6 sm:p-8 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'คะแนนรวม', value: score, color: 'text-accent', suffix: 'pts' },
              { label: 'EXP ที่ได้รับ', value: `+${expDisplay}`, color: 'text-primary', suffix: '' },
              { label: 'ตอบถูก', value: `${totalCorrect}/${totalAnswered}`, color: 'text-secondary', suffix: '' },
              { label: 'ความแม่นยำ', value: `${accuracy}%`, color: 'text-white', suffix: '' },
            ].map((stat, i) => (
              <div key={i} className="bg-slate-900/70 rounded-xl p-3.5 border border-slate-800">
                <p className="text-slate-500 text-[10px] font-mono uppercase tracking-widest mb-1">{stat.label}</p>
                <p className={`text-2xl font-black ${stat.color}`}>
                  {stat.value}
                  <span className="text-xs text-slate-500 ml-1">{stat.suffix}</span>
                </p>
              </div>
            ))}
          </div>

          {awardedBiomass > 0 && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-mono text-sm font-black">
              <span>🧬 โบนัสเข้าปราสาท Virus Empire: +{awardedBiomass} Biomass</span>
            </div>
          )}

          {bestStreak >= 3 && (
            <div className="bg-accent/10 border border-accent/30 rounded-xl p-3.5 flex items-center gap-3 text-left">
              <span className="text-2xl">🔥</span>
              <div>
                <p className="text-accent font-black text-sm">Best Streak: {bestStreak} ครั้งติด!</p>
                <p className="text-slate-400 text-xs">ตอบถูกต่อเนื่องด้วยความเร็วระดับสายฟ้า</p>
              </div>
            </div>
          )}
        </Card>

        {/* Missed Questions Review */}
        {missedList.length > 0 && (
          <div className="bg-slate-900/80 border border-rose-500/30 rounded-3xl p-5 text-left space-y-3">
            <h3 className="text-sm font-black text-rose-300 flex items-center gap-2 border-b border-slate-800 pb-2.5">
              <BookOpen className="w-4 h-4" />
              <span>ทบทวนข้อที่ตอบผิด ({missedList.length} ข้อ)</span>
            </h3>
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {missedList.map((m, idx) => (
                <div key={idx} className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-1.5 text-xs">
                  <div className="font-bold text-white">{m.q}</div>
                  <div className="flex flex-wrap gap-3 font-mono text-[11px]">
                    <span className="text-rose-400">คุณตอบ: {m.userAnswer}</span>
                    <span className="text-emerald-400 font-bold">เฉลย: {m.correctAnswer}</span>
                  </div>
                  {m.explanation && <p className="text-slate-400 leading-relaxed">{m.explanation}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-4 justify-center">
          <Button
            onClick={startGame}
            size="lg"
            className="bg-danger hover:bg-red-400 text-white border-0 font-black uppercase tracking-widest shadow-[0_0_20px_rgba(239,68,68,0.3)] px-8 cursor-pointer"
          >
            <RotateCcw className="w-5 h-5 mr-2" /> เล่นอีกครั้ง
          </Button>
          <Link href="/student/play">
            <Button variant="ghost" size="lg" className="font-black uppercase tracking-widest px-8">
              <ArrowLeft className="w-5 h-5 mr-2" /> กลับ
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  // ── PLAYING SCREEN ──────────────────────────────────────────────────────────
  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-24 pt-4 px-2">
      {/* Timer Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Timer className={`w-5 h-5 ${timeLeft <= 10 ? 'text-danger animate-pulse' : 'text-slate-400'}`} />
            <span
              className={`font-black text-3xl font-mono tabular-nums ${
                timeLeft <= 10 ? 'text-danger' : timeLeft <= 20 ? 'text-accent' : 'text-white'
              }`}
            >
              {timeLeft}s
            </span>
          </div>
          <div className="flex items-center gap-4">
            {streak >= 3 && (
              <motion.div
                key={streak}
                initial={{ scale: 1.4 }}
                animate={{ scale: 1 }}
                className="flex items-center gap-1 text-accent font-black text-sm bg-accent/10 border border-accent/30 px-3 py-1 rounded-full"
              >
                🔥 x{streak} STREAK
              </motion.div>
            )}
            <div className="text-right">
              <div className="text-slate-500 font-mono text-xs uppercase">คะแนน</div>
              <div className="text-white font-black text-2xl">{score}</div>
            </div>
          </div>
        </div>
        <div className="h-3 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
          <motion.div
            className={`h-full ${timerColor} transition-colors duration-300`}
            animate={{ width: `${timerPct}%` }}
            transition={{ duration: 0.4, ease: 'linear' }}
          />
        </div>
      </div>

      {/* Question Card */}
      <AnimatePresence mode="wait">
        {currentQ && (
          <motion.div
            key={currentIndex}
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -50 }}
            transition={{ duration: 0.2 }}
          >
            <Card className="glass border-orange-500/30 p-6 md:p-9 relative overflow-hidden">
              {/* Danger glow when time is low (pointer-events-none so it NEVER blocks clicks!) */}
              {timeLeft <= 10 && (
                <motion.div
                  className="absolute inset-0 border-2 border-danger rounded-3xl pointer-events-none"
                  animate={{ opacity: [0.3, 1, 0.3] }}
                  transition={{ duration: 0.7, repeat: Infinity }}
                />
              )}

              <div className="flex items-center justify-between gap-2 flex-wrap mb-4">
                <div className="text-orange-400 font-mono text-xs uppercase tracking-widest">
                  ข้อที่ {totalAnswered + 1} • SPEED DRILL
                </div>
                <span className="text-[10px] font-mono text-slate-400 px-2 py-0.5 rounded-full bg-slate-900 border border-slate-800">
                  กดปุ่ม 1–4 หรือ A–D ตอบด่วนได้
                </span>
              </div>

              <h2 className="text-lg md:text-2xl font-black text-white leading-relaxed mb-8">
                {currentQ.q}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentQ.choices.map((choice, idx) => {
                  const isPicked = lastPickedChoice === choice;
                  const isWinner = choice === currentQ.answer;

                  let btnCls =
                    'border-slate-700 bg-slate-900/60 hover:border-orange-500/60 hover:bg-orange-900/20 text-slate-200 cursor-pointer';
                  if (lastPickedChoice) {
                    if (isWinner) {
                      btnCls = 'border-emerald-500 bg-emerald-500/25 text-white shadow-[0_0_15px_rgba(16,185,129,0.4)]';
                    } else if (isPicked) {
                      btnCls = 'border-rose-500 bg-rose-500/25 text-rose-200 shadow-[0_0_15px_rgba(244,63,94,0.4)]';
                    } else {
                      btnCls = 'border-slate-800 bg-slate-900/40 text-slate-500 opacity-45';
                    }
                  }

                  return (
                    <motion.button
                      key={choice}
                      whileHover={isAnswering ? undefined : { scale: 1.02 }}
                      whileTap={isAnswering ? undefined : { scale: 0.97 }}
                      disabled={isAnswering}
                      onClick={() => handleAnswer(choice)}
                      className={`p-4 md:p-5 rounded-2xl border-2 font-bold text-left transition-all duration-150 flex items-center gap-3 group ${btnCls}`}
                    >
                      <div className="w-8 h-8 rounded-xl bg-slate-950 border border-slate-700 flex items-center justify-center font-black text-xs font-mono text-slate-300 shrink-0">
                        {String.fromCharCode(65 + idx)}
                      </div>
                      <span className="text-sm sm:text-base leading-snug">{choice}</span>
                    </motion.button>
                  );
                })}
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Feedback Popup */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            key="feedback"
            initial={{ opacity: 0, y: -15, scale: 1.15 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            className={`text-center text-2xl sm:text-3xl font-black ${feedback.color} pointer-events-none`}
          >
            {feedback.text}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stats Row */}
      <div className="flex gap-3 text-center">
        {[
          { label: 'ตอบถูก', value: totalCorrect, icon: <CheckCircle2 className="w-4 h-4 text-secondary mx-auto mb-1" /> },
          { label: 'ตอบผิด', value: totalAnswered - totalCorrect, icon: <XCircle className="w-4 h-4 text-danger mx-auto mb-1" /> },
          {
            label: 'ความแม่นยำ',
            value: totalAnswered > 0 ? `${Math.round((totalCorrect / totalAnswered) * 100)}%` : '-',
            icon: <AlertTriangle className="w-4 h-4 text-accent mx-auto mb-1" />,
          },
        ].map((stat, i) => (
          <div key={i} className="flex-1 glass border-slate-800 rounded-2xl p-3.5">
            {stat.icon}
            <div className="text-2xl font-black text-white">{stat.value}</div>
            <div className="text-xs text-slate-500 font-mono uppercase mt-1">{stat.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
