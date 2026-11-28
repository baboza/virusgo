"use client";

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Map as MapIcon,
  Activity,
  AlertTriangle,
  ShieldCheck,
  RefreshCw,
  Layers,
  X,
  Sparkles,
  CheckCircle2,
  ChevronRight,
  BookOpen,
  Filter,
  Box,
  Eye,
  HeartPulse,
  Info
} from 'lucide-react';
import Link from 'next/link';
import { sfx } from '@/utils/sound';
import { useAuth } from '@/contexts/AuthContext';
import { useLiveTracking } from '@/hooks/useLiveTracking';
import { awardDailyCappedExp, getDailyExpInfo, DailyExpInfo } from '@/lib/dailyExpCap';
import {
  OUTBREAK_CASES,
  type OutbreakCase,
  type ScenarioStep,
  type ScenarioOption
} from './casesData';
import { resolveAnimalKind } from '@/components/ui/AnimalHologram3D';

// High-fidelity 3D Animal Hologram Viewer
const AnimalHologram3D = dynamic(() => import('@/components/ui/AnimalHologram3D'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center text-cyan-400 font-mono text-xs gap-2">
      <div className="w-7 h-7 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
      <span className="tracking-widest uppercase">กำลังเชื่อมต่อแบบจำลองสัตว์ 3D...</span>
    </div>
  )
});

// Diagnostic & Physiological Telemetry profiles
const ANIMAL_DIAGNOSTIC_INFO: Record<string, { scientificName: string; keyTarget: string; primaryThreat: string; vitalTemp: string }> = {
  swine: { scientificName: 'Sus scrofa domesticus', keyTarget: 'ทางเดินอาหาร & ปอด (Enteric & Lungs)', primaryThreat: 'PEDV / PRRS / ASF / Erysipelas', vitalTemp: '39.0 - 39.5 °C' },
  poultry: { scientificName: 'Gallus gallus domesticus', keyTarget: 'ถุงลม & หลอดลม (Trachea & Air Sacs)', primaryThreat: 'Avian Influenza / Newcastle Disease', vitalTemp: '41.0 - 42.0 °C' },
  bovine: { scientificName: 'Bos taurus / Bos indicus', keyTarget: 'เยื่อบุช่องปาก & ร่องกีบ (Oral Mucosa & Coronary Band)', primaryThreat: 'FMD / BVDV / Lumpy Skin', vitalTemp: '38.5 - 39.0 °C' },
  canine: { scientificName: 'Canis lupus familiaris', keyTarget: 'ลำไส้เล็ก & ทางเดินหายใจ (Intestinal Crypts & Bronchi)', primaryThreat: 'Parvovirus / Distemper / CIRDC', vitalTemp: '38.0 - 39.2 °C' },
  feline: { scientificName: 'Felis catus', keyTarget: 'เยื่อบุช่องท้อง & เม็ดเลือดขาว (Peritoneum & Leukocytes)', primaryThreat: 'Panleukopenia (FPV) / FIP', vitalTemp: '38.0 - 39.2 °C' },
  equine: { scientificName: 'Equus caballus', keyTarget: 'หลอดเลือดปอด & ช่องเบ้าตา (Microvascular & Supraorbital)', primaryThreat: 'African Horse Sickness (AHSV)', vitalTemp: '37.5 - 38.5 °C' },
  zoonosis: { scientificName: 'One Health Trans-species Nexus', keyTarget: 'ระบบประสาท & น้ำลาย (CNS & Salivary Glands)', primaryThreat: 'Rabies Virus / Zoonotic Flu', vitalTemp: 'Cross-Species Reservoir' },
};

// Re-export for compatibility
export {
  OUTBREAK_CASES,
  type OutbreakCase,
  type ScenarioStep,
  type ScenarioOption
};

const SPECIES_CATEGORIES = [
  { id: 'all', label: 'ทั้งหมด', icon: '🌐', count: OUTBREAK_CASES.length },
  { id: 'swine', label: 'สุกร', icon: '🐷', count: OUTBREAK_CASES.filter(c => c.speciesGroup === 'swine').length },
  { id: 'poultry', label: 'สัตว์ปีก', icon: '🐔', count: OUTBREAK_CASES.filter(c => c.speciesGroup === 'poultry').length },
  { id: 'bovine', label: 'โค/กระบือ', icon: '🐮', count: OUTBREAK_CASES.filter(c => c.speciesGroup === 'bovine').length },
  { id: 'companion', label: 'สัตว์เลี้ยง', icon: '🐶🐱', count: OUTBREAK_CASES.filter(c => c.speciesGroup === 'companion').length },
  { id: 'equine', label: 'ม้า', icon: '🐴', count: OUTBREAK_CASES.filter(c => c.speciesGroup === 'equine').length },
  { id: 'zoonosis', label: 'Zoonosis', icon: '☣️', count: OUTBREAK_CASES.filter(c => c.speciesGroup === 'zoonosis').length },
];

interface DecisionLogItem {
  stepNum: number;
  choiceText: string;
  hpMod: number;
  feedback: string;
  isGood: boolean;
}

export default function OutbreakSim() {
  const { appUser } = useAuth();

  // Selected outbreak case
  const [selectedCaseIndex, setSelectedCaseIndex] = useState(0);
  const [step, setStep] = useState(0);
  const [farmHp, setFarmHp] = useState(80);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<{
    text: string;
    type: 'good' | 'bad';
    hpMod: number;
    expGain: number;
    nextStepIndex: number;
    resultingHp: number;
    resultingScore: number;
  } | null>(null);
  const [decisionLog, setDecisionLog] = useState<DecisionLogItem[]>([]);
  const [completedCaseIds, setCompletedCaseIds] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [dailyInfo, setDailyInfo] = useState<DailyExpInfo | null>(null);
  const [awardedExp, setAwardedExp] = useState<number | null>(null);
  const [awardedBiomass, setAwardedBiomass] = useState<number>(0);

  // Modal & Filter states
  const [showCaseModal, setShowCaseModal] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [hologramMode, setHologramMode] = useState<'3d' | 'telemetry'>('3d');

  // Initialize random scenario + load completed cases from localStorage (0 Firestore reads)
  useEffect(() => {
    const randomIndex = Math.floor(Math.random() * OUTBREAK_CASES.length);
    setSelectedCaseIndex(randomIndex);
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('virusgo_outbreak_completed');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setCompletedCaseIds(parsed);
        }
      } catch (_) {}
    }
  }, []);

  const currentCase = OUTBREAK_CASES[selectedCaseIndex] || OUTBREAK_CASES[0];
  const scenarioSteps = currentCase.steps;
  const currentScenario = scenarioSteps[step];
  const gameOver = step >= scenarioSteps.length || farmHp <= 0;

  // Dynamic choice shuffling: randomly shuffles options per step so good choices are never at fixed position
  const currentOptions = useMemo(() => {
    if (!currentScenario?.options) return [];
    const copy = [...currentScenario.options];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [selectedCaseIndex, step, currentScenario]);

  useLiveTracking(
    'outbreak',
    step >= scenarioSteps.length
      ? `จบซิมูเลชัน: ${currentCase.title} | คะแนน: ${score}`
      : `เคส: ${currentCase.title} | ขั้นที่: ${step + 1} | Farm HP: ${farmHp} | คะแนน: ${score}`
  );

  useEffect(() => {
    if (appUser) {
      getDailyExpInfo(appUser.uid, 'outbreak').then(setDailyInfo);
    }
  }, [appUser]);

  // Restart / Switch Case
  const handleRestartCase = useCallback((caseIndex?: number) => {
    sfx.click();
    let nextIndex = caseIndex !== undefined ? caseIndex : Math.floor(Math.random() * OUTBREAK_CASES.length);
    if (caseIndex === undefined && nextIndex === selectedCaseIndex && OUTBREAK_CASES.length > 1) {
      nextIndex = (nextIndex + 1) % OUTBREAK_CASES.length;
    }
    setSelectedCaseIndex(nextIndex);
    setStep(0);
    setFarmHp(80);
    setScore(0);
    setFeedback(null);
    setDecisionLog([]);
    setIsSaving(false);
    setAwardedExp(null);
    setAwardedBiomass(0);
    setShowCaseModal(false);
  }, [selectedCaseIndex]);

  const handleChoice = (opt: ScenarioOption) => {
    if (feedback) return;
    const isGood = opt.hpMod > 0;
    if (isGood) sfx.correct();
    else sfx.wrong();

    const nextHp = Math.min(100, Math.max(0, farmHp + opt.hpMod));
    const expGain = isGood ? opt.exp : 0;
    const nextScore = score + expGain;
    const nextStepIndex = opt.next - 1;

    setFarmHp(nextHp);
    setScore(nextScore);
    setDecisionLog(prev => [
      ...prev,
      {
        stepNum: step + 1,
        choiceText: opt.text,
        hpMod: opt.hpMod,
        feedback: opt.feedback,
        isGood,
      },
    ]);
    setFeedback({
      text: opt.feedback,
      type: isGood ? 'good' : 'bad',
      hpMod: opt.hpMod,
      expGain,
      nextStepIndex,
      resultingHp: nextHp,
      resultingScore: nextScore,
    });
  };

  const handleProceedNextStep = () => {
    if (!feedback) return;
    sfx.click();
    const { nextStepIndex, resultingHp, resultingScore } = feedback;
    setFeedback(null);
    setStep(nextStepIndex);

    if (nextStepIndex >= scenarioSteps.length || resultingHp <= 0) {
      if (resultingHp > 0 && currentCase?.id) {
        setCompletedCaseIds(prev => {
          const next = prev.includes(currentCase.id) ? prev : [...prev, currentCase.id];
          if (typeof window !== 'undefined') {
            localStorage.setItem('virusgo_outbreak_completed', JSON.stringify(next));
          }
          return next;
        });
      }
      handleGameOver(resultingScore);
    }
  };

  const handleGameOver = async (finalScore: number) => {
    if (appUser && !isSaving && finalScore > 0) {
      setIsSaving(true);
      try {
        const res = await awardDailyCappedExp(appUser.uid, 'outbreak', `Outbreak: ${currentCase.title}`, finalScore, finalScore);
        setAwardedExp(res.awardedExp);
        setAwardedBiomass(res.awardedExp > 0 ? Math.max(5, Math.round(res.awardedExp * 0.8)) : 0);
        setDailyInfo(prev => prev ? {
          ...prev,
          earnedToday: prev.earnedToday + res.awardedExp,
          remainingToday: res.remainingCap,
          isCapped: res.isCapped,
        } : null);
      } catch (e) {
        console.error("Failed to save EXP:", e);
      }
    }
  };

  const filteredCases = useMemo(() => {
    if (selectedFilter === 'all') return OUTBREAK_CASES;
    return OUTBREAK_CASES.filter(c => c.speciesGroup === selectedFilter);
  }, [selectedFilter]);

  if (gameOver) {
    const isVictory = farmHp > 0;
    const isPractice = awardedExp === 0 && score > 0;
    return (
      <div className="max-w-3xl mx-auto text-center space-y-6 py-12 px-3">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className={`w-28 h-28 mx-auto rounded-full flex items-center justify-center mb-4 border-4 ${
            isVictory
              ? 'bg-secondary/20 text-secondary border-secondary shadow-[0_0_30px_rgba(16,185,129,0.3)]'
              : 'bg-danger/20 text-danger border-danger shadow-[0_0_30px_rgba(239,68,68,0.3)]'
          }`}
        >
          {isVictory ? <ShieldCheck className="w-14 h-14" /> : <AlertTriangle className="w-14 h-14" />}
        </motion.div>

        {/* Case Badge Result */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900 border border-slate-700 text-sm font-semibold text-slate-300">
          <span>{currentCase.icon}</span>
          <span>{currentCase.category}</span>
        </div>

        <h1 className={`text-2xl sm:text-3xl md:text-4xl font-black text-glow uppercase ${isVictory ? 'text-secondary' : 'text-danger'}`}>
          {isVictory ? 'ควบคุมการระบาดสำเร็จ' : 'มาตรการล้มเหลว - โรคระบาดลุกลาม'}
        </h1>

        {/* 3D Animal Hologram Debriefing View */}
        <div className="w-56 h-56 mx-auto my-2 relative bg-slate-950/80 rounded-2xl border border-cyan-500/30 shadow-2xl p-2 overflow-hidden">
          <AnimalHologram3D 
            speciesGroup={currentCase.speciesGroup}
            animalType={currentCase.animalType}
            caseId={currentCase.id}
            farmHp={farmHp}
            className="w-full h-full"
          />
          <div className="absolute bottom-1.5 inset-x-0 text-center pointer-events-none">
            <span className="text-[9px] font-mono text-cyan-300 bg-slate-900/90 px-2 py-0.5 rounded-full border border-slate-700">
              สถานะสเปซิเมน: {isVictory ? '🛡️ ควบคุมโรคได้สำเร็จ' : '⚠️ วิกฤต / โรคแพร่กระจาย'}
            </span>
          </div>
        </div>

        {awardedExp !== null && awardedExp > 0 ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-center gap-3 font-mono">
              <span className="px-4 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black text-lg">
                +{awardedExp} EXP
              </span>
              {awardedBiomass > 0 && (
                <span className="px-4 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 font-black text-lg">
                  🧬 +{awardedBiomass} Empire Biomass
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 font-sans">
              โควตา EXP วันนี้: {dailyInfo?.earnedToday || awardedExp} / {dailyInfo?.cap || 150} EXP • เคลียร์แล้ว {completedCaseIds.length}/{OUTBREAK_CASES.length} เคส
            </p>
          </div>
        ) : isPractice ? (
          <div className="space-y-2 bg-slate-900/60 p-4 rounded-2xl border border-cyan-500/30 max-w-lg mx-auto">
            <span className="inline-block px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-xs font-bold uppercase tracking-wider">
              🎮 โหมดฝึกฝน (Practice Mode)
            </span>
            <p className="text-slate-300 text-sm">
              คุณได้รับ EXP โหมดควบคุมการระบาดครบโควตาประจำวันแล้ว (150/150 EXP) แต่ยังสามารถจำลองสถานการณ์ทบทวนได้ไม่จำกัด!
            </p>
          </div>
        ) : (
          <p className="text-slate-400 text-sm">คะแนนรวม: {score} แต้ม</p>
        )}

        {/* Decision Debriefing Timeline */}
        {decisionLog.length > 0 && (
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 text-left space-y-3">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-2 border-b border-slate-800 pb-2">
              <BookOpen className="w-4 h-4" />
              <span>สรุปลำดับการตัดสินใจ (Epidemiology Debriefing Timeline)</span>
            </div>
            <div className="space-y-2.5">
              {decisionLog.map((d, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-xl border text-xs space-y-1 ${
                    d.isGood
                      ? 'bg-emerald-950/30 border-emerald-500/30'
                      : 'bg-rose-950/30 border-rose-500/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-mono font-bold">
                    <span className={d.isGood ? 'text-emerald-300' : 'text-rose-300'}>
                      ขั้นที่ {d.stepNum}: {d.isGood ? '✅ มาตรการเหมาะสม' : '❌ มาตรการผิดพลาด'}
                    </span>
                    <span className={d.hpMod >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                      HP {d.hpMod >= 0 ? `+${d.hpMod}%` : `${d.hpMod}%`}
                    </span>
                  </div>
                  <div className="text-white font-semibold">{d.choiceText}</div>
                  <div className="text-slate-300 leading-relaxed">{d.feedback}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap justify-center gap-3 pt-3">
          <Button
            onClick={() => handleRestartCase()}
            size="lg"
            className="font-bold uppercase tracking-wider bg-secondary text-black hover:bg-secondary/80 flex items-center gap-2 shadow-lg shadow-emerald-500/20"
          >
            <RefreshCw className="w-5 h-5" /> สุ่มเคสใหม่
          </Button>

          <Button
            onClick={() => setShowCaseModal(true)}
            size="lg"
            variant="outline"
            className="font-bold uppercase tracking-wider border-cyan-500/50 text-cyan-300 hover:bg-cyan-500/10 flex items-center gap-2"
          >
            <Layers className="w-5 h-5" /> เลือกเคสอื่น (12 เคส)
          </Button>

          <Link href="/student/play">
            <Button variant="outline" size="lg" className="font-bold uppercase tracking-wider text-white border-slate-700 hover:bg-slate-800">
              กลับสู่ฐาน
            </Button>
          </Link>
        </div>

        {/* Case Quick Grid */}
        <div className="pt-8 border-t border-slate-800 text-left">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-slate-400 uppercase">
              <Layers className="w-4 h-4 text-cyan-400" /> คลังเคสจำลองสถานการณ์ระบาดวิทยา (12 เคส):
            </div>
            <button
              onClick={() => setShowCaseModal(true)}
              className="text-xs text-cyan-400 hover:underline flex items-center gap-1 font-semibold"
            >
              ดูทั้งหมด <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {OUTBREAK_CASES.map((c, idx) => (
              <button
                key={c.id}
                onClick={() => handleRestartCase(idx)}
                className={`p-3 rounded-xl border text-left transition-all flex items-center gap-3 ${
                  idx === selectedCaseIndex
                    ? 'border-secondary bg-secondary/10 text-white shadow-[0_0_15px_rgba(16,185,129,0.2)]'
                    : 'border-slate-800 bg-slate-900/50 hover:border-cyan-500/40 hover:bg-slate-800/60 text-slate-300'
                }`}
              >
                <span className="text-2xl shrink-0">{c.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold truncate text-white">{c.title}</div>
                  <div className="text-[10px] text-slate-400 truncate">{c.subtitle}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Case Selector Modal */}
        {renderCaseModal()}
      </div>
    );
  }

  function renderCaseModal() {
    return (
      <AnimatePresence>
        {showCaseModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/80 backdrop-blur-md"
            onClick={() => setShowCaseModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="bg-slate-950 border border-cyan-500/30 rounded-2xl w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden"
            >
              {/* Modal Header */}
              <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-slate-900/60">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
                    <Layers className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                      เลือกเคสสอบสวนการระบาด (Outbreak Scenarios)
                    </h2>
                    <p className="text-xs text-slate-400">
                      มีทั้งหมด 12 วิกฤตการณ์ ครอบคลุมปศุสัตว์ สัตว์เลี้ยง และโรคสัตว์สู่คน (One Health)
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowCaseModal(false)}
                  className="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Species Filter Tabs */}
              <div className="p-3 bg-slate-900/30 border-b border-slate-800/60 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                {SPECIES_CATEGORIES.map(cat => {
                  const isActive = selectedFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => {
                        sfx.click();
                        setSelectedFilter(cat.id);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-cyan-500 text-black shadow-md shadow-cyan-500/20'
                          : 'bg-slate-900/70 border border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span>{cat.icon}</span>
                      <span>{cat.label}</span>
                      <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isActive ? 'bg-black/20 text-black' : 'bg-slate-800 text-slate-400'}`}>
                        {cat.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Cases Grid */}
              <div className="p-4 overflow-y-auto max-h-[60vh] space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredCases.map((c) => {
                    const idx = OUTBREAK_CASES.findIndex(x => x.id === c.id);
                    const isCurrent = idx === selectedCaseIndex;
                    return (
                      <div
                        key={c.id}
                        onClick={() => handleRestartCase(idx)}
                        className={`p-4 rounded-xl border text-left transition-all cursor-pointer relative group flex flex-col justify-between ${
                          isCurrent
                            ? 'border-secondary bg-secondary/10 shadow-[0_0_20px_rgba(16,185,129,0.15)]'
                            : 'border-slate-800 bg-slate-900/40 hover:border-cyan-500/50 hover:bg-slate-900/80'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-2xl">{c.icon}</span>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-black/40 text-cyan-300 border border-cyan-500/30">
                                {c.animalType}
                              </span>
                              {isCurrent && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-secondary/20 text-secondary border border-secondary/40 flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3" /> กำลังเล่น
                                </span>
                              )}
                              {!isCurrent && completedCaseIds.includes(c.id) && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 flex items-center gap-1">
                                  ✅ เคลียร์แล้ว
                                </span>
                              )}
                            </div>
                          </div>

                          <h3 className="text-sm sm:text-base font-bold text-white group-hover:text-cyan-300 transition-colors">
                            {c.title}
                          </h3>
                          <p className="text-xs text-slate-400 font-mono mt-0.5 line-clamp-1">
                            {c.subtitle}
                          </p>
                          <p className="text-[11px] text-slate-400/80 mt-2 line-clamp-2 leading-relaxed">
                            {c.steps[0]?.text.slice(0, 110)}...
                          </p>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-slate-800/60 flex items-center justify-between text-[11px] text-slate-400">
                          <span>{c.steps.length} ขั้นตอนการจำลอง</span>
                          <span className="text-cyan-400 font-semibold group-hover:translate-x-1 transition-transform flex items-center gap-0.5">
                            เริ่มเคสนี้ <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-24 pt-4 px-2">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/student/play" onClick={() => sfx.click()}>
          <Button variant="ghost" size="icon" className="rounded-full hover:bg-white/10">
            <ArrowLeft className="w-5 h-5 text-white" />
          </Button>
        </Link>
        <div className="font-bold text-accent text-glow-accent flex items-center gap-2 tracking-widest uppercase text-sm sm:text-base">
          <MapIcon className="w-5 h-5 animate-pulse" /> Outbreak Simulator
        </div>
        <div className="flex items-center gap-3">
          {dailyInfo && (
            <span className="text-xs font-mono px-3 py-1 rounded-full bg-slate-900 border border-slate-700 text-slate-300">
              {dailyInfo.isCapped ? 'โหมดฝึกซ้อม (โควตาเต็ม)' : `โควตาวันนี้: ${dailyInfo.earnedToday}/${dailyInfo.cap} EXP`}
            </span>
          )}
          <div className="font-black text-primary text-xl">{score} แต้ม</div>
        </div>
      </div>

      {/* Active Case Banner */}
      <Card className={`p-4 bg-gradient-to-r ${currentCase.color} border flex flex-wrap items-center justify-between gap-3 shadow-lg`}>
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-slate-900/80 border border-white/10 flex items-center justify-center text-2xl shadow-inner shrink-0">
            {currentCase.icon}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-black/40 text-cyan-300 border border-cyan-500/30">
                {currentCase.animalType}
              </span>
              <span className="text-xs text-slate-300 font-mono">
                ขั้นตอนที่ {step + 1} / {scenarioSteps.length}
              </span>
            </div>
            <h1 className="text-base sm:text-lg font-black text-white tracking-wide mt-0.5">
              {currentCase.title}
            </h1>
            <p className="text-xs text-slate-300/80 font-mono">{currentCase.subtitle}</p>
          </div>
        </div>

        {/* Action Buttons: Choose Specific Case & Random Case */}
        <div className="flex items-center gap-2 ml-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              sfx.click();
              setShowCaseModal(true);
            }}
            className="border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-xs font-semibold text-cyan-300 gap-1.5"
          >
            <Layers className="w-3.5 h-3.5" /> เลือกเคส (12)
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleRestartCase()}
            className="border-slate-700 hover:border-slate-600 hover:bg-slate-800 text-xs font-semibold text-slate-300 gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> สุ่มเคสใหม่
          </Button>
        </div>
      </Card>

      {/* Farm Health HUD */}
      <Card className="p-4 glass-neon border-primary/30 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Activity className={`w-6 h-6 ${farmHp > 50 ? 'text-secondary' : 'text-danger animate-pulse'}`} />
          <span className="font-bold text-white tracking-widest uppercase text-xs sm:text-sm">
            ความมั่นคงปลอดภัยทางชีวภาพ (Biosecurity Integrity)
          </span>
        </div>
        <div className="w-1/3 sm:w-1/2 bg-slate-900 rounded-full h-4 border border-slate-700 relative overflow-hidden">
          <motion.div
            className={`absolute top-0 bottom-0 left-0 ${farmHp > 50 ? 'bg-secondary' : farmHp > 20 ? 'bg-orange-500' : 'bg-danger'}`}
            animate={{ width: `${farmHp}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>
        <div className="font-mono font-bold w-12 text-right text-white">{farmHp}%</div>
      </Card>

      {/* Question / Choice Container */}
      <AnimatePresence mode="wait">
        {!feedback ? (
          <motion.div
            key={`${currentCase.id}-${step}`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: -50 }}
          >
            {(() => {
              const animalKind = resolveAnimalKind(currentCase.speciesGroup, currentCase.animalType, currentCase.id);
              const diag = ANIMAL_DIAGNOSTIC_INFO[animalKind] || ANIMAL_DIAGNOSTIC_INFO.swine;
              const isAlert = farmHp <= 50;

              return (
                <Card className="p-5 sm:p-7 glass-neon shadow-2xl border-slate-800 relative overflow-hidden rounded-3xl">
                  <div className="scanlines" />
                  
                  <div className="relative z-10 flex flex-col lg:flex-row gap-6 items-start">
                    
                    {/* Left: 3D Animal Hologram Diagnostic Chamber */}
                    <div className="w-full lg:w-[320px] shrink-0 flex flex-col items-center bg-slate-950/95 rounded-2xl border border-cyan-500/40 relative p-3.5 shadow-2xl overflow-hidden">
                      {/* Corner Accents */}
                      <div className="absolute top-2 left-2 w-3.5 h-3.5 border-t-2 border-l-2 border-cyan-400/80" />
                      <div className="absolute top-2 right-2 w-3.5 h-3.5 border-t-2 border-r-2 border-cyan-400/80" />
                      <div className="absolute bottom-2 left-2 w-3.5 h-3.5 border-b-2 border-l-2 border-cyan-400/80" />
                      <div className="absolute bottom-2 right-2 w-3.5 h-3.5 border-b-2 border-r-2 border-cyan-400/80" />

                      {/* Sweeping Laser Scanner Bar */}
                      <motion.div 
                        className="absolute left-2 right-2 h-0.5 bg-gradient-to-r from-cyan-500 via-emerald-400 to-cyan-500 shadow-[0_0_12px_rgba(6,182,212,0.9)] z-20 pointer-events-none"
                        animate={{ top: ['10%', '88%', '10%'] }}
                        transition={{ duration: 3.5, repeat: Infinity, ease: "linear" }}
                      />

                      {/* Chamber Header & Mode Switch */}
                      <div className="w-full flex items-center justify-between pb-2 border-b border-slate-800/80 z-20 text-[10px] font-mono">
                        <span className="text-cyan-400 font-bold flex items-center gap-1.5 uppercase truncate max-w-[170px]">
                          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping inline-block shrink-0" />
                          <span className="truncate">{currentCase.animalType}</span>
                        </span>

                        <div className="flex items-center gap-1 bg-slate-900 border border-slate-700/60 p-0.5 rounded-lg shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              sfx.click();
                              setHologramMode('3d');
                            }}
                            className={`px-2 py-0.5 rounded font-bold transition-all flex items-center gap-1 ${
                              hologramMode === '3d'
                                ? 'bg-cyan-500 text-slate-950 shadow-sm'
                                : 'text-slate-400 hover:text-white'
                            }`}
                            title="ดูโฮโลแกรม 3D สัตว์ป่วยหมุน 360 องศา"
                          >
                            <Box className="w-3 h-3" />
                            <span>3D</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              sfx.click();
                              setHologramMode('telemetry');
                            }}
                            className={`px-2 py-0.5 rounded font-bold transition-all flex items-center gap-1 ${
                              hologramMode === 'telemetry'
                                ? 'bg-cyan-500 text-slate-950 shadow-sm'
                                : 'text-slate-400 hover:text-white'
                            }`}
                            title="ดูข้อมูลกายวิภาคและเป้าหมายของโรค"
                          >
                            <Info className="w-3 h-3" />
                            <span>ข้อมูล</span>
                          </button>
                        </div>
                      </div>

                      {/* Center Stage: 3D Hologram or Telemetry Data */}
                      <div className="w-full h-60 sm:h-64 my-1.5 relative flex items-center justify-center">
                        {hologramMode === '3d' ? (
                          <AnimalHologram3D 
                            speciesGroup={currentCase.speciesGroup}
                            animalType={currentCase.animalType}
                            caseId={currentCase.id}
                            farmHp={farmHp}
                            className="w-full h-full"
                          />
                        ) : (
                          <div className="w-full h-full p-3 bg-slate-900/90 rounded-xl border border-slate-800 flex flex-col justify-between text-[11px] font-mono text-left">
                            <div className="space-y-2">
                              <div>
                                <span className="text-[10px] text-slate-500 uppercase block">ชื่อวิทยาศาสตร์ (Taxon):</span>
                                <span className="text-cyan-300 italic font-bold">{diag.scientificName}</span>
                              </div>
                              <div>
                                <span className="text-[10px] text-slate-500 uppercase block">อุณหภูมิปกติ (Normal Temp):</span>
                                <span className="text-emerald-400 font-bold">{diag.vitalTemp}</span>
                              </div>
                              <div>
                                <span className="text-[10px] text-slate-500 uppercase block">อวัยวะเป้าหมายหลัก (Target System):</span>
                                <span className="text-amber-300">{diag.keyTarget}</span>
                              </div>
                            </div>
                            <div className="pt-2 border-t border-slate-800 text-[10px] text-slate-400">
                              <span className="text-rose-400 font-bold">ภัยคุกคามสำคัญ:</span> {diag.primaryThreat}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Chamber Telemetry Footer */}
                      <div className="w-full pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono z-20">
                        <span className="text-slate-400 flex items-center gap-1.5">
                          <HeartPulse className={`w-3.5 h-3.5 ${isAlert ? 'text-rose-500 animate-pulse' : 'text-emerald-400'}`} />
                          <span className={isAlert ? 'text-rose-400 font-bold' : 'text-slate-300'}>
                            {isAlert ? 'BIOLOGICAL RISK' : 'VITALS MONITORED'}
                          </span>
                        </span>
                        <span className="text-cyan-300 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-800/40 font-bold">
                          HP: {farmHp}%
                        </span>
                      </div>
                    </div>

                    {/* Right: Incident Briefing & Decision Options */}
                    <div className="flex-1 w-full space-y-5">
                      <div className="flex items-center justify-between text-xs font-mono text-cyan-400 pb-2 border-b border-slate-800">
                        <span>🚨 รายงานสถานการณ์ฉุกเฉิน (INCIDENT REPORT #{step + 1} / {scenarioSteps.length})</span>
                        <span className="text-slate-400">{currentCase.subtitle}</span>
                      </div>

                      <h2 className="text-base sm:text-lg md:text-xl font-medium text-white mb-6 leading-relaxed font-mono">
                        {">"} {currentScenario?.text}
                        <motion.span
                          animate={{ opacity: [0, 1, 0] }}
                          transition={{ repeat: Infinity, duration: 0.8 }}
                        >_</motion.span>
                      </h2>

                      <div className="space-y-3 sm:space-y-4">
                        {currentOptions.map((opt, idx) => (
                          <Button
                            key={idx}
                            variant="ghost"
                            className="w-full justify-start text-left h-auto py-3.5 sm:py-4 px-4 sm:px-6 border-2 border-slate-800 text-slate-300 hover:border-cyan-400/60 hover:bg-cyan-500/10 hover:text-white transition-all group rounded-2xl"
                            onClick={() => handleChoice(opt)}
                          >
                            <span className="text-cyan-400 font-mono mr-3 group-hover:scale-110 transition-transform shrink-0 font-bold">
                              [{idx + 1}]
                            </span>
                            <span className="whitespace-normal leading-relaxed text-sm sm:text-base">
                              {opt.text}
                            </span>
                          </Button>
                        ))}
                      </div>
                    </div>

                  </div>
                </Card>
              );
            })()}
          </motion.div>
        ) : (
          <motion.div
            key="feedback"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className={`p-6 sm:p-8 rounded-3xl border-2 text-center shadow-xl space-y-4 ${
              feedback?.type === 'good'
                ? 'bg-secondary/10 border-secondary text-secondary shadow-[0_0_30px_rgba(16,185,129,0.2)]'
                : 'bg-danger/10 border-danger text-danger shadow-[0_0_30px_rgba(239,68,68,0.2)]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-xs">
              <span className={`px-3 py-1 rounded-full font-black border ${
                feedback.hpMod >= 0
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                  : 'bg-rose-500/20 border-rose-400 text-rose-300'
              }`}>
                Biosecurity HP: {feedback.hpMod >= 0 ? `+${feedback.hpMod}%` : `${feedback.hpMod}%`} (คงเหลือ {feedback.resultingHp}%)
              </span>
              {feedback.expGain > 0 && (
                <span className="px-3 py-1 rounded-full font-black bg-amber-500/20 border border-amber-400 text-amber-300">
                  +{feedback.expGain} แต้ม
                </span>
              )}
            </div>

            <h3 className="text-xl sm:text-2xl font-black uppercase tracking-widest">
              {feedback?.type === 'good' ? 'SYSTEM OPTIMAL (การตัดสินใจถูกต้อง)' : 'CRITICAL ERROR (ข้อผิดพลาดร้ายแรง)'}
            </h3>
            <p className="text-sm sm:text-base font-mono text-white/90 max-w-2xl mx-auto leading-relaxed">
              {feedback?.text}
            </p>

            <div className="pt-2">
              <Button
                size="lg"
                onClick={handleProceedNextStep}
                className={`font-black uppercase tracking-wider px-8 cursor-pointer active:scale-95 ${
                  feedback.type === 'good'
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-rose-600 hover:bg-rose-500 text-white'
                }`}
              >
                <span>
                  {feedback.nextStepIndex >= scenarioSteps.length || feedback.resultingHp <= 0
                    ? 'สรุปผลการควบคุมการระบาด'
                    : 'ดำเนินการขั้นต่อไป'}
                </span>
                <ChevronRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Case Selector Modal */}
      {renderCaseModal()}
    </div>
  );
}
