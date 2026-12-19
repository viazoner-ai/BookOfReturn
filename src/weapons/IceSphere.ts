import type { WeaponSpec } from './types';

export function getIceSphereSpec(stage: 1 | 2 | 3 | 4 = 2): WeaponSpec {
  const mult = stage === 4 ? 1.5 : stage === 3 ? 1.2 : stage === 2 ? 1.0 : 0.85;
  return {
    id: 'icesphere',
    stage,
    mode: 'projectile',
    damageMin: Math.round(16 * mult),
    damageMax: Math.round(18 * mult),
    cooldown: stage >= 4 ? 0.48 : 0.62,
    manaCost: stage >= 4 ? 10 : 12,
    element: 'ice',
    range: 44 + stage * 3,
    speed: 27 + stage * 2,
    aoeRadius: 2.8 + (stage >= 4 ? 1.3 : 0),
    freezeSec: 3.0 + (stage >= 4 ? 1.0 : 0),
    slowSec: 4.5 + stage * 0.4,
    brittleSec: 5.0 + stage * 0.5,
    brittleMult: stage >= 4 ? 1.5 : 1.35,
    isIceOrb: true,
    color: stage >= 4 ? 0x06b6d4 : 0x5ce1ff,
    sfx: 'ice',
    isMeleeKill: false,
  };
}
