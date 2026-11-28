import { CampaignProgress, UpgradeTreeState } from './types';

export const CAMPAIGN_STORAGE_KEY = 'virusgo_biodefense_kr_v1';

export const DEFAULT_UPGRADES: UpgradeTreeState = {
  barracks: 0,
  alcohol: 0,
  bleach: 0,
  immune: 0,
  spells: 0,
};

export const DEFAULT_CAMPAIGN_PROGRESS: CampaignProgress = {
  stars: {},
  bestScores: {},
  upgrades: { ...DEFAULT_UPGRADES },
  encounteredViruses: ['CDV', 'CPV-2', 'PEDV'],
};

export interface UpgradeTreeMeta {
  key: keyof UpgradeTreeState;
  title: string;
  color: string;
  tiers: [
    { cost: number; label: string; effect: string },
    { cost: number; label: string; effect: string },
    { cost: number; label: string; effect: string }
  ];
}

export const UPGRADE_TREES: UpgradeTreeMeta[] = [
  {
    key: 'barracks',
    title: 'Macrophage Barracks',
    color: 'text-sky-300',
    tiers: [
      { cost: 1, label: 'Phagocyte Armor', effect: '+25% HP ทหาร Macrophage' },
      { cost: 1, label: 'Rapid Chemotaxis', effect: 'ลดเวลาเกิดใหม่ทหาร -25%' },
      { cost: 2, label: 'Activated Macrophage', effect: '+30% ดาเมจประชิด + ฟื้นเลือดเร็ว' },
    ],
  },
  {
    key: 'alcohol',
    title: 'Disinfectant Lab',
    color: 'text-cyan-300',
    tiers: [
      { cost: 1, label: 'Fine Aerosol', effect: '+12% ระยะยิงป้อม Alcohol' },
      { cost: 1, label: 'Quick Spray', effect: '+15% ความเร็วการยิง' },
      { cost: 2, label: 'Concentrated Lysis', effect: '+25% ดาเมจใส่ Enveloped' },
    ],
  },
  {
    key: 'bleach',
    title: 'Bleach Mortar',
    color: 'text-amber-300',
    tiers: [
      { cost: 1, label: 'Wide Dispersion', effect: '+18% รัศมีระเบิด Splash' },
      { cost: 1, label: 'High Chlorine', effect: '+20% ดาเมจใส่ Naked Virus' },
      { cost: 2, label: 'Biosecurity Barrage', effect: 'ลดราคาสร้าง & อัปเกรด -10%' },
    ],
  },
  {
    key: 'immune',
    title: 'Immune Spire',
    color: 'text-purple-300',
    tiers: [
      { cost: 1, label: 'Affinity Maturation', effect: '+12% ระยะยิง Immune Spire' },
      { cost: 1, label: 'Memory T-Cell', effect: '+20% ดาเมจใส่บอส & Intracellular' },
      { cost: 2, label: 'Complement Cascade', effect: 'ชะลอไวรัสนานขึ้น +35%' },
    ],
  },
  {
    key: 'spells',
    title: 'Active Spells & Hero',
    color: 'text-rose-300',
    tiers: [
      { cost: 1, label: 'Rapid Cytokines', effect: 'ลด Cooldown สกิลทั้ง 2 ลง -20%' },
      { cost: 1, label: 'Elite NK Squad', effect: 'เรียก NK Cell แกร่งขึ้น +50% HP/ATK' },
      { cost: 2, label: 'Interferon Overdrive', effect: 'Interferon Storm แรงขึ้น +40% + ฮีโร่ +25% ATK' },
    ],
  },
];

export function getTotalEarnedStars(progress: CampaignProgress): number {
  return Object.values(progress.stars || {}).reduce((sum, s) => sum + (Number(s) || 0), 0);
}

export function getSpentStars(upgrades: UpgradeTreeState): number {
  let spent = 0;
  for (const tree of UPGRADE_TREES) {
    const lv = upgrades[tree.key] || 0;
    for (let i = 0; i < lv && i < 3; i++) {
      spent += tree.tiers[i].cost;
    }
  }
  return spent;
}

export function loadCampaignProgress(): CampaignProgress {
  if (typeof window === 'undefined') return { ...DEFAULT_CAMPAIGN_PROGRESS };
  try {
    const raw = localStorage.getItem(CAMPAIGN_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CAMPAIGN_PROGRESS };
    const parsed = JSON.parse(raw);
    return {
      stars: parsed.stars || {},
      bestScores: parsed.bestScores || {},
      upgrades: { ...DEFAULT_UPGRADES, ...(parsed.upgrades || {}) },
      encounteredViruses: Array.isArray(parsed.encounteredViruses)
        ? parsed.encounteredViruses
        : ['CDV', 'CPV-2', 'PEDV'],
    };
  } catch {
    return { ...DEFAULT_CAMPAIGN_PROGRESS };
  }
}

export function saveCampaignProgress(progress: CampaignProgress) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage errors
  }
}
