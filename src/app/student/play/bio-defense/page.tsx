"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Shield,
  Zap,
  Heart,
  Play,
  Pause,
  Repeat,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Brain,
  Trophy,
  AlertTriangle,
  Info,
  CheckCircle2,
  XCircle,
  FastForward,
  FlaskConical,
  Droplets,
  Swords,
  Skull,
  Crown,
  Flame,
  Star,
  Map as MapIcon,
  Crosshair,
  Users
} from 'lucide-react';
import { sfx } from '@/utils/sound';
import { useAuth } from '@/contexts/AuthContext';
import { useLiveTracking } from '@/hooks/useLiveTracking';
import {
  DAILY_EXP_CAPS,
  awardDailyCappedExp,
  getTodayDateString
} from '@/lib/dailyExpCap';
import { getEffectivePetStats } from '@/lib/petBalance';
import { ALL_15_CHAPTER_QUESTIONS, MasterQuestion } from '@/data/veterinaryVirologyContent';
import {
  BranchKey,
  CampaignProgress,
  DifficultyMode,
  EnemySpawn,
  Point2D,
  SpellKey,
  TowerKey,
  UpgradeTreeState
} from '@/lib/bioDefense/types';
import { MAX_BASE_TOWER_LEVEL, TOWER_DEFS, TOWER_ORDER } from '@/lib/bioDefense/towers';
import { STAGES } from '@/lib/bioDefense/stages';
import {
  DEFAULT_CAMPAIGN_PROGRESS,
  loadCampaignProgress,
  saveCampaignProgress
} from '@/lib/bioDefense/upgrades';
import CampaignMap from '@/components/bioDefense/CampaignMap';
import UpgradeTreeModal from '@/components/bioDefense/UpgradeTreeModal';
import BestiaryModal from '@/components/bioDefense/BestiaryModal';

const DESKTOP_W = 760;
const DESKTOP_H = 400;
const MOBILE_W = 380;
const MOBILE_H = 490;

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Find closest point on any road lane to a tower pad (for Barracks default rally point)
function findNearestRoadPoint(lanes: Point2D[][], px: number, py: number): Point2D {
  let best: Point2D = { x: px, y: py };
  let bestDist = Infinity;
  for (const lane of lanes) {
    for (let i = 0; i < lane.length - 1; i++) {
      const a = lane[i];
      const b = lane[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const lenSq = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / lenSq));
      const cx = a.x + dx * t;
      const cy = a.y + dy * t;
      const d = Math.hypot(cx - px, cy - py);
      if (d < bestDist) {
        bestDist = d;
        best = { x: cx, y: cy };
      }
    }
  }
  return best;
}

// ── Crisp Canvas Vector Icons ─────────────────────────────────────────────────
function drawTowerVector(
  ctx: CanvasRenderingContext2D,
  type: TowerKey,
  x: number,
  y: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (type === 'barracks') {
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(8, -4);
    ctx.lineTo(6, 6);
    ctx.lineTo(0, 9);
    ctx.lineTo(-6, 6);
    ctx.lineTo(-8, -4);
    ctx.closePath();
    ctx.globalAlpha = 0.3;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3.5, 0);
    ctx.lineTo(3.5, 0);
    ctx.moveTo(0, -3.5);
    ctx.lineTo(0, 3.5);
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  } else if (type === 'alcohol') {
    ctx.beginPath();
    ctx.moveTo(-3, -8);
    ctx.lineTo(3, -8);
    ctx.moveTo(-2, -8);
    ctx.lineTo(-2, -3);
    ctx.lineTo(-8, 7);
    ctx.lineTo(8, 7);
    ctx.lineTo(2, -3);
    ctx.lineTo(2, -8);
    ctx.stroke();
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(-5.5, 2.5);
    ctx.lineTo(5.5, 2.5);
    ctx.lineTo(7.5, 6.5);
    ctx.lineTo(-7.5, 6.5);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'bleach') {
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.bezierCurveTo(7, -1, 7, 4, 0, 8);
    ctx.bezierCurveTo(-7, 4, -7, -1, 0, -9);
    ctx.globalAlpha = 0.28;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-2.5, 2);
    ctx.lineTo(2.5, 2);
    ctx.moveTo(0, -0.5);
    ctx.lineTo(0, 4.5);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(9, 0);
    ctx.moveTo(0, -9);
    ctx.lineTo(0, 9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = '#f5d0fe';
    ctx.fill();
  }
  ctx.restore();
}

function TowerLucideIcon({ type, className = 'w-4 h-4' }: { type: TowerKey; className?: string }) {
  switch (type) {
    case 'barracks':
      return <Users className={`${className} text-sky-400`} />;
    case 'alcohol':
      return <FlaskConical className={`${className} text-cyan-400`} />;
    case 'bleach':
      return <Droplets className={`${className} text-amber-400`} />;
    case 'immune':
      return <Swords className={`${className} text-purple-400`} />;
  }
}

// ── Simulation Entity Interfaces ─────────────────────────────────────────────
interface ActiveTower {
  type: TowerKey;
  level: number; // 1..3, or 4 when branch is chosen
  branch?: BranchKey;
  cooldown: number;
  stunTimer: number;
  pulse: number;
  rally?: Point2D;
}

interface ActiveDefender {
  id: number;
  padIdx: number; // -1 for NK Reinforcements, -2 for Hero
  isHero?: boolean;
  isReinforcement?: boolean;
  slotOffset: Point2D;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  hp: number;
  maxHp: number;
  atk: number;
  atkCd: number;
  respawnTimer: number;
  lifeTimer?: number; // for temporary NK Reinforcements
  engagedEnemyId: number | null;
  color: string;
  level: number;
  xp: number;
  ultCd: number;
}

interface ActiveEnemy extends EnemySpawn {
  id: number;
  laneIdx: number;
  maxHp: number;
  shieldHp: number;
  segIndex: number;
  segT: number;
  x: number;
  y: number;
  slowTimer: number;
  stunTimer: number;
  poisonTimer: number;
  dashTimer: number;
  skillCd: number;
  blockedById: number | null;
  atkCd: number;
}

interface Projectile {
  x: number;
  y: number;
  target: ActiveEnemy;
  type: TowerKey;
  branch?: BranchKey;
  dmg: number;
  color: string;
  speed: number;
}

interface GroundPool {
  x: number;
  y: number;
  r: number;
  dmgPerSec: number;
  color: string;
  life: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface SplashRing {
  x: number;
  y: number;
  r: number;
  color: string;
  life: number;
}

type CursorMode = 'build' | 'move_hero' | 'move_rally' | 'spell_reinforcements' | 'spell_interferon';

export default function BioDefenseKingdomRushPage() {
  const { user, appUser } = useAuth();
  const myUid = appUser?.uid || user?.uid || '';

  // Responsive Portrait vs Landscape
  const [isMobileView, setIsMobileView] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const apply = () => setIsMobileView(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  // Pet Hero Synergy (0 Firestore Reads — from AuthContext)
  const petStats = useMemo(
    () => getEffectivePetStats(appUser?.pet?.stats, appUser?.exp || 0),
    [appUser?.pet?.stats, appUser?.exp]
  );
  const petAtkMultiplier = useMemo(
    () => 1 + Math.min(0.25, Math.max(0.06, petStats.str * 0.01)),
    [petStats.str]
  );
  const petBonusPercent = Math.round((petAtkMultiplier - 1) * 100);
  const petDisplayName = appUser?.pet?.nickname || appUser?.pet?.virusName || 'Phage Hero';

  // Daily EXP Cap (0 extra Firestore Reads — derived from appUser)
  const capLimit = DAILY_EXP_CAPS['bio-defense'] || 240;
  const todayStr = getTodayDateString();
  const initialEarnedToday = useMemo(() => {
    const rec = (appUser as any)?.dailyGameExp;
    if (rec && rec.date === todayStr) return Number(rec['bio-defense']) || 0;
    return 0;
  }, [appUser, todayStr]);
  const [earnedTodayState, setEarnedTodayState] = useState<number | null>(null);
  const earnedToday = earnedTodayState !== null ? earnedTodayState : initialEarnedToday;
  const isCapped = earnedToday >= capLimit;

  // ── Campaign Map, Upgrades & Bestiary States (localStorage — 0 Firestore Ops) ──
  const [screenMode, setScreenMode] = useState<'map' | 'battle'>('map');
  const [campaignProgress, setCampaignProgress] = useState<CampaignProgress>(DEFAULT_CAMPAIGN_PROGRESS);
  const [upgradesOpen, setUpgradesOpen] = useState(false);
  const [bestiaryOpen, setBestiaryOpen] = useState(false);
  const [stageIdx, setStageIdx] = useState(0);
  const [difficulty, setDifficulty] = useState<DifficultyMode>('normal');

  useEffect(() => {
    setCampaignProgress(loadCampaignProgress());
  }, []);

  const handleUpdateUpgrades = (nextUpgrades: UpgradeTreeState) => {
    setCampaignProgress((prev) => {
      const updated = { ...prev, upgrades: nextUpgrades };
      saveCampaignProgress(updated);
      return updated;
    });
  };

  // ── Battlefield UI States ─────────────────────────────────────────────────
  const stage = STAGES[stageIdx];
  const activeMap = isMobileView ? stage.mobileMap : stage.desktopMap;
  const logicalW = isMobileView ? MOBILE_W : DESKTOP_W;
  const logicalH = isMobileView ? MOBILE_H : DESKTOP_H;

  const [hp, setHp] = useState(stage.maxHp);
  const [atp, setAtp] = useState(stage.startAtp);
  const [score, setScore] = useState(0);
  const [waveIdx, setWaveIdx] = useState(0);
  const [waveActive, setWaveActive] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [autoWave, setAutoWave] = useState(false);
  const [gameSpeed, setGameSpeed] = useState<1 | 2 | 3>(1);
  const [soundOn, setSoundOn] = useState(true);
  const [selectedBuildType, setSelectedBuildType] = useState<TowerKey>('barracks');
  const [inspectedPadIdx, setInspectedPadIdx] = useState<number | null>(null);
  const [cursorMode, setCursorMode] = useState<CursorMode>('build');
  const [intelMessage, setIntelMessage] = useState(stage.waves[0].hint);
  const [towerSnapshot, setTowerSnapshot] = useState<(ActiveTower | null)[]>([]);
  const [heroHud, setHeroHud] = useState({ hp: 220, maxHp: 220, level: 1, dead: false });
  const [spellCds, setSpellCds] = useState<{ reinforcements: number; interferon: number }>({
    reinforcements: 0,
    interferon: 0,
  });

  // Quiz Boost State (Hydration-safe client-only shuffle -> 0 Firestore reads!)
  const [quizBank, setQuizBank] = useState<MasterQuestion[]>(ALL_15_CHAPTER_QUESTIONS);
  useEffect(() => {
    setQuizBank(
      shuffleArray(ALL_15_CHAPTER_QUESTIONS).map((q) => ({
        ...q,
        choices: shuffleArray(q.choices),
      }))
    );
  }, []);
  const [quizCursor, setQuizCursor] = useState(0);
  const [quizOpen, setQuizOpen] = useState(false);
  const [quizCharges, setQuizCharges] = useState(2);
  const [selectedQuizAns, setSelectedQuizAns] = useState<string | null>(null);

  const [endResult, setEndResult] = useState<{
    won: boolean;
    starsEarned: number;
    awardedExp: number | null;
    saving: boolean;
  } | null>(null);
  const hasSavedRef = useRef(false);

  // Quota-Conserving 3-Phase Live Tracking
  const liveProgressText = useMemo(() => {
    if (screenMode === 'map') return 'แผนที่แคมเปญ Bio-Defense Kingdom Rush';
    if (endResult) return endResult.won ? `พิชิต ${stage.name}!` : `พ่ายแพ้ ${stage.name}`;
    return waveIdx >= stage.waves.length - 1
      ? `${stage.name} | ไฟนอลบอส`
      : waveIdx >= 4
      ? `${stage.name} | ครึ่งหลัง`
      : `${stage.name} | ช่วงต้นเกม`;
  }, [screenMode, endResult, stage.name, stage.waves.length, waveIdx]);
  useLiveTracking('bio-defense', liveProgressText);

  // ── Simulation Refs ───────────────────────────────────────────────────────
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const towersRef = useRef<(ActiveTower | null)[]>([]);
  const defendersRef = useRef<ActiveDefender[]>([]);
  const enemiesRef = useRef<ActiveEnemy[]>([]);
  const spawnQueueRef = useRef<EnemySpawn[]>([]);
  const spawnTimerRef = useRef(0);
  const projectilesRef = useRef<Projectile[]>([]);
  const poolsRef = useRef<GroundPool[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);
  const splashesRef = useRef<SplashRing[]>([]);
  const animTimeRef = useRef(0);
  const idCounterRef = useRef(1);
  const lastShotSfxRef = useRef(0);
  const spellCdRef = useRef({ reinforcements: 0, interferon: 0 });
  const uiSyncTimerRef = useRef(0);

  const stateRef = useRef({
    screenMode,
    hp,
    atp,
    score,
    waveIdx,
    waveActive,
    isPaused,
    autoWave,
    gameSpeed,
    soundOn,
    quizOpen,
    endOpen: !!endResult,
    inspectedPadIdx,
    cursorMode,
    stage,
    difficulty,
    isMobileView,
    activeMap,
    logicalW,
    logicalH,
    petAtkMultiplier,
    upgrades: campaignProgress.upgrades,
  });

  useEffect(() => {
    stateRef.current = {
      screenMode,
      hp,
      atp,
      score,
      waveIdx,
      waveActive,
      isPaused,
      autoWave,
      gameSpeed,
      soundOn,
      quizOpen,
      endOpen: !!endResult,
      inspectedPadIdx,
      cursorMode,
      stage,
      difficulty,
      isMobileView,
      activeMap,
      logicalW,
      logicalH,
      petAtkMultiplier,
      upgrades: campaignProgress.upgrades,
    };
  }, [
    screenMode,
    hp,
    atp,
    score,
    waveIdx,
    waveActive,
    isPaused,
    autoWave,
    gameSpeed,
    soundOn,
    quizOpen,
    endResult,
    inspectedPadIdx,
    cursorMode,
    stage,
    difficulty,
    isMobileView,
    activeMap,
    logicalW,
    logicalH,
    petAtkMultiplier,
    campaignProgress.upgrades,
  ]);

  const spawnBarracksSquad = useCallback(
    (padIdx: number, rally: Point2D, level: number, branch?: BranchKey) => {
      // Remove previous squad for this pad
      defendersRef.current = defendersRef.current.filter((d) => d.padIdx !== padIdx);
      const upg = stateRef.current.upgrades.barracks || 0;
      const hpMult = (1 + upg * 0.25) * (branch === 'sentinel' ? 2.0 : 1.0);
      const atkMult = 1 + (upg >= 3 ? 0.3 : 0);
      const baseHp = Math.round((85 + (level - 1) * 35) * hpMult);
      const baseAtk = Math.round((13 + (level - 1) * 6) * atkMult);
      const offsets: Point2D[] = [
        { x: -12, y: -6 },
        { x: 12, y: -6 },
        { x: 0, y: 11 },
      ];
      offsets.forEach((off) => {
        defendersRef.current.push({
          id: idCounterRef.current++,
          padIdx,
          slotOffset: off,
          x: rally.x + off.x,
          y: rally.y + off.y,
          targetX: rally.x + off.x,
          targetY: rally.y + off.y,
          hp: baseHp,
          maxHp: baseHp,
          atk: baseAtk,
          atkCd: 0,
          respawnTimer: 0,
          engagedEnemyId: null,
          color: branch === 'netosis' ? '#2dd4bf' : '#38bdf8',
          level,
          xp: 0,
          ultCd: 0,
        });
      });
    },
    []
  );

  const initBattle = useCallback(
    (targetIdx: number) => {
      const st = STAGES[targetIdx];
      const mapGeo = isMobileView ? st.mobileMap : st.desktopMap;
      const initialTowers: (ActiveTower | null)[] = mapGeo.pads.map((_, idx) =>
        idx === st.starterPadIdx
          ? { type: 'alcohol', level: 1, cooldown: 0, stunTimer: 0, pulse: 0 }
          : null
      );
      towersRef.current = initialTowers;
      setTowerSnapshot([...initialTowers]);
      enemiesRef.current = [];
      spawnQueueRef.current = [];
      spawnTimerRef.current = 0;
      projectilesRef.current = [];
      poolsRef.current = [];
      floatingTextsRef.current = [];
      splashesRef.current = [];

      // Spawn Movable Virus Pet Hero on the battlefield!
      const heroAtkBoost = (stateRef.current.upgrades.spells >= 3 ? 1.25 : 1.0) * petAtkMultiplier;
      const heroMaxHp = Math.round(240 + petStats.maxHp * 0.45);
      const heroAtk = Math.round((26 + petStats.atk * 0.6) * heroAtkBoost);
      defendersRef.current = [
        {
          id: idCounterRef.current++,
          padIdx: -2,
          isHero: true,
          slotOffset: { x: 0, y: 0 },
          x: mapGeo.heroSpawn.x,
          y: mapGeo.heroSpawn.y,
          targetX: mapGeo.heroSpawn.x,
          targetY: mapGeo.heroSpawn.y,
          hp: heroMaxHp,
          maxHp: heroMaxHp,
          atk: heroAtk,
          atkCd: 0,
          respawnTimer: 0,
          engagedEnemyId: null,
          color: '#f472b6',
          level: 1,
          xp: 0,
          ultCd: 8,
        },
      ];
      setHeroHud({ hp: heroMaxHp, maxHp: heroMaxHp, level: 1, dead: false });

      spellCdRef.current = { reinforcements: 0, interferon: 0 };
      setSpellCds({ reinforcements: 0, interferon: 0 });

      stateRef.current.hp = st.maxHp;
      stateRef.current.atp = st.startAtp;
      stateRef.current.score = 0;
      stateRef.current.waveIdx = 0;
      stateRef.current.waveActive = false;
      stateRef.current.isPaused = false;
      stateRef.current.endOpen = false;
      stateRef.current.stage = st;
      stateRef.current.activeMap = mapGeo;

      setHp(st.maxHp);
      setAtp(st.startAtp);
      setScore(0);
      setWaveIdx(0);
      setWaveActive(false);
      setIsPaused(false);
      setInspectedPadIdx(null);
      setCursorMode('build');
      setQuizCharges(2);
      setQuizOpen(false);
      setSelectedQuizAns(null);
      setEndResult(null);
      setIntelMessage(st.waves[0].hint);
      hasSavedRef.current = false;
    },
    [isMobileView, petAtkMultiplier, petStats.atk, petStats.maxHp]
  );

  const handleLaunchFromMap = () => {
    if (soundOn) sfx.click();
    setScreenMode('battle');
    setTimeout(() => initBattle(stageIdx), 0);
  };

  // ── Single End-of-Game Firestore Reward Handler (1 Read + 2 Writes max!) ──
  const finalizeGame = useCallback(
    async (won: boolean, finalScore: number, remainingHp: number) => {
      if (hasSavedRef.current) return;
      hasSavedRef.current = true;

      if (stateRef.current.soundOn) {
        if (won) sfx.victory();
        else sfx.defeat();
      }

      const st = stateRef.current.stage;
      const isVet = stateRef.current.difficulty === 'veteran';
      const starsEarned = won ? (remainingHp >= 18 ? 3 : remainingHp >= 12 ? 2 : 1) : 0;
      const totalScoreBonus = finalScore + (won ? remainingHp * 35 : 0);

      // Save stars & best score locally in localStorage (0 Firestore ops!)
      if (won) {
        setCampaignProgress((prev) => {
          const updated: CampaignProgress = {
            ...prev,
            stars: {
              ...prev.stars,
              [st.id]: Math.max(prev.stars[st.id] || 0, starsEarned),
            },
            bestScores: {
              ...prev.bestScores,
              [st.id]: Math.max(prev.bestScores[st.id] || 0, totalScoreBonus),
            },
          };
          saveCampaignProgress(updated);
          return updated;
        });
      }

      const reachedWave = stateRef.current.waveIdx;
      const baseExp = isVet ? Math.round(st.expReward * 1.25) : st.expReward;
      const intendedExp = won
        ? baseExp
        : reachedWave >= 5
        ? Math.round(baseExp * 0.45)
        : reachedWave >= 2
        ? Math.round(baseExp * 0.15)
        : 0;

      if (!myUid || (finalScore <= 0 && intendedExp <= 0)) {
        setEndResult({ won, starsEarned, awardedExp: 0, saving: false });
        return;
      }

      setEndResult({ won, starsEarned, awardedExp: null, saving: true });
      try {
        const res = await awardDailyCappedExp(
          myUid,
          'bio-defense',
          `Bio-Defense KR (${st.name})`,
          totalScoreBonus,
          intendedExp
        );
        setEarnedTodayState((prev) => (prev !== null ? prev : initialEarnedToday) + res.awardedExp);
        setEndResult({ won, starsEarned, awardedExp: res.awardedExp, saving: false });
      } catch (err) {
        console.error('Failed to save Bio-Defense KR reward:', err);
        setEndResult({ won, starsEarned, awardedExp: 0, saving: false });
      }
    },
    [myUid, initialEarnedToday]
  );

  // ── Start / Early-Call Wave ───────────────────────────────────────────────
  const handleStartWave = (isEarlyBonus = false) => {
    if (waveActive || endResult || waveIdx >= stage.waves.length) return;
    if (soundOn) sfx.click();
    const w = stage.waves[waveIdx];
    const hpMult = difficulty === 'veteran' ? 1.3 : 1.0;
    spawnQueueRef.current = w.enemies.map((e) => ({
      ...e,
      hp: Math.round(e.hp * hpMult),
    }));
    spawnTimerRef.current = 0;

    if (isEarlyBonus && waveIdx > 0) {
      stateRef.current.atp += 20;
      setAtp((p) => p + 20);
      spellCdRef.current.reinforcements = Math.max(0, spellCdRef.current.reinforcements - 5);
      spellCdRef.current.interferon = Math.max(0, spellCdRef.current.interferon - 5);
      floatingTextsRef.current.push({
        x: logicalW / 2,
        y: 60,
        text: '💀 เรียกเวฟไว! +20 ATP & -5s CD',
        color: '#fbbf24',
        life: 1.3,
      });
    }

    stateRef.current.waveActive = true;
    stateRef.current.isPaused = false;
    setWaveActive(true);
    setIsPaused(false);
    setIntelMessage(w.hint);
    setInspectedPadIdx(null);
  };

  // ── Active Spells Activation ──────────────────────────────────────────────
  const activateSpellMode = (spell: SpellKey) => {
    if (endResult || quizOpen) return;
    if (spellCdRef.current[spell] > 0) {
      if (soundOn) sfx.wrong();
      return;
    }
    if (soundOn) sfx.click();
    setInspectedPadIdx(null);
    const nextMode: CursorMode =
      spell === 'reinforcements' ? 'spell_reinforcements' : 'spell_interferon';
    setCursorMode((m) => (m === nextMode ? 'build' : nextMode));
  };

  // ── Canvas Interaction (Build / Inspect / Move Hero / Move Rally / Cast Spell) ──
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (endResult || quizOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * logicalW;
    const my = ((e.clientY - rect.top) / rect.height) * logicalH;

    // 1. Cast Spell: NK Reinforcements
    if (cursorMode === 'spell_reinforcements') {
      const cdScale = campaignProgress.upgrades.spells >= 1 ? 0.8 : 1.0;
      const nkBoost = campaignProgress.upgrades.spells >= 2 ? 1.5 : 1.0;
      spellCdRef.current.reinforcements = Math.round(15 * cdScale);
      const offsets: Point2D[] = [
        { x: -12, y: 0 },
        { x: 12, y: 0 },
      ];
      offsets.forEach((off) => {
        defendersRef.current.push({
          id: idCounterRef.current++,
          padIdx: -1,
          isReinforcement: true,
          slotOffset: off,
          x: mx + off.x,
          y: my + off.y,
          targetX: mx + off.x,
          targetY: my + off.y,
          hp: Math.round(130 * nkBoost),
          maxHp: Math.round(130 * nkBoost),
          atk: Math.round(18 * nkBoost),
          atkCd: 0,
          respawnTimer: 0,
          lifeTimer: 14,
          engagedEnemyId: null,
          color: '#34d399',
          level: 1,
          xp: 0,
          ultCd: 0,
        });
      });
      splashesRef.current.push({ x: mx, y: my, r: 10, color: '#34d399', life: 0.35 });
      floatingTextsRef.current.push({
        x: mx,
        y: my - 22,
        text: '🧫 NK Squad Deployed!',
        color: '#34d399',
        life: 1.2,
      });
      if (soundOn) sfx.levelUp();
      setCursorMode('build');
      return;
    }

    // 2. Cast Spell: Interferon-α Storm
    if (cursorMode === 'spell_interferon') {
      const cdScale = campaignProgress.upgrades.spells >= 1 ? 0.8 : 1.0;
      const dmgMult = campaignProgress.upgrades.spells >= 3 ? 1.4 : 1.0;
      spellCdRef.current.interferon = Math.round(42 * cdScale);
      const stormRadius = 82;
      const burstDmg = Math.round(240 * dmgMult);

      splashesRef.current.push({ x: mx, y: my, r: 18, color: '#f43f5e', life: 0.45 });
      splashesRef.current.push({ x: mx - 22, y: my - 12, r: 12, color: '#fbbf24', life: 0.38 });
      splashesRef.current.push({ x: mx + 22, y: my + 12, r: 12, color: '#fb923c', life: 0.38 });
      poolsRef.current.push({
        x: mx,
        y: my,
        r: 58,
        dmgPerSec: Math.round(42 * dmgMult),
        color: '#f97316',
        life: 5.0,
      });

      for (const en of enemiesRef.current) {
        if (Math.hypot(en.x - mx, en.y - my) <= stormRadius) {
          en.hp -= burstDmg;
          en.stunTimer = Math.max(en.stunTimer, 1.0);
        }
      }
      floatingTextsRef.current.push({
        x: mx,
        y: my - 28,
        text: `☄️ INTERFERON STORM -${burstDmg}!`,
        color: '#fbbf24',
        life: 1.4,
      });
      if (soundOn) sfx.attack();
      setCursorMode('build');
      return;
    }

    // 3. Move Hero Command
    if (cursorMode === 'move_hero') {
      const hero = defendersRef.current.find((d) => d.isHero);
      if (hero) {
        hero.targetX = Math.min(logicalW - 20, Math.max(20, mx));
        hero.targetY = Math.min(logicalH - 20, Math.max(20, my));
        hero.engagedEnemyId = null;
        splashesRef.current.push({ x: mx, y: my, r: 8, color: '#f472b6', life: 0.3 });
        if (soundOn) sfx.click();
      }
      setCursorMode('build');
      return;
    }

    // 4. Move Barracks Rally Point
    if (cursorMode === 'move_rally' && inspectedPadIdx !== null) {
      const t = towersRef.current[inspectedPadIdx];
      const pad = activeMap.pads[inspectedPadIdx];
      if (t && t.type === 'barracks' && pad) {
        const maxR = 135;
        const dist = Math.hypot(mx - pad.x, my - pad.y);
        const clampedX = dist > maxR ? pad.x + ((mx - pad.x) / dist) * maxR : mx;
        const clampedY = dist > maxR ? pad.y + ((my - pad.y) / dist) * maxR : my;
        t.rally = { x: clampedX, y: clampedY };
        defendersRef.current.forEach((d) => {
          if (d.padIdx === inspectedPadIdx) {
            d.targetX = clampedX + d.slotOffset.x;
            d.targetY = clampedY + d.slotOffset.y;
            d.engagedEnemyId = null;
          }
        });
        splashesRef.current.push({ x: clampedX, y: clampedY, r: 8, color: '#38bdf8', life: 0.3 });
        if (soundOn) sfx.click();
      }
      setCursorMode('build');
      return;
    }

    // 5. Check Hero Direct Tap (select hero move mode)
    const hero = defendersRef.current.find((d) => d.isHero && d.respawnTimer <= 0);
    if (hero && Math.hypot(mx - hero.x, my - hero.y) <= 22) {
      if (soundOn) sfx.click();
      setCursorMode('move_hero');
      setInspectedPadIdx(null);
      return;
    }

    // 6. Check Tower Pads (Build or Inspect)
    const hitRadius = isMobileView ? 30 : 27;
    for (let i = 0; i < activeMap.pads.length; i++) {
      const pad = activeMap.pads[i];
      if (Math.hypot(mx - pad.x, my - pad.y) <= hitRadius) {
        const existing = towersRef.current[i];
        if (existing) {
          if (soundOn) sfx.click();
          setInspectedPadIdx(i);
        } else {
          const def = TOWER_DEFS[selectedBuildType];
          const discount = selectedBuildType === 'bleach' && campaignProgress.upgrades.bleach >= 3 ? 0.9 : 1.0;
          const finalCost = Math.round(def.cost * discount);
          if (atp >= finalCost) {
            if (soundOn) sfx.click();
            stateRef.current.atp -= finalCost;
            setAtp((prev) => prev - finalCost);
            const rallyPt =
              selectedBuildType === 'barracks'
                ? findNearestRoadPoint(activeMap.lanes, pad.x, pad.y)
                : undefined;
            towersRef.current[i] = {
              type: selectedBuildType,
              level: 1,
              cooldown: 0,
              stunTimer: 0,
              pulse: 1,
              rally: rallyPt,
            };
            if (selectedBuildType === 'barracks' && rallyPt) {
              spawnBarracksSquad(i, rallyPt, 1);
            }
            setTowerSnapshot([...towersRef.current]);
            floatingTextsRef.current.push({
              x: Math.min(logicalW - 60, Math.max(60, pad.x)),
              y: pad.y - 24,
              text: `สร้าง ${def.shortName}!`,
              color: def.color,
              life: 1.0,
            });
            setInspectedPadIdx(null);
          } else {
            if (soundOn) sfx.wrong();
            floatingTextsRef.current.push({
              x: logicalW / 2,
              y: Math.max(40, pad.y - 24),
              text: 'ATP ไม่พอ! กดคำถาม +70 ATP ด้านบน',
              color: '#fb7185',
              life: 1.3,
            });
          }
        }
        return;
      }
    }
    setInspectedPadIdx(null);
  };

  // ── Upgrade Base Level (Lv.1 -> Lv.3) ─────────────────────────────────────
  const handleUpgradeTower = () => {
    if (inspectedPadIdx === null) return;
    const t = towersRef.current[inspectedPadIdx];
    const pad = activeMap.pads[inspectedPadIdx];
    if (!t || t.level >= MAX_BASE_TOWER_LEVEL) return;
    const def = TOWER_DEFS[t.type];
    const discount = t.type === 'bleach' && campaignProgress.upgrades.bleach >= 3 ? 0.9 : 1.0;
    const upgCost = Math.round(def.cost * 0.8 * t.level * discount);
    if (atp < upgCost) {
      if (soundOn) sfx.wrong();
      return;
    }
    if (soundOn) sfx.levelUp();
    stateRef.current.atp -= upgCost;
    setAtp((prev) => prev - upgCost);
    t.level += 1;
    t.pulse = 1;
    if (t.type === 'barracks' && t.rally) {
      spawnBarracksSquad(inspectedPadIdx, t.rally, t.level, t.branch);
    }
    setTowerSnapshot([...towersRef.current]);
    floatingTextsRef.current.push({
      x: pad.x,
      y: pad.y - 26,
      text: `Lv.${t.level} UP!`,
      color: def.color,
      life: 1.1,
    });
  };

  // ── Specialize Tower at Lv.4 (Branch A or Branch B!) ──────────────────────
  const handleChooseBranch = (branchKey: BranchKey, cost: number, branchName: string, color: string) => {
    if (inspectedPadIdx === null) return;
    const t = towersRef.current[inspectedPadIdx];
    const pad = activeMap.pads[inspectedPadIdx];
    if (!t || t.level !== MAX_BASE_TOWER_LEVEL || t.branch) return;
    if (atp < cost) {
      if (soundOn) sfx.wrong();
      return;
    }
    if (soundOn) sfx.victory();
    stateRef.current.atp -= cost;
    setAtp((prev) => prev - cost);
    t.level = 4;
    t.branch = branchKey;
    t.pulse = 1.2;
    if (t.type === 'barracks' && t.rally) {
      spawnBarracksSquad(inspectedPadIdx, t.rally, 4, branchKey);
    }
    setTowerSnapshot([...towersRef.current]);
    floatingTextsRef.current.push({
      x: pad.x,
      y: pad.y - 28,
      text: `⭐ ${branchName}!`,
      color,
      life: 1.4,
    });
    setInspectedPadIdx(null);
  };

  const handleSellTower = () => {
    if (inspectedPadIdx === null) return;
    const t = towersRef.current[inspectedPadIdx];
    const pad = activeMap.pads[inspectedPadIdx];
    if (!t) return;
    const def = TOWER_DEFS[t.type];
    const refund = Math.round(def.cost * 0.65 * t.level);
    if (soundOn) sfx.click();
    stateRef.current.atp += refund;
    setAtp((prev) => prev + refund);
    towersRef.current[inspectedPadIdx] = null;
    defendersRef.current = defendersRef.current.filter((d) => d.padIdx !== inspectedPadIdx);
    setTowerSnapshot([...towersRef.current]);
    setInspectedPadIdx(null);
    floatingTextsRef.current.push({
      x: pad.x,
      y: pad.y - 22,
      text: `+${refund} ATP`,
      color: '#fbbf24',
      life: 1.0,
    });
  };

  // ── Virology Quiz Boost (+70 ATP & -50% Spell Cooldowns!) ─────────────────
  const currentQuizItem = quizBank[quizCursor % quizBank.length];
  const handleSelectQuizChoice = (choice: string) => {
    if (selectedQuizAns !== null) return;
    setSelectedQuizAns(choice);
    setQuizCharges((prev) => Math.max(0, prev - 1));
    if (choice === currentQuizItem.answer) {
      if (soundOn) sfx.correct();
      stateRef.current.atp += 70;
      stateRef.current.score += 35;
      setAtp((prev) => prev + 70);
      setScore((prev) => prev + 35);
      spellCdRef.current.reinforcements *= 0.5;
      spellCdRef.current.interferon *= 0.5;
      floatingTextsRef.current.push({
        x: logicalW / 2,
        y: logicalH / 2 - 20,
        text: '+70 ATP & ลดคูลดาวน์สกิล 50%!',
        color: '#10b981',
        life: 1.5,
      });
    } else if (soundOn) {
      sfx.wrong();
    }
  };

  // ── Main 60 FPS Kingdom Rush Simulation & Canvas Renderer ─────────────────
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const damageEnemy = (en: ActiveEnemy, dmg: number) => {
      if (en.shieldHp > 0) {
        const absorbed = Math.min(en.shieldHp, dmg);
        en.shieldHp -= absorbed;
        en.hp -= dmg - absorbed;
      } else {
        en.hp -= dmg;
      }
    };

    const applyHit = (proj: Projectile, target: ActiveEnemy, wLimit: number) => {
      const def = TOWER_DEFS[proj.type];
      const upg = stateRef.current.upgrades;
      let mult = 1.0;
      let tag = '';

      if (proj.type === 'alcohol') {
        if (target.kind === 'naked') {
          if (proj.branch === 'virkon') {
            mult = 1.05;
            tag = 'VIRKON-S!';
          } else {
            mult = 0;
            tag = 'IMMUNE! (Naked)';
          }
        } else if (target.kind === 'enveloped') {
          mult = 2.5 * (upg.alcohol >= 3 ? 1.25 : 1.0);
          if (proj.branch === 'sniper' && Math.random() < 0.15) {
            mult = 3.5;
            tag = 'LYSIS CRIT x3.5!';
          } else {
            tag = 'LIPID LYSIS!';
          }
        } else {
          mult = 0.8;
        }
      } else if (proj.type === 'bleach') {
        if (target.kind === 'naked') {
          mult = 1.55 * (upg.bleach >= 2 ? 1.2 : 1.0);
          tag = 'OXIDIZED!';
        }
      } else if (proj.type === 'immune') {
        const slowMult = upg.immune >= 3 ? 1.35 : 1.0;
        target.slowTimer = (target.isBoss ? 1.6 : 2.6) * slowMult;
        if (target.kind === 'intracellular' || target.isBoss) {
          mult = (proj.branch === 'executioner' ? 2.8 : 2.2) * (upg.immune >= 2 ? 1.2 : 1.0);
          tag = proj.branch === 'executioner' ? 'EXECUTION x2.8!' : 'CYTOTOXIC!';
        }
      }

      const finalDmg = Math.round(proj.dmg * mult);
      const clampedX = Math.min(wLimit - 68, Math.max(68, target.x));

      if (finalDmg === 0) {
        floatingTextsRef.current.push({
          x: clampedX,
          y: target.y - 18,
          text: tag,
          color: '#f59e0b',
          life: 1.0,
        });
        return;
      }

      damageEnemy(target, finalDmg);
      floatingTextsRef.current.push({
        x: clampedX,
        y: target.y - 16,
        text: tag ? `${tag} -${finalDmg}` : `-${finalDmg}`,
        color: proj.color,
        life: tag ? 0.85 : 0.55,
      });

      // IgG Matrix Chain Bounce (hits 2 extra nearby enemies!)
      if (proj.branch === 'igg') {
        let bounces = 0;
        for (const other of enemiesRef.current) {
          if (other !== target && other.hp > 0 && Math.hypot(other.x - target.x, other.y - target.y) <= 85) {
            damageEnemy(other, Math.round(finalDmg * 0.7));
            other.slowTimer = Math.max(other.slowTimer, 3.0);
            bounces += 1;
            if (bounces >= 2) break;
          }
        }
      }

      // Bleach Splash + Lv.4 Branch Effects (Oxidizing Pool / Shockwave Stun)
      if (def.splash) {
        const splashRad =
          def.splash * (upg.bleach >= 1 ? 1.18 : 1.0) * (proj.branch === 'shockwave' ? 1.3 : 1.0);
        splashesRef.current.push({
          x: target.x,
          y: target.y,
          r: 8,
          color: proj.color,
          life: 0.3,
        });
        if (proj.branch === 'oxidizing') {
          poolsRef.current.push({
            x: target.x,
            y: target.y,
            r: 42,
            dmgPerSec: 28,
            color: '#fb923c',
            life: 4.0,
          });
        }
        for (const other of enemiesRef.current) {
          if (other.hp > 0 && Math.hypot(other.x - target.x, other.y - target.y) <= splashRad) {
            if (other !== target) damageEnemy(other, Math.round(finalDmg * 0.58));
            if (proj.branch === 'shockwave') {
              other.stunTimer = Math.max(other.stunTimer, other.isBoss ? 0.6 : 1.2);
            }
          }
        }
      }
    };

    const tick = (now: number) => {
      const rawDt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const st = stateRef.current;
      animTimeRef.current += rawDt;

      if (st.screenMode !== 'battle') {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const lanes = st.activeMap.lanes;
      const pads = st.activeMap.pads;
      const rangeScale = st.isMobileView ? 0.88 : 1.0;
      const speedScale = st.isMobileView ? 0.88 : 1.0;

      if (!st.quizOpen && !st.endOpen && !st.isPaused) {
        const step = rawDt * st.gameSpeed;

        // Tick Spell Cooldowns
        if (spellCdRef.current.reinforcements > 0) {
          spellCdRef.current.reinforcements = Math.max(0, spellCdRef.current.reinforcements - step);
        }
        if (spellCdRef.current.interferon > 0) {
          spellCdRef.current.interferon = Math.max(0, spellCdRef.current.interferon - step);
        }

        // 1. Spawn Queue
        if (st.waveActive && spawnQueueRef.current.length > 0) {
          spawnTimerRef.current += step;
          while (
            spawnQueueRef.current.length > 0 &&
            spawnTimerRef.current >= spawnQueueRef.current[0].delay
          ) {
            const tpl = spawnQueueRef.current.shift()!;
            const lIdx = Math.min(lanes.length - 1, tpl.laneIdx ?? 0);
            const lane = lanes[lIdx];
            enemiesRef.current.push({
              ...tpl,
              id: idCounterRef.current++,
              laneIdx: lIdx,
              maxHp: tpl.hp,
              shieldHp: 0,
              segIndex: 0,
              segT: 0,
              x: lane[0].x,
              y: lane[0].y,
              slowTimer: 0,
              stunTimer: 0,
              poisonTimer: 0,
              dashTimer: 0,
              skillCd: 7,
              blockedById: null,
              atkCd: 0,
            });
          }
        }

        // 2. Ground Chemical/Interferon Pools DoT
        for (let i = poolsRef.current.length - 1; i >= 0; i--) {
          const pool = poolsRef.current[i];
          pool.life -= step;
          for (const en of enemiesRef.current) {
            if (en.hp > 0 && Math.hypot(en.x - pool.x, en.y - pool.y) <= pool.r) {
              damageEnemy(en, pool.dmgPerSec * step);
            }
          }
          if (pool.life <= 0) poolsRef.current.splice(i, 1);
        }

        // 3. Defenders (Macrophage Barracks, NK Reinforcements & Movable Hero!)
        for (let i = defendersRef.current.length - 1; i >= 0; i--) {
          const d = defendersRef.current[i];

          // Temporary NK Reinforcement lifetime
          if (d.lifeTimer !== undefined) {
            d.lifeTimer -= step;
            if (d.lifeTimer <= 0) {
              defendersRef.current.splice(i, 1);
              continue;
            }
          }

          // Respawn handling
          if (d.respawnTimer > 0) {
            d.respawnTimer -= step;
            if (d.respawnTimer <= 0) {
              d.hp = d.maxHp;
              d.engagedEnemyId = null;
            }
            continue;
          }

          // Hero Ultimate (Cytokine Nova every 16s when enemies nearby)
          if (d.isHero) {
            if (d.ultCd > 0) d.ultCd -= step;
            if (d.ultCd <= 0) {
              const nearEnemies = enemiesRef.current.filter(
                (en) => en.hp > 0 && Math.hypot(en.x - d.x, en.y - d.y) <= 95
              );
              if (nearEnemies.length > 0) {
                d.ultCd = 16;
                const novaDmg = Math.round(d.atk * 3.2);
                nearEnemies.forEach((en) => damageEnemy(en, novaDmg));
                splashesRef.current.push({ x: d.x, y: d.y, r: 14, color: '#f472b6', life: 0.4 });
                floatingTextsRef.current.push({
                  x: d.x,
                  y: d.y - 24,
                  text: `⚡ CYTOKINE NOVA -${novaDmg}!`,
                  color: '#f472b6',
                  life: 1.2,
                });
              }
            }
          }

          // Validate engaged enemy
          let targetEn = d.engagedEnemyId
            ? enemiesRef.current.find((en) => en.id === d.engagedEnemyId && en.hp > 0) || null
            : null;
          if (!targetEn) {
            d.engagedEnemyId = null;
            // Find unblocked enemy near defender/rally
            const aggroRange = d.isHero ? 72 : 52;
            targetEn =
              enemiesRef.current.find(
                (en) =>
                  en.hp > 0 &&
                  (en.blockedById === null || en.blockedById === d.id) &&
                  Math.hypot(en.x - d.targetX, en.y - d.targetY) <= aggroRange
              ) || null;
            if (targetEn) {
              d.engagedEnemyId = targetEn.id;
              targetEn.blockedById = d.id;
            }
          }

          if (targetEn) {
            const dist = Math.hypot(targetEn.x - d.x, targetEn.y - d.y);
            if (dist > 18) {
              const mv = (d.isHero ? 95 : 70) * step;
              d.x += ((targetEn.x - d.x) / dist) * mv;
              d.y += ((targetEn.y - d.y) / dist) * mv;
            } else {
              d.atkCd -= step;
              if (d.atkCd <= 0) {
                d.atkCd = d.isHero ? 0.72 : 0.9;
                damageEnemy(targetEn, d.atk);
                // NETosis branch roots & poisons!
                const parentTower = d.padIdx >= 0 ? towersRef.current[d.padIdx] : null;
                if (parentTower?.branch === 'netosis') {
                  targetEn.slowTimer = Math.max(targetEn.slowTimer, 2.0);
                  targetEn.poisonTimer = 3.0;
                }
              }
            }
          } else {
            // Walk back to rally/target position & regenerate HP
            const dist = Math.hypot(d.targetX - d.x, d.targetY - d.y);
            if (dist > 3) {
              const mv = (d.isHero ? 115 : 75) * step;
              d.x += ((d.targetX - d.x) / dist) * Math.min(mv, dist);
              d.y += ((d.targetY - d.y) / dist) * Math.min(mv, dist);
            } else if (d.hp < d.maxHp) {
              const regenRate = d.isHero ? 18 : 12;
              d.hp = Math.min(d.maxHp, d.hp + regenRate * step);
            }
          }
        }

        // 4. Move & Process Enemies (Including Blocking Combat & Boss Skills!)
        let currentHpLocal = stateRef.current.hp;
        let gainedAtp = 0;
        let gainedScore = 0;
        const newlySummoned: ActiveEnemy[] = [];

        for (let i = enemiesRef.current.length - 1; i >= 0; i--) {
          const e = enemiesRef.current[i];

          // Poison DoT
          if (e.poisonTimer > 0) {
            e.poisonTimer -= step;
            damageEnemy(e, 18 * step);
          }

          if (e.hp <= 0) {
            gainedAtp += e.reward;
            gainedScore += e.isFinalBoss ? 300 : e.isBoss ? 160 : 22;
            // Hero gains XP for kills
            const hero = defendersRef.current.find((d) => d.isHero);
            if (hero && hero.level < 10) {
              hero.xp += e.isBoss ? 60 : 12;
              if (hero.xp >= hero.level * 50) {
                hero.xp = 0;
                hero.level += 1;
                hero.maxHp += 35;
                hero.hp = hero.maxHp;
                hero.atk += 5;
                floatingTextsRef.current.push({
                  x: hero.x,
                  y: hero.y - 24,
                  text: `🦸 HERO Lv.${hero.level}!`,
                  color: '#f472b6',
                  life: 1.2,
                });
              }
            }
            floatingTextsRef.current.push({
              x: Math.min(st.logicalW - 45, Math.max(45, e.x)),
              y: e.y,
              text: `+${e.reward} ATP`,
              color: '#fbbf24',
              life: 0.8,
            });
            enemiesRef.current.splice(i, 1);
            continue;
          }

          // Boss Active Skills (every 11s)
          if (e.isBoss && e.bossSkill) {
            e.skillCd -= step;
            if (e.skillCd <= 0) {
              e.skillCd = 11;
              if (e.bossSkill === 'stun_towers') {
                pads.forEach((pad, pIdx) => {
                  const tw = towersRef.current[pIdx];
                  if (tw && Math.hypot(pad.x - e.x, pad.y - e.y) <= 135) {
                    tw.stunTimer = 2.2;
                  }
                });
                splashesRef.current.push({ x: e.x, y: e.y, r: 22, color: '#38bdf8', life: 0.4 });
                floatingTextsRef.current.push({
                  x: e.x,
                  y: e.y - 30,
                  text: '⚡ BOSS STUN WAVE!',
                  color: '#38bdf8',
                  life: 1.3,
                });
              } else if (e.bossSkill === 'shield_barrier') {
                e.shieldHp = 220;
                floatingTextsRef.current.push({
                  x: e.x,
                  y: e.y - 30,
                  text: '🛡️ IMMUNE BARRIER +220!',
                  color: '#c084fc',
                  life: 1.3,
                });
              } else if (e.bossSkill === 'dash_fury') {
                e.dashTimer = 2.5;
                floatingTextsRef.current.push({
                  x: e.x,
                  y: e.y - 30,
                  text: '🔥 RABIES FURY DASH!',
                  color: '#fb7185',
                  life: 1.3,
                });
              } else if (e.bossSkill === 'summon_adds') {
                for (let k = 0; k < 2; k++) {
                  newlySummoned.push({
                    name: 'Minion',
                    kind: 'intracellular',
                    hp: Math.round(e.maxHp * 0.12),
                    maxHp: Math.round(e.maxHp * 0.12),
                    shieldHp: 0,
                    speed: 48,
                    reward: 8,
                    color: '#fb7185',
                    delay: 0,
                    id: idCounterRef.current++,
                    laneIdx: e.laneIdx,
                    segIndex: e.segIndex,
                    segT: Math.max(0, e.segT - 0.05 * (k + 1)),
                    x: e.x,
                    y: e.y,
                    slowTimer: 0,
                    stunTimer: 0,
                    poisonTimer: 0,
                    dashTimer: 0,
                    skillCd: 99,
                    blockedById: null,
                    atkCd: 0,
                  });
                }
                floatingTextsRef.current.push({
                  x: e.x,
                  y: e.y - 30,
                  text: '🧬 SUMMON VIRIONS!',
                  color: '#ef4444',
                  life: 1.3,
                });
              }
            }
          }

          if (e.slowTimer > 0) e.slowTimer -= step;
          if (e.stunTimer > 0) e.stunTimer -= step;
          if (e.dashTimer > 0) e.dashTimer -= step;

          // Check if blocked by a living defender
          const blocker = e.blockedById
            ? defendersRef.current.find((d) => d.id === e.blockedById && d.respawnTimer <= 0) || null
            : null;
          if (!blocker) e.blockedById = null;

          if (e.stunTimer > 0) continue;

          if (blocker && Math.hypot(blocker.x - e.x, blocker.y - e.y) <= 26) {
            // Melee fight with blocker!
            e.atkCd -= step;
            if (e.atkCd <= 0) {
              e.atkCd = 1.05;
              const parentT = blocker.padIdx >= 0 ? towersRef.current[blocker.padIdx] : null;
              const dmgRed = parentT?.branch === 'sentinel' && e.isBoss ? 0.6 : 1.0;
              const eDmg = Math.round((e.isFinalBoss ? 48 : e.isBoss ? 30 : 14) * dmgRed);
              blocker.hp -= eDmg;
              if (blocker.hp <= 0) {
                const respawnScale = st.upgrades.barracks >= 2 ? 0.75 : 1.0;
                blocker.respawnTimer = blocker.isHero ? 12 : Math.round(9 * respawnScale);
                blocker.engagedEnemyId = null;
                e.blockedById = null;
              }
            }
            continue;
          }

          // Advance along its lane
          const path = lanes[e.laneIdx] || lanes[0];
          const dashMult = e.dashTimer > 0 ? 1.85 : 1.0;
          const slowMult = e.slowTimer > 0 ? 0.52 : 1.0;
          let remDist = e.speed * speedScale * slowMult * dashMult * step;
          let reachedOrgan = false;

          while (remDist > 0 && e.segIndex < path.length - 1) {
            const pA = path[e.segIndex];
            const pB = path[e.segIndex + 1];
            const segLen = Math.max(1, Math.hypot(pB.x - pA.x, pB.y - pA.y));
            const distLeftInSeg = (1 - e.segT) * segLen;

            if (remDist >= distLeftInSeg) {
              remDist -= distLeftInSeg;
              e.segIndex += 1;
              e.segT = 0;
              if (e.segIndex >= path.length - 1) {
                reachedOrgan = true;
                break;
              }
            } else {
              e.segT += remDist / segLen;
              remDist = 0;
            }
          }

          if (reachedOrgan) {
            const hpLoss = e.isFinalBoss ? 8 : e.isBoss ? 4 : 1;
            currentHpLocal = Math.max(0, currentHpLocal - hpLoss);
            if (st.soundOn) sfx.damage();
            const goalPt = path[path.length - 1];
            floatingTextsRef.current.push({
              x: Math.min(st.logicalW - 65, Math.max(65, goalPt.x)),
              y: goalPt.y - 28,
              text: `-${hpLoss} HP ติดเชื้อ!`,
              color: '#ef4444',
              life: 1.2,
            });
            enemiesRef.current.splice(i, 1);
          } else {
            const pA = path[e.segIndex];
            const pB = path[e.segIndex + 1];
            e.x = pA.x + (pB.x - pA.x) * e.segT;
            e.y = pA.y + (pB.y - pA.y) * e.segT;
          }
        }

        if (newlySummoned.length > 0) {
          enemiesRef.current.push(...newlySummoned);
        }

        if (gainedAtp > 0) {
          stateRef.current.atp += gainedAtp;
          setAtp((prev) => prev + gainedAtp);
        }
        if (gainedScore > 0) {
          stateRef.current.score += gainedScore;
          setScore((prev) => prev + gainedScore);
        }
        if (currentHpLocal !== stateRef.current.hp) {
          stateRef.current.hp = currentHpLocal;
          setHp(currentHpLocal);
          if (currentHpLocal <= 0) {
            stateRef.current.waveActive = false;
            stateRef.current.endOpen = true;
            setWaveActive(false);
            finalizeGame(false, stateRef.current.score, 0);
          }
        }

        // 5. Wave Completion Check
        if (
          currentHpLocal > 0 &&
          stateRef.current.waveActive &&
          spawnQueueRef.current.length === 0 &&
          enemiesRef.current.length === 0
        ) {
          const clearedWaveNum = stateRef.current.waveIdx + 1;
          const nextW = stateRef.current.waveIdx + 1;
          stateRef.current.waveActive = false;

          if (nextW >= st.stage.waves.length) {
            stateRef.current.endOpen = true;
            setWaveActive(false);
            finalizeGame(true, stateRef.current.score + 250, currentHpLocal);
          } else {
            if (st.soundOn) {
              if (clearedWaveNum === 5) sfx.levelUp();
              else sfx.correct();
            }
            const waveBonusAtp = clearedWaveNum === 5 ? 60 : 28;
            const nextWaveObj = st.stage.waves[nextW];
            stateRef.current.waveIdx = nextW;
            stateRef.current.atp += waveBonusAtp;
            setWaveIdx(nextW);
            setAtp((prev) => prev + waveBonusAtp);
            setQuizCharges((prev) => (nextWaveObj.isBossWave ? 2 : Math.min(2, prev + 1)));

            if (stateRef.current.autoWave) {
              const hpMult = stateRef.current.difficulty === 'veteran' ? 1.3 : 1.0;
              spawnQueueRef.current = nextWaveObj.enemies.map((e) => ({
                ...e,
                hp: Math.round(e.hp * hpMult),
              }));
              spawnTimerRef.current = 0;
              stateRef.current.waveActive = true;
              setWaveActive(true);
              setIntelMessage(`ผ่าน Wave ${clearedWaveNum} (+${waveBonusAtp} ATP) • Auto: ${nextWaveObj.hint}`);
            } else {
              setWaveActive(false);
              setIntelMessage(`ผ่าน Wave ${clearedWaveNum} (+${waveBonusAtp} ATP) • ${nextWaveObj.hint}`);
            }
          }
        }

        // 6. Ranged Towers Firing
        pads.forEach((pad, idx) => {
          const t = towersRef.current[idx];
          if (!t || t.type === 'barracks') return;
          if (t.stunTimer > 0) {
            t.stunTimer -= step;
            return;
          }
          const def = TOWER_DEFS[t.type];
          if (t.cooldown > 0) t.cooldown -= step;
          if (t.pulse > 0) t.pulse = Math.max(0, t.pulse - step * 3);

          if (t.cooldown <= 0 && enemiesRef.current.length > 0) {
            const rangeBonus =
              (t.type === 'alcohol' && st.upgrades.alcohol >= 1 ? 1.12 : 1.0) *
              (t.type === 'immune' && st.upgrades.immune >= 1 ? 1.12 : 1.0) *
              (t.branch === 'sniper' ? 1.35 : 1.0);
            const effRange = (def.range + (t.level - 1) * 12) * rangeScale * rangeBonus;
            let best: ActiveEnemy | null = null;
            let bestPriority = -Infinity;

            for (const e of enemiesRef.current) {
              const d = Math.hypot(e.x - pad.x, e.y - pad.y);
              if (d <= effRange) {
                let prio = (e.segIndex + e.segT) * 1000;
                if (t.type === 'alcohol' && e.kind === 'enveloped') prio += 5000;
                if (t.type === 'alcohol' && e.kind === 'naked' && t.branch !== 'virkon') prio -= 5000;
                if (t.type === 'bleach' && e.kind === 'naked') prio += 3000;
                if (t.type === 'immune' && (e.kind === 'intracellular' || e.isBoss)) prio += 5000;
                if (prio > bestPriority) {
                  bestPriority = prio;
                  best = e;
                }
              }
            }

            if (best) {
              const rateBoost =
                (t.type === 'alcohol' && st.upgrades.alcohol >= 2 ? 1.15 : 1.0) *
                (t.branch === 'virkon' ? 1.2 : 1.0);
              t.cooldown = def.fireRate / ((1 + (t.level - 1) * 0.16) * rateBoost);
              t.pulse = 1;
              if (st.soundOn && now - lastShotSfxRef.current > 240) {
                sfx.attack();
                lastShotSfxRef.current = now;
              }
              const effDmg = Math.round(
                def.dmg * (1 + (t.level - 1) * 0.45) * st.petAtkMultiplier
              );
              const branchMeta = def.branches.find((b) => b.key === t.branch);
              projectilesRef.current.push({
                x: pad.x,
                y: pad.y,
                target: best,
                type: t.type,
                branch: t.branch,
                dmg: effDmg,
                color: branchMeta?.color || def.color,
                speed: 380 * speedScale,
              });
            }
          }
        });

        // 7. Projectiles
        for (let i = projectilesRef.current.length - 1; i >= 0; i--) {
          const p = projectilesRef.current[i];
          if (!p.target || p.target.hp <= 0) {
            projectilesRef.current.splice(i, 1);
            continue;
          }
          const dx = p.target.x - p.x;
          const dy = p.target.y - p.y;
          const dist = Math.hypot(dx, dy);
          const move = p.speed * step;
          if (dist <= move + 9) {
            applyHit(p, p.target, st.logicalW);
            projectilesRef.current.splice(i, 1);
          } else {
            p.x += (dx / dist) * move;
            p.y += (dy / dist) * move;
          }
        }

        // Throttled HUD sync (every 200ms) for Spell CDs & Hero HP
        uiSyncTimerRef.current += rawDt;
        if (uiSyncTimerRef.current >= 0.2) {
          uiSyncTimerRef.current = 0;
          setSpellCds({
            reinforcements: Math.ceil(spellCdRef.current.reinforcements),
            interferon: Math.ceil(spellCdRef.current.interferon),
          });
          const hero = defendersRef.current.find((d) => d.isHero);
          if (hero) {
            setHeroHud({
              hp: Math.max(0, Math.round(hero.hp)),
              maxHp: hero.maxHp,
              level: hero.level,
              dead: hero.respawnTimer > 0,
            });
          }
        }
      }

      // Particles & Floating Combat Texts
      for (let i = splashesRef.current.length - 1; i >= 0; i--) {
        splashesRef.current[i].life -= rawDt;
        splashesRef.current[i].r += rawDt * 125;
        if (splashesRef.current[i].life <= 0) splashesRef.current.splice(i, 1);
      }
      for (let i = floatingTextsRef.current.length - 1; i >= 0; i--) {
        floatingTextsRef.current[i].life -= rawDt;
        floatingTextsRef.current[i].y -= rawDt * 24;
        if (floatingTextsRef.current[i].life <= 0) floatingTextsRef.current.splice(i, 1);
      }

      // ── 8. RENDER ADAPTIVE CANVAS ─────────────────────────────────────────
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const rect = canvas.getBoundingClientRect();
          const dpr = window.devicePixelRatio || 1;
          const targetW = Math.max(1, Math.round(rect.width * dpr));
          const targetH = Math.max(1, Math.round(rect.height * dpr));
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }

          ctx.save();
          ctx.scale(canvas.width / st.logicalW, canvas.height / st.logicalH);

          const isBossWaveNow = !!st.stage.waves[st.waveIdx]?.isBossWave;
          ctx.fillStyle = isBossWaveNow ? '#0d0718' : '#070d19';
          ctx.fillRect(0, 0, st.logicalW, st.logicalH);

          // Bio Grid
          ctx.strokeStyle = isBossWaveNow
            ? 'rgba(244, 63, 94, 0.08)'
            : 'rgba(34, 211, 238, 0.06)';
          ctx.lineWidth = 1;
          for (let x = 0; x < st.logicalW; x += 36) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, st.logicalH);
            ctx.stroke();
          }
          for (let y = 0; y < st.logicalH; y += 36) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(st.logicalW, y);
            ctx.stroke();
          }

          // Draw ALL Lanes (1 or 2 pathways!)
          lanes.forEach((path) => {
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            path.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
            ctx.lineWidth = st.isMobileView ? 28 : 34;
            ctx.strokeStyle = 'rgba(244, 63, 94, 0.18)';
            ctx.stroke();

            ctx.lineWidth = 2;
            ctx.setLineDash([8, 8]);
            ctx.lineDashOffset = -animTimeRef.current * 30;
            ctx.strokeStyle = 'rgba(251, 113, 133, 0.5)';
            ctx.stroke();
            ctx.setLineDash([]);

            // Spawn Portal
            const sp = path[0];
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, 12, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#fb7185';
            ctx.stroke();
          });

          // Organ Goal Node (end of lane 0)
          const goal = lanes[0][lanes[0].length - 1];
          const organX = st.isMobileView ? goal.x : goal.x + 10;
          const organY = st.isMobileView ? goal.y + 8 : goal.y;
          ctx.beginPath();
          ctx.arc(organX, organY, 22, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#2dd4bf';
          ctx.stroke();
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#5eead4';
          ctx.fillText(st.stage.organLabel, organX, organY + 3);
          ctx.fillStyle = '#f1f5f9';
          ctx.fillText(`${st.hp}/${st.stage.maxHp}`, organX, organY + 34);

          // Ground Pools (Oxidizing / Interferon)
          for (const pool of poolsRef.current) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(pool.x, pool.y, pool.r, 0, Math.PI * 2);
            ctx.fillStyle = `${pool.color}30`;
            ctx.fill();
            ctx.strokeStyle = pool.color;
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 4]);
            ctx.stroke();
            ctx.restore();
          }

          // Pads & Towers
          pads.forEach((pad, idx) => {
            const t = towersRef.current[idx];
            const isInspected = st.inspectedPadIdx === idx;
            if (t) {
              const def = TOWER_DEFS[t.type];
              const branchMeta = def.branches.find((b) => b.key === t.branch);
              const tColor = branchMeta?.color || def.color;
              const effRange = (def.range + (t.level - 1) * 12) * rangeScale;

              if (isInspected) {
                ctx.beginPath();
                ctx.arc(pad.x, pad.y, effRange, 0, Math.PI * 2);
                ctx.fillStyle = `${tColor}1e`;
                ctx.fill();
                ctx.strokeStyle = tColor;
                ctx.lineWidth = 1.6;
                ctx.stroke();
                if (t.type === 'barracks' && t.rally) {
                  ctx.beginPath();
                  ctx.arc(t.rally.x, t.rally.y, 12, 0, Math.PI * 2);
                  ctx.strokeStyle = '#38bdf8';
                  ctx.setLineDash([3, 3]);
                  ctx.stroke();
                  ctx.setLineDash([]);
                }
              }

              const rad = 21 + t.pulse * 3;
              ctx.beginPath();
              ctx.arc(pad.x, pad.y, rad, 0, Math.PI * 2);
              ctx.fillStyle = '#0f172a';
              ctx.fill();
              ctx.lineWidth = t.branch ? 3.4 : 2.4;
              ctx.strokeStyle = t.stunTimer > 0 ? '#64748b' : tColor;
              ctx.stroke();

              drawTowerVector(ctx, t.type, pad.x, pad.y, t.stunTimer > 0 ? '#94a3b8' : tColor);

              ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
              ctx.fillRect(pad.x - 19, pad.y + 16, 38, 14);
              ctx.font = 'bold 10px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillStyle = t.branch ? '#fbbf24' : tColor;
              ctx.fillText(t.branch ? '★MAX' : `Lv.${t.level}`, pad.x, pad.y + 26);
            } else {
              const pulse = 0.55 + Math.sin(animTimeRef.current * 3.2 + idx) * 0.28;
              ctx.beginPath();
              ctx.arc(pad.x, pad.y, 20, 0, Math.PI * 2);
              ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
              ctx.fill();
              ctx.setLineDash([4, 3]);
              ctx.lineWidth = 2;
              ctx.strokeStyle = `rgba(45, 212, 191, ${pulse})`;
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.font = 'bold 18px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillStyle = '#5eead4';
              ctx.fillText('+', pad.x, pad.y + 6);
            }
          });

          // Draw Defenders (Macrophages, NK Squad & Movable Virus Pet Hero!)
          for (const d of defendersRef.current) {
            if (d.respawnTimer > 0) continue;
            ctx.save();
            ctx.translate(d.x, d.y);
            const r = d.isHero ? 14 : 8.5;

            if (d.isHero) {
              ctx.beginPath();
              ctx.arc(0, 0, r + 5 + Math.sin(animTimeRef.current * 5) * 1.5, 0, Math.PI * 2);
              ctx.strokeStyle = '#f472b6';
              ctx.lineWidth = 1.8;
              ctx.stroke();
            }

            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fillStyle = d.color;
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#ffffff';
            ctx.stroke();

            // Defender HP bar
            const bw = d.isHero ? 30 : 18;
            ctx.fillStyle = 'rgba(2,6,23,0.9)';
            ctx.fillRect(-bw / 2, -r - 8, bw, 4);
            ctx.fillStyle = d.isHero ? '#f472b6' : '#38bdf8';
            ctx.fillRect(-bw / 2, -r - 8, bw * Math.max(0, d.hp / d.maxHp), 4);

            if (d.isHero) {
              ctx.font = 'bold 10px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillStyle = '#fbcfe8';
              ctx.fillText(`HERO Lv.${d.level}`, 0, r + 13);
            }
            ctx.restore();
          }

          // Draw Enemies
          for (const e of enemiesRef.current) {
            ctx.save();
            ctx.translate(e.x, e.y);
            const r = e.isFinalBoss ? 20 : e.isBoss ? 17 : 12;

            if (e.shieldHp > 0) {
              ctx.beginPath();
              ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
              ctx.strokeStyle = '#c084fc';
              ctx.lineWidth = 2.5;
              ctx.stroke();
            }

            if (e.kind === 'naked') {
              ctx.beginPath();
              for (let i = 0; i < 6; i++) {
                const ang = (Math.PI / 3) * i + animTimeRef.current * 1.5;
                const px = Math.cos(ang) * r;
                const py = Math.sin(ang) * r;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              }
              ctx.closePath();
              ctx.fillStyle = e.color;
              ctx.fill();
              ctx.lineWidth = 2;
              ctx.strokeStyle = '#ffffff';
              ctx.stroke();
            } else {
              const spikes = e.isBoss ? 10 : 7;
              ctx.strokeStyle = e.color;
              ctx.lineWidth = 2;
              for (let i = 0; i < spikes; i++) {
                const ang = ((Math.PI * 2) / spikes) * i + animTimeRef.current * 1.3;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(Math.cos(ang) * (r + 5), Math.sin(ang) * (r + 5));
                ctx.stroke();
              }
              ctx.beginPath();
              ctx.arc(0, 0, r, 0, Math.PI * 2);
              ctx.fillStyle = e.color;
              ctx.fill();
              ctx.strokeStyle = e.kind === 'intracellular' ? '#f0abfc' : '#fde047';
              ctx.stroke();
            }

            const barW = e.isFinalBoss ? 52 : e.isBoss ? 44 : 30;
            ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
            ctx.fillRect(-barW / 2, -r - 12, barW, 5);
            ctx.fillStyle = e.isBoss ? '#f59e0b' : e.hp / e.maxHp > 0.4 ? '#22c55e' : '#ef4444';
            ctx.fillRect(-barW / 2, -r - 12, barW * Math.max(0, e.hp / e.maxHp), 5);

            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = e.isBoss ? '#fde047' : '#ffffff';
            ctx.fillText(e.name, 0, r + 15);
            ctx.restore();
          }

          // Projectiles & Splashes
          for (const p of projectilesRef.current) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 4.8, 0, Math.PI * 2);
            ctx.fillStyle = p.color;
            ctx.fill();
          }
          for (const sp of splashesRef.current) {
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
            ctx.strokeStyle = sp.color;
            ctx.lineWidth = 2;
            ctx.stroke();
          }

          // Floating Combat Texts
          for (const ft of floatingTextsRef.current) {
            ctx.save();
            ctx.globalAlpha = Math.min(1, ft.life * 1.4);
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
            ctx.lineWidth = 3;
            ctx.strokeText(ft.text, ft.x, ft.y);
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, ft.x, ft.y);
            ctx.restore();
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [finalizeGame]);

  const inspectedTower = inspectedPadIdx !== null ? towerSnapshot[inspectedPadIdx] || null : null;
  const inspectedDef = inspectedTower ? TOWER_DEFS[inspectedTower.type] : null;
  const upgradeCost =
    inspectedTower && inspectedDef
      ? Math.round(
          inspectedDef.cost *
            0.8 *
            inspectedTower.level *
            (inspectedTower.type === 'bleach' && campaignProgress.upgrades.bleach >= 3 ? 0.9 : 1.0)
        )
      : 0;
  const sellRefund =
    inspectedTower && inspectedDef ? Math.round(inspectedDef.cost * 0.65 * inspectedTower.level) : 0;
  const currentWaveObj = stage.waves[Math.min(waveIdx, stage.waves.length - 1)];

  return (
    <div className="max-w-7xl mx-auto px-2 sm:px-4 pt-1 pb-24 space-y-3 sm:space-y-4">
      {/* ── TOP HEADER ────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5 sm:pb-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {screenMode === 'battle' ? (
            <button
              type="button"
              onClick={() => {
                if (soundOn) sfx.click();
                setScreenMode('map');
              }}
              className="p-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-teal-400 transition shrink-0 cursor-pointer"
              title="กลับแผนที่แคมเปญ"
            >
              <MapIcon className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          ) : (
            <Link
              href="/student/play"
              onClick={() => soundOn && sfx.click()}
              className="p-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-teal-400 transition shrink-0"
            >
              <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
            </Link>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-300 border border-teal-500/30">
                KINGDOM RUSH EDITION • 5 STAGES
              </span>
            </div>
            <h1 className="text-base sm:text-xl font-black text-white truncate mt-0.5">
              Bio-Defense TD: ป้อมปราการภูมิคุ้มกัน
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="px-2.5 py-1 rounded-xl bg-slate-900/80 border border-slate-800 text-xs font-mono flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-teal-400 shrink-0" />
            <span className={isCapped ? 'text-emerald-400 font-bold' : 'text-white font-bold'}>
              {earnedToday}/{capLimit} <span className="hidden sm:inline">EXP</span>
            </span>
          </div>
          <button
            onClick={() => setSoundOn((s) => !s)}
            className="p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300 hover:text-white transition cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-teal-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
          </button>
        </div>
      </div>

      {/* ── SCREEN 1: CAMPAIGN WORLD MAP ──────────────────────────────────── */}
      {screenMode === 'map' && (
        <CampaignMap
          progress={campaignProgress}
          selectedStageIdx={stageIdx}
          difficulty={difficulty}
          petDisplayName={petDisplayName}
          petBonusPercent={petBonusPercent}
          onSelectStage={(idx) => {
            if (soundOn) sfx.click();
            setStageIdx(idx);
          }}
          onChangeDifficulty={(d) => {
            if (soundOn) sfx.click();
            setDifficulty(d);
          }}
          onLaunchBattle={handleLaunchFromMap}
          onOpenUpgrades={() => setUpgradesOpen(true)}
          onOpenBestiary={() => setBestiaryOpen(true)}
        />
      )}

      {/* ── SCREEN 2: KINGDOM RUSH BATTLEFIELD ────────────────────────────── */}
      {screenMode === 'battle' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <div className="xl:col-span-8 rounded-2xl sm:rounded-3xl bg-slate-900/85 backdrop-blur-xl border border-slate-800 shadow-2xl overflow-hidden">
            {/* Battle Top HUD */}
            <div className="px-3 py-2.5 sm:px-4 bg-slate-950/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <div className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-xs font-bold flex items-center gap-1">
                  <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500/30" />
                  <span className="text-rose-400 font-mono">{hp}/{stage.maxHp}</span>
                </div>
                <div className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-xs font-bold flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400/30" />
                  <span className="text-amber-300 font-mono">{atp} ATP</span>
                </div>
                <div className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-slate-300">
                  W <span className="text-teal-400 font-bold">{Math.min(waveIdx + 1, stage.waves.length)}/{stage.waves.length}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={() => {
                    if (quizCharges > 0 && !endResult) {
                      if (soundOn) sfx.click();
                      setSelectedQuizAns(null);
                      setQuizOpen(true);
                    }
                  }}
                  disabled={quizCharges <= 0 || !!endResult}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 transition ${
                    quizCharges > 0
                      ? 'bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 border-purple-500/50 cursor-pointer'
                      : 'bg-slate-900 text-slate-500 border-slate-800 cursor-not-allowed'
                  }`}
                >
                  <Brain className="w-3.5 h-3.5 text-purple-400" />
                  <span>+70⚡ ({quizCharges}/2)</span>
                </button>

                <button
                  onClick={() => handleStartWave(waveIdx > 0)}
                  disabled={waveActive || !!endResult}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 transition ${
                    waveActive
                      ? 'bg-slate-800 text-slate-400 cursor-not-allowed'
                      : currentWaveObj?.isBossWave
                      ? 'bg-rose-500 hover:bg-rose-400 text-white cursor-pointer'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                  }`}
                >
                  {currentWaveObj?.isBossWave ? <Skull className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                  <span>
                    {waveActive
                      ? 'กำลังสู้...'
                      : waveIdx > 0
                      ? `💀 เรียก W${waveIdx + 1} (+20⚡)`
                      : 'เริ่ม Wave 1'}
                  </span>
                </button>

                <button
                  onClick={() => setIsPaused((p) => !p)}
                  disabled={!waveActive || !!endResult}
                  className={`p-1.5 rounded-xl border cursor-pointer disabled:opacity-40 ${
                    isPaused ? 'bg-amber-500/20 border-amber-400 text-amber-300' : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                  title="พัก/เล่นต่อ"
                >
                  {isPaused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
                </button>

                <button
                  onClick={() => setAutoWave((a) => !a)}
                  className={`p-1.5 rounded-xl border cursor-pointer ${
                    autoWave ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300' : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                  title="Auto-Wave"
                >
                  <Repeat className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => setGameSpeed((s) => (s === 1 ? 2 : s === 2 ? 3 : 1))}
                  className={`px-2 py-1.5 rounded-xl text-xs font-mono font-bold border flex items-center gap-1 cursor-pointer ${
                    gameSpeed > 1 ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300' : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  <FastForward className="w-3 h-3" />
                  <span>{gameSpeed}x</span>
                </button>

                <button
                  onClick={() => initBattle(stageIdx)}
                  className="p-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white cursor-pointer"
                  title="เริ่มด่านใหม่"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Intel Strip */}
            <div className="px-3 py-1.5 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-200">
              <div className="flex items-center gap-2 min-w-0">
                <Info className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                <span className="truncate">{intelMessage}</span>
              </div>
              {cursorMode !== 'build' && (
                <button
                  type="button"
                  onClick={() => setCursorMode('build')}
                  className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/50 text-[11px] font-bold shrink-0 cursor-pointer"
                >
                  ยกเลิกโหมดเล็ง ✕
                </button>
              )}
            </div>

            {/* ADAPTIVE BATTLEFIELD CANVAS */}
            <div className={`relative w-full bg-slate-950 select-none ${isMobileView ? 'aspect-[380/490]' : 'aspect-[760/400]'}`}>
              <canvas
                ref={canvasRef}
                onClick={handleCanvasClick}
                className={`w-full h-full block touch-manipulation ${
                  cursorMode !== 'build' ? 'cursor-crosshair' : 'cursor-pointer'
                }`}
              />

              {/* Mode Prompt Banner */}
              {cursorMode !== 'build' && !endResult && !quizOpen && (
                <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-10 px-3.5 py-1.5 rounded-full bg-amber-500/25 border border-amber-400 text-amber-100 text-xs font-black backdrop-blur-md shadow-lg">
                  {cursorMode === 'move_hero'
                    ? '🦸 แตะตำแหน่งบนสนามรบเพื่อสั่งฮีโร่เดินไปสกัด!'
                    : cursorMode === 'move_rally'
                    ? '🚩 แตะจุดบนถนนเพื่อย้ายจุดรวมพลทหาร Macrophage!'
                    : cursorMode === 'spell_reinforcements'
                    ? '🧫 แตะจุดบนถนนเพื่อส่งหน่วย NK Cell ฉุกเฉิน!'
                    : '☄️ แตะเป้าหมายเพื่อปล่อยพายุ Interferon-α Storm!'}
                </div>
              )}

              {/* Tower Upgrade & Lv.4 Branching Specialization Pill */}
              <AnimatePresence>
                {inspectedPadIdx !== null && inspectedTower && inspectedDef && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="absolute bottom-2.5 right-2.5 left-2.5 sm:left-auto z-10 p-3 rounded-2xl bg-slate-900/95 backdrop-blur-md border border-slate-700 shadow-2xl space-y-2 max-w-md"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <TowerLucideIcon type={inspectedTower.type} className="w-4 h-4 shrink-0" />
                        <span className="text-xs font-black text-white truncate">
                          {inspectedTower.branch
                            ? inspectedDef.branches.find((b) => b.key === inspectedTower.branch)?.name
                            : `${inspectedDef.shortName} Lv.${inspectedTower.level}`}
                        </span>
                      </div>
                      <button
                        onClick={() => setInspectedPadIdx(null)}
                        className="text-xs text-slate-400 hover:text-white px-1.5 cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>

                    {/* Lv.4 Branching Choice! */}
                    {inspectedTower.level === MAX_BASE_TOWER_LEVEL && !inspectedTower.branch ? (
                      <div className="grid grid-cols-2 gap-2">
                        {inspectedDef.branches.map((br) => (
                          <button
                            key={br.key}
                            type="button"
                            disabled={atp < br.cost}
                            onClick={() => handleChooseBranch(br.key, br.cost, br.shortName, br.color)}
                            className={`p-2 rounded-xl border text-left transition ${
                              atp >= br.cost
                                ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/60 cursor-pointer'
                                : 'bg-slate-950/60 border-slate-800 opacity-50 cursor-not-allowed'
                            }`}
                          >
                            <div className="text-xs font-black text-white flex items-center justify-between">
                              <span className="truncate">★ {br.shortName}</span>
                              <span className="text-amber-300 font-mono">{br.cost}⚡</span>
                            </div>
                            <div className="text-[10px] text-cyan-300 font-bold mt-0.5">{br.tag}</div>
                          </button>
                        ))}
                      </div>
                    ) : null}

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {inspectedTower.level < MAX_BASE_TOWER_LEVEL && (
                        <button
                          onClick={handleUpgradeTower}
                          disabled={atp < upgradeCost}
                          className={`px-3 py-1.5 rounded-xl text-xs font-black transition ${
                            atp >= upgradeCost
                              ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 cursor-pointer'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          อัปเกรด Lv.{inspectedTower.level + 1} ({upgradeCost}⚡)
                        </button>
                      )}
                      {inspectedTower.type === 'barracks' && (
                        <button
                          onClick={() => setCursorMode('move_rally')}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/50 flex items-center gap-1 cursor-pointer"
                        >
                          <Crosshair className="w-3.5 h-3.5" />
                          <span>ย้ายจุดรวมพล</span>
                        </button>
                      )}
                      <button
                        onClick={handleSellTower}
                        className="ml-auto px-2.5 py-1.5 rounded-xl text-xs font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 cursor-pointer"
                      >
                        รื้อ +{sellRefund}⚡
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Virology Quiz Overlay */}
              <AnimatePresence>
                {quizOpen && currentQuizItem && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 z-20 bg-slate-950/95 backdrop-blur-md p-4 sm:p-6 overflow-y-auto"
                  >
                    <div className="space-y-3 max-w-2xl mx-auto">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40">
                          +70 ATP & ลดคูลดาวน์สกิล 50%
                        </span>
                        <button
                          onClick={() => {
                            if (selectedQuizAns !== null) setQuizCursor((p) => p + 1);
                            setSelectedQuizAns(null);
                            setQuizOpen(false);
                          }}
                          className="text-xs font-bold text-slate-300 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 cursor-pointer"
                        >
                          ปิด ✕
                        </button>
                      </div>
                      <p className="text-sm sm:text-base font-bold text-white">{currentQuizItem.q}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {currentQuizItem.choices.map((ch, idx) => {
                          const isRight = ch === currentQuizItem.answer;
                          const isPicked = selectedQuizAns === ch;
                          let cls = 'bg-slate-900 border-slate-800 hover:border-purple-400 text-slate-200';
                          if (selectedQuizAns !== null) {
                            if (isRight) cls = 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-bold';
                            else if (isPicked) cls = 'bg-rose-500/20 border-rose-500 text-rose-200';
                            else cls = 'bg-slate-900/40 border-slate-800 text-slate-500';
                          }
                          return (
                            <button
                              key={idx}
                              onClick={() => handleSelectQuizChoice(ch)}
                              disabled={selectedQuizAns !== null}
                              className={`text-left p-3 rounded-xl border text-xs sm:text-sm transition cursor-pointer ${cls}`}
                            >
                              {ch}
                            </button>
                          );
                        })}
                      </div>
                      {selectedQuizAns !== null && (
                        <div className="p-3 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-start gap-2">
                            {selectedQuizAns === currentQuizItem.answer ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                            ) : (
                              <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                            )}
                            <span>{currentQuizItem.explanation}</span>
                          </div>
                          <button
                            onClick={() => {
                              setQuizCursor((p) => p + 1);
                              setSelectedQuizAns(null);
                              setQuizOpen(false);
                            }}
                            className="px-4 py-2 rounded-xl bg-white text-slate-950 font-black shrink-0 cursor-pointer"
                          >
                            ลุยต่อ →
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Victory / Defeat Result Modal (with 3-Star Rating & Empire Biomass!) */}
              <AnimatePresence>
                {endResult && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 z-30 bg-slate-950/94 backdrop-blur-md p-5 flex flex-col items-center justify-center text-center"
                  >
                    {endResult.won ? (
                      <div className="flex items-center gap-2 mb-2">
                        {[1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            className={`w-9 h-9 ${
                              endResult.starsEarned >= n
                                ? 'fill-amber-400 text-amber-400 drop-shadow-[0_0_12px_rgba(251,191,36,0.7)]'
                                : 'text-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                    ) : (
                      <AlertTriangle className="w-12 h-12 text-rose-400 mb-2" />
                    )}

                    <h2 className="text-lg sm:text-2xl font-black text-white">
                      {endResult.won ? `พิชิต ${stage.name} สำเร็จ!` : `พ่ายแพ้ใน Wave ${waveIdx + 1}/${stage.waves.length}`}
                    </h2>

                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                      <div className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono">
                        คะแนน: <span className="text-cyan-400 font-bold">{score.toLocaleString()}</span>
                      </div>
                      <div className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono">
                        {endResult.saving ? (
                          <span className="text-slate-400">กำลังบันทึก...</span>
                        ) : (
                          <span className="text-emerald-400 font-bold">+{endResult.awardedExp ?? 0} EXP</span>
                        )}
                      </div>
                      {!endResult.saving && (endResult.awardedExp ?? 0) > 0 && (
                        <div className="px-3 py-1.5 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-xs font-mono text-emerald-300 font-bold">
                          🧬 +{Math.round((endResult.awardedExp ?? 0) * 0.8)} Empire Biomass
                        </div>
                      )}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        onClick={() => initBattle(stageIdx)}
                        className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-xs cursor-pointer"
                      >
                        เล่นด่านนี้อีกครั้ง
                      </button>
                      <button
                        onClick={() => setScreenMode('map')}
                        className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
                      >
                        กลับแผนที่แคมเปญ & อัปเกรด⭐
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* ── KINGDOM RUSH HERO & 2 ACTIVE SPELLS BAR ─────────────────── */}
            <div className="p-2.5 sm:p-3 bg-slate-950/95 border-t border-slate-800 grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={heroHud.dead}
                onClick={() => {
                  if (soundOn) sfx.click();
                  setCursorMode((m) => (m === 'move_hero' ? 'build' : 'move_hero'));
                }}
                className={`p-2 rounded-xl border text-left transition flex items-center gap-2 cursor-pointer disabled:opacity-50 ${
                  cursorMode === 'move_hero'
                    ? 'bg-pink-500/25 border-pink-400 ring-2 ring-pink-400/40'
                    : 'bg-slate-900 border-pink-500/30 hover:border-pink-400'
                }`}
              >
                <Crown className="w-5 h-5 text-pink-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-black text-white truncate">
                    {heroHud.dead ? 'Hero เกิดใหม่...' : `Hero Lv.${heroHud.level}`}
                  </div>
                  <div className="text-[10px] font-mono text-pink-300">
                    HP {heroHud.hp}/{heroHud.maxHp}
                  </div>
                </div>
              </button>

              <button
                type="button"
                disabled={spellCds.reinforcements > 0}
                onClick={() => activateSpellMode('reinforcements')}
                className={`p-2 rounded-xl border text-left transition flex items-center gap-2 cursor-pointer disabled:opacity-50 ${
                  cursorMode === 'spell_reinforcements'
                    ? 'bg-emerald-500/25 border-emerald-400 ring-2 ring-emerald-400/40'
                    : 'bg-slate-900 border-emerald-500/30 hover:border-emerald-400'
                }`}
              >
                <Users className="w-5 h-5 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-black text-white truncate">NK Squad</div>
                  <div className="text-[10px] font-mono text-emerald-300">
                    {spellCds.reinforcements > 0 ? `CD ${spellCds.reinforcements}s` : 'พร้อมใช้!'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                disabled={spellCds.interferon > 0}
                onClick={() => activateSpellMode('interferon')}
                className={`p-2 rounded-xl border text-left transition flex items-center gap-2 cursor-pointer disabled:opacity-50 ${
                  cursorMode === 'spell_interferon'
                    ? 'bg-orange-500/25 border-orange-400 ring-2 ring-orange-400/40'
                    : 'bg-slate-900 border-orange-500/30 hover:border-orange-400'
                }`}
              >
                <Flame className="w-5 h-5 text-orange-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-black text-white truncate">IFN Storm</div>
                  <div className="text-[10px] font-mono text-orange-300">
                    {spellCds.interferon > 0 ? `CD ${spellCds.interferon}s` : 'พร้อมยิง!'}
                  </div>
                </div>
              </button>
            </div>

            {/* Mobile 4-Slot Tower Dock */}
            <div className="xl:hidden p-2.5 bg-slate-950 border-t border-slate-800 grid grid-cols-4 gap-1.5">
              {TOWER_ORDER.map((key) => {
                const def = TOWER_DEFS[key];
                const isSel = selectedBuildType === key;
                const canAfford = atp >= def.cost;
                return (
                  <button
                    key={key}
                    onClick={() => {
                      if (soundOn) sfx.click();
                      setSelectedBuildType(key);
                      setCursorMode('build');
                      setInspectedPadIdx(null);
                    }}
                    className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                      isSel ? `border-2 ${def.badgeClass}` : 'border-slate-800 bg-slate-900'
                    } ${!canAfford ? 'opacity-55' : ''}`}
                  >
                    <div className="flex items-center justify-between">
                      <TowerLucideIcon type={key} className="w-3.5 h-3.5" />
                      <span className="text-[10px] font-mono font-bold text-amber-300">{def.cost}⚡</span>
                    </div>
                    <div className="text-[11px] font-black text-white truncate mt-0.5">{def.shortName}</div>
                    <div className="text-[10px] text-slate-400 truncate">{def.compactTag}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── DESKTOP SIDE TACTICAL COMMAND PANEL ───────────────────────── */}
          <div className="hidden xl:flex xl:col-span-4 flex-col gap-3">
            <div className="p-4 rounded-3xl bg-slate-900/85 border border-slate-800 shadow-xl space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black text-white uppercase flex items-center gap-2">
                  <Shield className="w-4 h-4 text-teal-400" />
                  <span>4 ป้อมหลัก (แตกสาย Lv.4!)</span>
                </h2>
                <span className="text-xs font-mono font-bold text-amber-300">{atp} ATP</span>
              </div>

              <div className="space-y-2.5">
                {TOWER_ORDER.map((key) => {
                  const def = TOWER_DEFS[key];
                  const isSel = selectedBuildType === key;
                  const canAfford = atp >= def.cost;
                  return (
                    <button
                      key={key}
                      onClick={() => {
                        if (soundOn) sfx.click();
                        setSelectedBuildType(key);
                        setCursorMode('build');
                        setInspectedPadIdx(null);
                      }}
                      className={`w-full text-left p-3 rounded-2xl border transition cursor-pointer ${
                        isSel ? `border-2 ${def.badgeClass}` : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                      } ${!canAfford ? 'opacity-60' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-black text-white flex items-center gap-2">
                          <TowerLucideIcon type={key} className="w-4 h-4" />
                          <span>{def.name}</span>
                        </span>
                        <span className="text-xs font-mono font-bold text-amber-300">{def.cost}⚡</span>
                      </div>
                      <div className="text-xs text-slate-200 mt-1">{def.roleTh}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Lv.4: <span className="text-cyan-300">{def.branches[0].shortName}</span> /{' '}
                        <span className="text-amber-300">{def.branches[1].shortName}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <AnimatePresence>
        {upgradesOpen && (
          <UpgradeTreeModal
            progress={campaignProgress}
            onUpdateUpgrades={handleUpdateUpgrades}
            onClose={() => setUpgradesOpen(false)}
          />
        )}
        {bestiaryOpen && <BestiaryModal onClose={() => setBestiaryOpen(false)} />}
      </AnimatePresence>
    </div>
  );
}
