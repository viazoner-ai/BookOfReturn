import type { EnemyArchetype } from '../Enemy';
export const OPHIDIAN: EnemyArchetype = {
  kind: 'ophidian', hp: 35, damage: 10, speed: 3.8, radius: 0.6, height: 2.1,
  weakness: 'fire', aggroRange: 22, attackRange: 15, preferredMinRange: 6, attackCooldown: 1.8, telegraphSec: 0.4, style: 'poison_spit',
};
