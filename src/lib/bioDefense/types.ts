export type TowerKey = 'barracks' | 'alcohol' | 'bleach' | 'immune';
export type BranchKey =
  | 'sentinel'
  | 'netosis'
  | 'virkon'
  | 'sniper'
  | 'oxidizing'
  | 'shockwave'
  | 'igg'
  | 'executioner';

export type VirusKind = 'enveloped' | 'naked' | 'intracellular';
export type StageId = 'crypts' | 'alveoli' | 'cns' | 'lymphoid' | 'outbreak';
export type DifficultyMode = 'normal' | 'veteran';
export type SpellKey = 'reinforcements' | 'interferon';

export interface TowerBranchDef {
  key: BranchKey;
  name: string;
  shortName: string;
  cost: number;
  tag: string;
  descTh: string;
  color: string;
}

export interface TowerDef {
  key: TowerKey;
  name: string;
  shortName: string;
  compactTag: string;
  cost: number;
  range: number;
  dmg: number;
  fireRate: number;
  splash?: number;
  slow?: number;
  color: string;
  badgeClass: string;
  roleTh: string;
  virologyNote: string;
  branches: [TowerBranchDef, TowerBranchDef];
}

export interface Point2D {
  x: number;
  y: number;
}

export interface EnemySpawn {
  name: string;
  kind: VirusKind;
  hp: number;
  speed: number;
  reward: number;
  color: string;
  delay: number;
  laneIdx?: number; // 0 or 1 for multi-lane maps
  isBoss?: boolean;
  isFinalBoss?: boolean;
  bossSkill?: 'stun_towers' | 'shield_barrier' | 'summon_adds' | 'dash_fury';
}

export interface StageWave {
  isBossWave?: boolean;
  bossTier?: 'mid' | 'final';
  hint: string;
  enemies: EnemySpawn[];
}

export interface MapGeometry {
  lanes: Point2D[][]; // 1 or 2 paths!
  pads: Point2D[];
  heroSpawn: Point2D;
}

export interface StageConfig {
  id: StageId;
  stageNum: number;
  shortTab: string;
  name: string;
  nameTh: string;
  organLabel: string;
  expReward: number;
  startAtp: number;
  maxHp: number;
  starterPadIdx: number;
  mapCoord: { x: number; y: number }; // % position on Campaign Map
  desktopMap: MapGeometry;
  mobileMap: MapGeometry;
  waves: StageWave[];
}

export interface UpgradeTreeState {
  barracks: number; // 0-3
  alcohol: number;  // 0-3
  bleach: number;   // 0-3
  immune: number;   // 0-3
  spells: number;   // 0-3
}

export interface CampaignProgress {
  stars: Partial<Record<StageId, number>>; // 1..3 stars per stage
  bestScores: Partial<Record<StageId, number>>;
  upgrades: UpgradeTreeState;
  encounteredViruses: string[];
}

export interface BestiaryEntry {
  name: string;
  kind: VirusKind;
  family: string;
  color: string;
  weakness: string;
  clinicalNote: string;
  isBoss?: boolean;
}
