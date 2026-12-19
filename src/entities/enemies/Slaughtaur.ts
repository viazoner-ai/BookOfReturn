import type { EnemyArchetype } from '../Enemy';
export const SLAUGHTAUR: EnemyArchetype = {
  kind: 'slaughtaur', hp: 60, damage: 10, speed: 4.6, radius: 0.75, height: 2.55,
  weakness: 'ice', aggroRange: 24, attackRange: 16, preferredMinRange: 6, attackCooldown: 2.0, telegraphSec: 0.45, style: 'fan3',
};
