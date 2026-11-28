"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle,
  XCircle,
  Trophy,
  ScanSearch,
  Sparkles,
  RotateCcw,
  CheckCircle2,
  ChevronRight,
  LogOut,
  Flame,
  Zap,
  Box,
  Eye,
  Lock,
  BookOpen,
  Filter,
} from 'lucide-react';
import Link from 'next/link';
import { SVGVirus, familyToVirusType } from '@/components/ui/SVGVirus';
import { sfx } from '@/utils/sound';
import { useAuth } from '@/contexts/AuthContext';
import { useLiveTracking } from '@/hooks/useLiveTracking';
import { awardDailyCappedExp, getDailyExpInfo, DailyExpInfo } from '@/lib/dailyExpCap';
import { ALL_15_CHAPTER_QUESTIONS } from '@/data/veterinaryVirologyContent';

// High-fidelity 3D WebGL Model Viewer with touch & mouse orbit controls
const VirusViewer3D = dynamic(() => import('@/components/ui/VirusViewer3D'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center text-cyan-400 font-mono text-xs gap-2">
      <div className="w-6 h-6 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
      <span>กำลังเรนเดอร์โมเดล 3D...</span>
    </div>
  ),
});

// Viral Morphology & Taxonomic mapping for 3D Holographic Chamber
const VIRUS_MORPHOLOGY_MAP: Record<string, { label: string; envelope: string; symmetry: string; color: string }> = {
  rabies: { label: 'Rhabdoviridae', envelope: 'Enveloped (+)', symmetry: 'Bullet-shaped (Bacilliform)', color: '#f59e0b' },
  parvo: { label: 'Parvoviridae', envelope: 'Non-Enveloped (-)', symmetry: 'Icosahedral (T=1)', color: '#06b6d4' },
  corona: { label: 'Coronaviridae', envelope: 'Enveloped (+)', symmetry: 'Spherical + S Peplomers', color: '#10b981' },
  retro: { label: 'Retroviridae', envelope: 'Enveloped (+)', symmetry: 'Spherical + Tubular Core', color: '#ec4899' },
  paramyxo: { label: 'Paramyxoviridae', envelope: 'Enveloped (+)', symmetry: 'Pleomorphic Herringbone', color: '#8b5cf6' },
  arterivirus: { label: 'Arteriviridae', envelope: 'Enveloped (+)', symmetry: 'Small Spherical Envelope', color: '#3b82f6' },
  picorna: { label: 'Picornaviridae', envelope: 'Non-Enveloped (-)', symmetry: 'Small Icosahedral (T=3)', color: '#14b8a6' },
  asfar: { label: 'Asfarviridae', envelope: 'Complex Envelope (+)', symmetry: 'Large Icosahedral / Core', color: '#ef4444' },
  flavi: { label: 'Flaviviridae', envelope: 'Enveloped (+)', symmetry: 'Spherical Smooth Lattice', color: '#eab308' },
  orthomyxo: { label: 'Orthomyxoviridae', envelope: 'Enveloped (+)', symmetry: 'Pleomorphic + HA/NA Spikes', color: '#f97316' },
  birna: { label: 'Birnaviridae', envelope: 'Non-Enveloped (-)', symmetry: 'Icosahedral dsRNA', color: '#6366f1' },
  herpes: { label: 'Herpesviridae', envelope: 'Enveloped (+ Tegument)', symmetry: 'Icosahedral Core', color: '#a855f7' },
  reo: { label: 'Reoviridae', envelope: 'Non-Enveloped (-)', symmetry: 'Wheel-like (Double Capsid)', color: '#0ea5e9' },
  default: { label: 'Virion Specimen', envelope: 'Viral Morphology', symmetry: 'Standard Morphology', color: '#06b6d4' },
};

interface FormattedQuestion {
  id: string;
  chapter: number;
  chapterTitle: string;
  question: string;
  choices: string[];
  answer: string;
  explanation: string;
  virusType: string;
}

interface MissedItem {
  question: string;
  chapter: number;
  chapterTitle: string;
  userAnswer: string;
  correctAnswer: string;
  explanation: string;
}

// Unbiased Fisher-Yates shuffle
function fisherYatesShuffle<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildQuestions(limitCount: number, chapterFilter: number | 'all'): FormattedQuestion[] {
  const filtered =
    chapterFilter === 'all'
      ? ALL_15_CHAPTER_QUESTIONS
      : ALL_15_CHAPTER_QUESTIONS.filter(q => q.chapter === chapterFilter);
  const pool = filtered.length > 0 ? filtered : ALL_15_CHAPTER_QUESTIONS;

  const formatted: FormattedQuestion[] = pool.map(q => ({
    id: q.id,
    chapter: q.chapter,
    chapterTitle: q.chapterTitle,
    question: q.q,
    choices: fisherYatesShuffle([...(q.choices || [])]),
    answer: q.answer,
    explanation: q.explanation,
    virusType: familyToVirusType(q.virusType || q.virusName || ''),
  }));

  return fisherYatesShuffle(formatted).slice(0, Math.min(limitCount, formatted.length));
}

export default function IdentificationGame() {
  const { appUser } = useAuth();

  // Round sizing & chapter filter
  const [roundSize, setRoundSize] = useState<number>(15);
  const [chapterFilter, setChapterFilter] = useState<number | 'all'>('all');
  const [questions, setQuestions] = useState<FormattedQuestion[]>(() =>
    ALL_15_CHAPTER_QUESTIONS.slice(0, 15).map(q => ({
      id: q.id,
      chapter: q.chapter,
      chapterTitle: q.chapterTitle,
      question: q.q,
      choices: [...q.choices],
      answer: q.answer,
      explanation: q.explanation,
      virusType: familyToVirusType(q.virusType || q.virusName || ''),
    }))
  );

  const [currentQ, setCurrentQ] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [showMorphHint, setShowMorphHint] = useState(false);

  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [missedItems, setMissedItems] = useState<MissedItem[]>([]);

  const [earnedExp, setEarnedExp] = useState(0);
  const [earnedBiomass, setEarnedBiomass] = useState(0);
  const [dailyInfo, setDailyInfo] = useState<DailyExpInfo | null>(null);
  const [gameOver, setGameOver] = useState(false);
  const [isSavingResult, setIsSavingResult] = useState(false);
  const [hasAutoAdjustedForCap, setHasAutoAdjustedForCap] = useState(false);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');

  const hasAwardedRef = useRef(false);

  // Unique chapters list for filter dropdown
  const availableChapters = useMemo(() => {
    const map = new Map<number, string>();
    ALL_15_CHAPTER_QUESTIONS.forEach(q => {
      if (!map.has(q.chapter)) map.set(q.chapter, q.chapterTitle);
    });
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, []);

  // Hydration-safe initial shuffle on client mount
  useEffect(() => {
    setQuestions(buildQuestions(15, 'all'));
  }, []);

  useLiveTracking(
    'identification',
    gameOver
      ? `วิเคราะห์เสร็จสิ้น | คะแนน: ${score}`
      : `ข้อที่: ${currentQ + 1}/${questions.length} | คะแนน: ${score}`
  );

  // Load Daily EXP info (1 Read on mount) and intelligently adjust round size if capped
  useEffect(() => {
    if (!appUser) return;
    getDailyExpInfo(appUser.uid, 'identification').then(info => {
      setDailyInfo(info);

      if (!hasAutoAdjustedForCap) {
        setHasAutoAdjustedForCap(true);
        if (info.isCapped || info.remainingToday <= 0) {
          setRoundSize(5);
          setQuestions(buildQuestions(5, chapterFilter));
        } else if (info.remainingToday <= 50) {
          const target = Math.max(5, Math.ceil(info.remainingToday / 10));
          setRoundSize(target);
          setQuestions(buildQuestions(target, chapterFilter));
        } else if (info.remainingToday <= 100) {
          setRoundSize(10);
          setQuestions(buildQuestions(10, chapterFilter));
        }
      }
    });
  }, [appUser, hasAutoAdjustedForCap, chapterFilter]);

  const resetRoundState = useCallback((size: number, chapter: number | 'all') => {
    setCurrentQ(0);
    setSelectedAnswer(null);
    setIsCorrect(null);
    setShowMorphHint(false);
    setScore(0);
    setCorrectCount(0);
    setAnsweredCount(0);
    setStreak(0);
    setMaxStreak(0);
    setMissedItems([]);
    setEarnedExp(0);
    setEarnedBiomass(0);
    setGameOver(false);
    hasAwardedRef.current = false;
    setQuestions(buildQuestions(size, chapter));
  }, []);

  const handleChangeRoundSize = (newSize: number) => {
    if (answeredCount > 0) return;
    sfx.click();
    setRoundSize(newSize);
    resetRoundState(newSize, chapterFilter);
  };

  const handleChangeChapter = (val: string) => {
    if (answeredCount > 0) return;
    sfx.click();
    const nextChap = val === 'all' ? 'all' : Number(val);
    setChapterFilter(nextChap);
    resetRoundState(roundSize, nextChap);
  };

  const handleRestart = () => {
    sfx.click();
    resetRoundState(roundSize, chapterFilter);
  };

  // Single batched Firestore commit at end of round (reduces 15 reads + 30 writes -> 1 read + 2 writes!)
  const finishSession = useCallback(
    async (finalScore: number, finalCorrect: number, finalAnswered: number) => {
      setGameOver(true);
      if (!appUser || hasAwardedRef.current || finalScore <= 0) return;

      hasAwardedRef.current = true;
      setIsSavingResult(true);
      try {
        const res = await awardDailyCappedExp(
          appUser.uid,
          'identification',
          `Virus Identification (${finalCorrect}/${finalAnswered} ถูก${chapterFilter !== 'all' ? ` • บทที่ ${chapterFilter}` : ''})`,
          finalScore,
          finalScore
        );
        setEarnedExp(res.awardedExp);
        setEarnedBiomass(res.awardedExp > 0 ? Math.max(5, Math.round(res.awardedExp * 0.8)) : 0);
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
      } catch (err) {
        console.error('Failed to award identification EXP:', err);
      } finally {
        setIsSavingResult(false);
      }
    },
    [appUser, chapterFilter]
  );

  const question = questions[currentQ] || questions[0];

  const handleAnswer = (choice: string) => {
    if (selectedAnswer !== null || !question) return;

    setSelectedAnswer(choice);
    const correct = choice === question.answer;
    setIsCorrect(correct);
    setAnsweredCount(prev => prev + 1);

    if (correct) {
      sfx.correct();
      setScore(prev => prev + 10);
      setCorrectCount(prev => prev + 1);
      setStreak(prev => {
        const next = prev + 1;
        setMaxStreak(m => Math.max(m, next));
        return next;
      });
    } else {
      sfx.wrong();
      setStreak(0);
      setMissedItems(prev => [
        ...prev,
        {
          question: question.question,
          chapter: question.chapter,
          chapterTitle: question.chapterTitle,
          userAnswer: choice,
          correctAnswer: question.answer,
          explanation: question.explanation,
        },
      ]);
    }
  };

  const nextQuestion = () => {
    sfx.click();
    if (currentQ < questions.length - 1) {
      setCurrentQ(prev => prev + 1);
      setSelectedAnswer(null);
      setIsCorrect(null);
      setShowMorphHint(false);
    } else {
      finishSession(score, correctCount, answeredCount);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // GAME OVER / SUMMARY SCREEN + MISSED CASES REVIEW
  // ─────────────────────────────────────────────────────────────────────────────
  if (gameOver) {
    const totalAttempted = Math.max(1, answeredCount);
    const accuracy = Math.round((correctCount / totalAttempted) * 100);

    return (
      <div className="max-w-3xl mx-auto space-y-6 py-10 px-4 pb-24">
        <div className="text-center space-y-4">
          <motion.div
            initial={{ scale: 0, rotate: -20 }}
            animate={{ scale: 1, rotate: 0 }}
            className="w-24 h-24 mx-auto bg-primary/20 text-primary border-2 border-primary/50 rounded-3xl flex items-center justify-center shadow-[0_0_35px_rgba(59,130,246,0.35)]"
          >
            <Trophy className="w-12 h-12" />
          </motion.div>

          <div className="space-y-1">
            <span className="text-xs font-mono font-bold tracking-widest uppercase px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
              Session Completed
            </span>
            <h1 className="text-3xl font-black text-white text-glow mt-2">
              วิเคราะห์ตัวอย่างไวรัสเสร็จสิ้น!
            </h1>
          </div>
        </div>

        {/* Score, Streak, EXP & Biomass Summary Card */}
        <div className="bg-slate-900/85 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-xl">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="text-[11px] font-mono text-slate-400">ตอบถูก</div>
              <div className="text-2xl font-black text-emerald-400 mt-1">
                {correctCount} <span className="text-xs text-slate-500">/ {totalAttempted}</span>
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="text-[11px] font-mono text-slate-400">ความแม่นยำ</div>
              <div className="text-2xl font-black text-cyan-400 mt-1">{accuracy}%</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="text-[11px] font-mono text-slate-400">Max Streak</div>
              <div className="text-2xl font-black text-orange-400 mt-1 flex items-center justify-center gap-1">
                <Flame className="w-5 h-5" /> {maxStreak}
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="text-[11px] font-mono text-slate-400">คะแนนรอบนี้</div>
              <div className="text-2xl font-black text-amber-400 mt-1">{score}</div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800/80 text-center">
            {isSavingResult ? (
              <div className="text-xs font-mono text-cyan-300 animate-pulse">
                กำลังบันทึกผลคะแนนและคำนวณโบนัส...
              </div>
            ) : earnedExp > 0 ? (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-center gap-3 font-mono">
                  <span className="px-3.5 py-1.5 rounded-xl bg-primary/15 border border-primary/40 text-primary font-black text-base">
                    +{earnedExp} EXP
                  </span>
                  {earnedBiomass > 0 && (
                    <span className="px-3.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-black text-base">
                      🧬 +{earnedBiomass} Empire Biomass
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-400 font-mono">
                  โควตารวมวันนี้: {dailyInfo?.earnedToday || earnedExp} / {dailyInfo?.cap || 150} EXP
                  {dailyInfo?.isCapped && (
                    <span className="text-emerald-400 font-bold ml-1.5">(ครบโควตาสูงสุดแล้ว!)</span>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-1 text-xs text-slate-300">
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
                  โหมดฝึกซ้อม (Practice Mode)
                </div>
                <p className="text-slate-400 pt-1">
                  {score === 0
                    ? 'ยังไม่มีข้อที่ตอบถูกในรอบนี้ ลองทบทวนเฉลยด้านล่างแล้วลุยใหม่!'
                    : 'คุณได้รับ EXP โหมดวิเคราะห์ไวรัสครบโควตาวันนี้แล้ว (150/150 EXP) แต่ยังฝึกทบทวนได้ไม่จำกัด'}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Missed Cases Review Section */}
        {missedItems.length > 0 && (
          <div className="bg-slate-900/80 border border-rose-500/30 rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm sm:text-base font-black text-rose-300 flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                <span>ทบทวนเคสที่ตอบผิด ({missedItems.length} ข้อ)</span>
              </h3>
              <span className="text-[11px] font-mono text-slate-400">High-Yield Review</span>
            </div>

            <div className="space-y-3">
              {missedItems.map((m, i) => (
                <div key={i} className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2 text-xs">
                  <div className="text-[10px] font-mono text-cyan-400 font-bold">
                    บทที่ {m.chapter} • {m.chapterTitle}
                  </div>
                  <div className="text-sm font-bold text-white">{m.question}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <div className="p-2 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-300">
                      <span className="font-mono text-[10px] block text-slate-400">คุณตอบ:</span>
                      {m.userAnswer}
                    </div>
                    <div className="p-2 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 font-bold">
                      <span className="font-mono text-[10px] block text-slate-400">เฉลยที่ถูกต้อง:</span>
                      {m.correctAnswer}
                    </div>
                  </div>
                  {m.explanation && (
                    <p className="text-slate-300 leading-relaxed pt-1 border-t border-slate-800/80">
                      <strong className="text-cyan-400">คำอธิบาย:</strong> {m.explanation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2 max-w-md mx-auto">
          <Button
            onClick={handleRestart}
            size="lg"
            className="font-bold flex-1 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 shadow-lg shadow-cyan-500/25"
          >
            <RotateCcw className="w-4 h-4 mr-2" /> เล่นรอบใหม่ (สุ่มชุดใหม่)
          </Button>
          <Link href="/student/play" className="flex-1">
            <Button variant="secondary" size="lg" className="font-bold w-full">
              กลับสู่ศูนย์รวมมินิเกม
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // MAIN GAME INTERACTION
  // ─────────────────────────────────────────────────────────────────────────────
  const isRevealed = selectedAnswer !== null;

  return (
    <div className="max-w-4xl mx-auto space-y-5 pb-24 pt-4 px-2">
      {/* 1. Header Navigation & Round Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-3">
          <Link href="/student/play" onClick={() => sfx.click()}>
            <Button variant="ghost" size="icon" className="rounded-2xl hover:bg-slate-800 text-slate-300">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 uppercase font-bold">
                Clinical Diagnostic Drill
              </span>
              <span className="text-xs text-slate-400 font-mono hidden sm:inline">
                วิเคราะห์โครงสร้าง 3D &amp; พยาธิกำเนิด (No-Spoiler Mode)
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-0.5 flex items-center gap-2">
              <ScanSearch className="w-5 h-5 text-cyan-400" />
              <span>ระบบวิเคราะห์ตัวอย่างไวรัส</span>
            </h1>
          </div>
        </div>

        {/* Right: Score, Streak & Early Exit */}
        <div className="flex flex-wrap items-center gap-2 self-stretch sm:self-auto justify-end">
          {streak >= 2 && (
            <div className="px-3 py-1.5 rounded-xl bg-orange-500/15 border border-orange-500/40 text-orange-300 font-mono text-xs font-black flex items-center gap-1 animate-pulse">
              <Flame className="w-3.5 h-3.5" />
              <span>{streak}x</span>
            </div>
          )}

          {answeredCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                sfx.click();
                finishSession(score, correctCount, answeredCount);
              }}
              className="text-xs font-mono border-slate-700 hover:bg-slate-800 text-slate-300"
              title="สรุปผลคะแนนและบันทึก EXP ทันที"
            >
              <LogOut className="w-3.5 h-3.5 mr-1 text-amber-400" /> สรุปและจบเกม
            </Button>
          )}

          <div className="px-3.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-right">
            <span className="text-[10px] font-mono text-slate-500 block leading-tight">คะแนน</span>
            <span className="text-base font-black text-amber-300 font-mono">{score}</span>
          </div>
        </div>
      </div>

      {/* 2. Setup Bar (Round Size & Chapter Filter — visible before answering first Q) */}
      {answeredCount === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/70 border border-slate-800 rounded-2xl p-3 text-xs font-mono">
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <Filter className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <select
              value={chapterFilter}
              onChange={(e) => handleChangeChapter(e.target.value)}
              className="bg-slate-950 border border-slate-700 text-slate-200 rounded-xl px-3 py-1.5 text-xs font-mono w-full sm:w-auto focus:outline-none focus:border-cyan-400 cursor-pointer"
            >
              <option value="all">📚 ทุกบทเรียน (ทั้ง 15 บท • 150 ข้อ)</option>
              {availableChapters.map(([chNum, chTitle]) => (
                <option key={chNum} value={chNum}>
                  บทที่ {chNum}: {chTitle}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center bg-slate-950 border border-slate-800 rounded-xl p-1">
            <span className="text-slate-500 text-[10px] px-2 uppercase font-bold">จำนวนข้อ:</span>
            {[5, 10, 15].map(size => (
              <button
                key={size}
                type="button"
                onClick={() => handleChangeRoundSize(size)}
                className={`px-2.5 py-1 rounded-lg transition-all font-bold cursor-pointer ${
                  roundSize === size
                    ? 'bg-cyan-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {size} ข้อ
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 3. Quota & Progress Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 bg-slate-900/60 border border-slate-800 rounded-2xl p-3 text-xs font-mono">
        <div className="flex items-center gap-2 flex-wrap">
          {dailyInfo?.isCapped ? (
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>โควตา EXP วันนี้เต็มแล้ว (150/150) • โหมดฝึกซ้อมอิสระ</span>
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-lg bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-cyan-400" />
              <span>
                โควตารายวัน: <strong>{dailyInfo?.earnedToday || 0}/150 EXP</strong> (+80% Empire Biomass เมื่อจบรอบ)
              </span>
            </span>
          )}
        </div>

        <div className="text-slate-400 text-xs">
          ข้อที่ <strong className="text-white text-sm">{currentQ + 1}</strong> จาก {questions.length} ข้อ
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-slate-950 rounded-full h-2 border border-slate-800 overflow-hidden shadow-inner">
        <motion.div
          className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full shadow-[0_0_10px_rgba(6,182,212,0.5)]"
          initial={{ width: 0 }}
          animate={{ width: `${((currentQ + 1) / Math.max(1, questions.length)) * 100}%` }}
          transition={{ duration: 0.3 }}
        />
      </div>

      {/* 4. Question & Interactive 3D Scanner Card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${currentQ}_${question?.id}`}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.25 }}
        >
          <Card className="p-5 md:p-8 glass-neon shadow-2xl relative overflow-hidden border-slate-800 rounded-3xl">
            <div className="scanlines" />

            <div className="relative z-10 flex flex-col md:flex-row gap-6 md:gap-8 items-start">
              {/* 3D Hologram & TEM Specimen Isolation Chamber (NO-SPOILER until answered!) */}
              {(() => {
                const morphInfo = VIRUS_MORPHOLOGY_MAP[question?.virusType] || VIRUS_MORPHOLOGY_MAP.default;
                return (
                  <div className="w-full md:w-[320px] shrink-0 flex flex-col items-center bg-slate-950/95 rounded-3xl border border-cyan-500/40 relative group shadow-2xl p-4 overflow-hidden">
                    <div className="absolute top-2.5 left-2.5 w-4 h-4 border-t-2 border-l-2 border-cyan-400/80" />
                    <div className="absolute top-2.5 right-2.5 w-4 h-4 border-t-2 border-r-2 border-cyan-400/80" />
                    <div className="absolute bottom-2.5 left-2.5 w-4 h-4 border-b-2 border-l-2 border-cyan-400/80" />
                    <div className="absolute bottom-2.5 right-2.5 w-4 h-4 border-b-2 border-r-2 border-cyan-400/80" />

                    <motion.div
                      className="absolute left-3 right-3 h-0.5 bg-gradient-to-r from-cyan-500 via-emerald-400 to-cyan-500 shadow-[0_0_12px_rgba(6,182,212,0.9)] z-20 pointer-events-none"
                      animate={{ top: ['12%', '88%', '12%'] }}
                      transition={{ duration: 3.2, repeat: Infinity, ease: 'linear' }}
                    />

                    {/* Viewport Control Bar — Family name HIDDEN until answered */}
                    <div className="w-full flex items-center justify-between pb-2 border-b border-slate-800/80 z-20 text-[10px] font-mono">
                      <span className={`font-bold flex items-center gap-1.5 uppercase ${isRevealed ? 'text-emerald-400' : 'text-cyan-400'}`}>
                        <span className={`w-2 h-2 rounded-full inline-block ${isRevealed ? 'bg-emerald-400' : 'bg-cyan-400 animate-ping'}`} />
                        <span>{isRevealed ? morphInfo.label : 'UNKNOWN SPECIMEN'}</span>
                      </span>

                      <div className="flex items-center gap-1 bg-slate-900 border border-slate-700/60 p-0.5 rounded-lg">
                        <button
                          type="button"
                          onClick={() => {
                            sfx.click();
                            setViewMode('3d');
                          }}
                          className={`px-2 py-0.5 rounded font-bold transition-all flex items-center gap-1 cursor-pointer ${
                            viewMode === '3d' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <Box className="w-3 h-3" />
                          <span>3D</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            sfx.click();
                            setViewMode('2d');
                          }}
                          className={`px-2 py-0.5 rounded font-bold transition-all flex items-center gap-1 cursor-pointer ${
                            viewMode === '2d' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <Eye className="w-3 h-3" />
                          <span>2D</span>
                        </button>
                      </div>
                    </div>

                    {/* Specimen Viewport Stage */}
                    <div className="w-full h-60 my-2 relative flex items-center justify-center">
                      {viewMode === '3d' ? (
                        <VirusViewer3D
                          type={question.virusType as any}
                          color={morphInfo.color}
                          interactive={true}
                          className="w-full h-full"
                        />
                      ) : (
                        <div className="w-36 h-36 flex flex-col items-center justify-center filter drop-shadow-[0_0_15px_rgba(6,182,212,0.4)]">
                          <SVGVirus type={question.virusType as any} className="w-full h-full text-cyan-400" />
                          <span className="text-[9px] font-mono text-slate-500 mt-1">TEM NEGATIVE STAIN</span>
                        </div>
                      )}
                    </div>

                    {/* Specimen Taxonomy HUD Footer — Hidden behind Scan Hint toggle before answering */}
                    <div className="w-full pt-2 border-t border-slate-800/80 z-20">
                      {isRevealed || showMorphHint ? (
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono">
                          <span className="px-2 py-0.5 rounded bg-slate-900/90 text-slate-300 border border-slate-800">
                            {morphInfo.envelope}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-800/40">
                            {morphInfo.symmetry}
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            sfx.click();
                            setShowMorphHint(true);
                          }}
                          className="w-full py-1.5 rounded-xl bg-slate-900 hover:bg-cyan-950/60 border border-slate-800 hover:border-cyan-500/40 text-cyan-300 text-[10px] font-mono font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>สแกนคำใบ้สัณฐานวิทยา (Scan Morphology Hint)</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Question Text & Choice Buttons */}
              <div className="flex-1 w-full space-y-5">
                {/* Chapter tag — concealed before answering to prevent spoilers! */}
                <div className="flex items-center gap-2">
                  {isRevealed ? (
                    <>
                      <span className="text-[10px] font-mono font-black px-2.5 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        บทที่ {question.chapter}
                      </span>
                      <span className="text-xs font-mono text-slate-300 truncate max-w-sm">
                        {question.chapterTitle}
                      </span>
                    </>
                  ) : (
                    <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-lg bg-slate-900 text-slate-400 border border-slate-800 flex items-center gap-1.5">
                      <Lock className="w-3 h-3 text-cyan-400" />
                      <span>CLASSIFIED CASE • เฉลยหมวดบทเรียนหลังตอบ</span>
                    </span>
                  )}
                </div>

                <h2 className="text-lg md:text-xl font-bold text-white leading-relaxed">
                  {question.question}
                </h2>

                {/* Choices 2x2 Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  {question.choices.map((choice: string, idx: number) => {
                    const isSelected = selectedAnswer === choice;
                    const isWinner = choice === question.answer;

                    let btnStyle =
                      'bg-slate-900/90 border-slate-800 text-slate-200 hover:border-cyan-500/50 hover:bg-slate-800/80 hover:text-white cursor-pointer';

                    if (selectedAnswer) {
                      if (isWinner) {
                        btnStyle =
                          'bg-emerald-500/20 text-emerald-200 border-emerald-500/70 shadow-[0_0_15px_rgba(16,185,129,0.25)] font-bold';
                      } else if (isSelected && !isWinner) {
                        btnStyle =
                          'bg-red-500/20 text-red-200 border-red-500/70 shadow-[0_0_15px_rgba(239,68,68,0.25)] line-through';
                      } else {
                        btnStyle = 'opacity-35 border-slate-800 text-slate-500';
                      }
                    }

                    return (
                      <button
                        key={choice}
                        type="button"
                        disabled={selectedAnswer !== null}
                        onClick={() => handleAnswer(choice)}
                        className={`p-3.5 rounded-2xl border-2 text-left text-xs sm:text-sm font-sans transition-all duration-200 flex items-center gap-3 ${btnStyle}`}
                      >
                        <span className="w-6 h-6 rounded-xl bg-slate-950 border border-current/40 flex items-center justify-center shrink-0 text-xs font-mono font-bold">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="leading-snug">{choice}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Answer Feedback & Explanation Box */}
                {selectedAnswer && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className={`p-4 rounded-2xl border text-xs sm:text-sm space-y-1.5 ${
                      isCorrect
                        ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                        : 'bg-red-950/40 border-red-500/40 text-red-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold">
                      {isCorrect ? (
                        <>
                          <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
                          <span className="text-white font-mono uppercase tracking-wide">
                            ถูกต้อง! {dailyInfo?.isCapped ? '(โหมดฝึกซ้อม)' : '+10 คะแนน (รับ EXP ตอนจบรอบ)'}
                          </span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-5 h-5 text-red-400 shrink-0" />
                          <span className="text-white font-mono uppercase tracking-wide">
                            ยังไม่ถูกต้อง • เฉลย: {question.answer}
                          </span>
                        </>
                      )}
                    </div>
                    {question.explanation && (
                      <p className="text-xs text-slate-300 font-sans leading-relaxed pt-1 pl-7">
                        <strong className="text-cyan-400 font-mono">คำอธิบาย:</strong> {question.explanation}
                      </p>
                    )}
                  </motion.div>
                )}

                {/* Next / Finish Button */}
                {selectedAnswer && (
                  <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                    <span className="text-xs font-mono text-slate-500">
                      {currentQ + 1 < questions.length
                        ? `เหลืออีก ${questions.length - (currentQ + 1)} ข้อในรอบนี้`
                        : 'ข้อสุดท้ายของรอบนี้'}
                    </span>

                    <Button
                      size="lg"
                      onClick={nextQuestion}
                      className="font-black text-xs sm:text-sm uppercase tracking-wider bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 shadow-md shadow-cyan-500/20 active:scale-95"
                    >
                      <span>{currentQ < questions.length - 1 ? 'วิเคราะห์เคสถัดไป' : 'สรุปผลการวิเคราะห์'}</span>
                      <ChevronRight className="w-4 h-4 ml-1.5" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </Card>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
