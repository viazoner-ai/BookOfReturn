import type { WeaponSpec } from './types';

export function getPortalArtifactSpec(altMode = false): WeaponSpec {
  return {
    id: 'portalartifact',
    stage: 3,
    mode: 'projectile',
    damageMin: altMode ? 24 : 55,
    damageMax: altMode ? 28 : 65,
    cooldown: 0.85,
    manaCost: 30,
    element: 'arcane',
    range: 55,
    speed: 26,
    aoeRadius: altMode ? 5.5 : 4.2,
    projectileCount: altMode ? 1 : 3,
    spread: altMode ? 0 : 0.09,
    teleportEnemies: altMode,
    color: altMode ? 0xc084fc : 0x67fff0,
    sfx: 'portal_shot',
    isMeleeKill: false,
  };
}
