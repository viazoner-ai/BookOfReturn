import type { EnemyArchetype } from '../Enemy';
export const BANSHEE: EnemyArchetype = {
  kind: 'banshee', hp: 50, damage: 10, speed: 4.8, radius: 0.6, height: 2.25,
  weakness: 'fire', undead: true, flying: true, hoverHeight: 1.1, aggroRange: 20, attackRange: 5.6, attackCooldown: 2.8, telegraphSec: 0.55, style: 'scream',
};
