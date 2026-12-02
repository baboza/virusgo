import { db } from '@/lib/firebase/config';
import { doc, getDoc, runTransaction, increment, collection, addDoc } from 'firebase/firestore';

export const DAILY_EXP_CAPS: Record<string, number> = {
  // Solo Practice & Drills
  matching: 120,        // 2 ชนะเต็มรอบ (60x2)
  'time-attack': 150,   // ~15 ข้อถูก
  identification: 150,  // ~15 ข้อถูก
  'lab-detective': 150, // 3 เคสแล็บ (50x3)
  outbreak: 150,        // 1-2 ครั้ง
  'boss-battle': 150,   // พิชิต 3 บอส (50x3)
  'bio-defense': 240,   // พิชิตด่านภูมิคุ้มกัน TD 10 Waves (80-120 EXP/ด่าน)
  'vetworms': 240,      // VetViro Worms Artillery Battle (Solo / 2P / Online)
  'vca-practice': 250,  // จำลองสอบ ศรว.ส. สัตวแพทยสภา CBT Simulator (10 EXP/ข้อถูก สูงสุด 250 EXP)

  // Multiplayer & Team / Co-op Modes
  pvp: 200,             // ~4 ชัยชนะ หรือเข้าร่วม 13 แมตช์
  'classroom-battle': 300, // รองรับ 2-3 แมตช์เต็มในคาบเรียน
  'faction-war': 300,   // ศึกชิงพื้นที่ 4 ตระกูลไวรัสทั้งห้อง (2-3 รอบ/วัน)
  'diagnosis-duel': 200,   // ~2-3 ดวลเคส
  tournament: 300,         // ชนะแชมป์ Tournament 1 รอบ หรือเข้ารอบลึก 2 รอบ
  'farm-defense': 200,     // ช่วยหมู 2 รอบใหญ่
  'virus-battle': 200,     // ปราบบอส Co-op 2 รอบ (100x2)
};

export interface DailyExpInfo {
  date: string;
  earnedToday: number;
  cap: number;
  remainingToday: number;
  isCapped: boolean;
}

export const getTodayDateString = (): string => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Fetch the daily EXP progress for a specific user and game
 */
export const getDailyExpInfo = async (uid: string, gameId: string): Promise<DailyExpInfo> => {
  const cap = DAILY_EXP_CAPS[gameId] || 150;
  const today = getTodayDateString();
  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (!userSnap.exists()) {
      return { date: today, earnedToday: 0, cap, remainingToday: cap, isCapped: false };
    }
    const data = userSnap.data();
    const dailyRecord = data.dailyGameExp;
    
    let earnedToday = 0;
    if (dailyRecord && dailyRecord.date === today) {
      earnedToday = Number(dailyRecord[gameId]) || 0;
    }
    
    const remainingToday = Math.max(0, cap - earnedToday);
    return {
      date: today,
      earnedToday,
      cap,
      remainingToday,
      isCapped: remainingToday <= 0,
    };
  } catch (err) {
    console.error("Failed to get daily EXP info:", err);
    return { date: today, earnedToday: 0, cap, remainingToday: cap, isCapped: false };
  }
};

/**
 * Safely awards EXP capped by the daily limit per mode.
 * Excess plays become Practice Mode (+0 EXP) while still recording score and history.
 */
export const awardDailyCappedExp = async (
  uid: string,
  gameId: string,
  gameName: string,
  rawScore: number,
  intendedExp: number
): Promise<{ awardedExp: number; isCapped: boolean; remainingCap: number }> => {
  const cap = DAILY_EXP_CAPS[gameId] || 150;
  const today = getTodayDateString();

  if (intendedExp <= 0) {
    return { awardedExp: 0, isCapped: false, remainingCap: cap };
  }

  try {
    const userRef = doc(db, 'users', uid);

    const txResult = await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) return null;

      const data = userSnap.data();
      const dailyRecord = data.dailyGameExp || {};

      // Check if the record is from today or a new day
      const isToday = dailyRecord.date === today;
      const currentEarned = isToday ? (Number(dailyRecord[gameId]) || 0) : 0;

      const remainingCap = Math.max(0, cap - currentEarned);
      const actualExp = Math.min(intendedExp, remainingCap);
      const newEarned = currentEarned + actualExp;

      const updates: any = {
        sessionsCount: increment(1),
        lastPlayedAt: Date.now(),
      };
      if (actualExp > 0) {
        updates.exp = increment(actualExp);
        // Study-to-Biomass Synergy (Phase 4): Practicing/studying fuels your HoMM Empire Citadel (0 extra writes!)
        const biomassBonus = Math.max(5, Math.round(actualExp * 0.8));
        updates['pet.hero.biomass'] = increment(biomassBonus);
      }

      if (isToday) {
        updates[`dailyGameExp.${gameId}`] = newEarned;
      } else {
        // New day: re-initialize with today's date
        updates.dailyGameExp = {
          date: today,
          [gameId]: newEarned,
        };
      }

      tx.update(userRef, updates);
      return { actualExp, newEarned };
    });

    if (!txResult) return { awardedExp: 0, isCapped: false, remainingCap: cap };
    const { actualExp, newEarned } = txResult;

    // Save history log
    const historyCol = collection(db, 'users', uid, 'history');
    await addDoc(historyCol, {
      gameId,
      gameName,
      score: rawScore,
      expEarned: actualExp,
      playedAt: new Date().toISOString(),
      isPracticeMode: actualExp === 0 && intendedExp > 0,
    });

    return {
      awardedExp: actualExp,
      isCapped: newEarned >= cap,
      remainingCap: Math.max(0, cap - newEarned),
    };
  } catch (err) {
    console.error("Failed to award daily capped EXP:", err);
    return { awardedExp: 0, isCapped: false, remainingCap: cap };
  }
};

export const DAILY_EMPIRE_ATTACK_LIMIT = 10; // Max 10 territory / boss attacks per day

export interface DailyEmpireInfo {
  date: string;
  attacksToday: number;
  limit: number;
  remainingAttacks: number;
  canAttack: boolean;
}

export const getDailyEmpireInfo = (user: any): DailyEmpireInfo => {
  const today = getTodayDateString();
  const record = user?.dailyEmpireBattles;
  const isToday = record && record.date === today;
  const attacksToday = isToday ? (Number(record.count) || 0) : 0;
  const remainingAttacks = Math.max(0, DAILY_EMPIRE_ATTACK_LIMIT - attacksToday);
  return {
    date: today,
    attacksToday,
    limit: DAILY_EMPIRE_ATTACK_LIMIT,
    remainingAttacks,
    canAttack: remainingAttacks > 0
  };
};

export const DAILY_SCOUT_DRONE_LIMIT = 5; // Max 5 Scout Drone missions per day

export interface DailyScoutDroneInfo {
  date: string;
  scoutsToday: number;
  limit: number;
  remainingScouts: number;
  canScout: boolean;
}

export const getDailyScoutDroneInfo = (user: any): DailyScoutDroneInfo => {
  const today = getTodayDateString();
  const record = user?.dailyScoutDrones;
  const isToday = record && record.date === today;
  const scoutsToday = isToday ? (Number(record.count) || 0) : 0;
  const remainingScouts = Math.max(0, DAILY_SCOUT_DRONE_LIMIT - scoutsToday);
  return {
    date: today,
    scoutsToday,
    limit: DAILY_SCOUT_DRONE_LIMIT,
    remainingScouts,
    canScout: remainingScouts > 0
  };
};


