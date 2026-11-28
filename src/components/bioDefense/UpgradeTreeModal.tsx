"use client";

import React from 'react';
import { motion } from 'framer-motion';
import { Star, RotateCcw, X, Sparkles, CheckCircle2 } from 'lucide-react';
import { CampaignProgress, UpgradeTreeState } from '@/lib/bioDefense/types';
import {
  DEFAULT_UPGRADES,
  getSpentStars,
  getTotalEarnedStars,
  UPGRADE_TREES,
} from '@/lib/bioDefense/upgrades';

interface UpgradeTreeModalProps {
  progress: CampaignProgress;
  onUpdateUpgrades: (next: UpgradeTreeState) => void;
  onClose: () => void;
}

export default function UpgradeTreeModal({
  progress,
  onUpdateUpgrades,
  onClose,
}: UpgradeTreeModalProps) {
  const totalStars = getTotalEarnedStars(progress);
  const spentStars = getSpentStars(progress.upgrades);
  const availableStars = Math.max(0, totalStars - spentStars);

  const handleBuyTier = (key: keyof UpgradeTreeState, tierIndex: number, cost: number) => {
    const currentLv = progress.upgrades[key] || 0;
    if (currentLv !== tierIndex || availableStars < cost) return;
    onUpdateUpgrades({
      ...progress.upgrades,
      [key]: currentLv + 1,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/85 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-4xl max-h-[90vh] bg-slate-900 border border-amber-500/40 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">
                ต้นไม้อัปเกรดถาวร (Star Upgrade Tree)
              </h2>
              <p className="text-xs text-slate-400">
                ใช้ดาวที่ได้จากการพิชิตด่านมาเสริมพลังป้อม สกิล และฮีโร่ (รีเซ็ตคืนดาวได้ฟรีตลอดเวลา)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-300 font-mono text-xs font-black flex items-center gap-1.5">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
              <span>คงเหลือ {availableStars} / {totalStars}⭐</span>
            </div>
            <button
              type="button"
              onClick={() => onUpdateUpgrades({ ...DEFAULT_UPGRADES })}
              disabled={spentStars === 0}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
              title="รีเซ็ตคืนดาวทั้งหมดฟรี"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">รีเซ็ตฟรี</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 5 Upgrade Trees */}
        <div className="p-4 sm:p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {UPGRADE_TREES.map((tree) => {
            const lv = progress.upgrades[tree.key] || 0;
            return (
              <div
                key={tree.key}
                className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <h3 className={`text-sm font-black ${tree.color}`}>{tree.title}</h3>
                  <span className="text-xs font-mono text-slate-400">Lv.{lv}/3</span>
                </div>

                <div className="space-y-2">
                  {tree.tiers.map((tier, idx) => {
                    const isOwned = lv > idx;
                    const isNext = lv === idx;
                    const canBuy = isNext && availableStars >= tier.cost;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={!canBuy}
                        onClick={() => handleBuyTier(tree.key, idx, tier.cost)}
                        className={`w-full text-left p-2.5 rounded-xl border text-xs transition flex items-start justify-between gap-2 ${
                          isOwned
                            ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                            : canBuy
                            ? 'bg-amber-500/15 border-amber-400/60 hover:bg-amber-500/25 text-white cursor-pointer'
                            : 'bg-slate-900/60 border-slate-800 text-slate-500 opacity-65 cursor-not-allowed'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold flex items-center gap-1.5">
                            <span>
                              {idx + 1}. {tier.label}
                            </span>
                          </div>
                          <div className="text-[11px] opacity-85 mt-0.5">{tier.effect}</div>
                        </div>
                        <div className="shrink-0">
                          {isOwned ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-amber-500/40 text-amber-300 font-mono text-[10px] font-black">
                              {tier.cost}⭐
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
