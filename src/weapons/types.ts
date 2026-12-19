import type { ElementType, WeaponId } from '../game/types';
import type { SfxKind } from '../game/Audio';

export interface FireWaveSpec {
  distance: number;
  speed: number;
  width: number;
  poolDps: number;
  poolDuration: number;
  height: number;
}

export interface WeaponSpec {
  id: WeaponId;
  stage: 1 | 2 | 3 | 4;
  isAlt?: boolean;
  mode: 'melee' | 'projectile' | 'cone' | 'chain' | 'wave' | 'tornado';
  damageMin: number;
  damageMax: number;
  cooldown: number;
  manaCost: number;
  boltCost?: number;
  element: ElementType;
  range: number;
  speed?: number;
  aoeRadius?: number;
  projectileCount?: number;
  spread?: number;
  freezeSec?: number;
  slowSec?: number;
  brittleSec?: number;
  brittleMult?: number;
  burnSec?: number;
  poisonSec?: number;
  poisonDps?: number;
  stunSec?: number;
  acidPool?: boolean;
  fireWave?: FireWaveSpec;
  piercing?: boolean;
  chainOnHit?: boolean;
  knockForce?: number;
  isIceOrb?: boolean;
  isEnergyOrb?: boolean;
  isDarkOrb?: boolean;
  isBlackHoleOrb?: boolean;
  lifestealPct?: number;
  blackHoleRadius?: number;
  blackHoleDuration?: number;
  blackHoleCollapseDmg?: number;
  gravity?: number;
  projLife?: number;
  canBlock?: boolean;
  blockReduction?: number;
  fireBlock?: boolean;
  magSize?: number;
  reloadSec?: number;
  color: number;
  sfx: SfxKind;
  isMeleeKill: boolean;
  isStaffKill?: boolean;
  isCrossbowKill?: boolean;
  teleportEnemies?: boolean;
}
