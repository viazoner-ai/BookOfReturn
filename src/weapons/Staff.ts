import type { StaffAltMode } from '../game/types';
import type { WeaponSpec } from './types';

/**
 * Посох — стихия ЭНЕРГИИ / МОЛНИИ / ЭФИРА И ВЕТРА.
 * I: ЛКМ — удар вблизи.
 * II: ЛКМ — сгустки энергии (молния).
 * III: ЛКМ — усиленные сгустки энергии; ПКМ — эфирная волна (пронзающая дуга + отброс).
 * IV: ЛКМ — грозовые сгустки с цепной искрой; ПКМ — воздушный смерч или эфирная волна ([R]).
 */
export function getStaffSpec(
  stage: 1 | 2 | 3 | 4,
  mana: number,
  altMode = false,
  staffAltMode: StaffAltMode = 'tornado'
): WeaponSpec {
  if (altMode && stage >= 3) {
    if (stage === 4 && staffAltMode === 'tornado') {
      return {
        id: 'staff',
        stage: 4,
        isAlt: true,
        mode: 'tornado',
        damageMin: 20, // DPS
        damageMax: 24,
        cooldown: 1.15,
        manaCost: 12,
        element: 'lightning',
        range: 28,
        speed: 7.2,
        aoeRadius: 4.2,
        stunSec: 1.0,
        color: 0x99f6ff,
        sfx: 'wind',
        isMeleeKill: false,
        isStaffKill: true,
      };
    }
    // Ether wave (Stage III, or Stage IV when toggled to 'wave')
    return {
      id: 'staff',
      stage,
      isAlt: true,
      mode: 'wave',
      damageMin: stage === 4 ? 36 : 26,
      damageMax: stage === 4 ? 42 : 30,
      cooldown: 0.78,
      manaCost: 9,
      element: 'arcane',
      range: 34,
      speed: 24,
      aoeRadius: 2.6,
      piercing: true,
      knockForce: 11,
      stunSec: stage === 4 ? 0.9 : 0.4,
      color: stage === 4 ? 0x70f0ff : 0x5efce8,
      sfx: 'wind',
      isMeleeKill: false,
      isStaffKill: true,
    };
  }

  if (stage === 4 && mana >= 5) {
    return {
      id: 'staff',
      stage: 4,
      mode: 'projectile',
      damageMin: 24,
      damageMax: 28,
      cooldown: 0.36,
      manaCost: 5,
      element: 'lightning',
      range: 46,
      speed: 34,
      aoeRadius: 2.0,
      chainOnHit: true,
      isEnergyOrb: true,
      stunSec: 0.6,
      color: 0x70e4ff,
      sfx: 'lightning',
      isMeleeKill: false,
      isStaffKill: true,
    };
  }
  if (stage >= 3 && mana >= 4) {
    return {
      id: 'staff',
      stage: 3,
      mode: 'projectile',
      damageMin: 18,
      damageMax: 22,
      cooldown: 0.38,
      manaCost: 4,
      element: 'lightning',
      range: 42,
      speed: 32,
      aoeRadius: 2.2,
      isEnergyOrb: true,
      color: 0x5efce8,
      sfx: 'lightning',
      isMeleeKill: false,
      isStaffKill: true,
    };
  }
  if (stage >= 2 && mana >= 2) {
    return {
      id: 'staff',
      stage: 2,
      mode: 'projectile',
      damageMin: 10,
      damageMax: 12,
      cooldown: 0.3,
      manaCost: 2,
      element: 'lightning',
      range: 40,
      speed: 34,
      isEnergyOrb: true,
      color: 0xffe44d,
      sfx: 'lightning',
      isMeleeKill: false,
      isStaffKill: true,
    };
  }
  return {
    id: 'staff',
    stage: 1,
    mode: 'melee',
    damageMin: stage >= 3 ? 13 : 10,
    damageMax: stage >= 3 ? 15 : 10,
    cooldown: 0.44,
    manaCost: 0,
    element: 'physical',
    range: 3.7,
    color: 0xc89d6c,
    sfx: 'swing',
    isMeleeKill: true,
    isStaffKill: true,
  };
}
