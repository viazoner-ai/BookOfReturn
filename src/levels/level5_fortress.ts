import * as THREE from 'three';
import type { PhysicsWorld } from '../game/Physics';
import { LevelBuilder, type BuiltLevel, type LevelCallbacks } from './LevelBuilder';
import { IronLich } from '../entities/bosses';
import { textures } from '../assets/procedural/textures';

/**
 * Уровень 5. «Крепость Чёрного Рыцаря» (экстерьер + интерьер)
 * Спицы: 4 (ров/стены, башня с винтовой лестницей, главный зал, подземелье + сокровищница).
 * Головоломки: A (рычаг за зубцом стены -> мост; скрытый рычаг на колонне зала по фреске -> люк),
 *              B (4 рычага в подземелье -> Железный лич), C (печать сокровищницы до смерти лича).
 * Босс: Железный лич (HP 250). Страница 5 — в сундуке сокровищницы!
 * Враги: 3 CentaurSwordsman, 2 Golem, 2 Revenant, 2 DarkBishop + IronLich.
 */
export function buildLevel5(physics: PhysicsWorld, cb: LevelCallbacks): BuiltLevel {
  const b = new LevelBuilder(physics, cb);
  b.spawnPos.set(0, 0.1, 25);
  b.spawnYaw = 0;
  b.initialObjective = 'Проникните в крепость, активируйте 2 рычага и найдите Страницу V';

  // Textured visual bed beneath the disconnected fortress platforms: makes the drop read as a deep ravine, not gray void.
  const ravineBed = new THREE.Mesh(
    new THREE.BoxGeometry(92, 0.35, 156),
    textures.getMaterial('dungeon_floor', 18, 30),
  );
  ravineBed.position.set(0, -22, -29);
  ravineBed.receiveShadow = true;
  b.group.add(ravineBed);

  // === EXTERIOR APPROACH & MOAT ===
  b.floor(0, 0, 23, 32, 14, 'castle_floor', 'stone');
  b.zone(0, 0, 23, 32, 14, 10, 'stone', 'Перед рвом крепости');
  b.wallX(0, 0, 30, 32, 8, 'castle_wall');
  b.wallZ(-16, -1.6, 19.5, 21, 10, 'castle_wall');
  b.wallZ(16, -1.6, 19.5, 21, 10, 'castle_wall');

  // Moat (z 9..16) with escape stairs on east side
  b.floor(0, -1.4, 12.5, 32, 7, 'swamp_mud', 'poison', 0.8, null);
  b.liquid(0, -1.2, 12.5, 32, 7, 'poison_water', 'poison');
  b.stairs(12, 14.5, -1.4, 0, 2.8, 3.4, 's', 'castle_wall');

  // Outer battlement merlon hiding drawbridge lever (Type A)
  b.wall(-9.5, 0, 19.0, 3.2, 2.4, 1.0, 'castle_wall', false);
  b.pickup({ kind: 'bolts', amount: 15, pos: new THREE.Vector3(6.5, 0, 23), label: 'Колчан стрел (+15)' });
  b.puzzle({
    id: 'l5_lever_bridge',
    puzzleType: 'A',
    pos: new THREE.Vector3(-9.5, 0, 17.9),
    rotY: Math.PI,
    label: 'Железный рычаг',
    onActivate: () => {
      cb.openDoor('l5_drawbridge');
      cb.addPuzzleSolved();
      cb.showBanner('Цепи загремели — подъёмный мост опущен!', 'success');
    },
  });

  // Fortress front curtain wall & drawbridge
  b.wallX(0, -1.4, 9, 32, 11, 'castle_wall', 6.4, 7.0, 1.4);
  b.drawbridge('l5_drawbridge', 0, 0, 12.5, 6.2, 7.2);
  b.brazier(-4.5, 0, 17.2, 0xff7b29, true);
  b.brazier(4.5, 0, 17.2, 0xff7b29, true);

  // === OUTER COURTYARD (x -16..16, z -11..9) ===
  b.floor(0, 0, -1, 32, 20, 'castle_floor', 'stone');
  b.zone(0, 0, -1, 32, 20, 12, 'stone', 'Двор крепости');
  b.wallZ(-16, 0, -1, 20, 10, 'castle_wall', 5.5, 4.8, 1.2, 1); // z=0 to West Tower
  b.wallZ(16, 0, -1, 20, 10, 'castle_wall');
  b.wallX(0, 0, -11, 32, 10, 'castle_wall', 6.4, 5.2, 1.2); // to Great Hall

  b.setPortal(0, 0, 0.5, 0, 2);
  b.sign(-14.8, 2.4, 3.8, Math.PI * 0.5, 'БАШНЯ', '↑', '#f0c878', 1.2);

  // East fortress rampart wall with stairs (verticality!)
  b.floor(12.5, 3.2, -1, 5.5, 18, 'castle_wall', 'stone', 3.2);
  b.stairs(6.75, 5.2, 0, 3.2, 3.2, 6.0, 'e', 'castle_wall');
  b.pickup({ kind: 'potion', potionType: 'holywater', pos: new THREE.Vector3(12.5, 3.2, -7), label: 'Святая вода' });
  b.pickup({ kind: 'potion', potionType: 'health', pos: new THREE.Vector3(12.5, 3.2, 5), label: 'Колба здоровья' });
  b.pickup({ kind: 'bolts', amount: 15, pos: new THREE.Vector3(12.5, 3.2, -3), label: 'Колчан стрел (+15)' });

  // === SPOKE 2 (WEST): БАШНЯ С ВИНТОВОЙ ЛЕСТНИЦЕЙ (y=0 -> y=5.0) ===
  b.room(-22, 0, 0, 12, 12, 11.5, 'castle_floor', 'castle_wall', {
    openE: 5.5,
    openH: 4.8,
    zoneName: 'Западная башня',
  });
  b.spiralStairs(-22, 0, 0, 5.0, 3.4, 1.0, 0, 'castle_wall');
  // Top platform on east-north side of tower
  b.floor(-18.2, 5.0, 0, 3.8, 6.5, 'castle_floor', 'stone', 0.4, null);
  b.puzzle({
    id: 'l5_lever_tower',
    puzzleType: 'A',
    pos: new THREE.Vector3(-17.1, 5.0, -2.0),
    rotY: -Math.PI * 0.5,
    label: 'Железный рычаг',
    countsForPortal: true,
    onActivate: () => {
      cb.openDoor('l5_hall_gate');
      cb.addPortalSeal('l5_1');
      cb.addPuzzleSolved();
      cb.showBanner('Во дворе внизу поднялись тяжёлые ворота.', 'success');
    },
  });
  b.brazier(-17.5, 5.0, 2.2, 0xff9436, true);

  // === SPOKE 3 (NORTH): ГЛАВНЫЙ ЗАЛ (interior, floor hatch to dungeon) ===
  b.door('l5_hall_gate', 0, 0, -11, 6.4, 5.2, 0.7, 'gate');
  // Build floor around stairwell hatch opening (x -3..3, z -33..-25)
  b.floor(0, 0, -18, 28, 14, 'castle_floor', 'stone');       // south part z -25..-11
  b.floor(-8.5, 0, -29, 11, 8, 'castle_floor', 'stone');     // west of hatch
  b.floor(8.5, 0, -29, 11, 8, 'castle_floor', 'stone');      // east of hatch
  b.wallZ(-14, 0, -22, 22, 9, 'castle_wall');
  b.wallZ(14, 0, -22, 22, 9, 'castle_wall');
  b.wallX(0, 0, -33, 28, 9, 'castle_wall');
  b.ceiling(0, 9, -22, 28, 22, 'castle_wall');
  b.zone(0, 0, -22, 28, 22, 9, 'stone', 'Главный зал');

  b.pillar(-7, 0, -17, 1.0, 9, 'castle_wall');
  b.pillar(7, 0, -17, 1.0, 9, 'castle_wall');
  b.pillar(-7, 0, -25, 1.0, 9, 'castle_wall');
  b.pillar(7, 0, -25, 1.05, 9, 'castle_wall'); // target column!
  b.brazier(-4.5, 0, -21, 0xff8c24, true);
  b.brazier(4.5, 0, -21, 0xff8c24, true);

  b.pickup({ kind: 'bolts', amount: 15, pos: new THREE.Vector3(-10.5, 0, -15), label: 'Колчан стрел (+15)' });
  b.puzzle({
    id: 'l5_lever_col',
    puzzleType: 'A',
    pos: new THREE.Vector3(8.55, 0, -25),
    rotY: Math.PI * 0.5,
    label: 'Железный рычаг',
    countsForPortal: true,
    onActivate: () => {
      cb.openDoor('l5_hatch');
      cb.addPortalSeal('l5_2');
      cb.addPuzzleSolved();
      cb.showBanner('В полу зала со скрежетом сдвинулась решётка.', 'success');
    },
  });

  // Floor hatch & descending stairs to dungeon (y=0 -> y=-4.5)
  b.door('l5_hatch', 0, -0.25, -29, 6.0, 0.35, 8.0, 'hatch', [6.4, 0, 0]);
  b.stairs(0, -31, 0, -4.5, 5.6, 12, 'n', 'dungeon_floor');
  b.wallZ(-3.1, -4.5, -31, 12, 4.5, 'dungeon_wall');
  b.wallZ(3.1, -4.5, -31, 12, 4.5, 'dungeon_wall');
  b.wallX(0, -4.5, -25, 6.2, 4.5, 'dungeon_wall');

  // === SPOKE 4: ПОДЗЕМЕЛЬЕ (Type B 4-lever sequence) ===
  b.room(0, -4.5, -46, 26, 18, 6.8, 'dungeon_floor', 'dungeon_wall', {
    openS: 5.6,
    openN: 6.0,
    openH: 4.5,
    ceil: 'dungeon_wall',
    zoneName: 'Подземелье замка',
  });
  b.brazier(-8, -4.5, -42, 0x38bdf8, true);
  b.brazier(8, -4.5, -42, 0x38bdf8, true);

  // Pickups: Lightning Wand + Ether Crystal
  b.pickup({ kind: 'part', partId: 'lightning_wand', pos: new THREE.Vector3(-9.5, -4.5, -46), label: 'Жезл Молний' });
  b.pickup({ kind: 'part', partId: 'ether_crystal', pos: new THREE.Vector3(9.5, -4.5, -46), label: 'Эфирный кристалл (для Посоха III)' });
  b.pickup({ kind: 'mana_flask', amount: 50, pos: new THREE.Vector3(0, -4.5, -42), label: 'Колба маны' });
  b.pickup({ kind: 'mana_flask', amount: 45, pos: new THREE.Vector3(-10, 0, 4), label: 'Колба маны' });
  b.pickup({ kind: 'mana_flask', amount: 45, pos: new THREE.Vector3(10.5, 0, -15), label: 'Колба маны' });
  b.pickup({ kind: 'mana_flask', amount: 55, pos: new THREE.Vector3(0, -4.5, -75), label: 'Колба маны', respawnSec: 26 });

  // Wall/floor rune order: I Fire -> II Ice -> III Lightning -> IV Dark
  b.floorRune(-4.5, -4.5, -46.5, 'fire', 'I', 1.45);
  b.floorRune(-1.5, -4.5, -46.5, 'ice', 'II', 1.45);
  b.floorRune(1.5, -4.5, -46.5, 'lightning', 'III', 1.45);
  b.floorRune(4.5, -4.5, -46.5, 'dark', 'IV', 1.45);

  b.puzzle({ id: 'l5_s_lit', puzzleType: 'B', pos: new THREE.Vector3(-9, -4.5, -53.5), label: 'Рычаг: Молния', sequenceGroup: 'l5_dung', sequenceElement: 'lightning' });
  b.puzzle({ id: 'l5_s_fire', puzzleType: 'B', pos: new THREE.Vector3(-5, -4.5, -53.5), label: 'Рычаг: Огонь', sequenceGroup: 'l5_dung', sequenceElement: 'fire' });
  b.puzzle({ id: 'l5_s_dark', puzzleType: 'B', pos: new THREE.Vector3(5, -4.5, -53.5), label: 'Рычаг: Тьма', sequenceGroup: 'l5_dung', sequenceElement: 'dark' });
  b.puzzle({ id: 'l5_s_ice', puzzleType: 'B', pos: new THREE.Vector3(9, -4.5, -53.5), label: 'Рычаг: Лёд', sequenceGroup: 'l5_dung', sequenceElement: 'ice' });

  b.sequences.set('l5_dung', {
    group: 'l5_dung',
    order: ['fire', 'ice', 'lightning', 'dark'],
    progress: 0,
    solved: false,
    onSolved: () => {
      cb.openDoor('l5_lich_door');
      cb.addPuzzleSolved();
      cb.showBanner('Дверь к Железному личу открыта!', 'danger');
    },
  });

  // === IRON LICH HALL ===
  b.door('l5_lich_door', 0, -4.5, -55, 6.0, 4.5, 0.7, 'gate');
  b.room(0, -4.5, -67, 26, 24, 8.2, 'dungeon_floor', 'dungeon_wall', {
    openS: 6.0,
    openN: 5.5,
    openH: 4.5,
    ceil: 'dungeon_wall',
    zoneName: 'Зал Железного лича',
  });
  b.brazier(-9, -4.5, -67, 0xb44cff, true);
  b.brazier(9, -4.5, -67, 0xb44cff, true);
  b.pickup({ kind: 'health', amount: 40, pos: new THREE.Vector3(-10, -4.5, -59), label: 'Колба здоровья' });
  b.pickup({ kind: 'potion', potionType: 'holywater', pos: new THREE.Vector3(10, -4.5, -59), label: 'Святая вода' });
  b.pickup({ kind: 'bolts', amount: 18, pos: new THREE.Vector3(-10, -4.5, -73), label: 'Колчан стрел (+18)' });
  b.pickup({ kind: 'bolts', amount: 15, pos: new THREE.Vector3(10, -4.5, -73), label: 'Колчан стрел (+15)' });

  const lichAnchors = [
    new THREE.Vector3(0, -4.2, -71),
    new THREE.Vector3(-8, -4.2, -64),
    new THREE.Vector3(8, -4.2, -64),
    new THREE.Vector3(0, -4.2, -61),
  ];
  b.addBoss(new IronLich(lichAnchors[0], lichAnchors));
  b.trigger('l5_lich_start', 0, -4.5, -61, 20, 6, 8, () => {
    cb.activateBoss('iron_lich');
    cb.playSfx('boss_roar', 1.0);
    cb.showBanner('Железный лич пробудился! Сокровищница запечатана, пока он жив.', 'danger');
  });

  // === TREASURY (sealed until Iron Lich dies; Page 5 is in a CHEST!) ===
  b.door('treasury_door', 0, -4.5, -79, 5.5, 4.5, 0.5, 'seal');
  b.room(0, -4.5, -86, 16, 14, 6.8, 'castle_floor', 'castle_wall', {
    openS: 5.5,
    ceil: 'castle_wall',
    zoneName: 'Сокровищница',
  });
  b.pillar(-5.5, -4.5, -86, 0.7, 6.8, 'gold_trim');
  b.pillar(5.5, -4.5, -86, 0.7, 6.8, 'gold_trim');
  b.pickup({ kind: 'chest_page', pageNumber: 5, pos: new THREE.Vector3(0, -4.5, -89), label: 'Сундук: Страница V' });
  b.pickup({ kind: 'weapon', weaponId: 'firebook', pos: new THREE.Vector3(-3.8, -4.5, -87), label: 'Книга Огня [5]' });
  b.pickup({ kind: 'potion', potionType: 'health', pos: new THREE.Vector3(3.8, -4.5, -87), label: 'Зелье лечения' });

  // === ENEMIES: 3 CentaurSwordsman, 2 Golem, 2 Revenant, 2 DarkBishop ===
  b.enemy('centaur_swordsman', -6, 0, -4);
  b.enemy('centaur_swordsman', 6, 0, -4);
  b.enemy('centaur_swordsman', 12.5, 3.2, -1);
  b.enemy('golem', -4, 0, -20);
  b.enemy('golem', 4, 0, -22);
  b.enemy('revenant', -6, -4.5, -45);
  b.enemy('revenant', 6, -4.5, -45);
  b.enemy('dark_bishop', -8, 1.0, -28);
  b.enemy('dark_bishop', 0, -3.5, -49);
  // Hidden Stalker guardians (drawbridge lever, Great Hall column lever, Treasury Page V chest)
  b.stalkerGuard(-13.2, 0, 18.2, 48);
  b.stalkerGuard(10.6, 0, -26.2, 48);
  b.stalkerGuard(-2.2, -4.5, -84.5, 52);
  b.stalkerGuard(2.2, -4.5, -84.5, 52);

  b.ambientMotes(0xffb870, 90, 70, 12);

  return b.finalize(5, {
    skyTop: '#161522',
    skyMid: '#3b2d3e',
    skyBottom: '#6e4742',
    fogColor: 0x2b232e,
    fogDensity: 0.013,
    hemiSky: 0xd4b8c7,
    hemiGround: 0x292220,
    hemiIntensity: 1.15,
    sunColor: 0xffc79e,
    sunIntensity: 1.55,
    sunPos: [-28, 46, 26],
    ambientColor: 0x5c5059,
    ambientIntensity: 0.6,
  });
}
