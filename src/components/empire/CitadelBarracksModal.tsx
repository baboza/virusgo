"use client";

import React, { useState, useMemo } from 'react';
import { doc, updateDoc, runTransaction, increment } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { ContinentId, EmpireTile, HeroArmyData, HeroUnitStack, User } from '@/types';
import { toTileDocId } from '@/lib/empireConstants';
import { getTodayDateString } from '@/lib/dailyExpCap';
import { getEffectivePetStats } from '@/lib/petBalance';
import {
  BIO_ARTIFACTS,
  BIOREACTOR_LEVELS,
  FACTION_COUNTER_MAP,
  FACTION_UNIT_ROSTER,
  UNIT_ROLE_META,
  VIRUS_FACTIONS,
  calculateArmyPower,
  computePendingCitadelHarvest,
  ensureViableArmy,
  getCurrentHoMMWeekEvent,
  getGuildAuraBuffs,
} from '@/lib/heroArmy';
import { SVGVirus, familyToVirusType } from '@/components/ui/SVGVirus';
import { sfx } from '@/utils/sound';
import {
  X,
  Sparkles,
  Shield,
  Swords,
  Plus,
  ArrowUpCircle,
  Lock,
  Castle,
  MapPin,
  ArrowRightLeft,
  CheckCircle2,
  Zap,
  Loader2,
} from 'lucide-react';

interface CitadelBarracksModalProps {
  isOpen: boolean;
  onClose: () => void;
  appUser: User;
  activeContinent: ContinentId;
  myOwnedTiles: EmpireTile[];
  guildCitadelLevel?: number;
  onActionSuccess?: (msg: string) => void;
}

export function CitadelBarracksModal({
  isOpen,
  onClose,
  appUser,
  activeContinent,
  myOwnedTiles,
  guildCitadelLevel = 0,
  onActionSuccess,
}: CitadelBarracksModalProps) {
  const [activeTab, setActiveTab] = useState<'recruit' | 'garrison' | 'hero'>('recruit');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);

  const todayStr = getTodayDateString();
  const unclaimedOutposts = useMemo(
    () => myOwnedTiles.filter(t => (t.isOutpost || t.type === 'outpost') && t.lastClaimedDate !== todayStr),
    [myOwnedTiles, todayStr]
  );
  const petCombatStats = useMemo(
    () => getEffectivePetStats(appUser?.pet?.stats, appUser?.exp || 0),
    [appUser?.pet?.stats, appUser?.exp]
  );

  const viable = useMemo(
    () => ensureViableArmy(appUser?.pet?.hero, appUser?.pet?.family),
    [appUser?.pet?.hero, appUser?.pet?.family]
  );
  const army: HeroArmyData = viable.army;
  const factionId = army.faction || 'naked_fortress';
  const factionMeta = VIRUS_FACTIONS[factionId];
  const counterTargetMeta = VIRUS_FACTIONS[FACTION_COUNTER_MAP[factionId]];
  const weekEvent = useMemo(() => getCurrentHoMMWeekEvent(), []);
  const roster = FACTION_UNIT_ROSTER[factionId];
  const bioLevel = Math.min(4, Math.max(1, army.bioreactorLevel || 1));
  const nextBioCfg = bioLevel < 4 ? BIOREACTOR_LEVELS[bioLevel + 1] : null;
  const biomass = Math.max(0, Number(army.biomass ?? 250));

  const myOutpostsCount = useMemo(
    () => myOwnedTiles.filter(t => t.isOutpost || t.type === 'outpost').length,
    [myOwnedTiles]
  );

  const guildAura = useMemo(() => getGuildAuraBuffs(guildCitadelLevel), [guildCitadelLevel]);

  const harvest = useMemo(
    () => computePendingCitadelHarvest(army, myOwnedTiles.length, myOutpostsCount, guildCitadelLevel),
    [army, myOwnedTiles.length, myOutpostsCount, guildCitadelLevel]
  );

  const totalUnits = useMemo(
    () => (army.stacks || []).reduce((sum, s) => sum + (s.count || 0), 0),
    [army.stacks]
  );
  const armyPower = useMemo(() => calculateArmyPower(army.stacks), [army.stacks]);

  const activeGarrisonTile = useMemo(() => {
    if (myOwnedTiles.length === 0) return null;
    return myOwnedTiles.find(t => t.id === selectedTileId) || myOwnedTiles[0];
  }, [myOwnedTiles, selectedTileId]);

  if (!isOpen) return null;

  const persistHeroArmy = async (nextArmy: HeroArmyData, successMsg: string) => {
    const userRef = doc(db, 'users', appUser.uid);
    await updateDoc(userRef, {
      'pet.hero': nextArmy,
      lastPlayedAt: Date.now(),
    });
    sfx.correct();
    onActionSuccess?.(successMsg);
  };

  // 1. Claim Lazy Biomass + Dwelling Unit Growth (1 single Firestore write)
  const handleClaimHarvest = async () => {
    if (busyKey || (harvest.pendingBiomass <= 0 && harvest.totalPendingUnits <= 0)) return;
    setBusyKey('harvest');
    try {
      const nextPool: Record<string, number> = { ...(army.dwellingPool || {}) };
      roster.forEach(tpl => {
        const add = harvest.pendingUnits[tpl.virusId] || 0;
        nextPool[tpl.virusId] = Math.min(tpl.maxDwellingCap, (nextPool[tpl.virusId] || 0) + add);
      });

      const nextArmy: HeroArmyData = {
        ...army,
        biomass: biomass + harvest.pendingBiomass,
        dwellingPool: nextPool,
        lastBiomassClaim: new Date().toISOString(),
      };

      await persistHeroArmy(
        nextArmy,
        `🧬 เก็บเกี่ยว +${harvest.pendingBiomass} Biomass และยูนิตเข้าคลัง +${harvest.totalPendingUnits} ตัว!`
      );
    } catch (err) {
      console.error('Claim citadel harvest error:', err);
    } finally {
      setBusyKey(null);
    }
  };

  // 2. Recruit Units from Dwelling Pool using Biomass (0 EXP burned!)
  const handleRecruit = async (virusId: string, requestedQty: number) => {
    if (busyKey || requestedQty <= 0) return;
    const tpl = roster.find(r => r.virusId === virusId);
    if (!tpl) return;
    if (bioLevel < tpl.requiredBioreactorLevel) return;

    const availableInPool = Math.max(0, army.dwellingPool?.[virusId] || 0);
    const maxAffordable = Math.floor(biomass / tpl.biomassCostPerUnit);
    const qty = Math.min(requestedQty, availableInPool, maxAffordable);
    if (qty <= 0) return;

    const totalCost = qty * tpl.biomassCostPerUnit;
    setBusyKey(`recruit_${virusId}`);
    try {
      const nextStacks: HeroUnitStack[] = (army.stacks || []).map(s =>
        s.virusId === virusId ? { ...s, count: s.count + qty } : s
      );
      const nextPool: Record<string, number> = {
        ...(army.dwellingPool || {}),
        [virusId]: Math.max(0, availableInPool - qty),
      };

      const nextArmy: HeroArmyData = {
        ...army,
        biomass: biomass - totalCost,
        stacks: nextStacks,
        dwellingPool: nextPool,
        lastReplicated: new Date().toISOString(),
      };

      await persistHeroArmy(
        nextArmy,
        `⚔️ เกณฑ์พล ${tpl.virusName} +${qty} ตัว (-${totalCost} Biomass)`
      );
    } catch (err) {
      console.error('Recruit error:', err);
    } finally {
      setBusyKey(null);
    }
  };

  // 3. Upgrade Bioreactor Lv.1 -> Lv.4 using Biomass
  const handleUpgradeBioreactor = async () => {
    if (busyKey || !nextBioCfg || biomass < nextBioCfg.upgradeCostBiomass) return;
    setBusyKey('upgrade_bio');
    try {
      const nextPool: Record<string, number> = { ...(army.dwellingPool || {}) };
      // Grant welcome units for newly unlocked tier!
      roster.forEach(tpl => {
        if (tpl.requiredBioreactorLevel === nextBioCfg.level) {
          const welcome = tpl.tier === 4 ? 2 : 4;
          nextPool[tpl.virusId] = Math.min(tpl.maxDwellingCap, (nextPool[tpl.virusId] || 0) + welcome);
        }
      });

      const nextArmy: HeroArmyData = {
        ...army,
        biomass: biomass - nextBioCfg.upgradeCostBiomass,
        bioreactorLevel: nextBioCfg.level,
        dwellingPool: nextPool,
      };

      await persistHeroArmy(
        nextArmy,
        `🏰 อัปเกรด ${nextBioCfg.nameTh} สำเร็จ! อัตราผลิตยูนิต +${nextBioCfg.growthBonusPercent}%`
      );
    } catch (err) {
      console.error('Upgrade bioreactor error:', err);
    } finally {
      setBusyKey(null);
    }
  };

  // 4. Garrison Transfer: Reinforce Tile from Hero Army OR Withdraw from Tile to Hero Army
  const handleGarrisonTransfer = async (
    direction: 'to_tile' | 'to_hero',
    virusId: string,
    amount: number
  ) => {
    if (busyKey || !activeGarrisonTile || amount <= 0) return;
    const tpl = roster.find(r => r.virusId === virusId);
    if (!tpl) return;

    const heroStack = (army.stacks || []).find(s => s.virusId === virusId);
    const tileStacks: HeroUnitStack[] = activeGarrisonTile.defenderStacks
      ? activeGarrisonTile.defenderStacks.map(s => ({ ...s }))
      : [];
    const tileStackIdx = tileStacks.findIndex(s => s.virusId === virusId);

    if (direction === 'to_tile') {
      // Keep at least 1 living unit in hero army across all stacks to prevent softlock
      const heroCount = heroStack?.count || 0;
      const transferable = Math.min(amount, Math.max(0, heroCount - (totalUnits <= heroCount ? 1 : 0)));
      if (transferable <= 0) return;

      setBusyKey(`gar_in_${virusId}`);
      try {
        const nextHeroStacks = (army.stacks || []).map(s =>
          s.virusId === virusId ? { ...s, count: s.count - transferable } : s
        );

        if (tileStackIdx >= 0) {
          tileStacks[tileStackIdx].count += transferable;
        } else {
          tileStacks.push({
            id: `garrison_${tileStacks.length + 1}`,
            virusId: tpl.virusId,
            virusName: tpl.virusName,
            family: tpl.family,
            faction: factionId,
            role: tpl.role,
            traitLabel: UNIT_ROLE_META[tpl.role].shortLabel,
            speed: tpl.speed,
            tier: tpl.tier,
            count: transferable,
            baseHp: tpl.baseHp,
            baseAtk: tpl.baseAtk,
          });
        }

        const tileDocId = toTileDocId(activeContinent, activeGarrisonTile.id);
        await Promise.all([
          updateDoc(doc(db, 'users', appUser.uid), {
            'pet.hero': { ...army, stacks: nextHeroStacks },
          }),
          updateDoc(doc(db, 'empire_tiles', tileDocId), {
            defenderStacks: tileStacks,
          }),
        ]);
        sfx.click();
        onActionSuccess?.(
          `🛡️ ส่ง ${tpl.virusName} +${transferable} ตัว ไปเฝ้าเซกเตอร์ (${activeGarrisonTile.x},${activeGarrisonTile.y})`
        );
      } catch (err) {
        console.error('Garrison reinforce error:', err);
      } finally {
        setBusyKey(null);
      }
    } else {
      if (tileStackIdx < 0) return;
      const tileCount = tileStacks[tileStackIdx].count || 0;
      const transferable = Math.min(amount, tileCount);
      if (transferable <= 0) return;

      setBusyKey(`gar_out_${virusId}`);
      try {
        tileStacks[tileStackIdx].count -= transferable;
        const cleanedTileStacks = tileStacks.filter(s => s.count > 0);
        const nextHeroStacks = (army.stacks || []).map(s =>
          s.virusId === virusId ? { ...s, count: s.count + transferable } : s
        );

        const tileDocId = toTileDocId(activeContinent, activeGarrisonTile.id);
        await Promise.all([
          updateDoc(doc(db, 'users', appUser.uid), {
            'pet.hero': { ...army, stacks: nextHeroStacks },
          }),
          updateDoc(doc(db, 'empire_tiles', tileDocId), {
            defenderStacks: cleanedTileStacks,
          }),
        ]);
        sfx.click();
        onActionSuccess?.(
          `⚔️ ดึง ${tpl.virusName} +${transferable} ตัว กลับเข้ากองทัพหลัก`
        );
      } catch (err) {
        console.error('Garrison withdraw error:', err);
      } finally {
        setBusyKey(null);
      }
    }
  };

  // 5. Plan B: Collect ALL unclaimed Outposts in 1 atomic transaction (prevents double-claim & enforces 300 EXP/day cap)
  const handleCollectAllOutposts = async () => {
    if (busyKey || unclaimedOutposts.length === 0) return;
    setBusyKey('collect_outposts');
    try {
      const DAILY_OUTPOST_EXP_CAP = 300;
      const userRef = doc(db, 'users', appUser.uid);
      const tileRefs = unclaimedOutposts.map(t => doc(db, 'empire_tiles', toTileDocId(activeContinent, t.id)));

      const txResult = await runTransaction(db, async (tx) => {
        const [userSnap, ...tileSnaps] = await Promise.all([
          tx.get(userRef),
          ...tileRefs.map(ref => tx.get(ref)),
        ]);

        const validRefs: typeof tileRefs = [];
        let rawTotalExp = 0;
        tileSnaps.forEach((snap, idx) => {
          if (!snap.exists()) return;
          const tData = snap.data();
          if (tData.ownerUid === appUser.uid && (tData.isOutpost || tData.type === 'outpost') && tData.lastClaimedDate !== todayStr) {
            validRefs.push(tileRefs[idx]);
            rawTotalExp += Math.min(Number(tData.dailyExp || 100), 250);
          }
        });

        if (validRefs.length === 0) {
          return { count: 0, awardedExp: 0, totalBio: 0 };
        }

        const uData = userSnap.exists() ? userSnap.data() : {};
        const rec = uData.dailyOutpostExp;
        const earnedToday = rec && rec.date === todayStr ? (Number(rec.earned) || 0) : 0;
        const remainingCap = Math.max(0, DAILY_OUTPOST_EXP_CAP - earnedToday);
        const awardedExp = Math.min(rawTotalExp, remainingCap);
        const totalBio = validRefs.length * 45;

        validRefs.forEach(ref => {
          tx.update(ref, { lastClaimedDate: todayStr });
        });

        const userUpdates: Record<string, unknown> = {
          'pet.hero.biomass': increment(totalBio),
          dailyOutpostExp: { date: todayStr, earned: earnedToday + awardedExp },
          lastPlayedAt: Date.now(),
        };
        if (awardedExp > 0) {
          userUpdates.exp = increment(awardedExp);
          userUpdates.score = increment(awardedExp);
        }
        tx.update(userRef, userUpdates);

        return { count: validRefs.length, awardedExp, totalBio };
      });

      if (txResult.count === 0) {
        onActionSuccess?.('ℹ️ Outpost ทั้งหมดถูกเก็บเกี่ยวไปแล้วในวันนี้');
        return;
      }

      sfx.correct();
      onActionSuccess?.(
        `⚡ เก็บเกี่ยว Outpost ทั้งหมด ${txResult.count} แห่ง! (+${txResult.awardedExp} EXP • +${txResult.totalBio} Biomass)`
      );
    } catch (err) {
      console.error('Collect all outposts error:', err);
    } finally {
      setBusyKey(null);
    }
  };

  // 6. Plan A: Equip / Unequip Bio-Artifact directly from Empire Citadel
  const handleToggleArtifact = async (itemId: string) => {
    const item = BIO_ARTIFACTS[itemId];
    if (busyKey || !item) return;
    const reqExp = item.requiredExp || 0;
    if ((appUser.exp || 0) < reqExp) return;

    setBusyKey(`art_${itemId}`);
    try {
      const nextEquip = { ...(army.equipment || {}) };
      if (nextEquip[item.slot] === itemId) {
        delete nextEquip[item.slot];
      } else {
        nextEquip[item.slot] = itemId;
      }
      await persistHeroArmy(
        { ...army, equipment: nextEquip },
        nextEquip[item.slot] === itemId
          ? `👑 สวมใส่ ${item.icon} ${item.name} สำเร็จ!`
          : `ถอดอุปกรณ์ ${item.name} เรียบร้อย`
      );
    } catch (err) {
      console.error('Equip artifact error:', err);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md">
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl bg-slate-900 border border-cyan-500/40 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border-b border-slate-800 flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${factionMeta.badgeClass}`}>
                {factionMeta.emoji} FACTION: {factionMeta.nameTh} ({factionMeta.nameEn})
              </span>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-800 text-cyan-300 border border-cyan-500/30">
                Bioreactor Lv.{bioLevel}/4
              </span>
              {guildAura.level >= 2 && (
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/35">
                  🏛️ Guild Aura: {guildAura.summary}
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
              <Castle className="w-5 h-5 text-cyan-400 shrink-0" />
              <span className="truncate">ปราสาทและกองทัพไวรัส (HoMM Citadel & Barracks)</span>
            </h2>
            <p className="text-xs text-slate-400 font-thai">{factionMeta.specialty}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Resource & Power Telemetry Bar */}
        <div className="px-4 sm:px-5 py-3 bg-slate-950/80 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs font-mono">
            <div className="px-3 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-slate-300">Biomass:</span>
              <span className="text-emerald-300 font-black text-sm">{biomass.toLocaleString()}</span>
              <span className="text-[10px] text-emerald-400/80">(+{harvest.biomassPerHour}/ชม.)</span>
            </div>

            <div className="px-3 py-1.5 rounded-xl bg-rose-950/50 border border-rose-500/30 flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5 text-rose-400" />
              <span className="text-slate-300">กำลังพล:</span>
              <span className="text-rose-300 font-black">{totalUnits.toLocaleString()}</span>
              <span className="text-[10px] text-amber-300">⚡ {armyPower.toLocaleString()}</span>
            </div>
          </div>

          {/* Tab Switcher */}
          <div className="flex rounded-xl bg-slate-900 p-1 border border-slate-800 text-xs font-mono">
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setActiveTab('recruit');
              }}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                activeTab === 'recruit'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              🧬 เกณฑ์พล & ปราสาท
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setActiveTab('garrison');
              }}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                activeTab === 'garrison'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              🛡️ ป้อม ({myOwnedTiles.length})
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setActiveTab('hero');
              }}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                activeTab === 'hero'
                  ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              👑 ฮีโร่ &amp; ของ
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* Phase 5: HoMM Weekly World Event & Faction Counter-Wheel Strip */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-950/50 via-slate-950 to-slate-950 border border-amber-500/35 flex items-start gap-3">
              <span className="text-2xl shrink-0">{weekEvent.icon}</span>
              <div className="min-w-0">
                <div className="text-[10px] font-mono font-bold uppercase text-amber-400">
                  🌟 Weekly World Event • {weekEvent.titleEn}
                </div>
                <div className="text-xs font-black text-white mt-0.5">{weekEvent.titleTh}</div>
                <p className="text-[11px] text-slate-300 font-thai mt-0.5">{weekEvent.effectSummary}</p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 flex flex-col justify-center space-y-1.5">
              <div className="text-[10px] font-mono font-bold uppercase text-cyan-400">
                🔥 Faction Counter-Wheel (+20% ATK ชนะทาง)
              </div>
              <div className="text-xs text-slate-200 font-thai">
                เผ่าของคุณ ({factionMeta.emoji} <strong className="text-white">{factionMeta.nameTh}</strong>) ชนะทาง{' '}
                {counterTargetMeta.emoji} <strong className="text-amber-300">{counterTargetMeta.nameTh}</strong> (+20% ATK)
              </div>
              <div className="text-[10px] font-mono text-slate-400">
                🛡️ Naked ▸ 🏹 Airborne ▸ ⚡ Shadow ▸ 🏰 Titan ▸ 🛡️
              </div>
            </div>
          </div>

          {activeTab === 'recruit' && (
            <>
              {/* Plan B: 1-Click Collect All Outposts Banner */}
              {unclaimedOutposts.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-950/60 via-emerald-950/40 to-slate-950 border border-amber-500/45 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-mono">
                    <div className="text-amber-300 font-black flex items-center gap-1.5">
                      <Zap className="w-4 h-4 text-amber-400" />
                      <span>มี Outpost พร้อมเก็บเกี่ยว {unclaimedOutposts.length} แห่ง!</span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      รวมรางวัล:{' '}
                      <strong className="text-amber-300">
                        +{unclaimedOutposts.reduce((s, t) => s + Number(t.dailyExp || 100), 0)} EXP
                      </strong>{' '}
                      • <strong className="text-emerald-300">+{unclaimedOutposts.length * 45} Biomass</strong> (1-Click Batch)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCollectAllOutposts}
                    disabled={Boolean(busyKey)}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-emerald-500 hover:from-amber-400 hover:to-emerald-400 text-slate-950 font-black text-xs cursor-pointer transition-all active:scale-95 shrink-0"
                  >
                    {busyKey === 'collect_outposts' ? 'กำลังเก็บ...' : '⚡ เก็บเกี่ยวทั้งหมด'}
                  </button>
                </div>
              )}

              {/* Passive Harvest & Bioreactor Upgrade Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Claim Passive Growth */}
                <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950/50 to-slate-950 border border-emerald-500/30 flex items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                      <Zap className="w-4 h-4" />
                      <span>ผลผลิตปราสาท (Citadel Growth)</span>
                    </div>
                    <p className="text-[11px] text-slate-300 font-mono">
                      พร้อมเก็บ: <strong className="text-emerald-300">+{harvest.pendingBiomass} Biomass</strong> •{' '}
                      <strong className="text-cyan-300">+{harvest.totalPendingUnits} ยูนิต</strong>
                    </p>
                    <p className="text-[10px] text-slate-500">
                      จากดินแดน {myOwnedTiles.length} ช่อง + Outpost {myOutpostsCount} แห่ง (สะสมสูงสุด 24 ชม.)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleClaimHarvest}
                    disabled={
                      Boolean(busyKey) ||
                      (harvest.pendingBiomass <= 0 && harvest.totalPendingUnits <= 0)
                    }
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-bold shrink-0 transition-all cursor-pointer active:scale-95 flex items-center gap-1.5"
                  >
                    {busyKey === 'harvest' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    <span>เก็บเกี่ยว</span>
                  </button>
                </div>

                {/* Upgrade Bioreactor */}
                <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-950/50 to-slate-950 border border-indigo-500/30 flex items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs font-bold text-indigo-300 flex items-center gap-1.5">
                      <ArrowUpCircle className="w-4 h-4" />
                      <span>{BIOREACTOR_LEVELS[bioLevel]?.nameTh}</span>
                    </div>
                    {nextBioCfg ? (
                      <p className="text-[11px] text-slate-300 font-thai">
                        ถัดไป: <strong className="text-amber-300">{nextBioCfg.nameTh}</strong> (ผลิต +{nextBioCfg.growthBonusPercent}%)
                      </p>
                    ) : (
                      <p className="text-[11px] text-emerald-300 font-mono">
                        อัปเกรดสูงสุดแล้ว • ปลดล็อกครบ Tier 1–4!
                      </p>
                    )}
                    <p className="text-[10px] text-slate-500">
                      ใช้ Biomass อัปเกรด — ไม่หัก EXP หลักของนิสิต
                    </p>
                  </div>

                  {nextBioCfg && (
                    <button
                      type="button"
                      onClick={handleUpgradeBioreactor}
                      disabled={Boolean(busyKey) || biomass < nextBioCfg.upgradeCostBiomass}
                      className="px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-bold shrink-0 transition-all cursor-pointer active:scale-95"
                    >
                      {busyKey === 'upgrade_bio'
                        ? 'กำลังอัปเกรด...'
                        : `อัปเกรด (${nextBioCfg.upgradeCostBiomass} Bio)`}
                    </button>
                  )}
                </div>
              </div>

              {/* 4-Tier Faction Unit Roster */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {roster.map(tpl => {
                  const stack = (army.stacks || []).find(s => s.virusId === tpl.virusId);
                  const currentCount = stack?.count || 0;
                  const poolCount = Math.max(0, army.dwellingPool?.[tpl.virusId] || 0);
                  const isLocked = bioLevel < tpl.requiredBioreactorLevel;
                  const roleMeta = UNIT_ROLE_META[tpl.role];
                  const maxAffordable = Math.floor(biomass / tpl.biomassCostPerUnit);
                  const recruitableMax = Math.min(poolCount, maxAffordable);
                  const batchQty = Math.min(tpl.tier === 1 ? 10 : tpl.tier === 2 ? 5 : 1, recruitableMax);

                  return (
                    <div
                      key={tpl.virusId}
                      className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                        isLocked
                          ? 'bg-slate-950/60 border-slate-800 opacity-75'
                          : 'bg-slate-950/90 border-slate-800 hover:border-cyan-500/40'
                      }`}
                    >
                      <div className="space-y-3">
                        {/* Top Row: Icon, Name, Tier & Role */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded-full bg-slate-800 text-slate-200 border border-slate-700">
                                TIER {tpl.tier} {tpl.tier === 4 ? '👑' : ''}
                              </span>
                              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${roleMeta.badgeClass}`}>
                                {roleMeta.icon} {roleMeta.shortLabel}
                              </span>
                            </div>
                            <h4 className="text-sm sm:text-base font-black text-white truncate">
                              {tpl.virusName}
                            </h4>
                            <p className="text-[11px] text-slate-400 font-thai leading-snug">
                              {tpl.description}
                            </p>
                          </div>

                          <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 p-1.5 shrink-0 flex items-center justify-center">
                            <SVGVirus type={familyToVirusType(tpl.family)} className="w-full h-full" />
                          </div>
                        </div>

                        {/* Stats Grid */}
                        <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-900/90 border border-slate-800/80 text-[11px] font-mono text-center">
                          <div>
                            <div className="text-slate-500 text-[10px]">ในกองทัพ</div>
                            <div className="text-rose-300 font-black text-sm">{currentCount}</div>
                          </div>
                          <div>
                            <div className="text-slate-500 text-[10px]">พร้อมเกณฑ์</div>
                            <div className="text-cyan-300 font-black text-sm">
                              {poolCount}/{tpl.maxDwellingCap}
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500 text-[10px]">HP / ATK / SPD</div>
                            <div className="text-slate-200 font-bold">
                              {tpl.baseHp}/{tpl.baseAtk}/{tpl.speed}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Recruit Actions */}
                      {isLocked ? (
                        <div className="py-2.5 px-3 rounded-xl bg-slate-900 border border-slate-800 text-amber-400 text-xs font-mono flex items-center justify-center gap-1.5">
                          <Lock className="w-3.5 h-3.5" />
                          <span>ต้องอัปเกรด Bioreactor Lv.{tpl.requiredBioreactorLevel}</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleRecruit(tpl.virusId, batchQty || 1)}
                            disabled={Boolean(busyKey) || recruitableMax <= 0}
                            className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-white text-xs font-bold transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-1.5"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>
                              เกณฑ์ +{batchQty || 1} ({(batchQty || 1) * tpl.biomassCostPerUnit} Bio)
                            </span>
                          </button>
                          {recruitableMax > (batchQty || 1) && (
                            <button
                              type="button"
                              onClick={() => handleRecruit(tpl.virusId, recruitableMax)}
                              disabled={Boolean(busyKey)}
                              className="py-2.5 px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-bold transition-all cursor-pointer active:scale-95"
                              title="เกณฑ์ทั้งหมดที่มีในคลังและ Biomass พอ"
                            >
                              MAX (+{recruitableMax})
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {activeTab === 'garrison' && (
            <div className="space-y-4">
              {myOwnedTiles.length === 0 ? (
                <div className="p-8 rounded-2xl bg-slate-950/70 border border-slate-800 text-center space-y-2">
                  <Shield className="w-10 h-10 text-slate-600 mx-auto" />
                  <p className="text-sm font-bold text-slate-300">ยังไม่มีเซกเตอร์ในครอบครองบนทวีปนี้</p>
                  <p className="text-xs text-slate-500 font-thai">
                    ยึดดินแดนหรือ Outpost บนแผนที่ก่อน เพื่อส่งกองกำลังไปรักษาการ (Garrison)
                  </p>
                </div>
              ) : (
                <>
                  {/* Tile Selector Pills */}
                  <div className="flex flex-wrap gap-2">
                    {myOwnedTiles.slice(0, 12).map(tile => {
                      const isSelected = activeGarrisonTile?.id === tile.id;
                      const garTotal = (tile.defenderStacks || []).reduce((s, st) => s + (st.count || 0), 0);
                      return (
                        <button
                          key={tile.id}
                          type="button"
                          onClick={() => {
                            sfx.click();
                            setSelectedTileId(tile.id);
                          }}
                          className={`px-3 py-2 rounded-xl text-xs font-mono border flex items-center gap-1.5 transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-600'
                          }`}
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>
                            ({tile.x},{tile.y}) {tile.isOutpost ? '⚡Outpost' : tile.isCapital ? '👑Capital' : ''}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 text-cyan-300">
                            {garTotal}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Transfer Controls for Selected Tile */}
                  {activeGarrisonTile && (
                    <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
                      <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                        <div className="text-xs font-mono text-amber-300 font-bold flex items-center gap-1.5">
                          <ArrowRightLeft className="w-4 h-4" />
                          <span>
                            โอนย้ายกำลังพล: กองทัพหลัก ⇄ เซกเตอร์ ({activeGarrisonTile.x},{activeGarrisonTile.y})
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        {roster.map(tpl => {
                          const heroCount = (army.stacks || []).find(s => s.virusId === tpl.virusId)?.count || 0;
                          const tileCount =
                            (activeGarrisonTile.defenderStacks || []).find(s => s.virusId === tpl.virusId)?.count || 0;
                          const step = tpl.tier === 1 ? 10 : tpl.tier === 2 ? 5 : 1;

                          return (
                            <div
                              key={tpl.virusId}
                              className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-wrap items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-8 h-8 rounded-lg bg-slate-950 border border-slate-800 p-1 shrink-0">
                                  <SVGVirus type={familyToVirusType(tpl.family)} className="w-full h-full" />
                                </div>
                                <div>
                                  <div className="text-xs font-bold text-white">{tpl.virusName}</div>
                                  <div className="text-[10px] font-mono text-slate-400">
                                    ทัพหลัก: <strong className="text-rose-300">{heroCount}</strong> • เฝ้าป้อม:{' '}
                                    <strong className="text-amber-300">{tileCount}</strong>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleGarrisonTransfer('to_tile', tpl.virusId, step)}
                                  disabled={Boolean(busyKey) || heroCount <= 0}
                                  className="px-3 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 disabled:opacity-40 border border-amber-500/40 text-amber-300 text-[11px] font-mono font-bold cursor-pointer"
                                >
                                  ส่งเฝ้าป้อม +{step} →
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleGarrisonTransfer('to_hero', tpl.virusId, step)}
                                  disabled={Boolean(busyKey) || tileCount <= 0}
                                  className="px-3 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 disabled:opacity-40 border border-cyan-500/40 text-cyan-300 text-[11px] font-mono font-bold cursor-pointer"
                                >
                                  ← ดึงกลับ +{step}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {activeTab === 'hero' && (
            <div className="space-y-4">
              {/* Hero Stats Telemetry */}
              <div className="p-4 rounded-2xl bg-slate-950/80 border border-purple-500/35 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono uppercase text-purple-300 font-bold">
                      HERO COMMANDER STATS
                    </div>
                    <div className="text-sm font-black text-white mt-0.5">{petCombatStats.rankTitle}</div>
                  </div>
                  <span className="text-xs font-mono font-black px-3 py-1 rounded-xl bg-purple-500/20 text-purple-200 border border-purple-500/40">
                    ⚡ Hero Power: {petCombatStats.combatPower.toLocaleString()}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center font-mono text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-400">STR (+ATK%)</div>
                    <div className="text-rose-300 font-black">{petCombatStats.str} (+{petCombatStats.armyAtkBonusPercent}%)</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-400">VIT (HP)</div>
                    <div className="text-emerald-300 font-black">{petCombatStats.vit} ({petCombatStats.maxHp})</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-400">AGI (เวลาตอบ)</div>
                    <div className="text-cyan-300 font-black">{petCombatStats.agi} ({petCombatStats.quizTime}s)</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-400">DEX (Crit)</div>
                    <div className="text-amber-300 font-black">{petCombatStats.dex} ({petCombatStats.critRate}%)</div>
                  </div>
                </div>
              </div>

              {/* Bio-Artifacts Equipment Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Object.values(BIO_ARTIFACTS).map(item => {
                  const isEquipped = army.equipment?.[item.slot] === item.id;
                  const isUnlocked = (appUser.exp || 0) >= (item.requiredExp || 0);

                  return (
                    <div
                      key={item.id}
                      className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${
                        isEquipped
                          ? 'bg-amber-950/35 border-amber-400/70'
                          : 'bg-slate-950/80 border-slate-800'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span className="text-2xl p-2 rounded-xl bg-slate-900 border border-slate-800 shrink-0">
                          {item.icon}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[10px] font-mono uppercase text-slate-400">
                            Slot: {item.slot}
                          </div>
                          <h4 className="text-sm font-black text-white">{item.name}</h4>
                          <p className="text-xs text-slate-300 font-thai mt-0.5">{item.bonusText}</p>
                        </div>
                      </div>

                      {isUnlocked ? (
                        <button
                          type="button"
                          onClick={() => handleToggleArtifact(item.id)}
                          disabled={Boolean(busyKey)}
                          className={`w-full py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            isEquipped
                              ? 'bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400 text-amber-200'
                              : 'bg-cyan-600 hover:bg-cyan-500 text-white'
                          }`}
                        >
                          {isEquipped ? '✅ สวมใส่อยู่ (คลิกเพื่อถอด)' : 'สวมใส่อุปกรณ์นี้'}
                        </button>
                      ) : (
                        <div className="py-2 px-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-500 text-[11px] font-mono text-center flex items-center justify-center gap-1.5">
                          <Lock className="w-3.5 h-3.5" />
                          <span>ปลดล็อกเมื่อสะสมครบ {(item.requiredExp || 0).toLocaleString()} EXP</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
