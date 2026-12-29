import * as THREE from 'three';
import type { EnemyKind } from '../../game/types';
import { Enemy, type EnemyArchetype } from '../Enemy';
import { STALKER } from './Stalker';
import { ETTIN } from './Ettin';
import { CENTAUR_ARCHER } from './CentaurArcher';
import { CENTAUR_SWORDSMAN } from './CentaurSwordsman';
import { OPHIDIAN } from './Ophidian';
import { SLAUGHTAUR } from './Slaughtaur';
import { GOLEM } from './Golem';
import { REVENANT } from './Revenant';
import { BANSHEE } from './Banshee';
import { AFRIT } from './Afrit';
import { DARK_BISHOP } from './DarkBishop';
import { WENDIGO } from './Wendigo';
import { CHAOS_SERPENT } from './ChaosSerpent';

const REIVER: EnemyArchetype = {
  kind: 'reiver', hp: 55, damage: 12, speed: 4.7, radius: 0.6, height: 2.25,
  weakness: 'fire', undead: true, flying: true, hoverHeight: 0.9, aggroRange: 20, attackRange: 12, attackCooldown: 1.75, telegraphSec: 0.4, style: 'fireball',
};

const SKELETON_GUARD: EnemyArchetype = {
  kind: 'skeleton_guard', hp: 30, damage: 9, speed: 5.2, radius: 0.55, height: 2.2,
  weakness: 'holy', secondaryWeakness: 'fire', undead: true, aggroRange: 24, attackRange: 2.3, attackCooldown: 1.1, telegraphSec: 0.3, style: 'melee',
};

const MONKEY: EnemyArchetype = {
  kind: 'monkey', hp: 28, damage: 13, speed: 12.5, radius: 0.4, height: 1.55,
  weakness: 'fire', secondaryWeakness: 'ice', flying: true, hoverHeight: 5.1,
  aggroRange: 11, attackRange: 18, attackCooldown: 2.2, telegraphSec: 0.22, style: 'coconut',
};

export const ENEMY_ARCHETYPES: Record<EnemyKind, EnemyArchetype> = {
  stalker: STALKER,
  ettin: ETTIN,
  centaur_archer: CENTAUR_ARCHER,
  centaur_swordsman: CENTAUR_SWORDSMAN,
  ophidian: OPHIDIAN,
  slaughtaur: SLAUGHTAUR,
  golem: GOLEM,
  revenant: REVENANT,
  banshee: BANSHEE,
  afrit: AFRIT,
  dark_bishop: DARK_BISHOP,
  wendigo: WENDIGO,
  chaos_serpent: CHAOS_SERPENT,
  reiver: REIVER,
  skeleton_guard: SKELETON_GUARD,
  monkey: MONKEY,
};

export function createEnemy(kind: EnemyKind, pos: THREE.Vector3, tag?: string): Enemy {
  const e = new Enemy(ENEMY_ARCHETYPES[kind], pos);
  e.tag = tag;
  return e;
}
