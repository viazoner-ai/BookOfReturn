import type { EnemyArchetype } from '../Enemy';
export const REVENANT: EnemyArchetype = {
  kind: 'revenant', hp: 70, damage: 15, speed: 5.0, radius: 0.62, height: 2.35,
  weakness: 'lightning', undead: true, aggroRange: 20, attackRange: 2.5, attackCooldown: 1.2, telegraphSec: 0.35, style: 'teleport_melee',
};
