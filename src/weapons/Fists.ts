import type { WeaponSpec } from './types';

/**
 * Перчатки — стихия ОГНЯ.
 * ЛКМ: комбо ударов кулаками (левый джеб → правый кросс → апперкот; с прокачкой — огонь и поджог,
 *      а на III–IV стадии 3-й удар пускает малую волну огня по земле).
 * ПКМ (со стадии II): мощная огненная волна по земле вперёд (ближняя и средняя дистанция,
 *      поджигает землю и врагов) + удержание ставит огненный блок.
 */
export function getFistsSpec(stage: 1 | 2 | 3 | 4, altMode = false, mana = 100): WeaponSpec {
  if (altMode && stage >= 2) {
    if (stage === 4) {
      const hasMana = mana >= 6;
      return {
        id: 'fists',
        stage: 4,
        isAlt: true,
        mode: 'cone',
        damageMin: hasMana ? 34 : 18,
        damageMax: hasMana ? 40 : 22,
        cooldown: 0.62,
        manaCost: hasMana ? 6 : 0,
        element: 'fire',
        range: 5.5,
        burnSec: 5.5,
        knockForce: 7.5,
        fireWave: {
          distance: hasMana ? 17.0 : 10.0,
          speed: 20.5,
          width: hasMana ? 4.2 : 2.8,
          poolDps: hasMana ? 12 : 6,
          poolDuration: hasMana ? 4.8 : 2.8,
          height: hasMana ? 2.55 : 1.75,
        },
        canBlock: true,
        blockReduction: 0.7,
        fireBlock: true,
        color: 0xff5a14,
        sfx: 'fire_wave',
        isMeleeKill: true,
      };
    }
    if (stage === 3) {
      const hasMana = mana >= 5;
      return {
        id: 'fists',
        stage: 3,
        isAlt: true,
        mode: 'cone',
        damageMin: hasMana ? 22 : 12,
        damageMax: hasMana ? 26 : 15,
        cooldown: 0.66,
        manaCost: hasMana ? 5 : 0,
        element: 'fire',
        range: 5.0,
        burnSec: 4.5,
        knockForce: 6.0,
        fireWave: {
          distance: hasMana ? 14.0 : 8.5,
          speed: 18.5,
          width: hasMana ? 3.4 : 2.3,
          poolDps: hasMana ? 9 : 5,
          poolDuration: hasMana ? 4.2 : 2.5,
          height: hasMana ? 2.15 : 1.5,
        },
        canBlock: true,
        blockReduction: 0.65,
        fireBlock: true,
        color: 0xff6b24,
        sfx: 'fire_wave',
        isMeleeKill: true,
      };
    }
    // Stage 2 RMB: ground-igniting flame wave + close flame blast while raising block
    const hasMana = mana >= 4;
    return {
      id: 'fists',
      stage: 2,
      isAlt: true,
      mode: 'cone',
      damageMin: hasMana ? 14 : 8,
      damageMax: hasMana ? 17 : 10,
      cooldown: 0.72,
      manaCost: hasMana ? 4 : 0,
      element: 'fire',
      range: 4.4,
      burnSec: 3.5,
      knockForce: 4.8,
      fireWave: {
        distance: hasMana ? 11.0 : 6.8,
        speed: 16.5,
        width: hasMana ? 2.7 : 1.9,
        poolDps: hasMana ? 7 : 4,
        poolDuration: hasMana ? 3.5 : 2.2,
        height: hasMana ? 1.8 : 1.3,
      },
      canBlock: true,
      blockReduction: 0.6,
      fireBlock: true,
      color: 0xff842b,
      sfx: 'fire_wave',
      isMeleeKill: true,
    };
  }

  if (stage === 4) {
    return {
      id: 'fists',
      stage: 4,
      mode: 'melee',
      damageMin: 22,
      damageMax: 26,
      cooldown: 0.32,
      manaCost: 0,
      element: 'fire',
      range: 3.7,
      burnSec: 3.5,
      knockForce: 6.0,
      canBlock: true,
      blockReduction: 0.7,
      fireBlock: true,
      color: 0xff5a14,
      sfx: 'punch',
      isMeleeKill: true,
    };
  }
  if (stage === 3) {
    return {
      id: 'fists',
      stage: 3,
      mode: 'melee',
      damageMin: 16,
      damageMax: 20,
      cooldown: 0.34,
      manaCost: 0,
      element: 'fire',
      range: 3.5,
      burnSec: 2.5,
      knockForce: 5.5,
      canBlock: true,
      blockReduction: 0.65,
      fireBlock: true,
      color: 0xff7722,
      sfx: 'punch',
      isMeleeKill: true,
    };
  }
  if (stage === 2) {
    return {
      id: 'fists',
      stage: 2,
      mode: 'melee',
      damageMin: 11,
      damageMax: 14,
      cooldown: 0.35,
      manaCost: 0,
      element: 'fire',
      range: 3.3,
      burnSec: 1.8,
      knockForce: 5.0,
      canBlock: true,
      blockReduction: 0.6,
      fireBlock: true,
      color: 0xff9e44,
      sfx: 'punch',
      isMeleeKill: true,
    };
  }
  return {
    id: 'fists',
    stage: 1,
    mode: 'melee',
    damageMin: 6,
    damageMax: 9,
    cooldown: 0.35,
    manaCost: 0,
    element: 'physical',
    range: 3.15,
    knockForce: 4.5,
    color: 0xf0d0b0,
    sfx: 'punch',
    isMeleeKill: true,
  };
}
