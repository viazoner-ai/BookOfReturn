import type { EnemyArchetype } from '../Enemy';
export const CENTAUR_ARCHER: EnemyArchetype = {
  kind: 'centaur_archer', hp: 40, damage: 8, speed: 4.8, radius: 0.72, height: 2.5,
  weakness: 'lightning', aggroRange: 24, attackRange: 14, preferredMinRange: 8, attackCooldown: 1.65, telegraphSec: 0.4, style: 'archer',
};
