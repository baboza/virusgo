"use client";

import React from 'react';
import { Radio, X, CheckCircle2 } from 'lucide-react';

export interface ScoutQuestion {
  q: string;
  options: string[];
  answer: number;
  explanation?: string;
}

interface ScoutQuizModalProps {
  isOpen: boolean;
  question: ScoutQuestion | null;
  scoutChoice: number | null;
  isScouting: boolean;
  scoutFeedback: string | null;
  onAnswer: (idx: number) => void;
  onClose: () => void;
}

export function ScoutQuizModal({
  isOpen,
  question,
  scoutChoice,
  isScouting,
  scoutFeedback,
  onAnswer,
  onClose,
}: ScoutQuizModalProps) {
  if (!isOpen || !question) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="max-w-xl w-full p-6 sm:p-8 rounded-3xl bg-slate-900 border border-emerald-500/50 shadow-2xl space-y-5 animate-in fade-in zoom-in duration-200">
        <div className="flex items-center justify-between border-b border-emerald-500/20 pb-3">
          <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
            <Radio className="w-5 h-5 animate-pulse" />
            <span>ภารกิจโดรนสอดแนมหมอก (BIO-RADAR DRONE)</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <span className="text-xs font-mono text-slate-400">
            คำถามจูนคลื่นสัญญาณเรดาร์ (+25 EXP • +35 Biomass):
          </span>
          <h3 className="text-base sm:text-lg font-black text-white mt-1 leading-relaxed">
            {question.q}
          </h3>
        </div>

        <div className="space-y-2.5">
          {question.options.map((opt, idx) => {
            const isSelected = scoutChoice === idx;
            const isCorrect = idx === question.answer;

            let btnStyle = 'bg-slate-950/80 hover:bg-slate-800 border-slate-700/80 text-slate-200';
            if (isScouting && isSelected) {
              btnStyle = isCorrect
                ? 'bg-emerald-600 text-white border-emerald-400 scale-[1.02]'
                : 'bg-rose-600 text-white border-rose-400';
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={isScouting}
                onClick={() => onAnswer(idx)}
                className={`w-full p-4 rounded-2xl border text-left text-sm font-semibold transition-all flex items-center justify-between cursor-pointer ${btnStyle}`}
              >
                <span>{opt}</span>
                {isScouting && isSelected && (
                  isCorrect ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                  ) : (
                    <X className="w-5 h-5 text-rose-300 shrink-0" />
                  )
                )}
              </button>
            );
          })}
        </div>

        {scoutFeedback && (
          <div className="p-3.5 rounded-2xl bg-slate-950 border border-emerald-500/30 text-xs font-mono text-center text-emerald-300">
            {scoutFeedback}
          </div>
        )}
      </div>
    </div>
  );
}
