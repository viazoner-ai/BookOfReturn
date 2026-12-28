import type {
  AchievementStats,
  DifficultyId,
  EndingChoice,
  GameSettings,
  MetaProgress,
  PotionSlot,
  SaveData,
  WeaponId,
  WeaponProgress,
} from './types';

const SAVE_KEY = 'book_of_return_save_v1';
const SETTINGS_KEY = 'book_of_return_settings_v1';
const META_KEY = 'book_of_return_meta_v1';

interface PortableSaveBundle {
  auto?: SaveData;
  manual?: SaveData;
  meta?: MetaProgress;
  settings?: GameSettings;
}

function getPortableBundle(): PortableSaveBundle | undefined {
  return (globalThis as typeof globalThis & { __BOOK_RETURN_PORTABLE__?: PortableSaveBundle }).__BOOK_RETURN_PORTABLE__;
}

export const DEFAULT_SETTINGS: GameSettings = {
  sensitivity: 1.0,
  volume: 0.65,
  musicVolume: 0.6,
  muted: false,
  bloom: true,
  showMinimap: true,
  fov: 75,
};

export function createDefaultWeapons(): Record<WeaponId, WeaponProgress> {
  return {
    fists: { unlocked: true, stage: 1 },
    staff: { unlocked: true, stage: 1 },
    slingshot: { unlocked: false, stage: 1 },
    crossbow: { unlocked: false, stage: 1 },
    firebook: { unlocked: false, stage: 3 },
    acidwand: { unlocked: false, stage: 3 },
    icesphere: { unlocked: false, stage: 2 },
    portalartifact: { unlocked: false, stage: 3 },
    darkmatter: { unlocked: false, stage: 4 },
  };
}

export function createDefaultStats(): AchievementStats {
  return {
    meleeKills: 0,
    staffKills: 0,
    crossbowKills: 0,
    weakpointHits: 0,
    totalKills: 0,
    bossesKilled: 0,
    fistsOnlyBossKilled: false,
    prisonersFreed: 0,
    secretsFound: 0,
    puzzlesSolved: 0,
    deaths: 0,
    playTimeSec: 0,
  };
}

export function createDefaultPotions(): PotionSlot[] {
  return [
    { type: 'health', count: 2 },
    { type: null, count: 0 },
    { type: null, count: 0 },
    { type: null, count: 0 },
    { type: null, count: 0 },
  ];
}

export function saveGame(data: SaveData, slot = 'auto'): boolean {
  try {
    localStorage.setItem(`${SAVE_KEY}_${slot}`, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function loadGame(slot = 'auto'): SaveData | null {
  try {
    const raw = localStorage.getItem(`${SAVE_KEY}_${slot}`);
    if (raw) {
      const parsed = JSON.parse(raw) as SaveData;
      if (parsed && parsed.version === 1 && typeof parsed.levelIndex === 'number') return parsed;
    }
  } catch {
    // file:// origins may not allow localStorage; use the snapshot embedded in the HTML.
  }
  const portable = getPortableBundle()?.[slot as 'auto' | 'manual'];
  return portable && portable.version === 1 && typeof portable.levelIndex === 'number' ? portable : null;
}

export function hasAnySave(): boolean {
  return loadGame('auto') !== null || loadGame('manual') !== null;
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<GameSettings>) };
  } catch {
    // Use the exported HTML's settings bundle on browsers that block file:// storage.
  }
  return { ...DEFAULT_SETTINGS, ...(getPortableBundle()?.settings ?? {}) };
}

export function loadMetaProgress(): MetaProgress {
  const base: MetaProgress = {
    archmageUnlocked: false,
    bonusLevelUnlocked: false,
    jurassicUnlocked: false,
    archmageClears: 0,
    completedEndings: [],
    completedDifficulties: [],
  };
  let parsed: Partial<MetaProgress> | undefined = getPortableBundle()?.meta;
  try {
    const raw = localStorage.getItem(META_KEY);
    if (raw) parsed = JSON.parse(raw) as Partial<MetaProgress>;
  } catch {
    // Continue with any portable metadata embedded in this standalone HTML.
  }
  if (parsed) {
    base.archmageUnlocked = Boolean(parsed.archmageUnlocked);
    base.bonusLevelUnlocked = Boolean(parsed.bonusLevelUnlocked);
    base.jurassicUnlocked = Boolean(parsed.jurassicUnlocked);
    base.archmageClears = Math.max(0, Math.floor(Number(parsed.archmageClears) || 0));
    // Existing saves with at least one completed Archmage cycle already qualify for both bonus realms.
    if (base.archmageClears > 0) base.jurassicUnlocked = true;
    if (Array.isArray(parsed.completedEndings)) base.completedEndings = parsed.completedEndings;
    if (Array.isArray(parsed.completedDifficulties)) base.completedDifficulties = parsed.completedDifficulties;
  }
  if (!base.jurassicUnlocked) {
    const priorArchmageRunReachedBook = [loadGame('auto'), loadGame('manual')].some(
      (save) => save?.difficulty === 'archmage' && save.levelIndex >= 8,
    );
    if (priorArchmageRunReachedBook) {
      base.jurassicUnlocked = true;
      saveMetaProgress(base);
    }
  }

  // Backwards compatibility: unlock Archmage if an existing save already has a completed ending.
  if (!base.archmageUnlocked) {
    const auto = loadGame('auto');
    const manual = loadGame('manual');
    const endings = new Set<EndingChoice>([
      ...base.completedEndings,
      ...(auto?.completedEndings ?? []),
      ...(manual?.completedEndings ?? []),
    ]);
    if (endings.size > 0) {
      base.archmageUnlocked = true;
      base.completedEndings = Array.from(endings);
      saveMetaProgress(base);
    }
  }
  return base;
}

export function saveMetaProgress(meta: MetaProgress): void {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // ignore
  }
}

export function recordGameCompletion(difficulty: DifficultyId, ending?: EndingChoice): { meta: MetaProgress; newlyUnlocked: boolean } {
  const meta = loadMetaProgress();
  const newlyUnlocked = !meta.archmageUnlocked;
  meta.archmageUnlocked = true;
  if (ending && !meta.completedEndings.includes(ending)) {
    meta.completedEndings.push(ending);
  }
  if (!meta.completedDifficulties.includes(difficulty)) {
    meta.completedDifficulties.push(difficulty);
  }
  saveMetaProgress(meta);
  return { meta, newlyUnlocked };
}

export function recordArchmageClear(): MetaProgress {
  const meta = loadMetaProgress();
  meta.archmageUnlocked = true;
  meta.archmageClears = (meta.archmageClears ?? 0) + 1;
  if (!meta.completedDifficulties.includes('archmage')) meta.completedDifficulties.push('archmage');
  saveMetaProgress(meta);
  return meta;
}

export function recordBonusLevelUnlocked(): MetaProgress {
  const meta = loadMetaProgress();
  if (!meta.bonusLevelUnlocked) {
    meta.bonusLevelUnlocked = true;
    saveMetaProgress(meta);
  }
  return meta;
}

export function recordJurassicRealmUnlocked(): MetaProgress {
  const meta = loadMetaProgress();
  if (!meta.jurassicUnlocked) {
    meta.jurassicUnlocked = true;
    saveMetaProgress(meta);
  }
  return meta;
}
