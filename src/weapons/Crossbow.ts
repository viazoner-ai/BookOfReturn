import type { WeaponSpec } from './types';

/**
 * Арбалет — стихия КИСЛОТЫ → ОТРАВЛЕНИЯ. Стрелы ограничены, собираются по локации!
 * I: стальная стрела (18 физ.).
 * II: магический урон кислоты (24, маг. 8).
 * III: кислота + отравление (22 + 6/с на 5 с, маг. 20).
 * IV: кислота + сильное отравление (26 + 8/с на 6 с) + лужа кислоты (маг. 20).
 * ПКМ (на любой стадии): 3 стрелы одновременно (суммарно тройной урон, расход 3 стрелы).
 */
export function getCrossbowSpec(stage: 1 | 2 | 3 | 4, flurry = false, altMode = false): WeaponSpec {
  const count = altMode ? 3 : 1;
  const boltCost = altMode ? 3 : 1;
  const spread = altMode ? 0.042 : 0;
  const flurryMult = flurry ? 1.25 : 1.0;
  const flurryCd = flurry ? 0.78 : 1.0;

  if (stage === 4) {
    return {
      id: 'crossbow',
      stage: 4,
      isAlt: altMode,
      mode: 'projectile',
      damageMin: Math.round(26 * flurryMult),
      damageMax: Math.round(26 * flurryMult),
      cooldown: (altMode ? 0.72 : 0.26) * flurryCd,
      manaCost: 0,
      boltCost,
      element: 'acid',
      range: 56,
      speed: 46,
      poisonSec: altMode ? 7.0 : 6.0,
      poisonDps: 8,
      acidPool: true,
      magSize: 20,
      reloadSec: 1.3,
      projectileCount: count,
      spread,
      color: 0x52ff2e,
      sfx: 'crossbow',
      isMeleeKill: false,
      isCrossbowKill: true,
    };
  }
  if (stage === 3) {
    return {
      id: 'crossbow',
      stage: 3,
      isAlt: altMode,
      mode: 'projectile',
      damageMin: Math.round(22 * flurryMult),
      damageMax: Math.round(22 * flurryMult),
      cooldown: (altMode ? 0.78 : 0.28) * flurryCd,
      manaCost: 0,
      boltCost,
      element: 'acid',
      range: 55,
      speed: 45,
      poisonSec: altMode ? 6.0 : 5.0,
      poisonDps: 6,
      magSize: 20,
      reloadSec: 1.3,
      projectileCount: count,
      spread,
      color: 0x88ff2b,
      sfx: 'crossbow',
      isMeleeKill: false,
      isCrossbowKill: true,
    };
  }
  if (stage === 2) {
    return {
      id: 'crossbow',
      stage: 2,
      isAlt: altMode,
      mode: 'projectile',
      damageMin: Math.round(24 * flurryMult),
      damageMax: Math.round(24 * flurryMult),
      cooldown: (altMode ? 0.95 : 0.48) * flurryCd,
      manaCost: 0,
      boltCost,
      element: 'acid',
      range: 55,
      speed: 43,
      magSize: 8,
      reloadSec: 1.2,
      projectileCount: count,
      spread,
      color: 0xb0ff3b,
      sfx: 'crossbow',
      isMeleeKill: false,
      isCrossbowKill: true,
    };
  }
  return {
    id: 'crossbow',
    stage: 1,
    isAlt: altMode,
    mode: 'projectile',
    damageMin: Math.round(18 * flurryMult),
    damageMax: Math.round(18 * flurryMult),
    cooldown: (altMode ? 1.65 : 1.15) * flurryCd,
    manaCost: 0,
    boltCost,
    element: 'physical',
    range: 52,
    speed: 41,
    magSize: 1,
    reloadSec: 0,
    projectileCount: count,
    spread,
    color: 0xe2e8f0,
    sfx: 'crossbow',
    isMeleeKill: false,
    isCrossbowKill: true,
  };
}
