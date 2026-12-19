import type { EnemyArchetype } from '../Enemy';
export const ETTIN: EnemyArchetype = {
  kind: 'ettin', hp: 80, damage: 15, speed: 3.4, radius: 0.85, height: 2.65,
  weakness: 'ice', aggroRange: 18, attackRange: 2.8, attackCooldown: 1.5, telegraphSec: 0.55, style: 'melee_aoe',
};
