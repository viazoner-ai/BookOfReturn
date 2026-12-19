import * as THREE from 'three';
import type { PhysicsWorld } from '../game/Physics';
import { LevelBuilder, type BuiltLevel, type LevelCallbacks } from './LevelBuilder';
import { Maulotaur } from '../entities/bosses';

/**
 * Уровень 2. «Гнилые топи» (болото + пещера + руины)
 * Спицы: 3 (тропа через болото -> руины на западе, пещера на востоке, арена Маулотавра на севере).
 * Головоломки: A (рычаг на дальней колонне руин), D (плита в пещере + камень), E (секретная стена -> Жезл Искр).
 * Босс: Маулотавр (HP 150, открывается после 2 рычагов, дропает Страницу 2 + Кожаные перчатки).
 * Враги: 2 Ophidian, 2 CentaurArcher, 1 Stalker, 1 Ettin + Maulotaur.
 */
export function buildLevel2(physics: PhysicsWorld, cb: LevelCallbacks): BuiltLevel {
  const b = new LevelBuilder(physics, cb);
  b.spawnPos.set(0, 0.7, 16);
  b.spawnYaw = 0;
  b.initialObjective = 'Активируйте 2 рычага и добудьте Страницу II';

  // === POISON SWAMP BASIN (central + west trail) ===
  b.floor(-12, -0.4, 2, 56, 36, 'swamp_mud', 'poison', 1.0, null);
  b.liquid(-12, -0.35, 2, 56, 36, 'poison_water', 'poison');
  b.zone(0, 0, 4, 24, 32, 10, 'stone', 'Болотный настил');

  // Outer swamp boundaries
  b.wallX(-12, -0.4, 20, 56, 8, 'moss_stone');
  b.wallX(-12, -0.4, -16, 56, 8, 'moss_stone', 7, 5.2, 1.2, 12); // opening at x=0 to Maulotaur arena!
  b.wallZ(-40, -0.4, 2, 36, 8, 'moss_stone', 7, 5.2, 1.2, -2);   // opening at z=0 to Ruins
  b.wallZ(16, -0.4, 2, 36, 8, 'cave_rock', 6, 4.6, 1.2, -2);     // opening at z=0 to Cave

  // Starting wooden boardwalk & central hub deck (above poison water!)
  b.floor(0, 0.5, 13, 8, 12, 'wood', 'wood', 0.9);
  b.floor(0, 0.5, 0, 14, 14, 'wood', 'wood', 0.9);
  b.floor(0, 0.5, -11.5, 6.5, 9, 'wood', 'wood', 0.9);
  b.floor(11.5, 0.5, 0, 9, 5, 'wood', 'wood', 0.9); // east bridge to cave

  // Crossbow pickup right at start + antidote
  b.pickup({ kind: 'weapon', weaponId: 'crossbow', pos: new THREE.Vector3(0, 0.5, 11.5), label: 'Ручной арбалет [4]' });
  b.pickup({ kind: 'bolts', amount: 12, pos: new THREE.Vector3(2.2, 0.5, 10.5), label: 'Колчан стрел (+12)' });
  b.pickup({ kind: 'potion', potionType: 'antidote', pos: new THREE.Vector3(-2.6, 0.5, 13.5), label: 'Антидот' });
  b.pickup({ kind: 'potion', potionType: 'health', pos: new THREE.Vector3(2.6, 0.5, 13.5), label: 'Колба здоровья' });
  b.sign(-4.4, 2.2, 4.8, 0.22, '← РУИНЫ  ПЕЩЕРА →\n↑ СЕВЕРНЫЕ ВРАТА', 'ᛚ', '#b8f27c', 1.6, 0.5);
  b.brazier(-5, 0.5, -5, 0xa8ff44, true);
  b.brazier(5, 0.5, -5, 0xa8ff44, true);

  // === SPOKE 1 (WEST): ТРОПА ЧЕРЕЗ БОЛОТО (hummocks, quicksand, narrow planks) -> РУИНЫ ===
  b.floor(-10.5, 0.45, 0, 7, 3.2, 'wood', 'wood', 0.85);
  b.floor(-17.5, 0.45, -2.5, 5.2, 5.2, 'swamp_mud', 'grass', 0.85);
  b.floor(-23.5, 0.45, 1.8, 5.5, 5.5, 'swamp_mud', 'grass', 0.85);
  // Quicksand patch between hummocks
  b.floor(-20.5, 0.1, 0, 4.2, 4.2, 'quicksand', 'quicksand', 0.5, null);
  b.liquid(-20.5, 0.12, 0, 4.2, 4.2, 'quicksand', 'quicksand');
  b.floor(-30, 0.45, -1.0, 5.2, 4.8, 'swamp_mud', 'grass', 0.85);
  b.floor(-36.5, 0.5, 0, 7.5, 4.2, 'wood', 'wood', 0.9);
  b.tree(-16, -0.4, 9, 'swamp');
  b.tree(-28, -0.4, 10, 'swamp');
  b.tree(-24, -0.4, -10, 'swamp');
  b.tree(-12, -0.4, -10, 'swamp');

  // Raised Ruins (vertical stairs + pillars + Type A hidden lever 1)
  b.stairs(-43, 0, 0.5, 2.0, 5.8, 5.5, 'w', 'moss_stone');
  b.room(-54, 2.0, 0, 18, 18, 8, 'moss_stone', 'moss_stone', {
    openE: 6.5,
    openH: 5.5,
    zoneName: 'Затопленные руины',
  });
  b.pillar(-49, 2.0, -5, 0.9, 6.2, 'moss_stone');
  b.pillar(-49, 2.0, 5, 0.9, 6.2, 'moss_stone');
  b.pillar(-57.5, 2.0, -4.5, 1.1, 6.5, 'moss_stone'); // target column!
  b.pillar(-57.5, 2.0, 5, 0.9, 6.2, 'moss_stone');
  b.puzzle({
    id: 'l2_lever_ruins',
    puzzleType: 'A',
    pos: new THREE.Vector3(-59.1, 2.0, -4.5),
    rotY: -Math.PI * 0.5,
    label: 'Ржавый рычаг',
    countsForPortal: true,
    onActivate: () => {
      cb.addPortalSeal('l2_1');
      cb.addPuzzleSolved();
      cb.showBanner('Вдали прогремел каменный засов.', 'success');
    },
  });
  b.brazier(-54, 2.0, 0, 0xff9d3b, true);
  b.pickup({ kind: 'potion', potionType: 'health', pos: new THREE.Vector3(-58, 2.0, 6.8), label: 'Колба здоровья' });
  b.pickup({ kind: 'bolts', amount: 12, pos: new THREE.Vector3(-50, 2.0, 6.5), label: 'Колчан стрел (+12)' });

  // === SPOKE 2 (EAST): ПЕЩЕРА (Type D plate + stone -> Lever 2, Type E secret wall -> Spark Wand) ===
  b.stairs(20, 0, 0.5, -1.6, 5.4, 8, 'e', 'cave_rock');
  b.wallX(20, -1.6, -2.9, 8, 6.5, 'cave_rock');
  b.wallX(20, -1.6, 2.9, 8, 6.5, 'cave_rock');
  b.ceiling(20, 4.8, 0, 8, 6, 'cave_rock');

  b.room(33, -1.6, 0, 18, 16, 6.4, 'cave_rock', 'cave_rock', {
    openW: 5.5,
    openE: 4.5,
    openN: 4.2,
    openH: 4.2,
    ceil: 'cave_rock',
    zoneName: 'Болотная пещера',
  });
  b.brazier(29, -1.6, 4.5, 0xff8c24, true);
  b.brazier(37, -1.6, -4.5, 0xff8c24, true);

  // Pressure plate (Type D): weighted permanently by throwing a stone [G], or 9s latch when stepped on
  b.door('l2_niche_gate', 42, -1.6, 0, 0.6, 4.2, 4.5, 'gate');
  b.puzzle({
    id: 'l2_plate_cave',
    puzzleType: 'D',
    pos: new THREE.Vector3(33, -1.6, 3.2),
    label: 'Каменная плита',
    latchSeconds: 9,
    onActivate: () => {
      cb.openDoor('l2_niche_gate');
      cb.showBanner('Решётка в пещере со скрежетом поднялась.', 'info');
    },
    onDeactivate: () => {
      cb.closeDoor('l2_niche_gate');
    },
  });
  b.pickup({ kind: 'stone', pos: new THREE.Vector3(30.2, -1.6, 3.2), label: 'Камень' });
  b.pickup({ kind: 'stone', pos: new THREE.Vector3(31.0, -1.6, 4.5), label: 'Камень' });
  b.pickup({ kind: 'bolts', amount: 12, pos: new THREE.Vector3(27.5, -1.6, -4.5), label: 'Колчан стрел (+12)' });

  b.room(46, -1.6, 0, 8, 7, 5.2, 'cave_rock', 'cave_rock', {
    openW: 4.5,
    ceil: 'cave_rock',
    zoneName: 'Глубокая ниша',
  });
  b.puzzle({
    id: 'l2_lever_cave',
    puzzleType: 'A',
    pos: new THREE.Vector3(48.2, -1.6, 0),
    rotY: -Math.PI * 0.5,
    label: 'Ржавый рычаг',
    countsForPortal: true,
    onActivate: () => {
      cb.addPortalSeal('l2_2');
      cb.addPuzzleSolved();
      cb.openDoor('l2_niche_gate'); // prevent trapping player inside!
      const plate = b.puzzles.find((p) => p.id === 'l2_plate_cave');
      if (plate) plate.latchSeconds = 0;
      cb.showBanner('Вдали прогремел каменный засов.', 'success');
    },
  });

  // Secret destructible wall (Type E) on north side of cave -> Spark Wand (Staff Stage 2) + potions!
  b.puzzle({
    id: 'l2_secret_wall',
    puzzleType: 'E',
    pos: new THREE.Vector3(33, -1.6, -8),
    size: [4.2, 4.0, 1.0],
    hp: 18,
    label: 'Треснувшая стена',
    onActivate: () => {
      cb.addPuzzleSolved();
      cb.showBanner('Стена рухнула, открыв скрытый тайник!', 'gold');
    },
  });
  b.room(33, -1.6, -12.5, 8, 8, 5, 'cave_rock', 'cave_rock', {
    openS: 4.2,
    ceil: 'cave_rock',
    zoneName: 'Тайник пещеры',
  });
  b.pickup({ kind: 'part', partId: 'spark_wand', pos: new THREE.Vector3(33, -1.6, -13.5), label: 'Жезл Искр (Посох II)', isSecret: true });
  b.pickup({ kind: 'potion', potionType: 'speed', pos: new THREE.Vector3(35.5, -1.6, -13), label: 'Эликсир скорости' });

  // === SPOKE 3 (NORTH): АРЕНА МАУЛОТАВРА + ПОРТАЛ ===
  b.door('l2_arena_gate', 0, 0.5, -16, 7, 5.2, 0.6, 'gate');
  b.room(0, 0.5, -31, 26, 30, 8.5, 'moss_stone', 'moss_stone', {
    openS: 7,
    openN: 7,
    openH: 5.2,
    zoneName: 'Арена Маулотавра',
  });
  b.pillar(-8, 0.5, -25, 0.9, 6.5, 'moss_stone');
  b.pillar(8, 0.5, -25, 0.9, 6.5, 'moss_stone');
  b.pillar(-8, 0.5, -37, 0.9, 6.5, 'moss_stone');
  b.pillar(8, 0.5, -37, 0.9, 6.5, 'moss_stone');
  b.brazier(-10, 0.5, -31, 0xff5a1f, true);
  b.brazier(10, 0.5, -31, 0xff5a1f, true);
  b.pickup({ kind: 'health', amount: 35, pos: new THREE.Vector3(-10, 0.5, -20), label: 'Колба здоровья' });
  b.pickup({ kind: 'mana_flask', amount: 45, pos: new THREE.Vector3(10, 0.5, -20), label: 'Колба маны', respawnSec: 28 });
  b.pickup({ kind: 'mana_flask', amount: 40, pos: new THREE.Vector3(-53, 2.0, -6.5), label: 'Колба маны' });
  b.pickup({ kind: 'mana_flask', amount: 40, pos: new THREE.Vector3(38, -1.6, 5.2), label: 'Колба маны' });
  b.pickup({ kind: 'bolts', amount: 15, pos: new THREE.Vector3(-10, 0.5, -39), label: 'Колчан стрел (+15)' });
  b.pickup({ kind: 'bolts', amount: 12, pos: new THREE.Vector3(10, 0.5, -39), label: 'Колчан стрел (+12)' });

  // Portal alcove behind arena
  b.room(0, 0.5, -51, 12, 10, 8.5, 'moss_stone', 'moss_stone', {
    openS: 7,
    openH: 5.2,
    zoneName: 'Портал топей',
  });
  b.setPortal(0, 0.5, -52.5, 0, 2);

  // Boss: Maulotaur (behind arena gate, unlocks after both levers)
  b.addBoss(new Maulotaur(new THREE.Vector3(0, 0.5, -35)));
  b.onAllLevers = () => {
    cb.openDoor('l2_arena_gate');
    cb.activateBoss('maulotaur');
    cb.playSfx('boss_roar', 1.0);
    cb.showBanner('Решётка арены поднята! Маулотавр вышел на бой!', 'danger');
  };

  // === ENEMIES: 2 Ophidian, 2 CentaurArcher, 1 Stalker, 1 Ettin ===
  b.enemy('stalker', -17.5, 0.5, -2.5);
  b.enemy('ophidian', -23.5, 0.5, 1.8);
  b.enemy('ophidian', 32, -1.6, -2.5);
  b.enemy('centaur_archer', -51, 2.0, -3.5);
  b.enemy('centaur_archer', -53, 2.0, 4.5);
  b.enemy('ettin', 36, -1.6, 1.5);
  // Hidden Stalker guardians (behind cracked cave wall, lever 2 niche, behind ruins column)
  b.stalkerGuard(32.2, -1.6, -11.2, 32);
  b.stalkerGuard(45.5, -1.6, -0.5, 32);
  b.stalkerGuard(-60.2, 2.0, -2.2, 32);

  b.ambientMotes(0x9eff52, 110, 80, 7);

  return b.finalize(2, {
    skyTop: '#182419',
    skyMid: '#2e3f28',
    skyBottom: '#5a6b3e',
    fogColor: 0x263620,
    fogDensity: 0.017,
    hemiSky: 0x9ec47c,
    hemiGround: 0x2a2416,
    hemiIntensity: 1.05,
    sunColor: 0xd9e09b,
    sunIntensity: 1.35,
    sunPos: [-22, 38, 18],
    ambientColor: 0x4b5c3d,
    ambientIntensity: 0.55,
  });
}
