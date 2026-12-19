import type { EnemyArchetype } from '../Enemy';
export const WENDIGO: EnemyArchetype = {
  kind: 'wendigo', hp: 60, damage: 12, speed: 4.4, radius: 0.72, height: 2.6,
  weakness: 'fire', aggroRange: 22, attackRange: 15, preferredMinRange: 5, attackCooldown: 1.7, telegraphSec: 0.4, style: 'ice_bolt',
};
