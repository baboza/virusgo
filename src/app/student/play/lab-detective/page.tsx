"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Microscope,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  FileText,
  Activity,
  AlertTriangle,
  Fingerprint,
  Box,
  Eye,
  Sparkles,
  Lock,
  Trophy,
  RotateCcw,
  LogOut,
  Filter,
  BookOpen,
  FlaskConical,
  ChevronRight,
  Award,
} from 'lucide-react';
import Link from 'next/link';
import { sfx } from '@/utils/sound';
import { useAuth } from '@/contexts/AuthContext';
import { useLiveTracking } from '@/hooks/useLiveTracking';
import { awardDailyCappedExp, getDailyExpInfo, DailyExpInfo } from '@/lib/dailyExpCap';
import { familyToVirusType, SVGVirus } from '@/components/ui/SVGVirus';
import { ALL_15_LAB_CASES, LabCase } from '@/data/veterinaryVirologyContent';

const VirusViewer3D = dynamic(() => import('@/components/ui/VirusViewer3D'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center text-purple-400 font-mono text-xs gap-2">
      <div className="w-7 h-7 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
      <span className="text-[10px] tracking-widest uppercase">LOADING 3D VIRION...</span>
    </div>
  ),
});

const AnimalHologram3D = dynamic(() => import('@/components/ui/AnimalHologram3D'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center text-cyan-400 font-mono text-xs gap-2">
      <div className="w-7 h-7 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
      <span className="text-[10px] tracking-widest uppercase">LOADING 3D PATIENT...</span>
    </div>
  ),
});

type SpeciesFilter = 'all' | 'swine' | 'poultry' | 'bovine' | 'companion' | 'equine';

interface MissedCase {
  title: string;
  species: string;
  userAnswer: string;
  correctAnswer: string;
  explanation: string;
}

function fisherYatesShuffle<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function matchesSpeciesFilter(c: LabCase, filter: SpeciesFilter): boolean {
  if (filter === 'all') return true;
  const s = `${c.species || ''} ${c.title || ''}`.toLowerCase();
  if (filter === 'swine') return s.includes('สุกร') || s.includes('หมู') || s.includes('porcine') || s.includes('swine');
  if (filter === 'poultry') return s.includes('ไก่') || s.includes('เป็ด') || s.includes('สัตว์ปีก') || s.includes('avian') || s.includes('poultry');
  if (filter === 'bovine') return s.includes('โค') || s.includes('กระบือ') || s.includes('แพะ') || s.includes('แกะ') || s.includes('bovine') || s.includes('ruminant');
  if (filter === 'companion') return s.includes('สุนัข') || s.includes('แมว') || s.includes('canine') || s.includes('feline');
  if (filter === 'equine') return s.includes('ม้า') || s.includes('equine');
  return true;
}

function buildCaseRound(limitCount: number, filter: SpeciesFilter): LabCase[] {
  const filtered = ALL_15_LAB_CASES.filter(c => matchesSpeciesFilter(c, filter));
  const pool = filtered.length > 0 ? filtered : ALL_15_LAB_CASES;
  return fisherYatesShuffle(pool)
    .slice(0, Math.min(limitCount, pool.length))
    .map(c => ({
      ...c,
      choices: fisherYatesShuffle([...(c.choices || [])]),
    }));
}

export default function LabDetective() {
  const { appUser } = useAuth();

  // Round configuration (default 3 cases = 150 EXP full daily cap!)
  const [roundSize, setRoundSize] = useState<number>(3);
  const [speciesFilter, setSpeciesFilter] = useState<SpeciesFilter>('all');
  const [cases, setCases] = useState<LabCase[]>(() => ALL_15_LAB_CASES.slice(0, 3));

  // Case investigation state
  const [currentCaseIndex, setCurrentCaseIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [labViewMode, setLabViewMode] = useState<'animal3d' | 'virus3d' | 'tem'>('animal3d');

  // Step-by-step Detective Lab Orders (no immediate spoiler!)
  const [orderedLabTest, setOrderedLabTest] = useState(false);
  const [orderedMicroscopy, setOrderedMicroscopy] = useState(false);

  // Session progress (Client-side accumulated -> 1 batched Firestore write on finish!)
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [clinicalMasterCount, setClinicalMasterCount] = useState(0);
  const [missedCases, setMissedCases] = useState<MissedCase[]>([]);

  const [earnedExp, setEarnedExp] = useState(0);
  const [earnedBiomass, setEarnedBiomass] = useState(0);
  const [dailyInfo, setDailyInfo] = useState<DailyExpInfo | null>(null);
  const [gameOver, setGameOver] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const hasAwardedRef = useRef(false);

  // Hydration-safe initial shuffle on client mount
  useEffect(() => {
    setCases(buildCaseRound(3, 'all'));
  }, []);

  useLiveTracking(
    'lab-detective',
    gameOver
      ? `ปิดคดีแล้ว ${correctCount}/${answeredCount} เคส`
      : `เคสที่: ${currentCaseIndex + 1}/${cases.length} | ถูก: ${correctCount}`
  );

  // Fetch daily cap once on mount (1 Read)
  useEffect(() => {
    if (appUser) {
      getDailyExpInfo(appUser.uid, 'lab-detective').then(setDailyInfo);
    }
  }, [appUser]);

  const resetRound = useCallback((size: number, filter: SpeciesFilter) => {
    setCurrentCaseIndex(0);
    setSelectedAnswer(null);
    setIsCorrect(null);
    setLabViewMode('animal3d');
    setOrderedLabTest(false);
    setOrderedMicroscopy(false);
    setCorrectCount(0);
    setAnsweredCount(0);
    setClinicalMasterCount(0);
    setMissedCases([]);
    setEarnedExp(0);
    setEarnedBiomass(0);
    setGameOver(false);
    hasAwardedRef.current = false;
    setCases(buildCaseRound(size, filter));
  }, []);

  const handleChangeRoundSize = (size: number) => {
    if (answeredCount > 0) return;
    sfx.click();
    setRoundSize(size);
    resetRound(size, speciesFilter);
  };

  const handleChangeSpecies = (filter: SpeciesFilter) => {
    if (answeredCount > 0) return;
    sfx.click();
    setSpeciesFilter(filter);
    resetRound(roundSize, filter);
  };

  // Single atomic Firestore commit at end of round (reduces 3-5 reads + 6-10 writes -> 1 read + 2 writes!)
  const finishInvestigation = useCallback(
    async (finalCorrect: number, finalAnswered: number) => {
      setGameOver(true);
      const intendedExp = finalCorrect * 50;
      if (!appUser || hasAwardedRef.current || intendedExp <= 0) return;

      hasAwardedRef.current = true;
      setIsSaving(true);
      try {
        const res = await awardDailyCappedExp(
          appUser.uid,
          'lab-detective',
          `Lab Detective (${finalCorrect}/${finalAnswered} คดี)`,
          intendedExp,
          intendedExp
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
        console.error('Failed to save Lab Detective session:', err);
      } finally {
        setIsSaving(false);
      }
    },
    [appUser]
  );

  const currentCase = cases[currentCaseIndex] || cases[0];
  const isRevealed = selectedAnswer !== null;

  const handleOrderLabTest = () => {
    sfx.click();
    setOrderedLabTest(true);
  };

  const handleOrderMicroscopy = () => {
    sfx.click();
    setOrderedMicroscopy(true);
    setLabViewMode('virus3d');
  };

  const handleAnswer = (choice: string) => {
    if (selectedAnswer || !currentCase) return;

    setSelectedAnswer(choice);
    const correct = choice === currentCase.answer;
    setIsCorrect(correct);
    setAnsweredCount(prev => prev + 1);
    // Unlock all evidence after submission for review
    setOrderedLabTest(true);
    setOrderedMicroscopy(true);

    if (correct) {
      sfx.correct();
      setCorrectCount(prev => prev + 1);
      if (!orderedLabTest && !orderedMicroscopy) {
        setClinicalMasterCount(prev => prev + 1);
      }
    } else {
      sfx.wrong();
      setMissedCases(prev => [
        ...prev,
        {
          title: currentCase.title,
          species: currentCase.species,
          userAnswer: choice,
          correctAnswer: currentCase.answer,
          explanation: currentCase.explanation,
        },
      ]);
    }
  };

  const handleNext = () => {
    sfx.click();
    if (currentCaseIndex < cases.length - 1) {
      setCurrentCaseIndex(prev => prev + 1);
      setSelectedAnswer(null);
      setIsCorrect(null);
      setOrderedLabTest(false);
      setOrderedMicroscopy(false);
      setLabViewMode('animal3d');
    } else {
      finishInvestigation(correctCount, answeredCount);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // CASE REPORT SUMMARY SCREEN
  // ─────────────────────────────────────────────────────────────────────────────
  if (gameOver) {
    const totalAttempted = Math.max(1, answeredCount);
    const accuracy = Math.round((correctCount / totalAttempted) * 100);

    return (
      <div className="max-w-3xl mx-auto space-y-6 py-10 px-4 pb-24">
        <div className="text-center space-y-4">
          <motion.div
            initial={{ scale: 0, rotate: -15 }}
            animate={{ scale: 1, rotate: 0 }}
            className="w-24 h-24 mx-auto bg-purple-500/20 text-purple-300 border-2 border-purple-500/50 rounded-3xl flex items-center justify-center shadow-[0_0_35px_rgba(168,85,247,0.35)]"
          >
            <Trophy className="w-12 h-12" />
          </motion.div>
          <div>
            <span className="text-xs font-mono font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40">
              Diagnostic Case Report
            </span>
            <h1 className="text-3xl font-black text-white mt-2">ปิดแฟ้มคดีห้องปฏิบัติการเรียบร้อย!</h1>
          </div>
        </div>

        <div className="bg-slate-900/85 border border-purple-500/30 rounded-3xl p-6 space-y-5 shadow-xl">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="text-[11px] font-mono text-slate-400">วินิจฉัยถูก</div>
              <div className="text-2xl font-black text-emerald-400 mt-1">
                {correctCount} <span className="text-xs text-slate-500">/ {totalAttempted}</span>
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="text-[11px] font-mono text-slate-400">ความแม่นยำ</div>
              <div className="text-2xl font-black text-purple-300 mt-1">{accuracy}%</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="text-[11px] font-mono text-slate-400">Clinical Master</div>
              <div className="text-2xl font-black text-amber-400 mt-1 flex items-center justify-center gap-1">
                <Award className="w-5 h-5" /> {clinicalMasterCount}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 text-center">
            {isSaving ? (
              <div className="text-xs font-mono text-purple-300 animate-pulse">
                กำลังบันทึกผลคดีและคำนวณรางวัล...
              </div>
            ) : earnedExp > 0 ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-center gap-3 font-mono">
                  <span className="px-3.5 py-1.5 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-200 font-black text-base">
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
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-300 space-y-1">
                <span className="inline-flex px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
                  โหมดฝึกซ้อม (Practice Mode)
                </span>
                <p className="text-slate-400">
                  {correctCount === 0
                    ? 'ยังไม่มีคดีที่วินิจฉัยถูกในรอบนี้ ลองทบทวนเฉลยด้านล่างแล้วลุยใหม่!'
                    : 'ได้รับ EXP ครบโควตาประจำวันแล้ว (150/150 EXP) ยังสามารถฝึกวินิจฉัยคดีได้ไม่จำกัด'}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Missed Cases Review */}
        {missedCases.length > 0 && (
          <div className="bg-slate-900/80 border border-rose-500/30 rounded-3xl p-5 sm:p-6 space-y-4">
            <h3 className="text-sm sm:text-base font-black text-rose-300 flex items-center gap-2 border-b border-slate-800 pb-3">
              <BookOpen className="w-4 h-4" />
              <span>ทบทวนเคสที่วินิจฉัยพลาด ({missedCases.length} เคส)</span>
            </h3>
            <div className="space-y-3">
              {missedCases.map((m, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white text-sm">{m.title}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-500/30 shrink-0">
                      {m.species}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="p-2 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-300">
                      <span className="font-mono text-[10px] block text-slate-400">คุณวินิจฉัย:</span>
                      {m.userAnswer}
                    </div>
                    <div className="p-2 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 font-bold">
                      <span className="font-mono text-[10px] block text-slate-400">เชื้อก่อโรคที่ถูกต้อง:</span>
                      {m.correctAnswer}
                    </div>
                  </div>
                  <p className="text-slate-300 leading-relaxed pt-1 border-t border-slate-800/80">
                    <strong className="text-purple-300">คำอธิบาย:</strong> {m.explanation}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row justify-center gap-3 max-w-md mx-auto">
          <Button
            onClick={() => {
              sfx.click();
              resetRound(roundSize, speciesFilter);
            }}
            size="lg"
            className="font-bold flex-1 bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-500 hover:to-cyan-500 text-white"
          >
            <RotateCcw className="w-4 h-4 mr-2" /> รับคดีชุดใหม่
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

  const virusType = familyToVirusType(currentCase?.answer || currentCase?.title || '');

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-24 pt-4 px-2">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-3">
          <Link href="/student/play" onClick={() => sfx.click()}>
            <Button variant="ghost" size="icon" className="rounded-full hover:bg-white/10 text-white">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-black text-white tracking-wider uppercase flex items-center gap-2.5">
              <Microscope className="w-7 h-7 text-purple-400" />
              นักสืบห้องแล็บ
            </h1>
            <p className="text-purple-400 font-mono text-xs uppercase tracking-widest mt-0.5">
              Lab Detective • Case {currentCaseIndex + 1}/{cases.length} • Step-by-Step Investigation
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto justify-end">
          {dailyInfo && (
            <span className="text-xs font-mono px-3 py-1.5 rounded-full bg-slate-900 border border-slate-700 text-slate-300">
              {dailyInfo.isCapped ? 'โหมดฝึกซ้อม (โควตาเต็ม)' : `โควตาวันนี้: ${dailyInfo.earnedToday}/${dailyInfo.cap} EXP`}
            </span>
          )}
          {answeredCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                sfx.click();
                finishInvestigation(correctCount, answeredCount);
              }}
              className="text-xs font-mono border-slate-700 hover:bg-slate-800 text-slate-300"
            >
              <LogOut className="w-3.5 h-3.5 mr-1 text-amber-400" /> ปิดคดี &amp; รับรางวัล
            </Button>
          )}
          <div className="px-4 py-1.5 rounded-full bg-slate-900 border border-purple-500/40 font-mono text-xs flex items-center gap-2">
            <span className="text-slate-400">ถูก:</span>
            <span className="text-purple-300 font-black text-base">{correctCount}/{answeredCount}</span>
          </div>
        </div>
      </div>

      {/* Round Setup Bar (Species Filter & Round Size — visible before answering first case) */}
      {answeredCount === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/70 border border-slate-800 rounded-2xl p-3 text-xs font-mono">
          <div className="flex items-center gap-2 flex-wrap">
            <Filter className="w-3.5 h-3.5 text-purple-400 shrink-0" />
            {([
              { id: 'all', label: '🌐 ทุกชนิดสัตว์' },
              { id: 'swine', label: '🐖 สุกร' },
              { id: 'poultry', label: '🐔 สัตว์ปีก' },
              { id: 'bovine', label: '🐄 โค-กระบือ' },
              { id: 'companion', label: '🐶 สุนัข/แมว' },
              { id: 'equine', label: '🐴 ม้า' },
            ] as const).map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleChangeSpecies(opt.id)}
                className={`px-2.5 py-1 rounded-lg border transition-all cursor-pointer font-bold ${
                  speciesFilter === opt.id
                    ? 'bg-purple-600/30 border-purple-400 text-purple-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center bg-slate-950 border border-slate-800 rounded-xl p-1">
            <span className="text-slate-500 text-[10px] px-2 font-bold">จำนวนคดี:</span>
            {[3, 5, 10].map(sz => (
              <button
                key={sz}
                type="button"
                onClick={() => handleChangeRoundSize(sz)}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                  roundSize === sz ? 'bg-purple-500 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {sz} เคส
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Investigation Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left Column: Case File & 3D Examination Chamber */}
        <div className="lg:col-span-3 space-y-6">
          <Card className="glass border-purple-500/30 p-0 overflow-hidden relative">
            <div className="bg-purple-900/40 p-4 border-b border-purple-500/30 flex items-center justify-between">
              <div className="flex items-center gap-2 text-purple-300 font-mono text-sm font-bold uppercase tracking-widest">
                <FileText className="w-4 h-4" />
                Confidential Case File #{currentCaseIndex + 1}
              </div>
              <div className="text-xs text-slate-300 font-mono border border-purple-500/40 px-2.5 py-0.5 rounded-full bg-black/40">
                {currentCase.species}
              </div>
            </div>

            <div className="p-5 md:p-7 space-y-6">
              <div>
                <h2 className="text-2xl sm:text-3xl font-black text-white mb-2">{currentCase.title}</h2>
                <div className="inline-flex items-center gap-2 bg-slate-800 text-slate-300 px-3 py-1 rounded-full text-xs font-bold border border-slate-700">
                  <Fingerprint className="w-3.5 h-3.5 text-purple-400" />
                  สปีชีส์: {currentCase.species}
                </div>
              </div>

              {/* 3D Virtual Virology Specimen & Patient Chamber */}
              <div className="w-full bg-slate-950/95 rounded-2xl border border-purple-500/40 relative shadow-2xl p-4 overflow-hidden">
                <div className="w-full flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80 z-20 text-[10px] font-mono">
                  <div className="flex items-center gap-1.5 text-purple-300 font-bold uppercase tracking-wider">
                    <span className="w-2 h-2 rounded-full bg-purple-400 animate-ping inline-block" />
                    <span>{labViewMode === 'animal3d' ? '3D PATIENT SCAN' : '3D VIRION MICROSCOPY'}</span>
                  </div>

                  <div className="flex items-center gap-1 bg-slate-900 border border-slate-700/60 p-0.5 rounded-lg">
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setLabViewMode('animal3d');
                      }}
                      className={`px-2.5 py-0.5 rounded font-bold transition-all flex items-center gap-1 cursor-pointer ${
                        labViewMode === 'animal3d' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Activity className="w-3 h-3" />
                      <span>สัตว์ป่วย 3D</span>
                    </button>

                    <button
                      type="button"
                      disabled={!orderedMicroscopy && !isRevealed}
                      onClick={() => {
                        sfx.click();
                        setLabViewMode('virus3d');
                      }}
                      className={`px-2.5 py-0.5 rounded font-bold transition-all flex items-center gap-1 ${
                        !orderedMicroscopy && !isRevealed
                          ? 'text-slate-600 cursor-not-allowed'
                          : labViewMode === 'virus3d'
                            ? 'bg-purple-600 text-white cursor-pointer'
                            : 'text-slate-400 hover:text-white cursor-pointer'
                      }`}
                      title={!orderedMicroscopy && !isRevealed ? 'กดสั่งส่องกล้องจุลทรรศน์อิเล็กตรอนเพื่อปลดล็อก' : 'ดูแบบจำลอง 3D ไวรัส'}
                    >
                      {!orderedMicroscopy && !isRevealed ? <Lock className="w-3 h-3" /> : <Box className="w-3 h-3" />}
                      <span>ไวรัส 3D</span>
                    </button>

                    <button
                      type="button"
                      disabled={!orderedMicroscopy && !isRevealed}
                      onClick={() => {
                        sfx.click();
                        setLabViewMode('tem');
                      }}
                      className={`px-2.5 py-0.5 rounded font-bold transition-all flex items-center gap-1 ${
                        !orderedMicroscopy && !isRevealed
                          ? 'text-slate-600 cursor-not-allowed'
                          : labViewMode === 'tem'
                            ? 'bg-purple-600 text-white cursor-pointer'
                            : 'text-slate-400 hover:text-white cursor-pointer'
                      }`}
                    >
                      {!orderedMicroscopy && !isRevealed ? <Lock className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      <span>2D TEM</span>
                    </button>
                  </div>
                </div>

                {/* Viewport Stage */}
                <div className="w-full h-56 sm:h-64 my-2 relative flex items-center justify-center">
                  {labViewMode === 'animal3d' ? (
                    <AnimalHologram3D
                      speciesGroup={currentCase.species}
                      animalType={currentCase.species}
                      caseId={currentCase.id}
                      farmHp={isCorrect === false ? 35 : 80}
                      className="w-full h-full"
                    />
                  ) : labViewMode === 'virus3d' ? (
                    <VirusViewer3D type={virusType} color="#a855f7" interactive={true} className="w-full h-full" />
                  ) : (
                    <div className="w-36 h-36 flex flex-col items-center justify-center filter drop-shadow-[0_0_15px_rgba(168,85,247,0.5)]">
                      <SVGVirus type={virusType} className="w-full h-full text-purple-400" />
                      <span className="text-[9px] font-mono text-purple-300 mt-1">TEM NEGATIVE CONTRAST</span>
                    </div>
                  )}
                </div>
              </div>

              {/* History */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-purple-400 font-bold uppercase tracking-widest text-xs border-b border-purple-500/20 pb-1.5">
                  <AlertTriangle className="w-4 h-4" /> ประวัติการป่วย (History)
                </div>
                <p className="text-sm text-slate-200 leading-relaxed pl-4 border-l-2 border-slate-800">
                  {currentCase.history}
                </p>
              </div>

              {/* Clinical Signs */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-purple-400 font-bold uppercase tracking-widest text-xs border-b border-purple-500/20 pb-1.5">
                  <Activity className="w-4 h-4" /> อาการทางคลินิก (Clinical Signs)
                </div>
                <ul className="list-disc list-inside text-sm text-slate-200 leading-relaxed pl-4 space-y-1 border-l-2 border-slate-800">
                  {currentCase.symptoms.map((sym: string, i: number) => (
                    <li key={i}>{sym}</li>
                  ))}
                </ul>
              </div>

              {/* Step-by-Step Lab Orders Panel (Locked until ordered or answered!) */}
              <div className="space-y-3 bg-blue-950/20 p-4 rounded-2xl border border-blue-500/25">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-blue-400 font-bold uppercase tracking-widest text-xs">
                    <Microscope className="w-4 h-4" /> ผลตรวจทางห้องปฏิบัติการ (Lab Orders)
                  </div>
                  {!isRevealed && !orderedLabTest && !orderedMicroscopy && (
                    <span className="text-[10px] font-mono text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full">
                      ⭐ ตอบถูกทันที = Clinical Master
                    </span>
                  )}
                </div>

                {orderedLabTest || isRevealed ? (
                  <p className="text-slate-200 leading-relaxed font-mono text-xs sm:text-sm bg-slate-950/70 p-3 rounded-xl border border-blue-500/20">
                    {currentCase.laboratoryResults}
                  </p>
                ) : (
                  <p className="text-xs text-slate-400 font-mono">
                    🔒 ยังไม่ได้ส่งตรวจแล็บ — กดปุ่มด้านล่างเพื่อสั่งตรวจ PCR / ELISA / Histopathology หรือส่องกล้อง TEM 3D
                  </p>
                )}

                {!isRevealed && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={orderedLabTest}
                      onClick={handleOrderLabTest}
                      className={`py-2 px-3 rounded-xl text-xs font-mono font-bold border flex items-center justify-center gap-1.5 transition-all ${
                        orderedLabTest
                          ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300 cursor-default'
                          : 'bg-blue-600/20 hover:bg-blue-600/30 border-blue-500/50 text-blue-200 cursor-pointer active:scale-95'
                      }`}
                    >
                      <FlaskConical className="w-3.5 h-3.5" />
                      <span>{orderedLabTest ? '✅ ได้รับผลแล็บแล้ว' : '🧪 สั่งตรวจ PCR / ELISA / แล็บ'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={orderedMicroscopy}
                      onClick={handleOrderMicroscopy}
                      className={`py-2 px-3 rounded-xl text-xs font-mono font-bold border flex items-center justify-center gap-1.5 transition-all ${
                        orderedMicroscopy
                          ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300 cursor-default'
                          : 'bg-purple-600/20 hover:bg-purple-600/30 border-purple-500/50 text-purple-200 cursor-pointer active:scale-95'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{orderedMicroscopy ? '✅ ปลดล็อก 3D TEM แล้ว' : '🧬 ส่องกล้อง 3D Virion / TEM'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>

        {/* Right Column: Diagnostic Options & Verdict */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="glass border-purple-500/30 p-6 space-y-5">
            <h3 className="text-base font-black text-white uppercase tracking-widest text-center border-b border-slate-800 pb-3">
              วินิจฉัยเชื้อก่อโรค (Diagnostic Options)
            </h3>

            <div className="space-y-3">
              {currentCase.choices.map((choice: string, idx: number) => {
                const isSelected = selectedAnswer === choice;
                const isCorrectChoice = choice === currentCase.answer;

                let btnStyle =
                  'border-slate-700 bg-slate-900/50 hover:border-purple-500/50 hover:bg-purple-900/20 text-slate-200 cursor-pointer';

                if (isRevealed) {
                  if (isCorrectChoice) {
                    btnStyle = 'border-emerald-500 bg-emerald-500/20 text-white shadow-[0_0_15px_rgba(16,185,129,0.3)]';
                  } else if (isSelected) {
                    btnStyle = 'border-rose-500 bg-rose-500/20 text-white shadow-[0_0_15px_rgba(239,68,68,0.3)]';
                  } else {
                    btnStyle = 'border-slate-800 bg-slate-900/30 text-slate-500 opacity-50';
                  }
                }

                return (
                  <Button
                    key={idx}
                    variant="ghost"
                    className={`w-full text-left justify-start py-4 px-5 h-auto whitespace-normal border-2 transition-all duration-200 font-bold text-sm ${btnStyle}`}
                    onClick={() => handleAnswer(choice)}
                    disabled={isRevealed}
                  >
                    <span className="w-6 h-6 rounded-lg bg-slate-950 border border-slate-700 flex items-center justify-center mr-3 text-xs font-mono shrink-0">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="leading-snug">{choice}</span>
                  </Button>
                );
              })}
            </div>

            <AnimatePresence>
              {isRevealed && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`p-4 rounded-2xl border space-y-2.5 ${
                    isCorrect
                      ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                      : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
                  }`}
                >
                  <div className="flex items-center gap-2 font-black text-sm">
                    {isCorrect ? (
                      <>
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                        <span>วินิจฉัยถูกต้อง! (+50 คะแนน • บันทึกเมื่อปิดรอบ)</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                        <span>วินิจฉัยคลาดเคลื่อน</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{currentCase.explanation}</p>
                  <Button
                    onClick={handleNext}
                    className="w-full mt-2 font-black bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-500 hover:to-cyan-500 text-white cursor-pointer"
                  >
                    <span>{currentCaseIndex < cases.length - 1 ? 'ดำเนินการเคสถัดไป' : 'สรุปรายงานคดีและรับรางวัล'}</span>
                    <ChevronRight className="w-4 h-4 ml-1.5" />
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>
        </div>
      </div>
    </div>
  );
}
