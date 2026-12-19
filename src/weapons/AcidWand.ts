import type { WeaponSpec } from './types';

export function getAcidWandSpec(stage: 1 | 2 | 3 | 4 = 3): WeaponSpec {
  const mult = stage === 4 ? 1.5 : stage === 3 ? 1.15 : stage === 2 ? 1.0 : 0.85;
  return {
    id: 'acidwand',
    stage,
    mode: 'projectile',
    damageMin: Math.round(12 * mult),
    damageMax: Math.round(14 * mult),
    cooldown: stage >= 4 ? 0.38 : 0.5,
    manaCost: stage >= 4 ? 7 : 8,
    element: 'acid',
    range: 42 + stage * 3,
    speed: 26 + stage * 2,
    aoeRadius: 2.2 + (stage >= 4 ? 1.2 : 0),
    acidPool: true,
    piercing: stage >= 4,
    color: stage >= 4 ? 0x4ade80 : 0x7dff42,
    sfx: 'acid',
    isMeleeKill: false,
  };
}
