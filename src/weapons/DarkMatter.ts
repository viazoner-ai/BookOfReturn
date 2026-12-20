import type { WeaponSpec } from './types';

/**
 * Тёмная Материя (бонусное оружие [9]) — стихия ТЬМЫ.
 * ЛКМ: сгусток тёмной материи, поглощающий жизни монстров (45% от нанесённого урона в ОЗ).
 * ПКМ: бросок гравитационного сгустка — раскрывается в чёрную дыру, стягивает ближайших
 *      монстров в тёмный шар, сжимает и исчезает вместе с ними (боссам наносит тяжёлый урон).
 */
export function getDarkMatterSpec(altMode = false): WeaponSpec {
  if (altMode) {
    return {
      id: 'darkmatter',
      stage: 4,
      isAlt: true,
      mode: 'projectile',
      damageMin: 20, // crush DPS while pulling
      damageMax: 24,
      cooldown: 1.75,
      manaCost: 60,
      element: 'dark',
      range: 28,
      speed: 19,
      gravity: 2.0,
      projLife: 0.72, // auto-deploys at ~13.5 m or earlier on hit
      isBlackHoleOrb: true,
      blackHoleRadius: 10.8,
      blackHoleDuration: 3.1,
      blackHoleCollapseDmg: 90,
      lifestealPct: 0.25,
      color: 0xa855f7,
      sfx: 'black_hole',
      isMeleeKill: false,
    };
  }

  return {
    id: 'darkmatter',
    stage: 4,
    mode: 'projectile',
    damageMin: 22,
    damageMax: 26,
    cooldown: 0.28,
    manaCost: 4,
    element: 'dark',
    range: 44,
    speed: 36,
    lifestealPct: 0.45,
    isDarkOrb: true,
    color: 0xc026d3,
    sfx: 'siphon',
    isMeleeKill: false,
  };
}
