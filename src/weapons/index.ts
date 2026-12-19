import type { AchievementStats, StaffAltMode, UpgradePartId, WeaponId, WeaponProgress } from '../game/types';
import type { WeaponSpec } from './types';
import { getFistsSpec } from './Fists';
import { getStaffSpec } from './Staff';
import { getSlingshotSpec } from './Slingshot';
import { getCrossbowSpec } from './Crossbow';
import { getFireBookSpec } from './FireBook';
import { getAcidWandSpec } from './AcidWand';
import { getIceSphereSpec } from './IceSphere';
import { getPortalArtifactSpec } from './PortalArtifact';
import { getDarkMatterSpec } from './DarkMatter';

export const WEAPON_ORDER: WeaponId[] = [
  'fists',
  'staff',
  'slingshot',
  'crossbow',
  'firebook',
  'acidwand',
  'icesphere',
  'portalartifact',
  'darkmatter',
];

export function hasWeaponAltAttack(id: WeaponId, prog: WeaponProgress): boolean {
  if (!prog.unlocked) return false;
  switch (id) {
    case 'fists':
      return prog.stage >= 2;
    case 'staff':
      return prog.stage >= 3;
    case 'slingshot':
      return prog.stage >= 2;
    case 'crossbow':
      return true;
    case 'portalartifact':
    case 'darkmatter':
      return true;
    default:
      return false;
  }
}

export function resolveWeaponSpec(
  id: WeaponId,
  prog: WeaponProgress,
  mana: number,
  altMode = false,
  staffAltMode: StaffAltMode = 'tornado'
): WeaponSpec {
  switch (id) {
    case 'fists':
      return getFistsSpec(prog.stage, altMode, mana);
    case 'staff':
      return getStaffSpec(prog.stage, mana, altMode, staffAltMode);
    case 'slingshot':
      return getSlingshotSpec(prog.stage, mana, altMode);
    case 'crossbow':
      return getCrossbowSpec(prog.stage, Boolean(prog.flurry), altMode);
    case 'firebook':
      return getFireBookSpec(prog.stage);
    case 'acidwand':
      return getAcidWandSpec(prog.stage);
    case 'icesphere':
      return getIceSphereSpec(prog.stage);
    case 'portalartifact':
      return getPortalArtifactSpec(altMode);
    case 'darkmatter':
      return getDarkMatterSpec(altMode);
  }
}

/**
 * Evaluates all weapon upgrade rules (pickups + achievements) and returns Russian unlock messages.
 */
export function evaluateWeaponUpgrades(
  weapons: Record<WeaponId, WeaponProgress>,
  parts: Set<UpgradePartId>,
  stats: AchievementStats
): string[] {
  const unlocked: string[] = [];

  // Fists (Fire + Block on RMB)
  if (parts.has('leather_gloves') && weapons.fists.stage < 2) {
    weapons.fists.stage = 2;
    unlocked.push('Перчатки II (Огонь): ПКМ — огненная волна по земле и блок при удержании!');
  }
  if (stats.meleeKills >= 20 && weapons.fists.stage < 3) {
    weapons.fists.stage = 3;
    unlocked.push('Достижение! Огненные перчатки III: комбо-волна и пламя по земле на 14 м!');
  }
  if (stats.fistsOnlyBossKilled && parts.has('rune_stone') && weapons.fists.stage < 4) {
    weapons.fists.stage = 4;
    unlocked.push('Перчатки Инферно IV: волна инферно на 17 м и огненный блок −70%!');
  }

  // Staff (Melee -> Energy bolts -> Ether wave -> Air tornado)
  if ((parts.has('spark_wand') || parts.has('lightning_wand')) && weapons.staff.stage < 2) {
    weapons.staff.stage = 2;
    unlocked.push('Посох II (Жезл Энергии): ЛКМ стреляет сгустками энергии!');
  }
  if (stats.staffKills >= 30 && parts.has('ether_crystal') && weapons.staff.stage < 3) {
    weapons.staff.stage = 3;
    unlocked.push('Достижение! Эфирный посох III: ПКМ выпускает эфирную волну!');
  }
  if (parts.has('storm_staff') && weapons.staff.stage < 4) {
    weapons.staff.stage = 4;
    unlocked.push('Посох Бури IV: ПКМ — воздушный смерч или эфирная волна ([R])!');
  }

  // Slingshot (Ice orbs on RMB: freeze + slow + brittle)
  if (parts.has('magic_crystal') && weapons.slingshot.unlocked && weapons.slingshot.stage < 2) {
    weapons.slingshot.stage = 2;
    unlocked.push('Рогатка II (Лёд): ПКМ — ледяной шар (заморозка, замедление, хрупкость +50%)!');
  }
  if (stats.weakpointHits >= 10 && parts.has('unstable_crystal') && weapons.slingshot.unlocked && weapons.slingshot.stage < 4) {
    weapons.slingshot.stage = 4;
    unlocked.push('Достижение! Вьюжная рогатка IV: разрывной лёд и хрупкость +65%!');
  }

  // Crossbow (Acid -> Poison -> Plague + RMB 3-bolt volley)
  if (parts.has('crossbow_mag') && weapons.crossbow.unlocked && weapons.crossbow.stage < 2) {
    weapons.crossbow.stage = 2;
    unlocked.push('Арбалет II: добавлен урон кислотой и магазин на 8 стрел! ПКМ — 3 стрелы.');
  }
  if (parts.has('crossbow_mech') && weapons.crossbow.unlocked && weapons.crossbow.stage < 3) {
    weapons.crossbow.stage = 3;
    unlocked.push('Арбалет III: стрелы теперь отравляют врагов (6/с), магазин 20!');
  }
  if (stats.crossbowKills >= 15 && parts.has('acid_tip') && weapons.crossbow.unlocked && weapons.crossbow.stage < 4) {
    weapons.crossbow.stage = 4;
    unlocked.push('Достижение! Чумной арбалет IV: сильный яд и лужи кислоты!');
  }
  if (parts.has('flurry_barrel') && weapons.crossbow.unlocked && !weapons.crossbow.flurry) {
    weapons.crossbow.flurry = true;
    unlocked.push('Арбалет улучшен: ствол «Шквал» (+25% урона и скорострельность)!');
  }

  return unlocked;
}

export type { WeaponSpec };
