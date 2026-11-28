import { BestiaryEntry, EnemySpawn, StageConfig, VirusKind } from './types';

const buildPack = (
  items: {
    name: string;
    kind: VirusKind;
    hp: number;
    speed: number;
    reward: number;
    color: string;
    count: number;
    spacing?: number;
    laneIdx?: number;
    isBoss?: boolean;
    isFinalBoss?: boolean;
    bossSkill?: EnemySpawn['bossSkill'];
  }[]
): EnemySpawn[] => {
  const result: EnemySpawn[] = [];
  let cursor = 0.25;
  for (const group of items) {
    const gap = group.spacing ?? 1.0;
    for (let i = 0; i < group.count; i++) {
      result.push({
        name: group.name,
        kind: group.kind,
        hp: group.hp,
        speed: group.speed,
        reward: group.reward,
        color: group.color,
        delay: Number(cursor.toFixed(2)),
        laneIdx: group.laneIdx ?? 0,
        isBoss: group.isBoss,
        isFinalBoss: group.isFinalBoss,
        bossSkill: group.bossSkill,
      });
      cursor += gap;
    }
  }
  return result;
};

export const STAGES: StageConfig[] = [
  // ── STAGE 1: INTESTINAL CRYPTS (1 Lane) ────────────────────────────────────
  {
    id: 'crypts',
    stageNum: 1,
    shortTab: '1. ลำไส้',
    name: 'Stage 1: Intestinal Crypts',
    nameTh: 'เยื่อบุลำไส้ (10 Waves • บอส CAV-1 & FIPV)',
    organLabel: 'Crypts',
    expReward: 80,
    startAtp: 155,
    maxHp: 20,
    starterPadIdx: 1,
    mapCoord: { x: 16, y: 68 },
    desktopMap: {
      lanes: [
        [
          { x: 24, y: 95 },
          { x: 175, y: 95 },
          { x: 175, y: 295 },
          { x: 385, y: 295 },
          { x: 385, y: 95 },
          { x: 585, y: 95 },
          { x: 585, y: 285 },
          { x: 705, y: 285 },
        ],
      ],
      pads: [
        { x: 102, y: 190 },
        { x: 245, y: 195 },
        { x: 318, y: 195 },
        { x: 102, y: 295 },
        { x: 450, y: 195 },
        { x: 520, y: 195 },
        { x: 485, y: 325 },
        { x: 648, y: 190 },
      ],
      heroSpawn: { x: 585, y: 200 },
    },
    mobileMap: {
      lanes: [
        [
          { x: 65, y: 30 },
          { x: 65, y: 96 },
          { x: 315, y: 96 },
          { x: 315, y: 216 },
          { x: 65, y: 216 },
          { x: 65, y: 336 },
          { x: 315, y: 336 },
          { x: 315, y: 440 },
        ],
      ],
      pads: [
        { x: 92, y: 156 },
        { x: 172, y: 156 },
        { x: 252, y: 156 },
        { x: 130, y: 276 },
        { x: 212, y: 276 },
        { x: 292, y: 276 },
        { x: 152, y: 398 },
        { x: 245, y: 398 },
      ],
      heroSpawn: { x: 220, y: 336 },
    },
    waves: [
      {
        hint: 'Wave 1/10: พบ CDV (Enveloped) และ CPV-2 (Naked ทน Alcohol! สร้าง Bleach หรือ Barracks ดักไว้)',
        enemies: buildPack([
          { name: 'CDV', kind: 'enveloped', hp: 85, speed: 40, reward: 12, color: '#fb7185', count: 3, spacing: 1.1 },
          { name: 'CPV-2', kind: 'naked', hp: 105, speed: 37, reward: 13, color: '#38bdf8', count: 2, spacing: 1.2 },
        ]),
      },
      {
        hint: 'Wave 2/10: PEDV (Coronavirus มีเปลือกไขมัน) บุกสลับกับ CPV-2',
        enemies: buildPack([
          { name: 'PEDV', kind: 'enveloped', hp: 105, speed: 44, reward: 12, color: '#fbbf24', count: 4, spacing: 0.95 },
          { name: 'CPV-2', kind: 'naked', hp: 120, speed: 39, reward: 13, color: '#38bdf8', count: 3, spacing: 1.1 },
        ]),
      },
      {
        hint: 'Wave 3/10: Rotavirus (Naked dsRNA) ผสมโรงกับ TGEV — วาง Barracks ขวางแล้วเอา Bleach ยิงกระจาย!',
        enemies: buildPack([
          { name: 'Rotavirus', kind: 'naked', hp: 140, speed: 40, reward: 13, color: '#60a5fa', count: 3, spacing: 1.0 },
          { name: 'TGEV', kind: 'enveloped', hp: 130, speed: 46, reward: 12, color: '#f97316', count: 4, spacing: 0.9 },
        ]),
      },
      {
        hint: 'Wave 4/10: FPLV (หัดแมว Naked เกราะหนา) — เตรียมพร้อมรับมิดบอส Wave 5!',
        enemies: buildPack([
          { name: 'FPLV', kind: 'naked', hp: 175, speed: 42, reward: 14, color: '#38bdf8', count: 4, spacing: 0.95 },
          { name: 'CDV', kind: 'enveloped', hp: 150, speed: 50, reward: 12, color: '#fb7185', count: 3, spacing: 0.85 },
        ]),
      },
      {
        isBossWave: true,
        bossTier: 'mid',
        hint: 'MID-BOSS WAVE 5/10: บอส CAV-1 (Naked — มีสกิลคลื่นสตันป้อม!) ส่งฮีโร่และทหารชนไว้แล้วรุมยิง Bleach!',
        enemies: buildPack([
          { name: 'CPV-2', kind: 'naked', hp: 175, speed: 42, reward: 13, color: '#38bdf8', count: 3, spacing: 0.9 },
          { name: 'BOSS: CAV-1', kind: 'naked', hp: 720, speed: 29, reward: 55, color: '#0ea5e9', count: 1, spacing: 1.5, isBoss: true, bossSkill: 'stun_towers' },
          { name: 'PEDV', kind: 'enveloped', hp: 165, speed: 48, reward: 12, color: '#fbbf24', count: 3, spacing: 0.85 },
        ]),
      },
      {
        hint: 'Wave 6/10: ฝูง FCV (Feline Calicivirus — Naked วิ่งไว) บุกทะลวง!',
        enemies: buildPack([
          { name: 'FCV', kind: 'naked', hp: 170, speed: 52, reward: 13, color: '#22d3ee', count: 5, spacing: 0.8 },
          { name: 'CCoV', kind: 'enveloped', hp: 185, speed: 46, reward: 12, color: '#fbbf24', count: 3, spacing: 0.9 },
        ]),
      },
      {
        hint: 'Wave 7/10: BVDV (ซ่อนในเซลล์ภูมิคุ้มกัน!) — อัปเกรด Immune Spire เจาะเกราะ x2.2!',
        enemies: buildPack([
          { name: 'BVDV', kind: 'intracellular', hp: 245, speed: 39, reward: 15, color: '#c084fc', count: 4, spacing: 1.0 },
          { name: 'Rotavirus', kind: 'naked', hp: 210, speed: 44, reward: 13, color: '#60a5fa', count: 3, spacing: 0.9 },
        ]),
      },
      {
        hint: 'Wave 8/10: ทัพไวรัสไร้เปลือก CPV-2c กลายพันธุ์ + FPLV!',
        enemies: buildPack([
          { name: 'CPV-2c', kind: 'naked', hp: 255, speed: 46, reward: 14, color: '#38bdf8', count: 5, spacing: 0.8 },
          { name: 'FPLV', kind: 'naked', hp: 270, speed: 43, reward: 14, color: '#0284c7', count: 3, spacing: 0.9 },
        ]),
      },
      {
        hint: 'Wave 9/10: คลื่นผสมความเร็วสูง — แตกสายพิเศษ Lv.4 รับมือไฟนอลบอส!',
        enemies: buildPack([
          { name: 'PEDV', kind: 'enveloped', hp: 250, speed: 54, reward: 13, color: '#fbbf24', count: 4, spacing: 0.72 },
          { name: 'BVDV', kind: 'intracellular', hp: 300, speed: 42, reward: 15, color: '#c084fc', count: 4, spacing: 0.9 },
          { name: 'FCV', kind: 'naked', hp: 245, speed: 54, reward: 13, color: '#22d3ee', count: 3, spacing: 0.78 },
        ]),
      },
      {
        isBossWave: true,
        bossTier: 'final',
        hint: 'FINAL BOSS WAVE 10/10: มหาบอส FIPV (เปิดเกราะ Barrier!) + รองบอส CPV-Alpha บุกพร้อมกัน!',
        enemies: buildPack([
          { name: 'CPV-2c', kind: 'naked', hp: 280, speed: 46, reward: 14, color: '#38bdf8', count: 3, spacing: 0.8 },
          { name: 'SUB-BOSS: CPV-Alpha', kind: 'naked', hp: 820, speed: 33, reward: 55, color: '#0284c7', count: 1, spacing: 1.5, isBoss: true, bossSkill: 'stun_towers' },
          { name: 'PEDV', kind: 'enveloped', hp: 260, speed: 54, reward: 13, color: '#fbbf24', count: 3, spacing: 0.75 },
          { name: 'FINAL BOSS: FIPV', kind: 'intracellular', hp: 1450, speed: 27, reward: 110, color: '#d946ef', count: 1, spacing: 1.4, isBoss: true, isFinalBoss: true, bossSkill: 'shield_barrier' },
        ]),
      },
    ],
  },

  // ── STAGE 2: ALVEOLAR AIRWAY (1 Lane) ──────────────────────────────────────
  {
    id: 'alveoli',
    stageNum: 2,
    shortTab: '2. ถุงลมปอด',
    name: 'Stage 2: Alveolar Airway',
    nameTh: 'ถุงลมปอด & ฟาร์มปศุสัตว์ (10 Waves • บอส PRRSV & ASFV)',
    organLabel: 'Alveoli',
    expReward: 100,
    startAtp: 165,
    maxHp: 20,
    starterPadIdx: 1,
    mapCoord: { x: 35, y: 34 },
    desktopMap: {
      lanes: [
        [
          { x: 24, y: 295 },
          { x: 195, y: 295 },
          { x: 195, y: 100 },
          { x: 460, y: 100 },
          { x: 460, y: 295 },
          { x: 620, y: 295 },
          { x: 620, y: 145 },
          { x: 705, y: 145 },
        ],
      ],
      pads: [
        { x: 118, y: 195 },
        { x: 270, y: 198 },
        { x: 385, y: 198 },
        { x: 328, y: 305 },
        { x: 540, y: 195 },
        { x: 540, y: 95 },
        { x: 680, y: 245 },
        { x: 118, y: 100 },
      ],
      heroSpawn: { x: 540, y: 295 },
    },
    mobileMap: {
      lanes: [
        [
          { x: 315, y: 30 },
          { x: 315, y: 96 },
          { x: 65, y: 96 },
          { x: 65, y: 216 },
          { x: 315, y: 216 },
          { x: 315, y: 336 },
          { x: 105, y: 336 },
          { x: 105, y: 440 },
        ],
      ],
      pads: [
        { x: 132, y: 156 },
        { x: 212, y: 156 },
        { x: 292, y: 156 },
        { x: 92, y: 276 },
        { x: 172, y: 276 },
        { x: 250, y: 276 },
        { x: 178, y: 398 },
        { x: 268, y: 398 },
      ],
      heroSpawn: { x: 185, y: 336 },
    },
    waves: [
      {
        hint: 'Wave 1/10: H5N1 (Enveloped วิ่งไว) บุกมาพร้อม FMDV (Naked Picornavirus)',
        enemies: buildPack([
          { name: 'H5N1', kind: 'enveloped', hp: 100, speed: 52, reward: 12, color: '#f43f5e', count: 4, spacing: 0.95 },
          { name: 'FMDV', kind: 'naked', hp: 130, speed: 44, reward: 13, color: '#f59e0b', count: 3, spacing: 1.1 },
        ]),
      },
      {
        hint: 'Wave 2/10: Swine Flu H1N1 + FCV ทางเดินหายใจแมว',
        enemies: buildPack([
          { name: 'H1N1', kind: 'enveloped', hp: 125, speed: 52, reward: 12, color: '#fb7185', count: 4, spacing: 0.9 },
          { name: 'FCV', kind: 'naked', hp: 145, speed: 46, reward: 13, color: '#22d3ee', count: 3, spacing: 0.95 },
        ]),
      },
      {
        hint: 'Wave 3/10: NDV นิวคาสเซิล (Enveloped) และฝูง FMDV',
        enemies: buildPack([
          { name: 'NDV', kind: 'enveloped', hp: 155, speed: 52, reward: 12, color: '#f97316', count: 4, spacing: 0.9 },
          { name: 'FMDV', kind: 'naked', hp: 175, speed: 46, reward: 13, color: '#f59e0b', count: 3, spacing: 0.95 },
        ]),
      },
      {
        hint: 'Wave 4/10: BoHV-1 (Herpesvirus แฝงตัวในเซลล์) — เตรียม Immune Spire!',
        enemies: buildPack([
          { name: 'BoHV-1', kind: 'intracellular', hp: 215, speed: 39, reward: 15, color: '#a855f7', count: 4, spacing: 1.0 },
          { name: 'H5N1', kind: 'enveloped', hp: 160, speed: 56, reward: 12, color: '#f43f5e', count: 4, spacing: 0.85 },
        ]),
      },
      {
        isBossWave: true,
        bossTier: 'mid',
        hint: 'MID-BOSS WAVE 5/10: บอส PRRSV (เปิดเกราะดูดซับดาเมจ!) ใช้ CD8+ Immune Spire เจาะ!',
        enemies: buildPack([
          { name: 'H1N1', kind: 'enveloped', hp: 180, speed: 54, reward: 12, color: '#fb7185', count: 3, spacing: 0.8 },
          { name: 'BOSS: PRRSV', kind: 'intracellular', hp: 850, speed: 30, reward: 60, color: '#38bdf8', count: 1, spacing: 1.5, isBoss: true, bossSkill: 'shield_barrier' },
          { name: 'FMDV', kind: 'naked', hp: 205, speed: 46, reward: 13, color: '#f59e0b', count: 3, spacing: 0.9 },
        ]),
      },
      {
        hint: 'Wave 6/10: IBV หลอดลมอักเสบไก่ + FMDV Type O',
        enemies: buildPack([
          { name: 'IBV', kind: 'enveloped', hp: 210, speed: 52, reward: 12, color: '#fbbf24', count: 5, spacing: 0.8 },
          { name: 'FMDV-O', kind: 'naked', hp: 235, speed: 48, reward: 13, color: '#f59e0b', count: 3, spacing: 0.9 },
        ]),
      },
      {
        hint: 'Wave 7/10: ทัพไวรัสแฝงตัว FeHV-1 & BoHV-1 บุกพร้อมกัน!',
        enemies: buildPack([
          { name: 'FeHV-1', kind: 'intracellular', hp: 270, speed: 41, reward: 15, color: '#c084fc', count: 4, spacing: 0.95 },
          { name: 'BoHV-1', kind: 'intracellular', hp: 285, speed: 39, reward: 15, color: '#a855f7', count: 3, spacing: 0.95 },
        ]),
      },
      {
        hint: 'Wave 8/10: ละอองลอยความเร็วสูง H5N1 HPAI + FMDV-A',
        enemies: buildPack([
          { name: 'H5N1-HPAI', kind: 'enveloped', hp: 245, speed: 62, reward: 13, color: '#f43f5e', count: 6, spacing: 0.7 },
          { name: 'FMDV-A', kind: 'naked', hp: 275, speed: 50, reward: 14, color: '#f59e0b', count: 3, spacing: 0.85 },
        ]),
      },
      {
        hint: 'Wave 9/10: PCV2 (Naked Circovirus ทนทานสูง) + PRRSV Strain',
        enemies: buildPack([
          { name: 'PCV2', kind: 'naked', hp: 320, speed: 44, reward: 15, color: '#38bdf8', count: 5, spacing: 0.85 },
          { name: 'PRRSV-Strain', kind: 'intracellular', hp: 340, speed: 41, reward: 16, color: '#818cf8', count: 3, spacing: 0.9 },
        ]),
      },
      {
        isBossWave: true,
        bossTier: 'final',
        hint: 'FINAL BOSS WAVE 10/10: มหาบอส ASFV (เรียกลูกสมุนระหว่างเดิน!) + รองบอส PRRSV-X!',
        enemies: buildPack([
          { name: 'H5N1-HPAI', kind: 'enveloped', hp: 270, speed: 62, reward: 13, color: '#f43f5e', count: 3, spacing: 0.72 },
          { name: 'SUB-BOSS: PRRSV-X', kind: 'intracellular', hp: 960, speed: 33, reward: 60, color: '#38bdf8', count: 1, spacing: 1.5, isBoss: true, bossSkill: 'shield_barrier' },
          { name: 'FMDV-O', kind: 'naked', hp: 300, speed: 50, reward: 14, color: '#f59e0b', count: 3, spacing: 0.8 },
          { name: 'FINAL BOSS: ASFV', kind: 'intracellular', hp: 1750, speed: 27, reward: 130, color: '#ef4444', count: 1, spacing: 1.4, isBoss: true, isFinalBoss: true, bossSkill: 'summon_adds' },
        ]),
      },
    ],
  },

  // ── STAGE 3: CNS BARRIER (1 Lane) ──────────────────────────────────────────
  {
    id: 'cns',
    stageNum: 3,
    shortTab: '3. สมอง CNS',
    name: 'Stage 3: CNS Barrier',
    nameTh: 'ปราการระบบประสาท (10 Waves • บอส SuHV-1 & Rabies Titan)',
    organLabel: 'CNS',
    expReward: 120,
    startAtp: 175,
    maxHp: 20,
    starterPadIdx: 1,
    mapCoord: { x: 54, y: 66 },
    desktopMap: {
      lanes: [
        [
          { x: 24, y: 200 },
          { x: 155, y: 200 },
          { x: 155, y: 85 },
          { x: 355, y: 85 },
          { x: 355, y: 315 },
          { x: 555, y: 315 },
          { x: 555, y: 110 },
          { x: 705, y: 110 },
        ],
      ],
      pads: [
        { x: 88, y: 115 },
        { x: 245, y: 185 },
        { x: 275, y: 285 },
        { x: 425, y: 205 },
        { x: 492, y: 205 },
        { x: 455, y: 105 },
        { x: 630, y: 200 },
        { x: 630, y: 295 },
      ],
      heroSpawn: { x: 555, y: 205 },
    },
    mobileMap: {
      lanes: [
        [
          { x: 190, y: 28 },
          { x: 190, y: 90 },
          { x: 60, y: 90 },
          { x: 60, y: 214 },
          { x: 320, y: 214 },
          { x: 320, y: 336 },
          { x: 190, y: 336 },
          { x: 190, y: 440 },
        ],
      ],
      pads: [
        { x: 275, y: 90 },
        { x: 132, y: 152 },
        { x: 228, y: 152 },
        { x: 96, y: 275 },
        { x: 176, y: 275 },
        { x: 256, y: 275 },
        { x: 116, y: 398 },
        { x: 264, y: 398 },
      ],
      heroSpawn: { x: 220, y: 336 },
    },
    waves: [
      {
        hint: 'Wave 1/10: Rabies Virus (วิ่งไว!) สลับกับ PCV2 — วาง Barracks ขวางทางด่วน!',
        enemies: buildPack([
          { name: 'Rabies', kind: 'enveloped', hp: 115, speed: 58, reward: 12, color: '#f43f5e', count: 4, spacing: 0.95 },
          { name: 'PCV2', kind: 'naked', hp: 160, speed: 39, reward: 13, color: '#38bdf8', count: 3, spacing: 1.1 },
        ]),
      },
      {
        hint: 'Wave 2/10: JEV ไข้สมองอักเสบญี่ปุ่น + FMDV',
        enemies: buildPack([
          { name: 'JEV', kind: 'enveloped', hp: 145, speed: 52, reward: 12, color: '#fbbf24', count: 4, spacing: 0.9 },
          { name: 'FMDV', kind: 'naked', hp: 175, speed: 46, reward: 13, color: '#f59e0b', count: 3, spacing: 0.95 },
        ]),
      },
      {
        hint: 'Wave 3/10: CDV สายพันธุ์ขึ้นสมอง + IBDV กัมโบโร',
        enemies: buildPack([
          { name: 'CDV-Neuro', kind: 'enveloped', hp: 170, speed: 54, reward: 13, color: '#fb7185', count: 4, spacing: 0.85 },
          { name: 'IBDV', kind: 'naked', hp: 205, speed: 43, reward: 14, color: '#38bdf8', count: 3, spacing: 0.95 },
        ]),
      },
      {
        hint: 'Wave 4/10: SuHV-1 แฝงปมประสาท + Rabies วิ่งด่วน!',
        enemies: buildPack([
          { name: 'SuHV-1', kind: 'intracellular', hp: 245, speed: 41, reward: 15, color: '#c084fc', count: 4, spacing: 1.0 },
          { name: 'Rabies', kind: 'enveloped', hp: 175, speed: 62, reward: 13, color: '#f43f5e', count: 4, spacing: 0.8 },
        ]),
      },
      {
        isBossWave: true,
        bossTier: 'mid',
        hint: 'MID-BOSS WAVE 5/10: บอส SuHV-1 Alpha (สตันป้อม!) + ฝูง Rabies',
        enemies: buildPack([
          { name: 'Rabies', kind: 'enveloped', hp: 195, speed: 62, reward: 13, color: '#f43f5e', count: 3, spacing: 0.78 },
          { name: 'BOSS: SuHV-1', kind: 'intracellular', hp: 960, speed: 32, reward: 65, color: '#a855f7', count: 1, spacing: 1.5, isBoss: true, bossSkill: 'stun_towers' },
          { name: 'PCV2', kind: 'naked', hp: 235, speed: 42, reward: 14, color: '#38bdf8', count: 3, spacing: 0.9 },
        ]),
      },
      {
        hint: 'Wave 6/10: West Nile Virus (WNV) + Teschovirus (Naked)',
        enemies: buildPack([
          { name: 'WNV', kind: 'enveloped', hp: 230, speed: 54, reward: 13, color: '#fbbf24', count: 5, spacing: 0.8 },
          { name: 'Teschovirus', kind: 'naked', hp: 265, speed: 47, reward: 14, color: '#22d3ee', count: 3, spacing: 0.9 },
        ]),
      },
      {
        hint: 'Wave 7/10: Retroviridae บุก! FeLV & FIV แทรกจีโนมในเซลล์',
        enemies: buildPack([
          { name: 'FeLV', kind: 'intracellular', hp: 310, speed: 43, reward: 15, color: '#e879f9', count: 4, spacing: 0.9 },
          { name: 'FIV', kind: 'intracellular', hp: 325, speed: 41, reward: 16, color: '#c084fc', count: 3, spacing: 0.95 },
        ]),
      },
      {
        hint: 'Wave 8/10: Lentivirus (EIAV) + Naked Capsid สุดอึด!',
        enemies: buildPack([
          { name: 'EIAV', kind: 'intracellular', hp: 350, speed: 44, reward: 16, color: '#a855f7', count: 4, spacing: 0.9 },
          { name: 'IBDV', kind: 'naked', hp: 320, speed: 46, reward: 14, color: '#38bdf8', count: 4, spacing: 0.82 },
        ]),
      },
      {
        hint: 'Wave 9/10: พายุ Rabies ความเร็วสูง + Teschovirus!',
        enemies: buildPack([
          { name: 'Rabies-Fury', kind: 'enveloped', hp: 280, speed: 66, reward: 14, color: '#f43f5e', count: 6, spacing: 0.7 },
          { name: 'Teschovirus', kind: 'naked', hp: 340, speed: 48, reward: 15, color: '#22d3ee', count: 3, spacing: 0.82 },
        ]),
      },
      {
        isBossWave: true,
        bossTier: 'final',
        hint: 'FINAL BOSS WAVE 10/10: RABIES TITAN (พุ่งสปีด!) + NEURO-FIPV บุกสมอง CNS!',
        enemies: buildPack([
          { name: 'PCV2', kind: 'naked', hp: 340, speed: 45, reward: 15, color: '#38bdf8', count: 3, spacing: 0.78 },
          { name: 'BOSS: RABIES TITAN', kind: 'enveloped', hp: 1150, speed: 40, reward: 75, color: '#f43f5e', count: 1, spacing: 1.6, isBoss: true, bossSkill: 'dash_fury' },
          { name: 'SuHV-1', kind: 'intracellular', hp: 370, speed: 44, reward: 16, color: '#c084fc', count: 3, spacing: 0.85 },
          { name: 'FINAL BOSS: NEURO-FIPV', kind: 'intracellular', hp: 1950, speed: 28, reward: 145, color: '#d946ef', count: 1, spacing: 1.4, isBoss: true, isFinalBoss: true, bossSkill: 'shield_barrier' },
        ]),
      },
    ],
  },

  // ── STAGE 4: LYMPHOID & SPLEEN CITADEL (NEW 2-LANE SPLIT!) ─────────────────
  {
    id: 'lymphoid',
    stageNum: 4,
    shortTab: '4. ต่อมน้ำเหลือง',
    name: 'Stage 4: Lymphoid Citadel',
    nameTh: 'ป้อมต่อมน้ำเหลือง 2 เลน (10 Waves • บอส Cytokine Titan)',
    organLabel: 'Spleen',
    expReward: 140,
    startAtp: 200,
    maxHp: 20,
    starterPadIdx: 2,
    mapCoord: { x: 72, y: 32 },
    desktopMap: {
      lanes: [
        // Upper Lymphatic Vessel
        [
          { x: 24, y: 95 },
          { x: 245, y: 95 },
          { x: 350, y: 195 },
          { x: 560, y: 195 },
          { x: 705, y: 195 },
        ],
        // Lower Venous Vessel
        [
          { x: 24, y: 305 },
          { x: 245, y: 305 },
          { x: 350, y: 195 },
          { x: 560, y: 195 },
          { x: 705, y: 195 },
        ],
      ],
      pads: [
        { x: 135, y: 155 },
        { x: 135, y: 245 },
        { x: 265, y: 195 },
        { x: 355, y: 105 },
        { x: 355, y: 290 },
        { x: 465, y: 120 },
        { x: 465, y: 270 },
        { x: 605, y: 120 },
        { x: 605, y: 270 },
      ],
      heroSpawn: { x: 465, y: 195 },
    },
    mobileMap: {
      lanes: [
        [
          { x: 75, y: 28 },
          { x: 75, y: 180 },
          { x: 190, y: 260 },
          { x: 190, y: 440 },
        ],
        [
          { x: 305, y: 28 },
          { x: 305, y: 180 },
          { x: 190, y: 260 },
          { x: 190, y: 440 },
        ],
      ],
      pads: [
        { x: 145, y: 105 },
        { x: 235, y: 105 },
        { x: 190, y: 185 },
        { x: 92, y: 275 },
        { x: 288, y: 275 },
        { x: 112, y: 355 },
        { x: 268, y: 355 },
        { x: 112, y: 420 },
        { x: 268, y: 420 },
      ],
      heroSpawn: { x: 190, y: 320 },
    },
    waves: [
      {
        hint: 'Wave 1/10 (2 เลน!): เชื้อบุกพร้อมกันทั้ง 2 เส้นเลือดแล้วมาบรรจบตรงกลาง — ตั้งคอขวดตรงจุดรวม!',
        enemies: buildPack([
          { name: 'FeLV', kind: 'intracellular', hp: 175, speed: 42, reward: 14, color: '#e879f9', count: 3, spacing: 1.0, laneIdx: 0 },
          { name: 'IBDV', kind: 'naked', hp: 165, speed: 44, reward: 13, color: '#38bdf8', count: 3, spacing: 1.0, laneIdx: 1 },
        ]),
      },
      {
        hint: 'Wave 2/10: FIV เลนบน + PCV2 เลนล่าง',
        enemies: buildPack([
          { name: 'FIV', kind: 'intracellular', hp: 200, speed: 42, reward: 14, color: '#c084fc', count: 4, spacing: 0.9, laneIdx: 0 },
          { name: 'PCV2', kind: 'naked', hp: 210, speed: 42, reward: 14, color: '#38bdf8', count: 4, spacing: 0.9, laneIdx: 1 },
        ]),
      },
      {
        hint: 'Wave 3/10: BLV มะเร็งเม็ดเลือดขาวโค + H5N1 บุกคู่ 2 เลน!',
        enemies: buildPack([
          { name: 'BLV', kind: 'intracellular', hp: 240, speed: 42, reward: 15, color: '#a855f7', count: 4, spacing: 0.9, laneIdx: 0 },
          { name: 'H5N1', kind: 'enveloped', hp: 190, speed: 58, reward: 13, color: '#f43f5e', count: 5, spacing: 0.78, laneIdx: 1 },
        ]),
      },
      {
        hint: 'Wave 4/10: EIAV โลหิตจางติดต่อม้า + CPV-2c บุกพร้อมกัน!',
        enemies: buildPack([
          { name: 'EIAV', kind: 'intracellular', hp: 280, speed: 44, reward: 15, color: '#c084fc', count: 4, spacing: 0.85, laneIdx: 0 },
          { name: 'CPV-2c', kind: 'naked', hp: 270, speed: 48, reward: 14, color: '#38bdf8', count: 4, spacing: 0.85, laneIdx: 1 },
        ]),
      },
      {
        isBossWave: true,
        bossTier: 'mid',
        hint: 'MID-BOSS WAVE 5/10: บอส RETRO-OMEGA (เลนบน) + ฝูง IBDV (เลนล่าง)!',
        enemies: buildPack([
          { name: 'BOSS: RETRO-OMEGA', kind: 'intracellular', hp: 1200, speed: 30, reward: 75, color: '#d946ef', count: 1, spacing: 1.2, laneIdx: 0, isBoss: true, bossSkill: 'summon_adds' },
          { name: 'IBDV', kind: 'naked', hp: 290, speed: 48, reward: 14, color: '#38bdf8', count: 5, spacing: 0.8, laneIdx: 1 },
        ]),
      },
      {
        hint: 'Wave 6/10: ฝูง Rabies 2 เลนพร้อมกัน!',
        enemies: buildPack([
          { name: 'Rabies', kind: 'enveloped', hp: 260, speed: 62, reward: 14, color: '#f43f5e', count: 5, spacing: 0.75, laneIdx: 0 },
          { name: 'Rabies', kind: 'enveloped', hp: 260, speed: 62, reward: 14, color: '#f43f5e', count: 5, spacing: 0.75, laneIdx: 1 },
        ]),
      },
      {
        hint: 'Wave 7/10: ทัพ Naked Capsid สุดอึด PCV2 + FMDV-O',
        enemies: buildPack([
          { name: 'PCV2', kind: 'naked', hp: 350, speed: 44, reward: 15, color: '#38bdf8', count: 5, spacing: 0.8, laneIdx: 0 },
          { name: 'FMDV-O', kind: 'naked', hp: 340, speed: 50, reward: 15, color: '#f59e0b', count: 5, spacing: 0.8, laneIdx: 1 },
        ]),
      },
      {
        hint: 'Wave 8/10: Retrovirus Assault — FeLV + FIV + BLV!',
        enemies: buildPack([
          { name: 'FeLV', kind: 'intracellular', hp: 380, speed: 45, reward: 16, color: '#e879f9', count: 5, spacing: 0.8, laneIdx: 0 },
          { name: 'FIV', kind: 'intracellular', hp: 390, speed: 43, reward: 16, color: '#c084fc', count: 5, spacing: 0.8, laneIdx: 1 },
        ]),
      },
      {
        hint: 'Wave 9/10: คลื่นเตรียมศึกสุดท้าย — ใช้ Interferon Storm ช่วยเคลียร์ฝูง!',
        enemies: buildPack([
          { name: 'H5N1-HPAI', kind: 'enveloped', hp: 340, speed: 64, reward: 15, color: '#f43f5e', count: 5, spacing: 0.7, laneIdx: 0 },
          { name: 'ASFV-Scout', kind: 'intracellular', hp: 420, speed: 42, reward: 17, color: '#ef4444', count: 5, spacing: 0.8, laneIdx: 1 },
        ]),
      },
      {
        isBossWave: true,
        bossTier: 'final',
        hint: 'FINAL BOSS WAVE 10/10: บอสคู่ CYTOKINE TITAN (เลนบน) + ASFV WARLORD (เลนล่าง)!',
        enemies: buildPack([
          { name: 'BOSS: ASFV WARLORD', kind: 'intracellular', hp: 1450, speed: 30, reward: 85, color: '#ef4444', count: 1, spacing: 1.0, laneIdx: 1, isBoss: true, bossSkill: 'summon_adds' },
          { name: 'FINAL BOSS: CYTOKINE TITAN', kind: 'intracellular', hp: 2300, speed: 27, reward: 160, color: '#d946ef', count: 1, spacing: 1.5, laneIdx: 0, isBoss: true, isFinalBoss: true, bossSkill: 'shield_barrier' },
        ]),
      },
    ],
  },

  // ── STAGE 5: NATIONAL OUTBREAK CORE (NEW 2-LANE 12-WAVE FINALE!) ───────────
  {
    id: 'outbreak',
    stageNum: 5,
    shortTab: '5. วิกฤตชาติ',
    name: 'Stage 5: Outbreak Core',
    nameTh: 'มหาศึกควบคุมโรคระดับชาติ (12 Waves • 2 เลน • บอสรัช)',
    organLabel: 'Core',
    expReward: 160,
    startAtp: 240,
    maxHp: 20,
    starterPadIdx: 4,
    mapCoord: { x: 86, y: 62 },
    desktopMap: {
      lanes: [
        [
          { x: 24, y: 80 },
          { x: 220, y: 80 },
          { x: 220, y: 200 },
          { x: 520, y: 200 },
          { x: 705, y: 200 },
        ],
        [
          { x: 24, y: 320 },
          { x: 220, y: 320 },
          { x: 220, y: 200 },
          { x: 520, y: 200 },
          { x: 705, y: 200 },
        ],
      ],
      pads: [
        { x: 120, y: 140 },
        { x: 120, y: 260 },
        { x: 305, y: 115 },
        { x: 305, y: 285 },
        { x: 415, y: 115 },
        { x: 415, y: 285 },
        { x: 530, y: 115 },
        { x: 530, y: 285 },
        { x: 630, y: 125 },
        { x: 630, y: 275 },
      ],
      heroSpawn: { x: 470, y: 200 },
    },
    mobileMap: {
      lanes: [
        [
          { x: 65, y: 28 },
          { x: 65, y: 150 },
          { x: 190, y: 150 },
          { x: 190, y: 440 },
        ],
        [
          { x: 315, y: 28 },
          { x: 315, y: 150 },
          { x: 190, y: 150 },
          { x: 190, y: 440 },
        ],
      ],
      pads: [
        { x: 130, y: 92 },
        { x: 250, y: 92 },
        { x: 105, y: 215 },
        { x: 275, y: 215 },
        { x: 105, y: 295 },
        { x: 275, y: 295 },
        { x: 105, y: 375 },
        { x: 275, y: 375 },
      ],
      heroSpawn: { x: 190, y: 295 },
    },
    waves: [
      {
        hint: 'Wave 1/12: เปิดศึกวิกฤตชาติ! CPV-2c + H5N1 บุก 2 เลนพร้อมกัน',
        enemies: buildPack([
          { name: 'CPV-2c', kind: 'naked', hp: 200, speed: 46, reward: 14, color: '#38bdf8', count: 4, spacing: 0.85, laneIdx: 0 },
          { name: 'H5N1', kind: 'enveloped', hp: 185, speed: 58, reward: 13, color: '#f43f5e', count: 4, spacing: 0.8, laneIdx: 1 },
        ]),
      },
      {
        hint: 'Wave 2/12: FMDV-O + PEDV ระบาดหนักทั้งฟาร์ม',
        enemies: buildPack([
          { name: 'FMDV-O', kind: 'naked', hp: 235, speed: 48, reward: 14, color: '#f59e0b', count: 5, spacing: 0.8, laneIdx: 0 },
          { name: 'PEDV', kind: 'enveloped', hp: 225, speed: 54, reward: 14, color: '#fbbf24', count: 5, spacing: 0.8, laneIdx: 1 },
        ]),
      },
      {
        hint: 'Wave 3/12: ฝูง Rabies ความเร็วสูงบุกทั้งสองด้าน!',
        enemies: buildPack([
          { name: 'Rabies', kind: 'enveloped', hp: 230, speed: 64, reward: 14, color: '#f43f5e', count: 5, spacing: 0.72, laneIdx: 0 },
          { name: 'Rabies', kind: 'enveloped', hp: 230, speed: 64, reward: 14, color: '#f43f5e', count: 5, spacing: 0.72, laneIdx: 1 },
        ]),
      },
      {
        hint: 'Wave 4/12: BVDV + BoHV-1 ไวรัสแฝงตัวระดับสูง',
        enemies: buildPack([
          { name: 'BVDV', kind: 'intracellular', hp: 310, speed: 43, reward: 16, color: '#c084fc', count: 5, spacing: 0.85, laneIdx: 0 },
          { name: 'BoHV-1', kind: 'intracellular', hp: 320, speed: 41, reward: 16, color: '#a855f7', count: 5, spacing: 0.85, laneIdx: 1 },
        ]),
      },
      {
        isBossWave: true,
        bossTier: 'mid',
        hint: 'MID-BOSS WAVE 5/12: บอส CAV-1 APEX + PRRSV APEX บุกพร้อมกัน 2 เลน!',
        enemies: buildPack([
          { name: 'BOSS: CAV-1 APEX', kind: 'naked', hp: 1200, speed: 32, reward: 75, color: '#0ea5e9', count: 1, spacing: 0.9, laneIdx: 0, isBoss: true, bossSkill: 'stun_towers' },
          { name: 'BOSS: PRRSV APEX', kind: 'intracellular', hp: 1300, speed: 31, reward: 75, color: '#38bdf8', count: 1, spacing: 1.2, laneIdx: 1, isBoss: true, bossSkill: 'shield_barrier' },
        ]),
      },
      {
        hint: 'Wave 6/12: PCV2 + IBDV กองทัพ Naked Capsid',
        enemies: buildPack([
          { name: 'PCV2', kind: 'naked', hp: 360, speed: 46, reward: 15, color: '#38bdf8', count: 6, spacing: 0.75, laneIdx: 0 },
          { name: 'IBDV', kind: 'naked', hp: 350, speed: 48, reward: 15, color: '#22d3ee', count: 6, spacing: 0.75, laneIdx: 1 },
        ]),
      },
      {
        hint: 'Wave 7/12: FeLV + FIV + EIAV ทัพ Retrovirus',
        enemies: buildPack([
          { name: 'FeLV', kind: 'intracellular', hp: 410, speed: 45, reward: 16, color: '#e879f9', count: 5, spacing: 0.8, laneIdx: 0 },
          { name: 'EIAV', kind: 'intracellular', hp: 420, speed: 45, reward: 16, color: '#a855f7', count: 5, spacing: 0.8, laneIdx: 1 },
        ]),
      },
      {
        hint: 'Wave 8/12: H5N1-HPAI พายุไข้หวัดนกความเร็วสูงสุด!',
        enemies: buildPack([
          { name: 'H5N1-HPAI', kind: 'enveloped', hp: 360, speed: 68, reward: 15, color: '#f43f5e', count: 7, spacing: 0.65, laneIdx: 0 },
          { name: 'Rabies-Fury', kind: 'enveloped', hp: 360, speed: 68, reward: 15, color: '#fb7185', count: 7, spacing: 0.65, laneIdx: 1 },
        ]),
      },
      {
        hint: 'Wave 9/12: FMDV-Asia1 + CPV-2c เกราะหนา',
        enemies: buildPack([
          { name: 'FMDV-Asia1', kind: 'naked', hp: 450, speed: 50, reward: 16, color: '#f59e0b', count: 6, spacing: 0.75, laneIdx: 0 },
          { name: 'CPV-2c', kind: 'naked', hp: 460, speed: 48, reward: 16, color: '#38bdf8', count: 6, spacing: 0.75, laneIdx: 1 },
        ]),
      },
      {
        isBossWave: true,
        bossTier: 'mid',
        hint: 'BOSS RUSH WAVE 10/12: RABIES TITAN (พุ่งสปีด!) + ASFV WARLORD!',
        enemies: buildPack([
          { name: 'BOSS: RABIES TITAN', kind: 'enveloped', hp: 1600, speed: 42, reward: 90, color: '#f43f5e', count: 1, spacing: 0.8, laneIdx: 0, isBoss: true, bossSkill: 'dash_fury' },
          { name: 'BOSS: ASFV WARLORD', kind: 'intracellular', hp: 1900, speed: 30, reward: 95, color: '#ef4444', count: 1, spacing: 1.2, laneIdx: 1, isBoss: true, bossSkill: 'summon_adds' },
        ]),
      },
      {
        hint: 'Wave 11/12: คลื่นสุดท้ายก่อนมหาบอส — อัปเกรดป้อม Lv.4 ให้ครบทุกจุด!',
        enemies: buildPack([
          { name: 'SuHV-1', kind: 'intracellular', hp: 520, speed: 46, reward: 18, color: '#c084fc', count: 6, spacing: 0.75, laneIdx: 0 },
          { name: 'PCV2', kind: 'naked', hp: 520, speed: 48, reward: 18, color: '#38bdf8', count: 6, spacing: 0.75, laneIdx: 1 },
        ]),
      },
      {
        isBossWave: true,
        bossTier: 'final',
        hint: 'GRAND FINALE WAVE 12/12: มหาบอส PANDEMIC OMEGA (3,400 HP • ปล่อยลูกสมุน + เกราะ!) ป้องกันแกนกลางให้ได้!',
        enemies: buildPack([
          { name: 'SUB-BOSS: FIPV PRIME', kind: 'intracellular', hp: 1650, speed: 30, reward: 100, color: '#d946ef', count: 1, spacing: 1.0, laneIdx: 1, isBoss: true, bossSkill: 'shield_barrier' },
          { name: 'FINAL BOSS: PANDEMIC OMEGA', kind: 'intracellular', hp: 3400, speed: 26, reward: 220, color: '#f43f5e', count: 1, spacing: 1.5, laneIdx: 0, isBoss: true, isFinalBoss: true, bossSkill: 'summon_adds' },
        ]),
      },
    ],
  },
];

export const VIRAL_BESTIARY: BestiaryEntry[] = [
  { name: 'CDV', kind: 'enveloped', family: 'Paramyxoviridae', color: '#fb7185', weakness: '70% Alcohol (x2.5)', clinicalNote: 'โรคไข้หัดสุนัข มีเปลือกไขมัน ถูกทำลายง่ายด้วยแอลกอฮอล์' },
  { name: 'CPV-2', kind: 'naked', family: 'Parvoviridae', color: '#38bdf8', weakness: 'Bleach NaOCl / Virkon-S', clinicalNote: 'ลำไส้อักเสบติดต่อสุนัข ไร้เปลือก ทนแอลกอฮอล์ 70% และทนสิ่งแวดล้อมสูงมาก' },
  { name: 'PEDV', kind: 'enveloped', family: 'Coronaviridae', color: '#fbbf24', weakness: '70% Alcohol (x2.5)', clinicalNote: 'ท้องร่วงติดต่อในสุกร ทำลาย Enterocytes ที่ villi ลำไส้เล็ก' },
  { name: 'Rotavirus', kind: 'naked', family: 'Reoviridae', color: '#60a5fa', weakness: 'Bleach Mortar', clinicalNote: 'dsRNA ไร้เปลือก ทนกรดและแอลกอฮอล์ ก่อท้องร่วงในสัตว์อายุน้อย' },
  { name: 'BOSS: CAV-1', kind: 'naked', family: 'Adenoviridae', color: '#0ea5e9', weakness: 'Bleach + Sentinel', clinicalNote: 'ตับอักเสบติดต่อสุนัข (Blue Eye) ทน Alcohol และปล่อยคลื่นสตันป้อม', isBoss: true },
  { name: 'H5N1', kind: 'enveloped', family: 'Orthomyxoviridae', color: '#f43f5e', weakness: 'Alcohol + NETosis Trap', clinicalNote: 'ไข้หวัดนกความรุนแรงสูง วิ่งไวมาก ใช้ Barracks/NETosis ตรึงไว้!' },
  { name: 'FMDV', kind: 'naked', family: 'Picornaviridae', color: '#f59e0b', weakness: 'Bleach / Virkon-S', clinicalNote: 'โรคปากและเท้าเปื่อย ไร้เปลือก ระบาดเร็วทางละอองลอย' },
  { name: 'BOSS: PRRSV', kind: 'intracellular', family: 'Arteriviridae', color: '#38bdf8', weakness: 'Immune Spire / CD8+', clinicalNote: 'โจมตี Alveolar Macrophage โดยตรง สร้างเกราะป้องกันตัวเอง', isBoss: true },
  { name: 'FINAL BOSS: FIPV', kind: 'intracellular', family: 'Coronaviridae', color: '#d946ef', weakness: 'CD8+ Executioner (x2.8)', clinicalNote: 'เยื่อบุช่องท้องอักเสบในแมว ซ่อนและเพิ่มจำนวนใน Macrophage', isBoss: true },
  { name: 'FINAL BOSS: ASFV', kind: 'intracellular', family: 'Asfarviridae', color: '#ef4444', weakness: 'CD8+ Exec + Interferon', clinicalNote: 'อหิวาต์แอฟริกาในสุกร อึดมากและเรียกลูกสมุนออกมาระหว่างเดิน', isBoss: true },
  { name: 'Rabies', kind: 'enveloped', family: 'Rhabdoviridae', color: '#f43f5e', weakness: 'Alcohol + Barracks', clinicalNote: 'ทรงกระสุนปืน วิ่งเข้าสู่ระบบประสาท CNS เร็วมาก' },
  { name: 'FeLV', kind: 'intracellular', family: 'Retroviridae', color: '#e879f9', weakness: 'Immune Spire / CD8+', clinicalNote: 'ลูคีเมียแมว แทรก provirus ในจีโนมเซลล์ กดภูมิคุ้มกัน' },
];
