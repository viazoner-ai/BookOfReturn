import type { EnemyArchetype } from '../Enemy';
export const STALKER: EnemyArchetype = {
  kind: 'stalker', hp: 30, damage: 8, speed: 6.2, radius: 0.55, height: 1.35,
  weakness: 'fire', aggroRange: 18, attackRange: 2.2, attackCooldown: 0.95, telegraphSec: 0.28, style: 'melee',
};
