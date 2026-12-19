import type { EnemyArchetype } from '../Enemy';
export const AFRIT: EnemyArchetype = {
  kind: 'afrit', hp: 60, damage: 12, speed: 5.4, radius: 0.65, height: 2.15,
  weakness: 'ice', flying: true, hoverHeight: 1.8, aggroRange: 24, attackRange: 16, preferredMinRange: 5, attackCooldown: 1.65, telegraphSec: 0.38, style: 'fireball',
};
