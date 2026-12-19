import type { EnemyArchetype } from '../Enemy';
export const CHAOS_SERPENT: EnemyArchetype = {
  kind: 'chaos_serpent', hp: 100, damage: 15, speed: 4.0, radius: 0.85, height: 2.55,
  weakness: 'lightning', aggroRange: 22, attackRange: 15, attackCooldown: 1.6, telegraphSec: 0.42, style: 'serpent',
};
