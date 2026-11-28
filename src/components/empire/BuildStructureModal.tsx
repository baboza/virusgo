"use client";

import React from 'react';
import { Building2, Sparkles, X } from 'lucide-react';
import { DEFENSE_STRUCTURES } from '@/lib/empireConstants';

interface BuildStructureModalProps {
  isOpen: boolean;
  userBiomass: number;
  buildingInProgress: boolean;
  onBuild: (structId: string) => void;
  onClose: () => void;
}

export function BuildStructureModal({
  isOpen,
  userBiomass,
  buildingInProgress,
  onBuild,
  onClose,
}: BuildStructureModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="max-w-xl w-full p-6 sm:p-8 rounded-3xl bg-slate-900 border border-cyan-500/50 shadow-2xl space-y-5 animate-in fade-in zoom-in duration-200">
        <div className="flex items-center justify-between border-b border-cyan-500/20 pb-3">
          <div className="flex items-center gap-2 text-cyan-400 font-bold text-sm">
            <Building2 className="w-5 h-5" />
            <span>สถาปนาป้อมปราการชีวภาพ (BIO-DEFENSE WORKSHOP)</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Biomass Balance Pill (0 EXP Burn!) */}
        <div className="p-3 rounded-2xl bg-emerald-950/50 border border-emerald-500/30 flex items-center justify-between text-xs font-mono">
          <span className="text-emerald-300 flex items-center gap-1.5 font-bold">
            <Sparkles className="w-4 h-4" />
            ใช้ Biomass ก่อสร้าง (ไม่หัก EXP หลัก!)
          </span>
          <span className="text-white font-black">
            คงเหลือ: <span className="text-emerald-300">{userBiomass.toLocaleString()} Bio</span>
          </span>
        </div>

        <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
          {Object.values(DEFENSE_STRUCTURES).map((struct) => {
            const biomassCost = struct.costExp;
            const canAfford = userBiomass >= biomassCost;

            return (
              <div
                key={struct.id}
                className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 hover:border-cyan-500/40 transition-all flex items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{struct.icon}</span>
                    <h4 className="text-sm font-bold text-white">{struct.name}</h4>
                  </div>
                  <p className="text-xs text-slate-400">{struct.desc}</p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-cyan-400">
                    <span className="text-emerald-400 font-bold">+HP {struct.bonusHp.toLocaleString()}</span>
                    <span>•</span>
                    <span className="text-rose-400 font-bold">+ATK {struct.bonusAtk}</span>
                    <span>•</span>
                    <span className="text-emerald-300 font-bold">ค่าสร้าง: {biomassCost} Biomass</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canAfford || buildingInProgress}
                  onClick={() => onBuild(struct.id)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                    canAfford
                      ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-md hover:scale-105 active:scale-95'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {buildingInProgress ? 'กำลังสร้าง...' : 'สร้าง'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
