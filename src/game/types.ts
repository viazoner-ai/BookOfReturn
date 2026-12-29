export type ElementType = 'physical' | 'fire' | 'ice' | 'lightning' | 'acid' | 'dark' | 'holy' | 'arcane';

export type WeaponId =
  | 'fists'
  | 'staff'
  | 'slingshot'
  | 'crossbow'
  | 'firebook'
  | 'acidwand'
  | 'icesphere'
  | 'portalartifact'
  | 'darkmatter';

export type PotionType =
  | 'health'
  | 'acid'
  | 'firebomb'
  | 'antidote'
  | 'speed'
  | 'invisibility'
  | 'holywater';

export type PuzzleType = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export type PortalState = 'dormant' | 'lit' | 'active';

export type SurfaceType = 'stone' | 'grass' | 'wood' | 'sand' | 'ice' | 'poison' | 'heal' | 'quicksand' | 'lava';

export type EnemyKind =
  | 'stalker'
  | 'ettin'
  | 'centaur_archer'
  | 'centaur_swordsman'
  | 'ophidian'
  | 'slaughtaur'
  | 'golem'
  | 'revenant'
  | 'banshee'
  | 'afrit'
  | 'dark_bishop'
  | 'wendigo'
  | 'chaos_serpent'
  | 'reiver'
  | 'skeleton_guard'
  | 'monkey';

export type BossKind =
  | 'maulotaur'
  | 'wyvern'
  | 'iron_lich'
  | 'heresiarch'
  | 'zedek'
  | 'traductus'
  | 'menelkir'
  | 'korax'
  | 'lizard_mother'
  | 'frost_twins';

export type GameMode =
  | 'menu'
  | 'playing'
  | 'paused'
  | 'book'
  | 'altar'
  | 'dead'
  | 'ending';

export type EndingChoice = 'home' | 'stay';

export type DifficultyId = 'easy' | 'normal' | 'hard' | 'archmage';

export interface DifficultyConfig {
  id: DifficultyId;
  name: string;
  shortDesc: string;
  details: string;
  accent: string;
  bonus: boolean;
  maxWeapons: boolean;
  enemyHpMult: number;
  enemyDmgMult: number;
  enemySpeedMult: number;
  bossHpMult: number;
  bossDmgMult: number;
  enemyCountMult: number;
  manaRegen: number;
  dropChance: number;
  summonDropChance: number;
}

export interface MetaProgress {
  archmageUnlocked: boolean;
  bonusLevelUnlocked: boolean;
  jurassicUnlocked: boolean;
  archmageClears: number;
  completedEndings: EndingChoice[];
  completedDifficulties: DifficultyId[];
}

export interface SavedReturnLevel {
  levelIndex: number;
  returnPos: [number, number, number];
  returnYaw: number;
  seals: string[];
  allLeversFired: boolean;
  triggeredMidAmbushes: number[];
  portalOpenAmbushFired: boolean;
  openDoors: string[];
  activatedPuzzles: string[];
  solvedSequences: string[];
  collectedPickups: string[];
  deadEnemyIndices: number[];
  firedTriggers: string[];
}

export type StaffAltMode = 'wave' | 'tornado';

export type UpgradePartId =
  | 'magic_crystal'      // L3: slingshot -> stage 2
  | 'unstable_crystal'   // L6: slingshot -> stage 4 (with 10 weakpoint hits)
  | 'crossbow_mag'       // L4: crossbow -> stage 2
  | 'crossbow_mech'      // L6: crossbow -> stage 3
  | 'acid_tip'           // L7: crossbow -> stage 4 (with 15 crossbow kills)
  | 'flurry_barrel'      // L8: crossbow -> bonus flurry mode
  | 'ether_crystal'      // L5: staff -> stage 3 (with 30 staff kills)
  | 'rune_stone'         // L7: fists -> stage 4 (with fists-only boss kill)
  | 'spark_wand'         // L2/L4: staff -> stage 2
  | 'lightning_wand'     // L5: staff lightning boost (stage 2+)
  | 'storm_staff'        // L7: staff -> stage 4
  | 'leather_gloves';    // L2 boss: fists -> stage 2

export interface WeaponProgress {
  unlocked: boolean;
  stage: 1 | 2 | 3 | 4;
  flurry?: boolean; // Crossbow L8 bonus «Шквал»
}

export interface AchievementStats {
  meleeKills: number;
  staffKills: number;
  crossbowKills: number;
  weakpointHits: number;
  totalKills: number;
  bossesKilled: number;
  fistsOnlyBossKilled: boolean;
  prisonersFreed: number;
  secretsFound: number;
  puzzlesSolved: number;
  deaths: number;
  playTimeSec: number;
}

export interface PotionSlot {
  type: PotionType | null;
  count: number;
}

export interface ActiveStatusEffects {
  poison: number;      // seconds left
  burn: number;        // seconds left
  slow: number;        // seconds left
  stun: number;        // seconds left
  speed: number;       // seconds left
  invisibility: number;// seconds left
  sandstorm: number;   // seconds left
  fireImbue: number;   // seconds left (from elemental brazier)
  blocking: boolean;
}

export interface BossHudInfo {
  id: string;
  kind: BossKind;
  name: string;
  subtitle: string;
  hp: number;
  maxHp: number;
  shieldPips?: number;
  maxShieldPips?: number;
  shieldedPct?: number;
  phase?: number;
  maxPhases?: number;
  stateLabel?: string;
  wingHits?: number;
  maxWingHits?: number;
  hidden?: boolean;
  immunities?: ElementType[];
  resistances?: ElementType[];
}

export interface HudBanner {
  id: number;
  text: string;
  tone: 'info' | 'warn' | 'gold' | 'danger' | 'success';
}

export interface FloatingDamage {
  id: number;
  x: number; // 0..1 screen
  y: number; // 0..1 screen
  text: string;
  color: string;
}

export interface MinimapMarker {
  x: number;
  z: number;
  kind: 'portal_dormant' | 'portal_lit' | 'portal_active' | 'lever' | 'lever_done' | 'page' | 'enemy' | 'boss' | 'pickup' | 'altar' | 'puzzle';
  label?: string;
}

export interface MinimapRect {
  x: number;
  z: number;
  w: number;
  d: number;
  kind: 'floor' | 'wall' | 'water' | 'lava' | 'ice' | 'heal' | 'door' | 'stairs';
}

export interface GameSettings {
  sensitivity: number;
  volume: number;
  musicVolume: number;
  muted: boolean;
  bloom: boolean;
  showMinimap: boolean;
  fov: number;
}

export interface SaveData {
  version: number;
  timestamp: number;
  levelIndex: number; // 1..8
  maxUnlockedLevel: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  manaFlasks?: number;
  pages: number[]; // 1..8
  weapons: Record<WeaponId, WeaponProgress>;
  activeWeapon: WeaponId;
  parts: UpgradePartId[];
  potions: PotionSlot[];
  stats: AchievementStats;
  discoveredEnemies: EnemyKind[];
  hasAmulet: boolean;
  stones: number;
  crossbowAmmo?: number;
  crossbowReserve?: number;
  staffAltMode?: StaffAltMode;
  difficulty?: DifficultyId;
  returnFromBonus?: SavedReturnLevel | null;
  completedEndings: EndingChoice[];
}

export interface HudSnapshot {
  mode: GameMode;
  runtimeError?: string;
  levelIndex: number;
  isBonusLevel: boolean;
  levelName: string;
  levelSubtitle: string;
  zoneName: string;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  manaFlasks: number;
  leversDone: number;
  leversTotal: number;
  hasLevelPage: boolean;
  pages: number[];
  portalState: PortalState;
  objectiveText: string;
  subObjective?: string;
  activeWeapon: WeaponId;
  weapons: Record<WeaponId, WeaponProgress>;
  crossbowAmmo: number;
  crossbowMaxAmmo: number;
  crossbowReserve: number;
  crossbowMaxReserve: number;
  staffAltMode: StaffAltMode;
  reloading: boolean;
  potions: PotionSlot[];
  potionSlotsUnlocked: number;
  stones: number;
  statuses: ActiveStatusEffects;
  bosses: BossHudInfo[];
  interactPrompt: string | null;
  banner: HudBanner | null;
  hitMarker: 'none' | 'hit' | 'crit' | 'weak' | 'blocked';
  damageFlash: number;
  healFlash: number;
  pointerLocked: boolean;
  stats: AchievementStats;
  parts: UpgradePartId[];
  discoveredEnemies: EnemyKind[];
  maxUnlockedLevel: number;
  difficulty: DifficultyId;
  archmageUnlocked: boolean;
  bonusLevelUnlocked: boolean;
  jurassicUnlocked: boolean;
  yetiUnlocked: boolean;
  archmageClears: number;
  newlyUnlockedArchmage: boolean;
  completedDifficulties: DifficultyId[];
  hasSave: boolean;
  savedDifficulty?: DifficultyId;
  rapierActive: boolean;
  settings: GameSettings;
  endingChoice: EndingChoice | null;
  altarReady: boolean;
  surface: SurfaceType;
  koraxWaveText?: string;
  floatingTexts: FloatingDamage[];
}

export interface LevelMeta {
  index: number;
  id: string;
  name: string;
  subtitle: string;
  biome: string;
  realmRune: string;
  runeSymbol: string;
  frescoHint: string;
  pageTitle: string;
  pageLore: string;
  puzzles: PuzzleType[];
  bossName: string | null;
  accentColor: string;
  isBonus?: boolean;
}
