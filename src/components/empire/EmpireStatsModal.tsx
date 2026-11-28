"use client";

import React from 'react';
import Link from 'next/link';
import { BarChart3, Crown, Eye, X } from 'lucide-react';
import { EmpireTile, Guild } from '@/types';
import { getPlayerUniqueColor } from '@/lib/empireConstants';
import { sfx } from '@/utils/sound';

interface EmpireStatsModalProps {
  isOpen: boolean;
  activeMapSize: number;
  exploredPercent: number;
  guilds: Record<string, Guild>;
  topGuilds: { guild: Guild; count: number }[];
  tiles: Record<string, EmpireTile>;
  isGmUser: boolean;
  onJumpToCoord: (x: number, y: number) => void;
  onClose: () => void;
}

export function EmpireStatsModal({
  isOpen,
  activeMapSize,
  exploredPercent,
  guilds,
  topGuilds,
  tiles,
  isGmUser,
  onJumpToCoord,
  onClose,
}: EmpireStatsModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="max-w-xl w-full p-6 sm:p-8 rounded-3xl bg-slate-900 border border-amber-500/50 shadow-2xl space-y-5 animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-amber-500/20 pb-3">
          <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
            <BarChart3 className="w-5 h-5" />
            <span>สถิติยุทธการ VIRUS EMPIRE &amp; ทำเนียบเกียรติยศ</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
            <div className="text-xs text-slate-400 font-mono">เซกเตอร์ทั้งหมด</div>
            <div className="text-xl font-black text-white font-mono mt-1">
              {(activeMapSize * activeMapSize).toLocaleString()}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
            <div className="text-xs text-slate-400 font-mono">สำรวจแล้ว</div>
            <div className="text-xl font-black text-emerald-400 font-mono mt-1">
              {exploredPercent}%
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
            <div className="text-xs text-slate-400 font-mono">กิลด์ที่ยึดครอง</div>
            <div className="text-xl font-black text-amber-400 font-mono mt-1">
              {Object.keys(guilds).length} กิลด์
            </div>
          </div>
        </div>

        {topGuilds.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-mono text-slate-400 uppercase tracking-wider">
              กิลด์ที่มีอาณาเขตสูงสุด (TOP 5 GUILDS):
            </h4>
            <div className="space-y-1.5">
              {topGuilds.map((item, idx) => (
                <div
                  key={item.guild.id}
                  className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between text-xs font-mono"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-amber-400">#{idx + 1}</span>
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.guild.color }} />
                    <span className="text-white font-bold">{item.guild.name}</span>
                    <span className="text-slate-400 text-[10px]">[{item.guild.tag}]</span>
                  </div>
                  <span className="text-amber-300 font-bold">{item.count} ช่อง</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {isGmUser && (() => {
          const playerTerritories: Record<
            string,
            {
              ownerUid: string;
              ownerName: string;
              guildName?: string;
              guildId?: string;
              ownerFamily?: string;
              count: number;
              firstCoord: { x: number; y: number };
            }
          > = {};

          Object.values(tiles).forEach((t) => {
            if (t.type === 'player' && t.ownerUid) {
              if (!playerTerritories[t.ownerUid]) {
                playerTerritories[t.ownerUid] = {
                  ownerUid: t.ownerUid,
                  ownerName: t.ownerName || 'ไม่ระบุชื่อ',
                  guildName: t.guildName,
                  guildId: t.guildId,
                  ownerFamily: t.ownerFamily,
                  count: 0,
                  firstCoord: { x: t.x, y: t.y },
                };
              }
              playerTerritories[t.ownerUid].count++;
            }
          });

          const list = Object.values(playerTerritories).sort((a, b) => b.count - a.count);

          return (
            <div className="bg-slate-950/80 border border-amber-500/40 rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono font-bold text-amber-300">
                <span className="flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-amber-400" /> ทำเนียบผู้เล่นและอาณาเขต (GM Directory)
                </span>
                <span className="text-[10px] text-slate-400">{list.length} ผู้เล่นมีดินแดน</span>
              </div>

              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                {list.length === 0 ? (
                  <div className="text-center py-4 text-xs font-mono text-slate-500">
                    ยังไม่มีผู้เล่นคนใดครอบครองดินแดน
                  </div>
                ) : (
                  list.map((p) => (
                    <div
                      key={p.ownerUid}
                      className="flex items-center justify-between p-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 shadow-sm"
                          style={{
                            backgroundColor:
                              p.guildId && guilds[p.guildId]?.color
                                ? guilds[p.guildId].color
                                : getPlayerUniqueColor(p.ownerUid, false),
                          }}
                        />
                        <div className="min-w-0 truncate">
                          <span className="font-bold text-white truncate block">{p.ownerName}</span>
                          <span className="text-[10px] text-slate-400">
                            {p.guildName ? `[${p.guildName}]` : 'ไม่มีกิลด์'} • {p.ownerFamily || 'ไวรัส'} • {p.count} เซกเตอร์
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onJumpToCoord(p.firstCoord.x, p.firstCoord.y);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 font-bold text-[11px] transition-all shrink-0 active:scale-95 border border-amber-500/40 cursor-pointer"
                      >
                        🎯 ส่องฐาน [{p.firstCoord.x},{p.firstCoord.y}]
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })()}

        <div className="pt-2 text-center">
          <Link href="/student/leaderboard">
            <button
              type="button"
              onClick={() => sfx.click()}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-amber-950/50 cursor-pointer"
            >
              <Crown className="w-4 h-4" />
              <span>เข้าสู่ตารางอันดับเกียรติยศเต็ม (Full Leaderboard)</span>
            </button>
          </Link>
        </div>
      </div>
    </div>
  );
}
