import type { EnemyArchetype } from '../Enemy';
export const CENTAUR_SWORDSMAN: EnemyArchetype = {
  kind: 'centaur_swordsman', hp: 50, damage: 15, speed: 5.5, radius: 0.72, height: 2.5,
  weakness: 'acid', aggroRange: 20, attackRange: 2.5, attackCooldown: 1.15, telegraphSec: 0.35, style: 'dash_melee',
};
