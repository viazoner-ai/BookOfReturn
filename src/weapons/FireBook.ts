import type { WeaponSpec } from './types';

export function getFireBookSpec(stage: 1 | 2 | 3 | 4 = 3): WeaponSpec {
  const mult = stage === 4 ? 1.45 : stage === 3 ? 1.15 : stage === 2 ? 1.0 : 0.85;
  return {
    id: 'firebook',
    stage,
    mode: 'projectile',
    damageMin: Math.round(25 * mult),
    damageMax: Math.round(28 * mult),
    cooldown: stage >= 4 ? 0.45 : 0.58,
    manaCost: stage >= 4 ? 9 : 10,
    element: 'fire',
    range: 48 + stage * 4,
    speed: 28 + stage * 2,
    aoeRadius: 3.0 + (stage >= 4 ? 1.4 : stage >= 3 ? 0.5 : 0),
    burnSec: 3.0 + stage * 0.5,
    color: stage >= 4 ? 0xff4500 : 0xff6b1a,
    sfx: 'fireball',
    isMeleeKill: false,
  };
}
