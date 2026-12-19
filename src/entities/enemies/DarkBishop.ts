import type { EnemyArchetype } from '../Enemy';
export const DARK_BISHOP: EnemyArchetype = {
  kind: 'dark_bishop', hp: 90, damage: 20, speed: 4.2, radius: 0.65, height: 2.5,
  weakness: 'holy', secondaryWeakness: 'fire', undead: true, flying: true, hoverHeight: 1.3, aggroRange: 24, attackRange: 18, preferredMinRange: 7, attackCooldown: 1.9, telegraphSec: 0.48, style: 'bishop',
};
