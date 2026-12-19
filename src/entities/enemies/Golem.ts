import type { EnemyArchetype } from '../Enemy';
export const GOLEM: EnemyArchetype = {
  kind: 'golem', hp: 120, damage: 25, speed: 2.5, radius: 0.95, height: 2.85,
  weakness: 'acid', aggroRange: 18, attackRange: 2.9, attackCooldown: 1.9, telegraphSec: 0.65, style: 'melee_aoe',
};
