"use client";

import React from 'react';
import { motion } from 'framer-motion';
import { BookOpen, X, Skull, ShieldAlert } from 'lucide-react';
import { VIRAL_BESTIARY } from '@/lib/bioDefense/stages';

interface BestiaryModalProps {
  onClose: () => void;
}

export default function BestiaryModal({ onClose }: BestiaryModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/85 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-4xl max-h-[88vh] bg-slate-900 border border-cyan-500/40 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="p-4 sm:p-5 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-cyan-400" />
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">
                คู่มือไวรัสศัตรู (Viral Bestiary & Counter Guide)
              </h2>
              <p className="text-xs text-slate-400">
                รู้จักจุดอ่อนและโครงสร้างของไวรัสแต่ละชนิดเพื่อเลือกสร้างป้อม Lv.4 ให้ชนะทาง 100%
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
          {VIRAL_BESTIARY.map((v) => (
            <div
              key={v.name}
              className={`p-3.5 rounded-2xl border space-y-1.5 ${
                v.isBoss
                  ? 'bg-rose-950/30 border-rose-500/40'
                  : 'bg-slate-950/80 border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="font-black text-sm text-white flex items-center gap-1.5">
                  <span
                    className="w-3 h-3 rounded-full inline-block shrink-0"
                    style={{ backgroundColor: v.color }}
                  />
                  <span>{v.name}</span>
                  {v.isBoss && <Skull className="w-3.5 h-3.5 text-rose-400" />}
                </div>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-slate-300">
                  {v.kind}
                </span>
              </div>
              <div className="text-[11px] font-mono text-cyan-300">Family: {v.family}</div>
              <div className="text-xs text-amber-300 font-bold flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>แพ้ทาง: {v.weakness}</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{v.clinicalNote}</p>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
