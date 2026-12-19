import * as THREE from 'three';
import type { DifficultyConfig, DifficultyId, EnemyKind } from './types';
import type { PhysicsWorld } from './Physics';

export const DIFFICULTY_ORDER: DifficultyId[] = ['easy', 'normal', 'hard', 'archmage'];

export const DIFFICULTY_CONFIG: Record<DifficultyId, DifficultyConfig> = {
  easy: {
    id: 'easy',
    name: 'Ученик',
    shortDesc: 'Спокойное странствие',
    details: 'Враги и боссы слабее (−20% ОЗ, −30% урон) · мана 1.0/с',
    accent: '#6ee7b7',
    bonus: false,
    maxWeapons: false,
    enemyHpMult: 0.8,
    enemyDmgMult: 0.7,
    enemySpeedMult: 0.92,
    bossHpMult: 0.8,
    bossDmgMult: 0.75,
    enemyCountMult: 1,
    manaRegen: 1.0,
    dropChance: 0.92,
    summonDropChance: 0.6,
  },
  normal: {
    id: 'normal',
    name: 'Путник',
    shortDesc: 'Классический баланс',
    details: 'Стандартные враги и усиленные боссы · мана 0.65/с',
    accent: '#f0c878',
    bonus: false,
    maxWeapons: false,
    enemyHpMult: 1.0,
    enemyDmgMult: 1.0,
    enemySpeedMult: 1.0,
    bossHpMult: 1.0,
    bossDmgMult: 1.0,
    enemyCountMult: 1,
    manaRegen: 0.65,
    dropChance: 0.88,
    summonDropChance: 0.52,
  },
  hard: {
    id: 'hard',
    name: 'Магистр',
    shortDesc: 'Суровое испытание',
    details: 'Враги +35% ОЗ/урон, боссы +40% ОЗ · мана 0.45/с',
    accent: '#f87171',
    bonus: false,
    maxWeapons: false,
    enemyHpMult: 1.35,
    enemyDmgMult: 1.35,
    enemySpeedMult: 1.12,
    bossHpMult: 1.4,
    bossDmgMult: 1.35,
    enemyCountMult: 1,
    manaRegen: 0.45,
    dropChance: 0.82,
    summonDropChance: 0.45,
  },
  archmage: {
    id: 'archmage',
    name: 'Архимаг',
    shortDesc: 'Бонус: всё оружие макс., ×2 монстров',
    details: 'Всё оружие на максимуме · врагов ×2 (ОЗ ×2, урон ×2) · суперудары на удержании',
    accent: '#d8b4fe',
    bonus: true,
    maxWeapons: true,
    enemyHpMult: 2.0,
    enemyDmgMult: 2.0,
    enemySpeedMult: 1.1,
    bossHpMult: 1.75,
    bossDmgMult: 1.35,
    enemyCountMult: 2,
    manaRegen: 0.75,
    dropChance: 0.85,
    summonDropChance: 0.45,
  },
};

export function getDifficultyConfig(id: DifficultyId | undefined): DifficultyConfig {
  if (id && id in DIFFICULTY_CONFIG) return DIFFICULTY_CONFIG[id];
  return DIFFICULTY_CONFIG.normal;
}

export interface PortalAmbushSpec {
  /** Seal counts (before all seals) that trigger a vanguard respawn near the portal */
  midSealCounts: number[];
  mid: EnemyKind[];
  /** Optional override anchor for mid-lever respawn (e.g. L2 where portal sits behind locked boss gate) */
  midAnchor?: [number, number, number];
  /** Spawned near the portal when all levers are pulled and the portal ignites/opens */
  open: EnemyKind[];
  openAnchor?: [number, number, number];
}

export const PORTAL_AMBUSHES: Record<number, PortalAmbushSpec> = {
  1: {
    midSealCounts: [1],
    mid: ['stalker', 'stalker'],
    open: ['stalker', 'stalker', 'ettin'],
    openAnchor: [0, 0.05, -4.5],
  },
  2: {
    midSealCounts: [1],
    mid: ['stalker', 'ophidian'],
    midAnchor: [0, 0.5, -1.5],
    open: ['stalker', 'stalker', 'ophidian'],
    openAnchor: [0, 0.5, -48.5],
  },
  3: {
    midSealCounts: [1],
    mid: ['reiver', 'centaur_swordsman'],
    open: ['banshee', 'centaur_swordsman', 'afrit'],
  },
  4: {
    midSealCounts: [1],
    mid: ['ophidian', 'afrit'],
    open: ['slaughtaur', 'afrit', 'golem'],
  },
  5: {
    midSealCounts: [1],
    mid: ['centaur_swordsman', 'revenant'],
    open: ['revenant', 'dark_bishop', 'centaur_swordsman'],
  },
  6: {
    midSealCounts: [1],
    mid: ['revenant', 'banshee'],
    open: ['chaos_serpent', 'revenant', 'banshee'],
  },
  7: {
    midSealCounts: [1, 3],
    mid: ['wendigo', 'reiver'],
    open: ['wendigo', 'dark_bishop', 'banshee'],
  },
};

/**
 * Finds a clear, walkable, same-room spawn point near `anchor` for cloned (Archmage)
 * or portal-ambush monsters, avoiding walls, ledges, hazards, and the player.
 */
export function findSafeSpawnNear(
  physics: PhysicsWorld,
  anchor: THREE.Vector3,
  radius: number,
  height: number,
  opts?: {
    flying?: boolean;
    minRadius?: number;
    maxRadius?: number;
    startAngle?: number;
    avoid?: THREE.Vector3[];
    minAvoidDist?: number;
    playerPos?: THREE.Vector3;
    minPlayerDist?: number;
  }
): THREE.Vector3 {
  const flying = Boolean(opts?.flying);
  const minR = opts?.minRadius ?? 1.6;
  const maxR = opts?.maxRadius ?? 5.5;
  const startA = opts?.startAngle ?? 0;
  const avoid = opts?.avoid ?? [];
  const minAvoid = opts?.minAvoidDist ?? Math.max(1.2, radius * 2.0);
  const minPlayer = opts?.minPlayerDist ?? 3.8;

  const anchorFloor = physics.getFloorHeight(anchor.x, anchor.y + 1.2, anchor.z, 0.25);
  const refY = anchorFloor > -40 ? anchorFloor : anchor.y;
  const losOrigin = new THREE.Vector3(anchor.x, refY + 1.15, anchor.z);

  const radii: number[] = [];
  for (let r = minR; r <= maxR + 0.01; r += 0.9) radii.push(r);
  if (minR > 1.0) radii.push(1.1);

  const checkCandidate = (cx: number, cz: number, strictLos: boolean, strictHazard: boolean, strictAvoid: boolean): THREE.Vector3 | null => {
    const fy = physics.getFloorHeight(cx, refY + 1.2, cz, 0.25);
    if (fy <= -40) return null;
    if (!flying && Math.abs(fy - refY) > 0.65) return null;
    if (flying && Math.abs(fy - refY) > 3.5) return null;

    const sy = flying ? Math.max(fy + 0.6, anchor.y) : fy;
    const pad = Math.min(0.65, radius * 0.8);
    if (
      physics.pointHitsSolid(cx, sy + 0.45, cz, pad) ||
      physics.pointHitsSolid(cx, sy + 1.05, cz, pad) ||
      physics.pointHitsSolid(cx, sy + Math.max(1.1, height - 0.3), cz, pad * 0.85)
    ) {
      return null;
    }

    if (strictHazard && !flying) {
      const surf = physics.querySurface(cx, fy, cz, 'stone').surface;
      if (surf === 'lava' || surf === 'poison') return null;
    }

    if (opts?.playerPos && Math.hypot(cx - opts.playerPos.x, cz - opts.playerPos.z) < minPlayer && Math.abs(sy - opts.playerPos.y) < 3.0) {
      return null;
    }

    if (strictAvoid) {
      for (const a of avoid) {
        if (Math.hypot(cx - a.x, cz - a.z) < minAvoid && Math.abs(sy - a.y) < 2.2) return null;
      }
    }

    if (strictLos && !physics.hasLineOfSight(losOrigin, new THREE.Vector3(cx, fy + 1.15, cz))) {
      return null;
    }

    return new THREE.Vector3(cx, sy, cz);
  };

  // Pass 1: strict (same room LOS, no hazard, spaced from others)
  // Pass 2: relax spacing
  // Pass 3: relax hazard (e.g. tight swamp hummock) while keeping LOS and non-solid
  const passes: [boolean, boolean, boolean][] = [
    [true, true, true],
    [true, true, false],
    [true, false, false],
    [false, true, false],
  ];
  for (const [los, haz, av] of passes) {
    for (const r of radii) {
      const steps = 12;
      for (let i = 0; i < steps; i++) {
        const a = startA + (i / steps) * Math.PI * 2;
        const found = checkCandidate(anchor.x + Math.cos(a) * r, anchor.z + Math.sin(a) * r, los, haz, av);
        if (found) return found;
      }
    }
  }

  return new THREE.Vector3(anchor.x, flying ? anchor.y : refY, anchor.z);
}
