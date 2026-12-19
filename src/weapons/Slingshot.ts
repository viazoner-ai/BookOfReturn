import type { WeaponSpec } from './types';

/**
 * Рогатка — стихия ЛЬДА.
 * I: ЛКМ — обычный камень.
 * II+: ЛКМ — морозный заряд; ПКМ — ледяной шар (заморозка + замедление + хрупкость для других атак!).
 */
export function getSlingshotSpec(stage: 1 | 2 | 3 | 4, mana: number, altMode = false): WeaponSpec {
  if (altMode && stage >= 2) {
    if (stage === 4) {
      return {
        id: 'slingshot',
        stage: 4,
        isAlt: true,
        mode: 'projectile',
        damageMin: 22,
        damageMax: 26,
        cooldown: 0.72,
        manaCost: 8,
        element: 'ice',
        range: 46,
        speed: 28,
        aoeRadius: 3.8,
        freezeSec: 3.5,
        slowSec: 6.5,
        brittleSec: 8.0,
        brittleMult: 1.65,
        isIceOrb: true,
        color: 0x7ceeff,
        sfx: 'ice',
        isMeleeKill: false,
      };
    }
    return {
      id: 'slingshot',
      stage: 2,
      isAlt: true,
      mode: 'projectile',
      damageMin: 13,
      damageMax: 15,
      cooldown: 0.7,
      manaCost: 6,
      element: 'ice',
      range: 44,
      speed: 29,
      aoeRadius: 2.6,
      freezeSec: 2.5,
      slowSec: 5.0,
      brittleSec: 6.0,
      brittleMult: 1.5,
      isIceOrb: true,
      color: 0x58d8ff,
      sfx: 'ice',
      isMeleeKill: false,
    };
  }

  if (stage === 4 && mana >= 2) {
    return {
      id: 'slingshot',
      stage: 4,
      mode: 'projectile',
      damageMin: 22,
      damageMax: 25,
      cooldown: 0.38,
      manaCost: 2,
      element: 'ice',
      range: 46,
      speed: 35,
      aoeRadius: 2.6,
      slowSec: 2.8,
      brittleSec: 2.5,
      brittleMult: 1.35,
      color: 0x6ce8ff,
      sfx: 'slingshot',
      isMeleeKill: false,
    };
  }
  if (stage >= 2 && mana >= 1) {
    return {
      id: 'slingshot',
      stage: 2,
      mode: 'projectile',
      damageMin: 11,
      damageMax: 13,
      cooldown: 0.32,
      manaCost: 1,
      element: 'ice',
      range: 45,
      speed: 36,
      slowSec: 1.6,
      color: 0x7ee8ff,
      sfx: 'slingshot',
      isMeleeKill: false,
    };
  }
  return {
    id: 'slingshot',
    stage: 1,
    mode: 'projectile',
    damageMin: 6,
    damageMax: 7,
    cooldown: 0.33,
    manaCost: 0,
    element: 'physical',
    range: 42,
    speed: 34,
    color: 0xc2b9a7,
    sfx: 'slingshot',
    isMeleeKill: false,
  };
}
