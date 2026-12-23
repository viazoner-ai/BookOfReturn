import type { PhysicsWorld } from '../game/Physics';
import type { BuiltLevel, LevelCallbacks } from './LevelBuilder';
import { buildLevel1 } from './level1_forest';
import { buildLevel2 } from './level2_swamp';
import { buildLevel3 } from './level3_bone_forest';
import { buildLevel4 } from './level4_desert';
import { buildLevel5 } from './level5_fortress';
import { buildLevel6 } from './level6_dungeon';
import { buildLevel7 } from './level7_ice';
import { buildLevel8 } from './level8_final';
import { buildLevel9 } from './level9_labyrinth';
import { buildLevel10 } from './level10_jurassic';
import { buildLevel11 } from './level11_yeti';

const BUILDERS = [
  buildLevel1,
  buildLevel2,
  buildLevel3,
  buildLevel4,
  buildLevel5,
  buildLevel6,
  buildLevel7,
  buildLevel8,
  buildLevel9,
  buildLevel10,
  buildLevel11,
];

export function buildLevel(index: number, physics: PhysicsWorld, cb: LevelCallbacks): BuiltLevel {
  const clamped = Math.max(1, Math.min(BUILDERS.length, index));
  return BUILDERS[clamped - 1](physics, cb);
}

export type { BuiltLevel, LevelCallbacks };
