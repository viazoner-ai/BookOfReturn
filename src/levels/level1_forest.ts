import * as THREE from 'three';
import type { PhysicsWorld } from '../game/Physics';
import { LevelBuilder, type BuiltLevel, type LevelCallbacks } from './LevelBuilder';
import { textures } from '../assets/procedural/textures';

/**
 * Уровень 1. «Пробуждение» (лес)
 * Спицы: 2 (лесной проход — запад, пещера — восток) + секретная тропа за водопадом (северо-запад).
 * Головоломки: A (рычаг за великим дубом), E (разрушаемая стена в пещере), D (плита перед водопадом -> страница 1).
 * Враги: 3 Stalker, 1 Ettin. Оружие: Slingshot.
 */
export function buildLevel1(physics: PhysicsWorld, cb: LevelCallbacks): BuiltLevel {
  const b = new LevelBuilder(physics, cb);
  b.spawnPos.set(0, 0.1, 14);
  b.spawnYaw = 0;
  b.menuOrbitCenter.set(0, 2.8, -2);
  b.initialObjective = 'Исследуйте лес, активируйте 2 рычага и найдите Страницу I';

  // === CENTRAL HUB (clearing: x -14..14, z -16..20) ===
  b.floor(0, 0, 2, 28, 36, 'grass', 'grass');
  // Cobblestone plaza under portal
  b.floor(0, 0.05, -8, 12, 12, 'moss_stone', 'stone', 0.3, null);
  b.zone(0, 0, 2, 28, 36, 12, 'grass', 'Центральная поляна');

  // Hub perimeter cliffs with openings: West (forest), East (cave), North-West (waterfall alcove)
  b.wallX(0, 0, 20, 28, 8, 'moss_stone');
  b.wallX(0, 0, -16, 28, 9, 'cave_rock', 6, 5.2, 1.2, -8); // opening at x=-8 for waterfall!
  b.wallZ(-14, 0, 2, 36, 8, 'moss_stone', 6, 5, 1.2, -2);  // opening at z=0 to forest spoke
  b.wallZ(14, 0, 2, 36, 8, 'cave_rock', 6, 4.6, 1.2, -2);  // opening at z=0 to cave spoke

  // Elevated stone overlook (vertical connection) on south-east of hub
  b.floor(9, 2.0, 12, 7, 6, 'moss_stone', 'stone', 2.0);
  b.stairs(9, 6.2, 0, 2.0, 3.2, 5.5, 's', 'moss_stone');
  b.pickup({ kind: 'potion', potionType: 'health', pos: new THREE.Vector3(9, 2.0, 13), label: 'Зелье лечения' });

  // Central Portal (dormant, 2 levers)
  b.setPortal(0, 0.05, -9, 0, 2);
  b.brazier(-4.2, 0.05, -6.5, 0xff9d3b, true);
  b.brazier(4.2, 0.05, -6.5, 0xff9d3b, true);
  b.brazier(-3.5, 0, 10, 0xff9d3b, false);
  b.brazier(3.5, 0, 10, 0xff9d3b, false);

  // Starting Amulet & Slingshot on the clearing
  b.pickup({ kind: 'amulet', pos: new THREE.Vector3(-2.0, 0, 9.5), label: 'Амулет Возвращения' });
  b.pickup({ kind: 'weapon', weaponId: 'slingshot', pos: new THREE.Vector3(2.2, 0, 9.5), label: 'Рогатка [3]' });
  b.sign(-4.4, 1.7, 5.2, 0.22, '← ЛЕС   ПЕЩЕРА →', 'ᛉ', '#a7f3b8', 1.6, 0);

  // Decorative hub trees (clear of sightlines)
  b.tree(-10.5, 0, 13, 'oak');
  b.tree(-10.5, 0, -7, 'oak');
  b.tree(10.2, 0, -10, 'oak');
  b.tree(-10.5, 0, 6.5, 'oak');

  // === WATERFALL SECRET (Type D — pressure plate -> chest with Page 1) ===
  b.room(-8, 0, -22, 10, 12, 6, 'cave_rock', 'cave_rock', {
    openS: 6,
    openH: 5.2,
    ceil: 'cave_rock',
    zoneName: 'Грот за водопадом',
  });
  b.liquid(-8, 0.02, -14.2, 7.5, 3.6, 'heal_water', 'heal');
  b.door('l1_waterfall', -8, 0, -16, 6, 5.4, 0.6, 'waterfall', [0, 5.6, 0]);
  b.puzzle({
    id: 'l1_plate_wf',
    puzzleType: 'D',
    pos: new THREE.Vector3(-8, 0, -11.8),
    label: 'Каменная плита',
    latchSeconds: 0, // permanent once stepped on or weighted
    onActivate: () => {
      cb.openDoor('l1_waterfall');
      cb.addPuzzleSolved();
      cb.showBanner('Воды водопада расступились...', 'success');
    },
  });
  b.pickup({ kind: 'stone', pos: new THREE.Vector3(-5.2, 0, -11.5), label: 'Тяжёлый камень [G]' });
  b.pickup({
    kind: 'chest_page',
    pageNumber: 1,
    pos: new THREE.Vector3(-8, 0, -24.5),
    label: 'Сундук: Страница I',
    isSecret: true,
  });
  b.brazier(-10.8, 0, -23.5, 0x4fd8ff, true);

  // === SPOKE 1 (WEST): ЛЕСНОЙ ПРОХОД + ВЕЛИКИЙ ДУБ (Type A) ===
  b.arch(-14, 0, 0, 5.8, 4.8, Math.PI * 0.5, 'moss_stone');
  b.floor(-22, 0, 0, 16, 7, 'grass', 'grass');
  b.wallX(-22, 0, -3.5, 16, 6, 'moss_stone');
  b.wallX(-22, 0, 3.5, 16, 6, 'moss_stone');
  // Fallen logs (jumpable/walk-around narrow trail)
  const logMat = textures.getMaterial('bark', 1, 2);
  for (const [lx, lz] of [[-18.5, -1.2], [-24, 1.3]] as const) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 3.6, 8), logMat);
    log.rotation.x = Math.PI * 0.5;
    log.position.set(lx, 0.42, lz);
    b.group.add(log);
    physics.addBox(lx, 0.42, lz, 0.9, 0.84, 3.6, 'wood');
  }
  // Slight raised oak clearing
  b.stairs(-28.5, 0, 0, 1.2, 5.5, 3.6, 'w', 'moss_stone');
  b.room(-39, 1.2, 0, 18, 18, 8, 'grass', 'moss_stone', {
    surface: 'grass',
    openE: 6,
    openH: 5.5,
    zoneName: 'Поляна Великого дуба',
  });
  // Giant oak in center; lever 1 hidden strictly on its far west side (Type A)!
  b.tree(-39, 1.2, 0, 'giant_oak', true);
  b.puzzle({
    id: 'l1_lever_oak',
    puzzleType: 'A',
    pos: new THREE.Vector3(-40.8, 1.2, 0),
    rotY: -Math.PI * 0.5,
    label: 'Древний рычаг',
    countsForPortal: true,
    onActivate: () => {
      cb.addPortalSeal('l1_1');
      cb.addPuzzleSolved();
      cb.showBanner('Механизм сработал. На портале зажглась руна.', 'success');
    },
  });
  b.tree(-44.5, 1.2, -5.5, 'oak');
  b.tree(-44.5, 1.2, 5.5, 'oak');
  b.brazier(-34, 1.2, -4.5, 0xff9d3b, true);
  b.pickup({ kind: 'health', amount: 30, pos: new THREE.Vector3(-39, 1.2, 6.2), label: 'Колба здоровья' });
  b.pickup({ kind: 'mana_flask', amount: 40, pos: new THREE.Vector3(7.5, 0, -4), label: 'Колба маны' });
  b.pickup({ kind: 'mana_flask', amount: 40, pos: new THREE.Vector3(31, -2.4, 5.5), label: 'Колба маны' });

  // === SPOKE 2 (EAST): ПЕЩЕРА (descent + ledges + Type E destructible wall) ===
  b.arch(14, 0, 0, 5.8, 4.6, Math.PI * 0.5, 'cave_rock');
  b.stairs(19, 0, 0, -2.4, 5.6, 10, 'e', 'cave_rock');
  b.wallX(19, -2.4, -3.0, 10, 7.5, 'cave_rock');
  b.wallX(19, -2.4, 3.0, 10, 7.5, 'cave_rock');
  b.ceiling(19, 4.6, 0, 10, 6.5, 'cave_rock');

  b.room(33, -2.4, 0, 18, 16, 6.8, 'cave_rock', 'cave_rock', {
    openW: 5.6,
    openE: 4.4,
    openH: 4.4,
    ceil: 'cave_rock',
    zoneName: 'Восточная пещера',
  });
  // Cave ledge with bonus potion (vertical jumpable ledge)
  b.floor(31, -1.2, -5.5, 7, 3.5, 'cave_rock', 'stone', 1.2, null);
  b.floor(26.5, -1.8, -5.5, 2.5, 3.0, 'cave_rock', 'stone', 0.6, null);
  b.pickup({ kind: 'potion', potionType: 'firebomb', pos: new THREE.Vector3(33, -1.2, -5.5), label: 'Огненная бомба' });
  b.brazier(28, -2.4, 4.5, 0xff8c24, true);
  b.brazier(38, -2.4, -4.5, 0xff8c24, true);

  // Destructible cracked wall (Type E) sealing the east niche with Lever 2
  b.puzzle({
    id: 'l1_cracked_wall',
    puzzleType: 'E',
    pos: new THREE.Vector3(42, -2.4, 0),
    size: [1.0, 4.2, 4.4],
    hp: 15,
    label: 'Треснувшая стена',
    onActivate: () => {
      cb.addPuzzleSolved();
      cb.showBanner('Старая кладка обрушилась!', 'info');
    },
  });
  b.room(46.5, -2.4, 0, 8, 7, 5.2, 'cave_rock', 'cave_rock', {
    openW: 4.4,
    openH: 4.2,
    ceil: 'cave_rock',
    zoneName: 'Тайная ниша пещеры',
  });
  b.puzzle({
    id: 'l1_lever_cave',
    puzzleType: 'A',
    pos: new THREE.Vector3(48.8, -2.4, 0),
    rotY: -Math.PI * 0.5,
    label: 'Древний рычаг',
    countsForPortal: true,
    onActivate: () => {
      cb.addPortalSeal('l1_2');
      cb.showBanner('Механизм сработал. На портале зажглась руна.', 'success');
    },
  });
  b.brazier(46.5, -2.4, 2.2, 0xffb347, true);

  // === ENEMIES: 3 Stalker, 1 Ettin + hidden Stalker guardians ===
  b.enemy('stalker', -21, 0, 0);
  b.enemy('stalker', -36, 1.2, -5);
  b.enemy('stalker', 30, -2.4, 2.5);
  b.enemy('ettin', 36, -2.4, 0.5);
  // Guardians in hidden spots (behind cracked cave wall, waterfall grotto, behind giant oak)
  b.stalkerGuard(45.8, -2.4, -0.6, 30);
  b.stalkerGuard(-6.8, 0, -21.2, 30);
  b.stalkerGuard(-43.0, 1.2, 1.2, 30);

  b.ambientMotes(0x9effa8, 120, 75, 9);

  return b.finalize(1, {
    skyTop: '#1c3b36',
    skyMid: '#3d6e57',
    skyBottom: '#8fb889',
    fogColor: 0x2d4d3c,
    fogDensity: 0.013,
    hemiSky: 0xc2f0cc,
    hemiGround: 0x3b3022,
    hemiIntensity: 1.25,
    sunColor: 0xffe6b3,
    sunIntensity: 2.0,
    sunPos: [26, 44, 22],
    ambientColor: 0x5c735e,
    ambientIntensity: 0.55,
  });
}
