"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Crosshair,
  Flame,
  Volume2,
  VolumeX,
  Wind,
  Backpack,
  LogOut,
  BookOpen,
  RefreshCw,
  ZoomOut,
  ZoomIn,
  Move,
  SkipForward,
} from "lucide-react";
import { HudSnapshot } from "@/lib/vetworms/game/ViroWormsScene";
import { WEAPONS } from "@/lib/vetworms/data/weapons";

interface GameHUDProps {
  hud: HudSnapshot;
  muted: boolean;
  isOverviewZoom: boolean;
  onToggleMute: () => void;
  onToggleZoom: () => void;
  onSwitchUnit: () => void;
  onSkipTurn: () => void;
  onMoveLeft: (down: boolean) => void;
  onMoveRight: (down: boolean) => void;
  onJump: () => void;
  onAdjustAim: (dAngle: number, dPower: number) => void;
  onSetAim: (angleDeg: number, power: number) => void;
  onFire: () => void;
  onSelectWeapon: (id: string) => void;
  onOpenCodex: () => void;
  onExit: () => void;
}

export default function GameHUD({
  hud,
  muted,
  isOverviewZoom,
  onToggleMute,
  onToggleZoom,
  onSwitchUnit,
  onSkipTurn,
  onMoveLeft,
  onMoveRight,
  onJump,
  onSetAim,
  onFire,
  onSelectWeapon,
  onOpenCodex,
  onExit,
}: GameHUDProps) {
  const [weaponDrawerOpen, setWeaponDrawerOpen] = useState(false);
  const [weaponTab, setWeaponTab] = useState<"attack" | "counter" | "utility">("attack");

  // ── Left Movement Virtual Joystick State ──────────────────────────────────
  const moveJoyRef = useRef<HTMLDivElement>(null);
  const movePointerIdRef = useRef<number | null>(null);
  const jumpFiredRef = useRef<boolean>(false);
  const [moveKnob, setMoveKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  // ── Right Brawl-Stars Aim & Release-to-Fire Virtual Joystick State ────────
  const aimJoyRef = useRef<HTMLDivElement>(null);
  const aimPointerIdRef = useRef<number | null>(null);
  const aimDraggedRef = useRef<boolean>(false);
  const [aimKnob, setAimKnob] = useState<{
    x: number;
    y: number;
    active: boolean;
    cancelZone: boolean;
    angleDeg: number;
    powerPct: number;
  }>({
    x: 0,
    y: 0,
    active: false,
    cancelZone: false,
    angleDeg: 0,
    powerPct: 0,
  });

  // Reset joysticks whenever turn ends
  useEffect(() => {
    if (!hud.isMyTurn) {
      movePointerIdRef.current = null;
      aimPointerIdRef.current = null;
      onMoveLeft(false);
      onMoveRight(false);
      setMoveKnob({ x: 0, y: 0, active: false });
      setAimKnob((prev) => (prev.active ? { ...prev, x: 0, y: 0, active: false } : prev));
    }
  }, [hud.isMyTurn, onMoveLeft, onMoveRight]);

  const MOVE_MAX_R = 40;
  const AIM_MAX_R = 44;

  const updateMoveStick = (clientX: number, clientY: number) => {
    const el = moveJoyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > MOVE_MAX_R) {
      dx = (dx / dist) * MOVE_MAX_R;
      dy = (dy / dist) * MOVE_MAX_R;
    }
    setMoveKnob({ x: dx, y: dy, active: true });

    const nx = dx / MOVE_MAX_R;
    const ny = dy / MOVE_MAX_R;
    onMoveLeft(nx < -0.24);
    onMoveRight(nx > 0.24);

    if (ny < -0.58) {
      if (!jumpFiredRef.current) {
        jumpFiredRef.current = true;
        onJump();
      }
    } else if (ny > -0.3) {
      jumpFiredRef.current = false;
    }
  };

  const handleMovePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!hud.isMyTurn) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    movePointerIdRef.current = e.pointerId;
    jumpFiredRef.current = false;
    updateMoveStick(e.clientX, e.clientY);
  };

  const handleMovePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (movePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateMoveStick(e.clientX, e.clientY);
  };

  const handleMovePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (movePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    movePointerIdRef.current = null;
    jumpFiredRef.current = false;
    onMoveLeft(false);
    onMoveRight(false);
    setMoveKnob({ x: 0, y: 0, active: false });
  };

  const updateAimStick = (clientX: number, clientY: number) => {
    const el = aimJoyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > AIM_MAX_R) {
      dx = (dx / dist) * AIM_MAX_R;
      dy = (dy / dist) * AIM_MAX_R;
    }
    const ratio = Math.min(1, dist / AIM_MAX_R);
    if (ratio >= 0.28) {
      aimDraggedRef.current = true;
    }

    const cancelZone = aimDraggedRef.current && ratio < 0.24;
    const angleDeg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
    const power = 0.15 + ratio * 0.85;
    const powerPct = Math.round(power * 100);

    if (ratio >= 0.24) {
      onSetAim(angleDeg, power);
    }

    setAimKnob({
      x: dx,
      y: dy,
      active: true,
      cancelZone,
      angleDeg,
      powerPct,
    });
  };

  const handleAimPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!hud.isMyTurn) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    aimPointerIdRef.current = e.pointerId;
    aimDraggedRef.current = false;
    updateAimStick(e.clientX, e.clientY);
  };

  const handleAimPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (aimPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateAimStick(e.clientX, e.clientY);
  };

  const handleAimPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (aimPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    aimPointerIdRef.current = null;
    const shouldFire = !aimKnob.cancelZone;
    setAimKnob({
      x: 0,
      y: 0,
      active: false,
      cancelZone: false,
      angleDeg: 0,
      powerPct: 0,
    });
    if (shouldFire && hud.isMyTurn) {
      onFire();
    }
  };
  const currentWeapon =
    WEAPONS.find((w) => w.id === hud.selectedWeaponId) || WEAPONS[0];

  const t0Pct =
    hud.team0MaxHp > 0 ? Math.round((hud.team0Hp / hud.team0MaxHp) * 100) : 0;
  const t1Pct =
    hud.team1MaxHp > 0 ? Math.round((hud.team1Hp / hud.team1MaxHp) * 100) : 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2 sm:p-3">
      {/* Top Bar: Teams HP (or Multi-Player 2-8 Strip) + Timer + Wind */}
      <div className="flex flex-col gap-1.5">
        {hud.playerScores.length > 2 && (
          <div className="pointer-events-auto mx-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-xl border border-slate-700/70 bg-slate-950/85 px-2.5 py-1 backdrop-blur-md">
            {hud.playerScores.map((ps) => (
              <div
                key={ps.slot}
                className={`flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-[10px] font-bold transition ${
                  hud.turnTeam === ps.slot
                    ? "bg-slate-800 ring-1 ring-cyan-400"
                    : "bg-slate-900/60"
                } ${!ps.alive ? "opacity-40 line-through" : ""}`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: ps.color }}
                />
                <span className="max-w-[65px] truncate text-white">
                  {ps.name}
                </span>
                <span className="text-emerald-300">{ps.hp}</span>
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:flex-nowrap sm:items-start sm:gap-2">
          {/* Team 0 (shown in 2-player mode) */}
          {hud.playerScores.length <= 2 ? (
            <div className="pointer-events-auto order-1 flex min-w-0 flex-1 flex-col gap-1 rounded-xl border border-cyan-500/30 bg-slate-950/80 px-2.5 py-1.5 backdrop-blur-md sm:w-52 sm:flex-none">
              <div className="flex items-center justify-between text-[11px] font-bold text-cyan-300">
                <span>TEAM A {hud.turnTeam === 0 ? "●" : ""}</span>
                <span>{hud.team0Hp} HP</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all"
                  style={{ width: `${t0Pct}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="hidden sm:block" />
          )}

          {/* Center Status: Timer, Wind & Quick Actions */}
          <div className="pointer-events-auto order-3 flex w-full items-center justify-between gap-1.5 rounded-xl border border-slate-700/70 bg-slate-950/85 px-2.5 py-1 backdrop-blur-md sm:order-2 sm:w-auto sm:justify-center sm:gap-2 sm:px-3 sm:py-1.5">
            <div className="flex items-center gap-2">
              <div className="text-center">
                <div className="text-[9px] uppercase tracking-wider text-slate-400 sm:text-[10px]">
                  Turn {hud.turnNumber}
                </div>
                <div
                  className={`text-sm font-black leading-none sm:text-lg ${
                    hud.timeLeft <= 7 ? "animate-pulse text-rose-400" : "text-white"
                  }`}
                >
                  {hud.timeLeft}s
                </div>
              </div>
              <div className="h-5 w-px bg-slate-700 sm:h-6" />
              <div className="flex flex-col items-center text-[10px] sm:text-[11px]">
                <span className="flex items-center gap-1 text-slate-400">
                  <Wind
                    className={`h-3 w-3 text-cyan-400 ${
                      Math.abs(hud.wind) > 25 ? "animate-pulse" : ""
                    }`}
                  />{" "}
                  ลม
                </span>
                <div className="flex items-center gap-1 font-bold text-cyan-300">
                  {hud.wind > 3 ? (
                    <>
                      <span>{Math.abs(hud.wind)}</span>
                      <span className="animate-pulse text-emerald-300">
                        {Math.abs(hud.wind) > 60 ? "⋙" : "→"}
                      </span>
                    </>
                  ) : hud.wind < -3 ? (
                    <>
                      <span className="animate-pulse text-emerald-300">
                        {Math.abs(hud.wind) > 60 ? "⋘" : "←"}
                      </span>
                      <span>{Math.abs(hud.wind)}</span>
                    </>
                  ) : (
                    <span>0</span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 sm:gap-1.5">
              <div className="hidden h-6 w-px bg-slate-700 sm:block" />
              <button
                onClick={onToggleZoom}
                className={`rounded-lg p-1.5 active:scale-95 ${
                  isOverviewZoom
                    ? "bg-cyan-500 text-slate-950"
                    : "bg-slate-800 text-cyan-300"
                }`}
                title="ซูมดูทั้งแผนที่"
              >
                {isOverviewZoom ? (
                  <ZoomIn className="h-4 w-4" />
                ) : (
                  <ZoomOut className="h-4 w-4" />
                )}
              </button>
              <button
                onClick={onOpenCodex}
                className="rounded-lg bg-slate-800 p-1.5 text-amber-300 active:scale-95"
                title="คัมภีร์ไวรัส"
              >
                <BookOpen className="h-4 w-4" />
              </button>
              <button
                onClick={onToggleMute}
                className="rounded-lg bg-slate-800 p-1.5 text-slate-200 active:scale-95"
                title="เสียง"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4 text-emerald-400" />
                )}
              </button>
              <button
                onClick={onExit}
                className="rounded-lg bg-slate-800 p-1.5 text-slate-300 active:scale-95"
                title="ออก"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Team 1 (shown in 2-player mode) */}
          {hud.playerScores.length <= 2 ? (
            <div className="pointer-events-auto order-2 flex min-w-0 flex-1 flex-col gap-1 rounded-xl border border-rose-500/30 bg-slate-950/80 px-2.5 py-1.5 backdrop-blur-md sm:order-3 sm:w-52 sm:flex-none">
              <div className="flex items-center justify-between text-[11px] font-bold text-rose-300">
                <span>{hud.team1Hp} HP</span>
                <span>{hud.turnTeam === 1 ? "● " : ""}TEAM B</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-orange-400 transition-all"
                  style={{ width: `${t1Pct}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="hidden sm:block" />
          )}
        </div>
      </div>

      {/* Active Virus Info Pill & Event Banner */}
      <div className="flex flex-col items-center gap-1">
        {hud.activeEventBanner && (
          <div className="animate-pulse rounded-full border border-rose-400/50 bg-rose-950/85 px-3.5 py-1 text-xs font-black text-rose-200 shadow-lg backdrop-blur-sm">
            {hud.activeEventBanner}
          </div>
        )}
        {hud.activeUnitVirus && (
          <div className="mx-auto flex flex-wrap items-center justify-center gap-2 rounded-full border border-slate-700/80 bg-slate-950/75 px-3 py-1 text-[11px] backdrop-blur-sm">
            <span
              className={`font-bold ${
                hud.turnTeam === 0 ? "text-cyan-300" : "text-rose-300"
              }`}
            >
              {hud.isMyTurn ? "ตาคุณ:" : "ตาศัตรู:"} {hud.activeUnitVirus.shortName}
            </span>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-amber-300">
              {hud.activeUnitVirus.envelope === "enveloped"
                ? "Enveloped"
                : hud.activeUnitVirus.envelope === "naked"
                ? "Naked Capsid"
                : "Prion"}
            </span>
            {hud.activeUnitStatuses.map((st) => (
              <span
                key={st}
                className="rounded bg-rose-950/80 px-1.5 py-0.5 text-[10px] font-bold text-rose-200"
              >
                {st}
              </span>
            ))}
            {hud.ropeAttached && (
              <span className="rounded bg-sky-900/80 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                🪝 กดกระโดดเพื่อปล่อยเชือก
              </span>
            )}
            {hud.parachuteActive && (
              <span className="rounded bg-emerald-900/80 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                🪂 ร่มชูชีพเปิดอยู่
              </span>
            )}
          </div>
        )}
      </div>

      {/* 3-Tab Weapon Selector Drawer */}
      {weaponDrawerOpen && (
        <div className="pointer-events-auto mx-auto mb-2 max-h-64 w-full max-w-2xl overflow-y-auto rounded-2xl border border-cyan-500/30 bg-slate-950/95 p-3 shadow-2xl backdrop-blur-lg">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 p-1 text-[11px] font-bold">
              <button
                onClick={() => setWeaponTab("attack")}
                className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                  weaponTab === "attack" ? "bg-cyan-500 text-slate-950" : "text-slate-400 hover:text-white"
                }`}
              >
                ⚔️ โจมตี
              </button>
              <button
                onClick={() => setWeaponTab("counter")}
                className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                  weaponTab === "counter" ? "bg-emerald-400 text-slate-950" : "text-slate-400 hover:text-white"
                }`}
              >
                🧪 ชนะทาง
              </button>
              <button
                onClick={() => setWeaponTab("utility")}
                className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                  weaponTab === "utility" ? "bg-amber-400 text-slate-950" : "text-slate-400 hover:text-white"
                }`}
              >
                🪝 อุปกรณ์/Super
              </button>
            </div>
            <button
              onClick={() => setWeaponDrawerOpen(false)}
              className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              ปิด ✕
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {WEAPONS.filter((w) => {
              if (weaponTab === "utility") {
                return w.isSuper || w.baseDamage === 0 || w.category === "utility" || w.category === "dud";
              }
              if (weaponTab === "counter") {
                return !w.isSuper && w.baseDamage > 0 && (
                  w.damageTag === "lipid_solvent" ||
                  w.damageTag === "oxidizer" ||
                  w.damageTag === "thermal_uv" ||
                  w.damageTag === "interferon"
                );
              }
              return !w.isSuper && w.baseDamage > 0 && w.damageTag === "standard";
            }).map((w) => {
              const ammo = hud.ammoMap[w.id] ?? 0;
              const disabled = ammo === 0;
              const selected = hud.selectedWeaponId === w.id;
              const envM = w.multipliers.enveloped ?? 1;
              const nakM = w.multipliers.naked ?? 1;
              const priM = w.multipliers.prion ?? 1;
              return (
                <button
                  key={w.id}
                  disabled={disabled}
                  onClick={() => {
                    onSelectWeapon(w.id);
                    setWeaponDrawerOpen(false);
                  }}
                  className={`flex flex-col items-start rounded-xl border p-2 text-left transition active:scale-95 cursor-pointer ${
                    selected
                      ? "border-cyan-400 bg-cyan-950/60"
                      : disabled
                      ? "border-slate-800 bg-slate-900/40 opacity-40 cursor-not-allowed"
                      : "border-slate-700/80 bg-slate-900/80 hover:border-slate-500"
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-base">{w.icon}</span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                      {ammo < 0
                        ? "∞"
                        : ammo === 0 && w.isSuper
                        ? "🔒 Quiz"
                        : `x${ammo}`}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-bold text-white leading-tight">
                    {w.nameThai}
                  </div>
                  {/* Matchup Color Tags */}
                  {w.baseDamage > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1 text-[9px] font-mono font-bold">
                      {envM >= 1.3 && (
                        <span className="rounded bg-emerald-500/20 px-1 text-emerald-300">
                          Env x{envM}
                        </span>
                      )}
                      {nakM >= 1.3 && (
                        <span className="rounded bg-cyan-500/20 px-1 text-cyan-300">
                          Naked x{nakM}
                        </span>
                      )}
                      {priM >= 1.5 && (
                        <span className="rounded bg-rose-500/20 px-1 text-rose-300">
                          Prion x{priM}
                        </span>
                      )}
                      {priM === 0 && (
                        <span className="rounded bg-slate-800 px-1 text-slate-400">
                          0 Prion
                        </span>
                      )}
                    </div>
                  )}
                  <div className="mt-0.5 line-clamp-2 text-[10px] leading-tight text-slate-400">
                    {w.descriptionThai}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── DUAL VIRTUAL JOYSTICK BOTTOM HUD (Brawl Stars Style) ── */}
      <div className="flex items-end justify-between gap-2 pb-1 sm:px-2">
        {/* LEFT THUMB: Movement Virtual Joystick + Satellite Jump & Switch */}
        <div className="pointer-events-auto flex items-end gap-2">
          <div
            ref={moveJoyRef}
            onPointerDown={handleMovePointerDown}
            onPointerMove={handleMovePointerMove}
            onPointerUp={handleMovePointerEnd}
            onPointerCancel={handleMovePointerEnd}
            className={`relative flex h-28 w-28 touch-none select-none items-center justify-center rounded-full border-2 backdrop-blur-md transition sm:h-32 sm:w-32 ${
              !hud.isMyTurn
                ? "border-slate-700/50 bg-slate-950/40 opacity-35"
                : moveKnob.active
                ? "border-cyan-400 bg-cyan-950/45 shadow-[0_0_24px_rgba(34,211,238,0.35)]"
                : "border-cyan-500/40 bg-slate-950/60"
            }`}
          >
            {/* Directional hint dots */}
            <span className="pointer-events-none absolute left-2.5 text-[10px] font-black text-cyan-300/60">◀</span>
            <span className="pointer-events-none absolute right-2.5 text-[10px] font-black text-cyan-300/60">▶</span>
            <span className="pointer-events-none absolute top-2 text-[9px] font-black text-emerald-300/70">▲ JUMP</span>

            {/* Draggable Thumb Knob */}
            <div
              className="pointer-events-none flex h-12 w-12 items-center justify-center rounded-full border-2 border-cyan-200 bg-gradient-to-br from-cyan-400 to-blue-600 text-slate-950 shadow-lg transition-transform duration-75"
              style={{
                transform: `translate(${moveKnob.x}px, ${moveKnob.y}px)`,
              }}
            >
              <Move className="h-5 w-5" />
            </div>
          </div>

          {/* Satellite Jump, Switch Unit & Skip Turn Buttons */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5">
              <button
                onClick={onSwitchUnit}
                disabled={!hud.isMyTurn}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-cyan-500/50 bg-slate-900/85 text-cyan-300 shadow-md active:scale-90 disabled:opacity-35 cursor-pointer"
                title="สลับตัวละครในทีม"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              <button
                onClick={onSkipTurn}
                disabled={!hud.isMyTurn}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-600/80 bg-slate-900/85 text-slate-300 shadow-md active:scale-90 disabled:opacity-35 cursor-pointer"
                title="ข้ามเทิร์น (Skip Turn)"
              >
                <SkipForward className="h-4 w-4" />
              </button>
            </div>
            <button
              onClick={onJump}
              disabled={!hud.isMyTurn}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-emerald-400/60 bg-emerald-950/85 text-emerald-300 shadow-md active:scale-90 disabled:opacity-35 cursor-pointer"
              title="กระโดด"
            >
              <ArrowUp className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* CENTER: Compact Weapon Selector Pill */}
        <div className="pointer-events-auto mb-1 flex max-w-[175px] flex-col items-center sm:max-w-[230px]">
          <button
            onClick={() => setWeaponDrawerOpen((v) => !v)}
            className={`flex w-full items-center gap-2 rounded-2xl border px-3 py-2 text-left shadow-lg backdrop-blur-md active:scale-95 cursor-pointer ${
              currentWeapon.isSuper
                ? "border-amber-400 bg-amber-950/85 ring-2 ring-amber-400/40"
                : "border-cyan-500/40 bg-slate-950/85"
            }`}
          >
            <span className="text-xl shrink-0">{currentWeapon.icon}</span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[11px] font-bold text-white sm:text-xs">
                {currentWeapon.nameThai}
              </div>
              <div className="truncate text-[9px] text-cyan-300 sm:text-[10px]">
                {currentWeapon.isSuper ? "⭐ ลากจอยขวาเพื่อยิง!" : "แตะเปลี่ยนอาวุธ"}
              </div>
            </div>
            <Backpack className="h-4 w-4 shrink-0 text-cyan-400" />
          </button>
        </div>

        {/* RIGHT THUMB: Brawl-Stars 360° Aim & Release-to-Fire Joystick */}
        <div className="pointer-events-auto relative flex flex-col items-center">
          {/* Live Aim Angle & Power / Cancel Tooltip */}
          {aimKnob.active && (
            <div
              className={`pointer-events-none absolute -top-9 whitespace-nowrap rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-black shadow-lg ${
                aimKnob.cancelZone
                  ? "border-slate-500 bg-slate-900/95 text-slate-300"
                  : "border-amber-400 bg-rose-950/95 text-amber-200"
              }`}
            >
              {aimKnob.cancelZone
                ? "✕ ปล่อยเพื่อยกเลิก"
                : `🎯 ${aimKnob.angleDeg}° • ${aimKnob.powerPct}%`}
            </div>
          )}

          <div
            ref={aimJoyRef}
            onPointerDown={handleAimPointerDown}
            onPointerMove={handleAimPointerMove}
            onPointerUp={handleAimPointerEnd}
            onPointerCancel={handleAimPointerEnd}
            className={`relative flex h-28 w-28 touch-none select-none items-center justify-center rounded-full border-2 backdrop-blur-md transition sm:h-32 sm:w-32 ${
              !hud.isMyTurn
                ? "border-slate-700/50 bg-slate-950/40 opacity-35"
                : aimKnob.active
                ? aimKnob.cancelZone
                  ? "border-slate-400 bg-slate-900/75"
                  : "border-amber-400 bg-rose-950/55 shadow-[0_0_28px_rgba(244,63,94,0.45)]"
                : "border-rose-500/50 bg-rose-950/35"
            }`}
          >
            {/* Center Cancel Ring indicator when aiming */}
            {aimKnob.active && (
              <div
                className={`pointer-events-none absolute h-9 w-9 rounded-full border border-dashed ${
                  aimKnob.cancelZone ? "border-white bg-slate-700/60" : "border-rose-400/50"
                }`}
              />
            )}

            {!aimKnob.active && (
              <span className="pointer-events-none absolute bottom-2 text-[9px] font-black text-amber-200/80">
                ลากเล็ง / ปล่อยยิง
              </span>
            )}

            {/* Draggable Fire/Aim Knob */}
            <div
              className={`pointer-events-none flex h-13 w-13 items-center justify-center rounded-full border-2 text-white shadow-xl transition-transform duration-75 ${
                aimKnob.cancelZone
                  ? "border-slate-300 bg-slate-700"
                  : "border-amber-200 bg-gradient-to-br from-rose-500 to-orange-500"
              }`}
              style={{
                transform: `translate(${aimKnob.x}px, ${aimKnob.y}px)`,
              }}
            >
              {currentWeapon.id === "phage_teleport" ? (
                <Crosshair className="h-6 w-6" />
              ) : (
                <Flame className="h-6 w-6" />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
