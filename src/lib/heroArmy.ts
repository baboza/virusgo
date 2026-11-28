import { HeroEquipment, HeroUnitStack, HeroArmyData, VirusFactionId, UnitRole } from '@/types';

export interface EquipmentItem {
  id: string;
  name: string;
  slot: 'head' | 'weapon' | 'armor' | 'scroll';
  icon: string;
  bonusText: string;
  hpPercent?: number;
  atkPercent?: number;
  retaliationReduction?: number; // e.g. 0.25 (takes 25% less damage when enemy retaliates)
  timerBonusSec?: number; // e.g. +2s for question answering
  costExp: number;
  requiredExp?: number; // EXP Milestone to unlock in HoMM Blacksmith / Vault
}

export const BIO_ARTIFACTS: Record<string, EquipmentItem> = {
  capsomer_crown: {
    id: 'capsomer_crown',
    name: 'Capsomer Crown',
    slot: 'head',
    icon: '👑',
    bonusText: '+20% HP ให้กองทัพทั้งหมด',
    hpPercent: 0.20,
    costExp: 200,
    requiredExp: 1000,
  },
  glycoprotein_spike: {
    id: 'glycoprotein_spike',
    name: 'Glycoprotein Spike',
    slot: 'weapon',
    icon: '🗡️',
    bonusText: '+20% ATK ดาเมจโจมตีให้กองทัพ',
    atkPercent: 0.20,
    costExp: 200,
    requiredExp: 1500,
  },
  lipid_envelope: {
    id: 'lipid_envelope',
    name: 'Lipid Envelope',
    slot: 'armor',
    icon: '🛡️',
    bonusText: 'ลดความเสียหายจากการถูกสวนกลับ (Retaliation) ลง 30%',
    retaliationReduction: 0.30,
    costExp: 250,
    requiredExp: 2000,
  },
  polymerase_scroll: {
    id: 'polymerase_scroll',
    name: 'Polymerase Scroll',
    slot: 'scroll',
    icon: '📜',
    bonusText: '+2 วินาที สำหรับเวลาตอบคำถามทุกข้อ (ขยายเพดานสู่ 20s)',
    timerBonusSec: 2,
    costExp: 150,
    requiredExp: 2500,
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// 1. UNIT ROLES & TACTICAL PASSIVES (HoMM × Veterinary Virology)
// ─────────────────────────────────────────────────────────────────────────────
export interface UnitRoleMeta {
  role: UnitRole;
  icon: string;
  label: string;
  shortLabel: string;
  badgeClass: string;
  passiveDesc: string;
}

export const UNIT_ROLE_META: Record<UnitRole, UnitRoleMeta> = {
  tank: {
    role: 'tank',
    icon: '🛡️',
    label: 'Naked Capsid Tank',
    shortLabel: 'Tank (-25% DMG)',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
    passiveDesc: 'แคปซิดเปลือยทนทานสูง: ลดความเสียหายที่ได้รับลง 25% ทุกการโจมตี',
  },
  ranged: {
    role: 'ranged',
    icon: '🏹',
    label: 'Aerosol Shooter',
    shortLabel: 'Ranged (ไม่โดนสวน)',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    passiveDesc: 'แพร่กระจายทางอากาศระยะไกล: โจมตีโดยไม่โดนสวนกลับ (0% Retaliation)',
  },
  assassin: {
    role: 'assassin',
    icon: '⚡',
    label: 'Neurotropic Assassin',
    shortLabel: 'Pierce (+15% ATK)',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/40',
    passiveDesc: 'จู่โจมระบบประสาทและแฝงตัว: เจาะเกราะ +15% ATK และลดสวนกลับ 50%',
  },
  budding: {
    role: 'budding',
    icon: '🧬',
    label: 'Budding Replicator',
    shortLabel: 'Budding (เพิ่มพล)',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    passiveDesc: 'แตกหน่อจากเซลล์โฮสต์: หลังโจมตีสำเร็จ เพาะพันธุ์เพิ่มจำนวนยูนิตคืนเข้ากองทัพ',
  },
  siege: {
    role: 'siege',
    icon: '🏰',
    label: 'Siege Juggernaut',
    shortLabel: 'Siege (+40% ป้อม)',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
    passiveDesc: 'ทำลายป้อมปราการ: โจมตี Outpost, Boss และ Garrison แรงขึ้น +40%',
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// 2. FOUR VIRUS PET FACTIONS (HoMM Castles)
// ─────────────────────────────────────────────────────────────────────────────
export interface VirusFactionMeta {
  id: VirusFactionId;
  nameTh: string;
  nameEn: string;
  emoji: string;
  accentHex: string;
  badgeClass: string;
  tagline: string;
  specialty: string;
}

export const VIRUS_FACTIONS: Record<VirusFactionId, VirusFactionMeta> = {
  naked_fortress: {
    id: 'naked_fortress',
    nameTh: 'ปราการไร้เปลือก',
    nameEn: 'Naked Fortress',
    emoji: '🛡️',
    accentHex: '#06b6d4',
    badgeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    tagline: 'ทนทานน้ำยาฆ่าเชื้อ • แนวหน้าเหล็กไหล',
    specialty: 'โดดเด่นด้าน Naked Capsid Tank ลดดาเมจและแนวรบตั้งรับสุดแกร่ง',
  },
  airborne_swarm: {
    id: 'airborne_swarm',
    nameTh: 'ฝูงละอองลอย',
    nameEn: 'Airborne Swarm',
    emoji: '🏹',
    accentHex: '#f59e0b',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    tagline: 'ยิงระยะไกล Aerosol • แตกหน่อรวดเร็ว',
    specialty: 'เน้นยูนิต Ranged Shooter ยิงฟรีไม่โดนสวนกลับ และ Budding เติมพล',
  },
  shadow_latency: {
    id: 'shadow_latency',
    nameTh: 'เงาแฝงประสาท',
    nameEn: 'Shadow Latency',
    emoji: '⚡',
    accentHex: '#a855f7',
    badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    tagline: 'แฝงตัวในปมประสาท • ปิดฉากรุนแรง',
    specialty: 'เน้นความเร็วสูง เจาะเกราะ +15% ATK และหลบการสวนกลับ',
  },
  hemorrhagic_titan: {
    id: 'hemorrhagic_titan',
    nameTh: 'จอมทำลายล้าง',
    nameEn: 'Hemorrhagic Titan',
    emoji: '🏰',
    accentHex: '#f43f5e',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    tagline: 'บดขยี้ป้อมปราการ • พลังทำลายสูงสุด',
    specialty: 'เชี่ยวชาญ Siegebreaker ตีป้อม/Outpost/Boss แรงขึ้น +40%',
  },
};

export function resolveVirusFaction(family?: string | null): VirusFactionId {
  const f = (family || '').toLowerCase();
  if (
    f.includes('ortho') ||
    f.includes('influenza') ||
    f.includes('paramyxo') ||
    f.includes('ndv') ||
    f.includes('cdv') ||
    f.includes('corona') ||
    f.includes('ped') ||
    f.includes('fip')
  ) {
    return 'airborne_swarm';
  }
  if (
    f.includes('herpes') ||
    f.includes('rabies') ||
    f.includes('rhabdo') ||
    f.includes('retro') ||
    f.includes('felv') ||
    f.includes('fiv') ||
    f.includes('borna') ||
    f.includes('prion')
  ) {
    return 'shadow_latency';
  }
  if (
    f.includes('asfar') ||
    f.includes('asf') ||
    f.includes('flavi') ||
    f.includes('bvd') ||
    f.includes('csf') ||
    f.includes('arteri') ||
    f.includes('prrs') ||
    f.includes('pox') ||
    f.includes('bunya') ||
    f.includes('toga')
  ) {
    return 'hemorrhagic_titan';
  }
  return 'naked_fortress';
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. UNIT TEMPLATES (4 FACTIONS × 4 TIERS = 16 UNIQUE UNITS)
// ─────────────────────────────────────────────────────────────────────────────
export interface VirusUnitTemplate {
  virusId: string;
  virusName: string;
  family: string;
  faction: VirusFactionId;
  role: UnitRole;
  tier: 1 | 2 | 3 | 4; // 1 (Swarm), 2 (Core), 3 (Elite), 4 (Signature Champion)
  speed: number;
  baseHp: number;
  baseAtk: number;
  starterCount: number;
  growthPerHour: number; // Passive Citadel Dwelling growth per hour
  maxDwellingCap: number; // Max unrecruited units stored in Citadel
  biomassCostPerUnit: number; // Biomass cost per 1 unit recruited
  requiredBioreactorLevel: number; // 1..4
  replicateCostExp: number; // Legacy EXP fallback
  replicateBatch: number;
  description: string;
}

export const FACTION_UNIT_ROSTER: Record<VirusFactionId, VirusUnitTemplate[]> = {
  naked_fortress: [
    {
      virusId: 'cpv',
      virusName: 'Parvo Capsid Swarm',
      family: 'parvo',
      faction: 'naked_fortress',
      role: 'tank',
      tier: 1,
      speed: 5,
      baseHp: 20,
      baseAtk: 4,
      starterCount: 55,
      growthPerHour: 10,
      maxDwellingCap: 120,
      biomassCostPerUnit: 3,
      requiredBioreactorLevel: 1,
      replicateCostExp: 30,
      replicateBatch: 15,
      description: 'Naked icosahedral capsid ทนทานสูงต่อสิ่งแวดล้อม รับดาเมจลดลง 25%',
    },
    {
      virusId: 'rota_shield',
      virusName: 'Double-Shelled Rotavirus',
      family: 'reo',
      faction: 'naked_fortress',
      role: 'tank',
      tier: 2,
      speed: 6,
      baseHp: 52,
      baseAtk: 11,
      starterCount: 18,
      growthPerHour: 4,
      maxDwellingCap: 50,
      biomassCostPerUnit: 8,
      requiredBioreactorLevel: 1,
      replicateCostExp: 60,
      replicateBatch: 8,
      description: 'เกราะแคปซิดสองชั้น (Double-shelled) แนวหน้าสุดแกร่งของปราการไร้เปลือก',
    },
    {
      virusId: 'fmdv_charger',
      virusName: 'FMDV Aerosol Charger',
      family: 'picorna',
      faction: 'naked_fortress',
      role: 'ranged',
      tier: 3,
      speed: 9,
      baseHp: 95,
      baseAtk: 34,
      starterCount: 5,
      growthPerHour: 1.5,
      maxDwellingCap: 20,
      biomassCostPerUnit: 22,
      requiredBioreactorLevel: 2,
      replicateCostExp: 110,
      replicateBatch: 3,
      description: 'ไวรัสปากและเท้าเปื่อย แพร่ทางลมได้ไกล โจมตีระยะไกลไม่โดนสวนกลับ',
    },
    {
      virusId: 'ibdv_juggernaut',
      virusName: 'IBDV Gumboro Juggernaut',
      family: 'birna',
      faction: 'naked_fortress',
      role: 'siege',
      tier: 4,
      speed: 7,
      baseHp: 220,
      baseAtk: 72,
      starterCount: 1,
      growthPerHour: 0.4,
      maxDwellingCap: 6,
      biomassCostPerUnit: 55,
      requiredBioreactorLevel: 4,
      replicateCostExp: 180,
      replicateBatch: 1,
      description: 'แชมเปียนไร้เปลือกทำลายต่อมเบอร์ซา ทนความร้อนสูง ตีป้อมปราการแรง +40%',
    },
  ],

  airborne_swarm: [
    {
      virusId: 'fip',
      virusName: 'Corona Spike Drone',
      family: 'corona',
      faction: 'airborne_swarm',
      role: 'budding',
      tier: 1,
      speed: 6,
      baseHp: 18,
      baseAtk: 5,
      starterCount: 50,
      growthPerHour: 10,
      maxDwellingCap: 120,
      biomassCostPerUnit: 3,
      requiredBioreactorLevel: 1,
      replicateCostExp: 30,
      replicateBatch: 15,
      description: 'Enveloped virus แตกหน่อเพิ่มจำนวนยูนิตคืนเข้ากองทัพหลังโจมตีสำเร็จ',
    },
    {
      virusId: 'ndv_striker',
      virusName: 'Newcastle Aerosol Striker',
      family: 'paramyxo',
      faction: 'airborne_swarm',
      role: 'ranged',
      tier: 2,
      speed: 8,
      baseHp: 44,
      baseAtk: 14,
      starterCount: 18,
      growthPerHour: 4,
      maxDwellingCap: 50,
      biomassCostPerUnit: 8,
      requiredBioreactorLevel: 1,
      replicateCostExp: 60,
      replicateBatch: 8,
      description: 'Paramyxovirus แพร่กระจายเร็ว โจมตีระยะไกลไม่โดนสวนกลับ',
    },
    {
      virusId: 'hpai_archer',
      virusName: 'HPAI H5N1 Stormwing',
      family: 'orthomyxo',
      faction: 'airborne_swarm',
      role: 'ranged',
      tier: 3,
      speed: 10,
      baseHp: 90,
      baseAtk: 38,
      starterCount: 5,
      growthPerHour: 1.5,
      maxDwellingCap: 20,
      biomassCostPerUnit: 22,
      requiredBioreactorLevel: 2,
      replicateCostExp: 120,
      replicateBatch: 3,
      description: 'ไข้หวัดนกสายพันธุ์รุนแรง Antigenic Shift โจมตีระยะไกลรุนแรงไร้สวนกลับ',
    },
    {
      virusId: 'cdv_sovereign',
      virusName: 'Distemper Pandemic Sovereign',
      family: 'paramyxo',
      faction: 'airborne_swarm',
      role: 'budding',
      tier: 4,
      speed: 9,
      baseHp: 195,
      baseAtk: 78,
      starterCount: 1,
      growthPerHour: 0.4,
      maxDwellingCap: 6,
      biomassCostPerUnit: 55,
      requiredBioreactorLevel: 4,
      replicateCostExp: 180,
      replicateBatch: 1,
      description: 'แชมเปียนฝูงละอองลอย โจมตีรุนแรงพร้อมแตกหน่อขยายกองทัพต่อเนื่อง',
    },
  ],

  shadow_latency: [
    {
      virusId: 'retro_infiltrator',
      virusName: 'Retrovirus Infiltrator',
      family: 'retro',
      faction: 'shadow_latency',
      role: 'budding',
      tier: 1,
      speed: 7,
      baseHp: 17,
      baseAtk: 5,
      starterCount: 50,
      growthPerHour: 10,
      maxDwellingCap: 120,
      biomassCostPerUnit: 3,
      requiredBioreactorLevel: 1,
      replicateCostExp: 30,
      replicateBatch: 15,
      description: 'แทรกจีโนมเข้าสู่โครโมโซมโฮสต์ แตกหน่อเพิ่มกำลังพลคืนหลังการโจมตี',
    },
    {
      virusId: 'herpes_phantom',
      virusName: 'Herpes Latent Phantom',
      family: 'herpes',
      faction: 'shadow_latency',
      role: 'assassin',
      tier: 2,
      speed: 9,
      baseHp: 46,
      baseAtk: 15,
      starterCount: 18,
      growthPerHour: 4,
      maxDwellingCap: 50,
      biomassCostPerUnit: 8,
      requiredBioreactorLevel: 1,
      replicateCostExp: 60,
      replicateBatch: 8,
      description: 'แฝงตัวในปมประสาท (Latency) เจาะเกราะ +15% ATK และลดสวนกลับ 50%',
    },
    {
      virusId: 'rabies',
      virusName: 'Rabies Bullet Assassin',
      family: 'rabies',
      faction: 'shadow_latency',
      role: 'assassin',
      tier: 3,
      speed: 11,
      baseHp: 105,
      baseAtk: 40,
      starterCount: 4,
      growthPerHour: 1.5,
      maxDwellingCap: 20,
      biomassCostPerUnit: 24,
      requiredBioreactorLevel: 2,
      replicateCostExp: 120,
      replicateBatch: 3,
      description: 'Rhabdovirus ทรงกระสุนปืน เคลื่อนที่ตามเส้นประสาท เจาะเกราะรุนแรง',
    },
    {
      virusId: 'neuro_reaper',
      virusName: 'Aujeszky Neuro-Reaper',
      family: 'herpes',
      faction: 'shadow_latency',
      role: 'assassin',
      tier: 4,
      speed: 12,
      baseHp: 190,
      baseAtk: 85,
      starterCount: 1,
      growthPerHour: 0.4,
      maxDwellingCap: 6,
      biomassCostPerUnit: 58,
      requiredBioreactorLevel: 4,
      replicateCostExp: 180,
      replicateBatch: 1,
      description: 'แชมเปียนเงาแฝงประสาท ความเร็วสูงสุด เจาะเกราะสังหารศัตรูในพริบตา',
    },
  ],

  hemorrhagic_titan: [
    {
      virusId: 'bvd_raider',
      virusName: 'BVDV Flavi Raider',
      family: 'flavi',
      faction: 'hemorrhagic_titan',
      role: 'budding',
      tier: 1,
      speed: 6,
      baseHp: 19,
      baseAtk: 5,
      starterCount: 52,
      growthPerHour: 10,
      maxDwellingCap: 120,
      biomassCostPerUnit: 3,
      requiredBioreactorLevel: 1,
      replicateCostExp: 30,
      replicateBatch: 15,
      description: 'Flaviviridae กดภูมิคุ้มกันโฮสต์และแตกหน่อเพิ่มกำลังพลหลังจู่โจม',
    },
    {
      virusId: 'prrs_bruiser',
      virusName: 'PRRSV Macrophage Bruiser',
      family: 'arterivirus',
      faction: 'hemorrhagic_titan',
      role: 'tank',
      tier: 2,
      speed: 7,
      baseHp: 54,
      baseAtk: 13,
      starterCount: 18,
      growthPerHour: 4,
      maxDwellingCap: 50,
      biomassCostPerUnit: 8,
      requiredBioreactorLevel: 1,
      replicateCostExp: 60,
      replicateBatch: 8,
      description: 'ทำลายปอดและ Macrophage รับความเสียหายลดลง 25% ยืนชนแนวหน้าได้ดี',
    },
    {
      virusId: 'csf_ravager',
      virusName: 'CSFV Hemorrhagic Ravager',
      family: 'flavi',
      faction: 'hemorrhagic_titan',
      role: 'siege',
      tier: 3,
      speed: 8,
      baseHp: 112,
      baseAtk: 37,
      starterCount: 4,
      growthPerHour: 1.5,
      maxDwellingCap: 20,
      biomassCostPerUnit: 24,
      requiredBioreactorLevel: 2,
      replicateCostExp: 120,
      replicateBatch: 3,
      description: 'อหิวาต์สุกรก่อเลือดออกรุนแรง ตีป้อม Outpost และ Garrison แรง +40%',
    },
    {
      virusId: 'asfv_behemoth',
      virusName: 'ASFV Giant Behemoth',
      family: 'asfar',
      faction: 'hemorrhagic_titan',
      role: 'siege',
      tier: 4,
      speed: 7,
      baseHp: 240,
      baseAtk: 78,
      starterCount: 1,
      growthPerHour: 0.4,
      maxDwellingCap: 6,
      biomassCostPerUnit: 60,
      requiredBioreactorLevel: 4,
      replicateCostExp: 180,
      replicateBatch: 1,
      description: 'แชมเปียน dsDNA ขนาดยักษ์ ทนทานสุดขีดและบดขยี้ป้อมปราการแรง +40%',
    },
  ],
};

// Flat lookup by virusId AND legacy keys ('parvo', 'corona', 'rabies') for backward compatibility
export const VIRUS_UNIT_TEMPLATES: Record<string, VirusUnitTemplate> = (() => {
  const map: Record<string, VirusUnitTemplate> = {};
  (Object.values(FACTION_UNIT_ROSTER) as VirusUnitTemplate[][]).forEach(list => {
    list.forEach(tpl => {
      map[tpl.virusId] = tpl;
    });
  });
  // Legacy aliases
  map.parvo = map.cpv;
  map.corona = map.fip;
  return map;
})();

export function getUnitTemplate(virusIdOrKey?: string): VirusUnitTemplate | undefined {
  if (!virusIdOrKey) return undefined;
  return VIRUS_UNIT_TEMPLATES[virusIdOrKey];
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. BIOREACTOR UPGRADE CONFIG (HoMM Castle Levels 1..4)
// ─────────────────────────────────────────────────────────────────────────────
export interface BioreactorLevelConfig {
  level: number;
  nameTh: string;
  upgradeCostBiomass: number;
  unlocksTier: number;
  growthBonusPercent: number;
  biomassBonusPerHour: number;
}

export const BIOREACTOR_LEVELS: Record<number, BioreactorLevelConfig> = {
  1: {
    level: 1,
    nameTh: 'ห้องเพาะเลี้ยงพื้นฐาน (Lv.1)',
    upgradeCostBiomass: 0,
    unlocksTier: 2,
    growthBonusPercent: 0,
    biomassBonusPerHour: 0,
  },
  2: {
    level: 2,
    nameTh: 'หอเพาะเชื้อชีวภาพ (Lv.2)',
    upgradeCostBiomass: 180,
    unlocksTier: 3,
    growthBonusPercent: 20,
    biomassBonusPerHour: 15,
  },
  3: {
    level: 3,
    nameTh: 'ป้อมปฏิกรณ์ไวรัส (Lv.3)',
    upgradeCostBiomass: 360,
    unlocksTier: 3,
    growthBonusPercent: 45,
    biomassBonusPerHour: 35,
  },
  4: {
    level: 4,
    nameTh: 'มหาวิหารแคปซิด (Lv.4 • ปลดล็อก Tier 4)',
    upgradeCostBiomass: 650,
    unlocksTier: 4,
    growthBonusPercent: 75,
    biomassBonusPerHour: 60,
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// 5. DEFAULT ARMY & ANTI-SOFTLOCK / LAZY CITADEL GROWTH ENGINE (0 EXTRA WRITES)
// ─────────────────────────────────────────────────────────────────────────────
export function getDefaultHeroArmy(preferredFamily?: string): HeroArmyData {
  const faction = resolveVirusFaction(preferredFamily);
  const roster = FACTION_UNIT_ROSTER[faction];
  const nowIso = new Date().toISOString();

  const stacks: HeroUnitStack[] = roster.map((tpl, idx) => ({
    id: `stack_${idx + 1}`,
    virusId: tpl.virusId,
    virusName: tpl.virusName,
    family: tpl.family,
    faction,
    role: tpl.role,
    traitLabel: UNIT_ROLE_META[tpl.role].shortLabel,
    speed: tpl.speed,
    tier: tpl.tier,
    count: tpl.starterCount,
    baseHp: tpl.baseHp,
    baseAtk: tpl.baseAtk,
  }));

  const dwellingPool: Record<string, number> = {};
  roster.forEach(tpl => {
    dwellingPool[tpl.virusId] = tpl.tier === 1 ? 25 : tpl.tier === 2 ? 10 : tpl.tier === 3 ? 3 : 1;
  });

  return {
    faction,
    equipment: {
      head: 'capsomer_crown',
      weapon: 'glycoprotein_spike',
    },
    stacks,
    biomass: 250,
    bioreactorLevel: 2,
    dwellingPool,
    lastBiomassClaim: nowIso,
    lastReplicated: nowIso,
    lastPassiveRegen: nowIso,
  };
}

/**
 * Ensures user army is always viable for combat (anti-softlock) AND automatically
 * migrates legacy 3-stack armies into the user's 4-Tier Virus Pet Faction army
 * while preserving existing troop strength.
 */
export function ensureViableArmy(
  userArmy?: HeroArmyData | null,
  preferredFamily?: string
): { army: HeroArmyData; wasModified: boolean; rescueGranted: boolean; regenCount: number } {
  let wasModified = false;
  let rescueGranted = false;
  let totalRegened = 0;

  const targetFaction = userArmy?.faction || resolveVirusFaction(preferredFamily);
  const roster = FACTION_UNIT_ROSTER[targetFaction];
  const nowIso = new Date().toISOString();

  if (!userArmy || !userArmy.stacks || userArmy.stacks.length === 0) {
    return {
      army: getDefaultHeroArmy(preferredFamily),
      wasModified: true,
      rescueGranted: false,
      regenCount: 0,
    };
  }

  // Build / migrate stacks to match the 4-tier faction roster
  const existingByTier = new Map<number, HeroUnitStack>();
  userArmy.stacks.forEach(s => {
    const t = s.tier || 1;
    if (!existingByTier.has(t)) existingByTier.set(t, s);
  });

  const updatedStacks: HeroUnitStack[] = roster.map((tpl, idx) => {
    const exactMatch = userArmy.stacks?.find(s => s.virusId === tpl.virusId);
    const tierMatch = existingByTier.get(tpl.tier);
    const prevCount = exactMatch
      ? exactMatch.count
      : tierMatch
        ? tierMatch.count
        : tpl.starterCount;

    if (!exactMatch || !exactMatch.role || exactMatch.faction !== targetFaction) {
      wasModified = true;
    }

    return {
      id: `stack_${idx + 1}`,
      virusId: tpl.virusId,
      virusName: tpl.virusName,
      family: tpl.family,
      faction: targetFaction,
      role: tpl.role,
      traitLabel: UNIT_ROLE_META[tpl.role].shortLabel,
      speed: tpl.speed,
      tier: tpl.tier,
      count: Math.max(0, Number(prevCount) || 0),
      baseHp: tpl.baseHp,
      baseAtk: tpl.baseAtk,
    };
  });

  const totalLiving = updatedStacks.reduce((sum, s) => sum + (s.count || 0), 0);

  // 1. Anti-Softlock: Emergency Bio-Rescue Platoon if wiped out
  if (totalLiving <= 0) {
    updatedStacks.forEach((s, i) => {
      const tpl = roster[i];
      if (tpl.tier === 1) s.count = Math.max(s.count, 30);
      else if (tpl.tier === 2) s.count = Math.max(s.count, 10);
      else if (tpl.tier === 3) s.count = Math.max(s.count, 2);
      else if (tpl.tier === 4) s.count = Math.max(s.count, 1);
    });
    wasModified = true;
    rescueGranted = true;
  } else {
    // 2. Passive Regeneration (every 30 mins up to starter caps)
    const now = Date.now();
    const lastTimeStr = userArmy.lastPassiveRegen || userArmy.lastReplicated;
    const lastTime = lastTimeStr ? new Date(lastTimeStr).getTime() : now;
    const diffMinutes = Math.floor((now - lastTime) / (60 * 1000));

    if (diffMinutes >= 30) {
      const cycles = Math.min(6, Math.floor(diffMinutes / 30));
      if (cycles > 0) {
        updatedStacks.forEach((s, i) => {
          const tpl = roster[i];
          const cap = tpl.starterCount;
          if (s.count < cap) {
            const perCycle = tpl.tier === 1 ? 10 : tpl.tier === 2 ? 3 : 1;
            const added = Math.min(cap - s.count, cycles * perCycle);
            if (added > 0) {
              s.count += added;
              totalRegened += added;
              wasModified = true;
            }
          }
        });
      }
    }
  }

  // Ensure Biomass & Dwelling Pool exist for legacy users
  const biomass = typeof userArmy.biomass === 'number' ? userArmy.biomass : 250;
  const bioreactorLevel = Math.min(4, Math.max(1, Number(userArmy.bioreactorLevel) || 2));
  const dwellingPool: Record<string, number> = { ...(userArmy.dwellingPool || {}) };
  roster.forEach(tpl => {
    if (typeof dwellingPool[tpl.virusId] !== 'number') {
      dwellingPool[tpl.virusId] = tpl.tier === 1 ? 25 : tpl.tier === 2 ? 10 : tpl.tier === 3 ? 3 : 1;
      wasModified = true;
    }
  });

  const resultArmy: HeroArmyData = {
    ...userArmy,
    faction: targetFaction,
    stacks: updatedStacks,
    biomass,
    bioreactorLevel,
    dwellingPool,
    lastBiomassClaim: userArmy.lastBiomassClaim || nowIso,
    lastPassiveRegen: wasModified ? nowIso : userArmy.lastPassiveRegen,
  };

  return {
    army: resultArmy,
    wasModified,
    rescueGranted,
    regenCount: totalRegened,
  };
}

/**
 * Lazy Timestamp Calculator for Citadel Passive Biomass & Dwelling Unit Growth.
 * Runs 100% client-side (0 Firestore writes until user clicks Claim/Recruit).
 */
export interface PendingCitadelHarvest {
  elapsedHours: number;
  biomassPerHour: number;
  pendingBiomass: number;
  pendingUnits: Record<string, number>;
  totalPendingUnits: number;
}

export function computePendingCitadelHarvest(
  army: HeroArmyData,
  myTilesCount: number,
  myOutpostsCount: number,
  guildCitadelLevel: number = 0
): PendingCitadelHarvest {
  const faction = army.faction || 'naked_fortress';
  const roster = FACTION_UNIT_ROSTER[faction];
  const bioLv = Math.min(4, Math.max(1, army.bioreactorLevel || 1));
  const bioCfg = BIOREACTOR_LEVELS[bioLv] || BIOREACTOR_LEVELS[1];
  const weekEvent = getCurrentHoMMWeekEvent();
  const guildAura = getGuildAuraBuffs(guildCitadelLevel);

  const rawBiomassPerHour =
    25 +
    bioCfg.biomassBonusPerHour +
    Math.min(120, myTilesCount * 4) +
    Math.min(150, myOutpostsCount * 15);
  const biomassPerHour = Math.round(
    rawBiomassPerHour *
      (1 + ((weekEvent.biomassBonusPercent || 0) + guildAura.biomassGrowthBonusPercent) / 100)
  );

  const lastStr = army.lastBiomassClaim || army.lastPassiveRegen || army.lastReplicated;
  const lastMs = lastStr ? new Date(lastStr).getTime() : Date.now();
  const rawHours = Math.max(0, (Date.now() - lastMs) / (1000 * 60 * 60));
  const elapsedHours = Math.min(24, rawHours); // Cap accumulation at 24 hours

  const pendingBiomass = Math.floor(elapsedHours * biomassPerHour);
  const weekGrowthBonus =
    (weekEvent.globalGrowthBonusPercent || 0) +
    (weekEvent.boostedFaction === faction ? (weekEvent.factionGrowthBonusPercent || 0) : 0);
  const growthMult =
    1 +
    (bioCfg.growthBonusPercent + weekGrowthBonus) / 100 +
    Math.min(0.8, myOutpostsCount * 0.15);

  const pendingUnits: Record<string, number> = {};
  let totalPendingUnits = 0;

  roster.forEach(tpl => {
    if (bioLv < tpl.requiredBioreactorLevel) {
      pendingUnits[tpl.virusId] = 0;
      return;
    }
    const existing = army.dwellingPool?.[tpl.virusId] || 0;
    const produced = Math.floor(elapsedHours * tpl.growthPerHour * growthMult);
    const cappedAdd = Math.max(0, Math.min(tpl.maxDwellingCap - existing, produced));
    pendingUnits[tpl.virusId] = cappedAdd;
    totalPendingUnits += cappedAdd;
  });

  return {
    elapsedHours,
    biomassPerHour,
    pendingBiomass,
    pendingUnits,
    totalPendingUnits,
  };
}

/**
 * Calculates total army combat power score for HUD display
 */
export function calculateArmyPower(stacks?: HeroUnitStack[]): number {
  if (!stacks || stacks.length === 0) return 0;
  return stacks.reduce((sum, s) => {
    const roleBonus = s.role === 'siege' || s.role === 'ranged' || s.role === 'assassin' ? 1.15 : 1.05;
    return sum + Math.round((s.count || 0) * ((s.baseHp * 0.4) + (s.baseAtk * 2.2)) * roleBonus);
  }, 0);
}

/**
 * Generates an appropriate defender army for empty sectors, outposts, or boss tiles
 */
export function generateWildDefenderArmy(tileType: string, isVault = false): HeroUnitStack[] {
  if (tileType === 'boss' || isVault) {
    return [
      {
        id: 'wild_1',
        virusId: 'cpv',
        virusName: 'Guardian Parvo Swarm',
        family: 'parvo',
        role: 'tank',
        traitLabel: UNIT_ROLE_META.tank.shortLabel,
        speed: 5,
        tier: 1,
        count: 140,
        baseHp: 20,
        baseAtk: 5,
      },
      {
        id: 'wild_2',
        virusId: 'hpai_archer',
        virusName: 'Citadel HPAI Wing',
        family: 'orthomyxo',
        role: 'ranged',
        traitLabel: UNIT_ROLE_META.ranged.shortLabel,
        speed: 9,
        tier: 2,
        count: 45,
        baseHp: 50,
        baseAtk: 14,
      },
      {
        id: 'wild_3',
        virusId: 'asfv_behemoth',
        virusName: 'Titan ASFV Capsid',
        family: 'asfar',
        role: 'siege',
        traitLabel: UNIT_ROLE_META.siege.shortLabel,
        speed: 7,
        tier: 3,
        count: 12,
        baseHp: 125,
        baseAtk: 40,
      },
    ];
  }

  if (tileType === 'outpost') {
    return [
      {
        id: 'wild_1',
        virusId: 'cpv',
        virusName: 'Lab Parvo Culture',
        family: 'parvo',
        role: 'tank',
        traitLabel: UNIT_ROLE_META.tank.shortLabel,
        speed: 5,
        tier: 1,
        count: 75,
        baseHp: 18,
        baseAtk: 4,
      },
      {
        id: 'wild_2',
        virusId: 'fip',
        virusName: 'Bio-Reactor Corona',
        family: 'corona',
        role: 'budding',
        traitLabel: UNIT_ROLE_META.budding.shortLabel,
        speed: 6,
        tier: 2,
        count: 25,
        baseHp: 45,
        baseAtk: 12,
      },
      {
        id: 'wild_3',
        virusId: 'rabies',
        virusName: 'Sentinel Rabies',
        family: 'rabies',
        role: 'assassin',
        traitLabel: UNIT_ROLE_META.assassin.shortLabel,
        speed: 10,
        tier: 3,
        count: 5,
        baseHp: 110,
        baseAtk: 35,
      },
    ];
  }

  // Neutral empty territory (Wild cell colony)
  return [
    {
      id: 'wild_1',
      virusId: 'cpv',
      virusName: 'Wild Parvo Virions',
      family: 'parvo',
      role: 'tank',
      traitLabel: UNIT_ROLE_META.tank.shortLabel,
      speed: 5,
      tier: 1,
      count: 25,
      baseHp: 15,
      baseAtk: 3,
    },
    {
      id: 'wild_2',
      virusId: 'fip',
      virusName: 'Wild Corona Cluster',
      family: 'corona',
      role: 'budding',
      traitLabel: UNIT_ROLE_META.budding.shortLabel,
      speed: 6,
      tier: 2,
      count: 8,
      baseHp: 40,
      baseAtk: 9,
    },
  ];
}

/**
 * Calculates total effective attack damage dealt by a stack,
 * factoring in HoMM Unit Roles (Assassin +15% Pierce, Siege +40% vs Fortifications).
 */
export function calculateAttackDamage(
  attackerStack: HeroUnitStack,
  heroStr = 1,
  isCrit = false,
  equipment?: HeroEquipment,
  options?: {
    isSiegeTarget?: boolean;
    defenderStack?: HeroUnitStack;
    moraleBonusPercent?: number;
    guildAtkBonusPercent?: number;
  }
): number {
  let atkMult = 1 + heroStr * 0.05;

  if (equipment?.weapon && BIO_ARTIFACTS[equipment.weapon]?.atkPercent) {
    atkMult += BIO_ARTIFACTS[equipment.weapon].atkPercent || 0.20;
  }

  // Role Passive Bonuses
  if (attackerStack.role === 'assassin') {
    atkMult += 0.15; // +15% Neurotropic Armor-Piercing
  }
  if (attackerStack.role === 'siege' && options?.isSiegeTarget) {
    atkMult += 0.40; // +40% Siegebreaker vs Outpost / Boss / Garrison
  }

  // Faction Counter-Wheel Advantage (+20% ATK)
  if (options?.defenderStack) {
    const atkFaction = attackerStack.faction || resolveVirusFaction(attackerStack.family);
    const defFaction = options.defenderStack.faction || resolveVirusFaction(options.defenderStack.family);
    if (hasFactionAdvantage(atkFaction, defFaction)) {
      atkMult += 0.20;
    }
  }

  // High Morale Bonus (+20% ATK)
  if (options?.moraleBonusPercent) {
    atkMult += options.moraleBonusPercent / 100;
  }

  // Guild Citadel Aura ATK Bonus (+10% at Lv.3, +15% at Lv.4+)
  if (options?.guildAtkBonusPercent) {
    atkMult += options.guildAtkBonusPercent / 100;
  }

  // Weekly HoMM Event Role/Faction ATK Bonus
  const weekEvent = getCurrentHoMMWeekEvent();
  if (weekEvent.boostedRole && attackerStack.role === weekEvent.boostedRole && weekEvent.roleAtkBonusPercent) {
    atkMult += weekEvent.roleAtkBonusPercent / 100;
  }

  const baseDmg = attackerStack.count * attackerStack.baseAtk * atkMult;
  const finalDmg = isCrit ? baseDmg * 1.5 : baseDmg;
  return Math.max(1, Math.round(finalDmg));
}

/**
 * Calculates retaliation (counter-attack) damage dealt by defender stack to attacker stack.
 * Ranged Shooters take 0 retaliation; Assassins take 50% reduced retaliation.
 */
export function calculateRetaliationDamage(
  defenderStack: HeroUnitStack,
  attackerEquipment?: HeroEquipment,
  attackerStack?: HeroUnitStack
): number {
  if (defenderStack.count <= 0) return 0;
  if (attackerStack?.role === 'ranged') return 0; // Aerosol Ranged: No Retaliation!

  let retaliationDmg = defenderStack.count * defenderStack.baseAtk * 0.70;

  if (attackerStack?.role === 'assassin') {
    retaliationDmg *= 0.50; // Shadow Latency halves counter-attack
  }

  if (attackerEquipment?.armor && BIO_ARTIFACTS[attackerEquipment.armor]?.retaliationReduction) {
    retaliationDmg *= 1 - BIO_ARTIFACTS[attackerEquipment.armor].retaliationReduction!;
  }

  return Math.max(1, Math.round(retaliationDmg));
}

/**
 * Applies damage to a stack and returns remaining count and casualties.
 * Naked Capsid Tanks automatically mitigate 25% of incoming damage!
 */
export function applyDamageToStack(
  stack: HeroUnitStack,
  damage: number,
  equipment?: HeroEquipment
): { remainingCount: number; casualties: number; overkillDmg: number; mitigatedByTank: boolean } {
  const mitigatedByTank = stack.role === 'tank';
  const effectiveDamage = mitigatedByTank ? Math.max(1, Math.round(damage * 0.75)) : damage;

  let singleHp = stack.baseHp;
  if (equipment?.head && BIO_ARTIFACTS[equipment.head]?.hpPercent) {
    singleHp *= 1 + BIO_ARTIFACTS[equipment.head].hpPercent!;
  }

  const totalCurrentHp = stack.count * singleHp;
  const remainingHp = Math.max(0, totalCurrentHp - effectiveDamage);
  const remainingCount = Math.ceil(remainingHp / singleHp);
  const casualties = Math.max(0, stack.count - remainingCount);
  const overkillDmg = Math.max(0, effectiveDamage - totalCurrentHp);

  return { remainingCount, casualties, overkillDmg, mitigatedByTank };
}

/**
 * Calculates Budding Replication bonus units spawned back into attacker stack
 * after a successful attack by a `budding` unit (HoMM Necromancy mechanic).
 */
export function calculateBuddingRegen(attackerStack: HeroUnitStack, damageDealt: number): number {
  if (attackerStack.role !== 'budding' || attackerStack.count <= 0 || damageDealt <= 0) return 0;
  const regenerated = Math.floor((damageDealt * 0.12) / Math.max(1, attackerStack.baseHp));
  return Math.max(1, Math.min(12, regenerated));
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. PHASE 5: FACTION COUNTER-WHEEL (ROCK-PAPER-SCISSORS BIO-SYNERGY)
// ─────────────────────────────────────────────────────────────────────────────
export const FACTION_COUNTER_MAP: Record<VirusFactionId, VirusFactionId> = {
  naked_fortress: 'airborne_swarm',    // Naked Capsid resists Airborne/Environmental spread
  airborne_swarm: 'shadow_latency',    // Fast Aerosol spread overwhelms slow Latency
  shadow_latency: 'hemorrhagic_titan', // Stealth Neuro-pierce bypasses Giant Titans
  hemorrhagic_titan: 'naked_fortress', // Massive Hemorrhagic Siege crushes Fortresses
};

export function hasFactionAdvantage(attackerFaction: VirusFactionId, defenderFaction: VirusFactionId): boolean {
  return FACTION_COUNTER_MAP[attackerFaction] === defenderFaction;
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. PHASE 3: HERO BIO-SPELLBOOK (CASTABLE WITH MORALE CHARGES)
// ─────────────────────────────────────────────────────────────────────────────
export interface HeroBioSpell {
  id: 'cytokine_storm' | 'interferon_barrier' | 'accelerated_replication';
  nameTh: string;
  nameEn: string;
  icon: string;
  moraleCost: number;
  description: string;
  badgeClass: string;
}

export const HERO_BIO_SPELLS: HeroBioSpell[] = [
  {
    id: 'cytokine_storm',
    nameTh: 'พายุไซโตไคน์',
    nameEn: 'Cytokine Storm',
    icon: '🌪️',
    moraleCost: 2,
    description: 'โจมตีหมู่ (AoE) ใส่ทุก Stack ของศัตรูทันที ไม่โดนสวนกลับ!',
    badgeClass: 'bg-rose-500/20 border-rose-500/50 text-rose-300 hover:bg-rose-500/30',
  },
  {
    id: 'interferon_barrier',
    nameTh: 'เกราะอินเทอร์เฟอรอน',
    nameEn: 'Interferon Barrier',
    icon: '🛡️',
    moraleCost: 2,
    description: 'ลดดาเมจศัตรูที่สวนกลับลง 50% ในเทิร์นถัดไปทั้งกองทัพ',
    badgeClass: 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300 hover:bg-cyan-500/30',
  },
  {
    id: 'accelerated_replication',
    nameTh: 'เร่งการแบ่งตัวฉุกเฉิน',
    nameEn: 'Rapid Replication',
    icon: '🧬',
    moraleCost: 2,
    description: 'เพาะพันธุ์เพิ่มจำนวนยูนิต +20% (ขั้นต่ำ +3 ตัว) ให้ Stack ที่เลือกทันที',
    badgeClass: 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/30',
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// 8. PHASE 5: DETERMINISTIC WEEKLY HOMM WORLD EVENT (0 FIRESTORE READS!)
// ─────────────────────────────────────────────────────────────────────────────
export interface HoMMWeekEvent {
  id: string;
  weekIndex: number;
  icon: string;
  titleTh: string;
  titleEn: string;
  effectSummary: string;
  globalGrowthBonusPercent?: number;
  biomassBonusPercent?: number;
  battleBiomassBonusPercent?: number;
  startingMoraleBonus?: number;
  boostedFaction?: VirusFactionId;
  factionGrowthBonusPercent?: number;
  boostedRole?: UnitRole;
  roleAtkBonusPercent?: number;
}

export const HOMM_WEEK_EVENTS: HoMMWeekEvent[] = [
  {
    id: 'week_rapid_replication',
    weekIndex: 0,
    icon: '🧬',
    titleTh: 'สัปดาห์แห่งการแบ่งตัวทวีคูณ',
    titleEn: 'Week of Rapid Replication',
    effectSummary: 'ปราสาททุกสายพันธุ์ผลิตยูนิตเร็วขึ้น +35% และ Biomass +15%',
    globalGrowthBonusPercent: 35,
    biomassBonusPercent: 15,
  },
  {
    id: 'week_cytokine_surge',
    weekIndex: 1,
    icon: '🌪️',
    titleTh: 'สัปดาห์แห่งพายุไซโตไคน์',
    titleEn: 'Week of Cytokine Surge',
    effectSummary: 'เริ่มศึกด้วย +1 Morale ฟรีทันที และ Biomass จากแผนที่ +25%',
    biomassBonusPercent: 25,
    startingMoraleBonus: 1,
  },
  {
    id: 'week_naked_capsid',
    weekIndex: 2,
    icon: '🛡️',
    titleTh: 'สัปดาห์แห่งปราการไร้เปลือก',
    titleEn: 'Week of Naked Capsid',
    effectSummary: 'เผ่า Naked Fortress ผลิตยูนิต +50% และ Tank โจมตีแรง +15%',
    boostedFaction: 'naked_fortress',
    factionGrowthBonusPercent: 50,
    boostedRole: 'tank',
    roleAtkBonusPercent: 15,
  },
  {
    id: 'week_aerosol_winds',
    weekIndex: 3,
    icon: '🏹',
    titleTh: 'สัปดาห์แห่งสายลมละอองลอย',
    titleEn: 'Week of Aerosol Winds',
    effectSummary: 'เผ่า Airborne Swarm ผลิตยูนิต +50% และ Ranged โจมตีแรง +15%',
    boostedFaction: 'airborne_swarm',
    factionGrowthBonusPercent: 50,
    boostedRole: 'ranged',
    roleAtkBonusPercent: 15,
  },
  {
    id: 'week_hemorrhagic_siege',
    weekIndex: 4,
    icon: '🏰',
    titleTh: 'สัปดาห์แห่งจอมทำลายล้าง',
    titleEn: 'Week of Hemorrhagic Siege',
    effectSummary: 'เผ่า Hemorrhagic Titan ผลิตยูนิต +50%, Siege ตีแรง +15%, รางวัลศึก +30% Bio',
    boostedFaction: 'hemorrhagic_titan',
    factionGrowthBonusPercent: 50,
    boostedRole: 'siege',
    roleAtkBonusPercent: 15,
    battleBiomassBonusPercent: 30,
  },
];

export function getCurrentHoMMWeekEvent(date: Date = new Date()): HoMMWeekEvent {
  // Deterministic weekly rotation anchored to Unix epoch weeks (0 Firestore reads)
  const weekNumber = Math.floor(date.getTime() / (7 * 24 * 60 * 60 * 1000));
  const idx = ((weekNumber % HOMM_WEEK_EVENTS.length) + HOMM_WEEK_EVENTS.length) % HOMM_WEEK_EVENTS.length;
  return HOMM_WEEK_EVENTS[idx];
}

/**
 * Phase 3: Auto-Resolve calculator for overwhelmingly stronger armies on Neutral tiles.
 * Returns surviving stacks with realistic minimal attrition (0% - 8%).
 */
export function simulateAutoResolve(
  attackerStacks: HeroUnitStack[],
  defenderStacks: HeroUnitStack[]
): { survivingStacks: HeroUnitStack[]; totalCasualties: number } {
  const atkPower = Math.max(1, calculateArmyPower(attackerStacks));
  const defPower = Math.max(1, calculateArmyPower(defenderStacks));
  const ratio = atkPower / defPower;
  const lossRate = ratio >= 5 ? 0.02 : ratio >= 3 ? 0.05 : 0.08;

  let totalCasualties = 0;
  const survivingStacks = attackerStacks.map(s => {
    if (s.count <= 0) return { ...s };
    // Tier 1 absorbs most of the light attrition
    const tierFactor = s.tier === 1 ? 1.0 : s.tier === 2 ? 0.5 : 0;
    const lost = Math.min(s.count - 1, Math.floor(s.count * lossRate * tierFactor));
    const finalLost = Math.max(0, lost);
    totalCasualties += finalLost;
    return { ...s, count: s.count - finalLost };
  });

  return { survivingStacks, totalCasualties };
}

// ─────────────────────────────────────────────────────────────────────────────
// 9. ITEM 2: GUILD CITADEL AURA BUFFS (SHARED WITH ALL GUILD MEMBERS!)
// ─────────────────────────────────────────────────────────────────────────────
export interface GuildAuraBuff {
  level: number;
  biomassGrowthBonusPercent: number;
  battleAtkBonusPercent: number;
  startingMoraleBonus: number;
  summary: string;
}

export function getGuildAuraBuffs(citadelLevel?: number | null): GuildAuraBuff {
  const lv = Math.max(0, Number(citadelLevel) || 0);
  if (lv >= 4) {
    return {
      level: lv,
      biomassGrowthBonusPercent: 25,
      battleAtkBonusPercent: 15,
      startingMoraleBonus: 1,
      summary: `Lv.${lv}: +25% Biomass Growth • +15% Empire ATK • +1 Morale เริ่มศึก`,
    };
  }
  if (lv === 3) {
    return {
      level: 3,
      biomassGrowthBonusPercent: 15,
      battleAtkBonusPercent: 10,
      startingMoraleBonus: 0,
      summary: 'Lv.3: +15% Biomass Growth • +10% Empire ATK ทั้งกิลด์',
    };
  }
  if (lv === 2) {
    return {
      level: 2,
      biomassGrowthBonusPercent: 15,
      battleAtkBonusPercent: 0,
      startingMoraleBonus: 0,
      summary: 'Lv.2: +15% Biomass Growth ให้สมาชิกทุกคนในกิลด์',
    };
  }
  return {
    level: lv,
    biomassGrowthBonusPercent: 0,
    battleAtkBonusPercent: 0,
    startingMoraleBonus: 0,
    summary: 'Lv.1: อัปเกรดเป็น Lv.2 เพื่อปลดล็อกบัฟ +15% Biomass Growth ทั้งกิลด์',
  };
}
