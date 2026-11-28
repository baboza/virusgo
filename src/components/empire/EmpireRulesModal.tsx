"use client";

import React from 'react';
import { Building2, Flame, HelpCircle, Radio, Shield, Sparkles, Swords, X } from 'lucide-react';

interface EmpireRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function EmpireRulesModal({ isOpen, onClose }: EmpireRulesModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="max-w-xl w-full p-6 sm:p-8 rounded-3xl bg-slate-900 border border-cyan-500/50 shadow-2xl space-y-4 animate-in fade-in zoom-in duration-200 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-cyan-500/20 pb-3">
          <div className="flex items-center gap-2 text-cyan-400 font-bold text-sm">
            <HelpCircle className="w-5 h-5" />
            <span>คู่มือยุทธการ HoMM VIRUS EMPIRE</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs text-slate-300 leading-relaxed font-mono">
          <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-1">
            <h4 className="font-bold text-emerald-400 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> เศรษฐกิจ Biomass &amp; ปราสาท Citadel (ไม่หัก EXP!)
            </h4>
            <p>
              ใช้ Biomass จากการยึดดินแดน, Outpost, ฝึกทำข้อสอบ VCA/Learn และโดรนสอดแนม เพื่อเกณฑ์ยูนิตสายพันธุ์ Virus Pet (Tier 1–4), อัปเกรด Bioreactor และสร้างป้อมป้องกันโดยไม่หักคะแนน EXP หลัก
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-1">
            <h4 className="font-bold text-rose-400 flex items-center gap-1.5">
              <Swords className="w-4 h-4" /> กลยุทธ์ HoMM, Morale &amp; Bio-Spells
            </h4>
            <p>
              เลือกยูนิตตามบทบาท (Tank -25% DMG, Ranged ไม่โดนสวน, Pierce +15%, Budding เพิ่มพล, Siege +40% ป้อม) ตอบคำถามถูกสะสม Morale เพื่อร่ายเวทชีวภาพ หรือกด Auto-Resolve เมื่อกำลังพลเหนือกว่า 2.2 เท่า
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-1">
            <h4 className="font-bold text-cyan-400 flex items-center gap-1.5">
              <Radio className="w-4 h-4" /> Bio-Radar v2 &amp; หีบสมบัติ (Treasure Chests)
            </h4>
            <p>
              ใช้แถบกรองเรดาร์และปุ่มวาร์ปด่วนเพื่อหา Outpost / Boss ส่งโดรนสอดแนมเปิดหมอก 5×5 (+25 EXP, +35 Biomass) และย้ายฮีโร่ประจำการเพื่อเปิดหมอกรอบตัวอัตโนมัติ
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-1">
            <h4 className="font-bold text-amber-400 flex items-center gap-1.5">
              <Flame className="w-4 h-4" /> ศูนย์กลางชีวะ (Central Core Vault) &amp; เขตปลอดภัย
            </h4>
            <p>
              ขอบแผนที่ 4 ช่องคือเขต Sanctuary Rim สำหรับผู้เล่นใหม่ ส่วนใจกลาง [22,22]–[27,27] มีบอสระดับสูงและรางวัลมหาศาล
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-1">
            <h4 className="font-bold text-teal-400 flex items-center gap-1.5">
              <Building2 className="w-4 h-4" /> ป้อมปราการชีวภาพ (Defense Structures)
            </h4>
            <p>
              สร้างและซ่อมแซมกำแพงชีวภาพด้วย Biomass เพื่อเสริมแนวรับและส่งกองกำลัง Garrison ไปเฝ้าป้อมสำคัญจากหน้าต่าง Citadel
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
