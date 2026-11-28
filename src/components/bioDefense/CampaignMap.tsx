"use client";

import React from 'react';
import { motion } from 'framer-motion';
import {
  Star,
  Swords,
  Shield,
  BookOpen,
  Sparkles,
  Play,
  HeartPulse,
  Wind,
  Brain,
  Flame,
  Crown,
  Trophy
} from 'lucide-react';
import { CampaignProgress, DifficultyMode, StageConfig, StageId } from '@/lib/bioDefense/types';
import { STAGES } from '@/lib/bioDefense/stages';
import { getSpentStars, getTotalEarnedStars } from '@/lib/bioDefense/upgrades';

interface CampaignMapProps {
  progress: CampaignProgress;
  selectedStageIdx: number;
  difficulty: DifficultyMode;
  petDisplayName: string;
  petBonusPercent: number;
  onSelectStage: (idx: number) => void;
  onChangeDifficulty: (d: DifficultyMode) => void;
  onLaunchBattle: () => void;
  onOpenUpgrades: () => void;
  onOpenBestiary: () => void;
}

function StageNodeIcon({ id, className = 'w-5 h-5' }: { id: StageId; className?: string }) {
  switch (id) {
    case 'crypts':
      return <HeartPulse className={`${className} text-rose-400`} />;
    case 'alveoli':
      return <Wind className={`${className} text-sky-400`} />;
    case 'cns':
      return <Brain className={`${className} text-purple-400`} />;
    case 'lymphoid':
      return <Shield className={`${className} text-emerald-400`} />;
    case 'outbreak':
      return <Flame className={`${className} text-amber-400`} />;
  }
}

export default function CampaignMap({
  progress,
  selectedStageIdx,
  difficulty,
  petDisplayName,
  petBonusPercent,
  onSelectStage,
  onChangeDifficulty,
  onLaunchBattle,
  onOpenUpgrades,
  onOpenBestiary,
}: CampaignMapProps) {
  const totalStars = getTotalEarnedStars(progress);
  const spentStars = getSpentStars(progress.upgrades);
  const availableStars = Math.max(0, totalStars - spentStars);
  const stage: StageConfig = STAGES[selectedStageIdx] || STAGES[0];
  const stageStars = progress.stars[stage.id] || 0;
  const stageBest = progress.bestScores[stage.id] || 0;

  return (
    <div className="space-y-4">
      {/* ── KINGDOM RUSH CAMPAIGN WORLD MAP CANVAS ────────────────────────── */}
      <div className="relative rounded-3xl border border-teal-500/30 bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950/50 p-4 sm:p-6 overflow-hidden shadow-2xl">
        {/* Background Bio-Radar Grid */}
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 60%, rgba(20,184,166,0.28), transparent 40%), radial-gradient(circle at 80% 35%, rgba(244,63,94,0.25), transparent 40%)',
          }}
        />

        {/* Top Campaign Status Bar */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800/80">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-mono font-black flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>{totalStars} / {STAGES.length * 3} ดาว</span>
            </span>
            <span className="px-3 py-1 rounded-full bg-purple-500/15 border border-purple-500/40 text-purple-200 text-xs font-mono font-bold flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5 text-purple-400" />
              <span>Hero: {petDisplayName} (+{petBonusPercent}% ATK)</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenUpgrades}
              className="px-3.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-black flex items-center gap-1.5 transition cursor-pointer relative"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>อัปเกรดถาวร</span>
              {availableStars > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 font-mono text-[10px] font-black animate-pulse">
                  +{availableStars}⭐
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenBestiary}
              className="px-3.5 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
              <span>คู่มือไวรัส</span>
            </button>
          </div>
        </div>

        {/* Interactive Node Map (Desktop Visual Map) */}
        <div className="relative z-10 mt-4 h-56 sm:h-64 rounded-2xl bg-slate-950/75 border border-slate-800/90 overflow-hidden">
          {/* Connecting SVG Campaign Road */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path
              d={`M ${STAGES.map((s) => `${s.mapCoord.x} ${s.mapCoord.y}`).join(' L ')}`}
              fill="none"
              stroke="rgba(45, 212, 191, 0.35)"
              strokeWidth="1.2"
              strokeDasharray="2.5 2"
            />
          </svg>

          {STAGES.map((st, idx) => {
            const earned = progress.stars[st.id] || 0;
            const isSelected = idx === selectedStageIdx;
            const isMultiLane = st.desktopMap.lanes.length > 1;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectStage(idx)}
                style={{ left: `${st.mapCoord.x}%`, top: `${st.mapCoord.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer focus:outline-none"
              >
                <motion.div
                  whileHover={{ scale: 1.12 }}
                  whileTap={{ scale: 0.96 }}
                  className={`relative flex flex-col items-center`}
                >
                  {/* 3-Star Crown above node */}
                  <div className="flex items-center gap-0.5 mb-1">
                    {[1, 2, 3].map((n) => (
                      <Star
                        key={n}
                        className={`w-3 h-3 ${
                          earned >= n ? 'fill-amber-400 text-amber-400' : 'text-slate-700'
                        }`}
                      />
                    ))}
                  </div>

                  {/* Stage Flag Circle */}
                  <div
                    className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border-2 flex items-center justify-center shadow-xl transition-all ${
                      isSelected
                        ? 'bg-teal-500/25 border-teal-300 ring-4 ring-teal-400/30 shadow-[0_0_24px_rgba(45,212,191,0.55)]'
                        : earned > 0
                        ? 'bg-emerald-950/80 border-emerald-400/70'
                        : 'bg-slate-900/95 border-slate-700 group-hover:border-teal-400/70'
                    }`}
                  >
                    <StageNodeIcon id={st.id} className="w-5 h-5 sm:w-6 sm:h-6" />
                  </div>

                  {/* Stage Label Pill */}
                  <div
                    className={`mt-1.5 px-2 py-0.5 rounded-lg text-[10px] sm:text-xs font-black whitespace-nowrap border ${
                      isSelected
                        ? 'bg-teal-400 text-slate-950 border-teal-200'
                        : 'bg-slate-950/90 text-slate-200 border-slate-800'
                    }`}
                  >
                    {st.shortTab}
                    {isMultiLane && <span className="ml-1 text-[9px] text-amber-300 font-mono">2L</span>}
                  </div>
                </motion.div>
              </button>
            );
          })}
        </div>

        {/* Selected Stage Mission Briefing Card */}
        <div className="relative z-10 mt-4 p-4 sm:p-5 rounded-2xl bg-slate-950/90 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/40 text-[11px] font-mono font-bold">
                STAGE {stage.stageNum} • {stage.waves.length} WAVES
              </span>
              {stage.desktopMap.lanes.length > 1 && (
                <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[11px] font-mono font-bold">
                  ⚔️ 2 เส้นทางบุกพร้อมกัน!
                </span>
              )}
              {stageStars > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[11px] font-mono font-bold flex items-center gap-1">
                  <Trophy className="w-3 h-3" /> Best: {stageBest.toLocaleString()} pts ({stageStars}⭐)
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-2xl font-black text-white">{stage.name}</h2>
            <p className="text-xs sm:text-sm text-slate-300">{stage.nameTh}</p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            {/* Difficulty Selector */}
            <div className="flex rounded-xl bg-slate-900 p-1 border border-slate-800 text-xs font-bold">
              <button
                type="button"
                onClick={() => onChangeDifficulty('normal')}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  difficulty === 'normal'
                    ? 'bg-teal-500 text-slate-950 font-black'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Normal
              </button>
              <button
                type="button"
                onClick={() => onChangeDifficulty('veteran')}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1 ${
                  difficulty === 'veteran'
                    ? 'bg-rose-500 text-white font-black'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Veteran (+25% EXP)</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onLaunchBattle}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(16,185,129,0.4)] active:scale-95 transition cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>เข้าสู่สมรภูมิ (+{difficulty === 'veteran' ? Math.round(stage.expReward * 1.25) : stage.expReward} EXP)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
