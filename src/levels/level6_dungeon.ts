import * as THREE from 'three';
import type { PhysicsWorld } from '../game/Physics';
import { LevelBuilder, type BuiltLevel, type LevelCallbacks } from './LevelBuilder';
import { Heresiarch } from '../entities/bosses';

/**
 * Уровень 6. «Подземелья Крепости» (тюрьма + алтарь + склад + Хересиарх)
 * Спицы: 3 (тюрьма — запад, алтарь — восток, склад — север -> арена Хересиарха).
 * Головоломки: A (рычаг 1 за койкой в камере), F (4 кристалла: огонь, лёд, молния, кислота -> рычаг 2),
 *              D (плита под ящиками на складе -> Хересиарх), E (разрушаемые ящики + тайная стена).
 * Босс: Хересиарх (HP 300, метеоры, телепорт, щит на 3 попадания, 2 Dark Bishop).
 * Враги: 3 Revenant, 2 Banshee, 2 Golem, 2 ChaosSerpent + Heresiarch.
 */
export function buildLevel6(physics: PhysicsWorld, cb: LevelCallbacks): BuiltLevel {
  const b = new LevelBuilder(physics, cb);
  b.spawnPos.set(0, 0.1, 10);
  b.spawnYaw = 0;
  b.initialObjective = 'Активируйте 2 рычага подземелья и добудьте Страницу VI';

  // === CENTRAL DUNGEON HUB ===
  b.room(0, 0, 1, 24, 26, 7.2, 'dungeon_floor', 'dungeon_wall', {
    openW: 5.5,
    openE: 5.5,
    openN: 6.0,
    openH: 4.5,
    ceil: 'dungeon_wall',
    zoneName: 'Центральный каземат',
  });
  b.setPortal(0, 0, 2, 0, 2);
  b.brazier(-5, 0, 5, 0xff8c24, true);
  b.brazier(5, 0, 5, 0xff8c24, true);
  b.sign(-4.4, 1.8, -5.5, 0.2, '← ТЮРЬМА   АЛТАРЬ →\n↑ СКЛАД', 'ᛈ', '#e9d5ff', 1.6, 0);
  b.pickup({ kind: 'bolts', amount: 15, pos: new THREE.Vector3(6.5, 0, 8.5), label: 'Колчан стрел (+15)' });

  // === SPOKE 1 (WEST): ТЮРЬМА (3 prisoner cells + Type A lever behind cot) ===
  b.room(-26, 0, 1, 28, 18, 6.5, 'dungeon_floor', 'dungeon_wall', {
    openE: 5.5,
    ceil: 'dungeon_wall',
    zoneName: 'Тюрьма крепости',
  });
  b.brazier(-20, 0, 4, 0xff8c24, true);
  b.brazier(-32, 0, 4, 0xff8c24, true);

  const cellXs = [-19, -26, -33];
  const names = ['Брат Олдрик', 'Следопыт Мира', 'Кузнец Торн'];
  cellXs.forEach((cx, i) => {
    // Cell divider walls along north side (z -8..-2)
    b.wall(cx - 3.2, 0, -5, 0.5, 5.2, 6, 'dungeon_wall', false);
    b.wall(cx + 3.2, 0, -5, 0.5, 5.2, 6, 'dungeon_wall', false);
    const doorId = `l6_cell_${i + 1}`;
    b.door(doorId, cx, 0, -2, 5.8, 4.4, 0.4, 'gate');
    // Simple prisoner figure
    const npc = new THREE.Group();
    const robe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.36, 1.35, 8),
      new THREE.MeshStandardMaterial({ color: 0x8c7b65, roughness: 0.85 })
    );
    robe.position.y = 0.68;
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xe0b692, roughness: 0.7 })
    );
    head.position.y = 1.55;
    npc.add(robe, head);
    npc.position.set(cx - 1.0, 0, -5.0);
    b.group.add(npc);
    b.prisoners.push({ id: `pris_${i}`, pos: new THREE.Vector3(cx, 0, -1.6), doorId, npc, freed: false, name: names[i] });

    // Wooden cot
    const cot = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.55, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x5c3c22, roughness: 0.8 })
    );
    cot.position.set(cx + 1.2, 0.28, -5.8);
    b.group.add(cot);
  });

  // Hidden Lever 1 behind the cot in cell 3!
  b.puzzle({
    id: 'l6_lever_prison',
    puzzleType: 'A',
    pos: new THREE.Vector3(-31.5, 0, -7.1),
    rotY: 0,
    label: 'Ржавый рычаг',
    countsForPortal: true,
    onActivate: () => {
      cb.addPortalSeal('l6_1');
      cb.addPuzzleSolved();
      cb.showBanner('Механизм сработал. На портале зажглась руна.', 'success');
    },
  });

  // === SPOKE 2 (EAST): АЛТАРЬ (Type F — 4 crystals: fire, ice, lightning, acid) ===
  b.stairs(15, 1, 0, 1.5, 5.2, 6, 'e', 'dungeon_floor');
  b.wallX(15, 0, -2.0, 6, 7.2, 'dungeon_wall');
  b.wallX(15, 0, 4.0, 6, 7.2, 'dungeon_wall');
  b.ceiling(15, 7.2, 1, 6, 6.2, 'dungeon_wall');

  b.room(29, 1.5, 1, 22, 20, 7.0, 'dungeon_floor', 'dungeon_wall', {
    openW: 5.2,
    openE: 4.5,
    ceil: 'dungeon_wall',
    zoneName: 'Алтарь четырёх стихий',
  });
  b.brazier(24, 1.5, -6, 0xc084fc, true);
  b.brazier(24, 1.5, 8, 0xc084fc, true);
  b.pickup({ kind: 'mana', amount: 70, pos: new THREE.Vector3(24, 1.5, 1), label: 'Кристалл маны', respawnSec: 8 });
  b.pickup({ kind: 'fire_urn', pos: new THREE.Vector3(22, 1.5, -5.5), label: 'Жаровня огня', respawnSec: 5 });

  let lit = 0;
  const hitCrys = (name: string) => {
    lit++;
    if (lit < 4) {
      cb.showBanner(`Кристалл «${name}» зажжён (${lit}/4)!`, 'info');
    } else {
      cb.openDoor('l6_altar_niche');
      cb.addPuzzleSolved();
      cb.showBanner('Все 4 кристалла сияют! Решётка святилища поднялась.', 'gold');
    }
  };
  b.puzzle({ id: 'l6_c_fire', puzzleType: 'F', requiredElement: 'fire', pos: new THREE.Vector3(33, 1.5, -5.5), rotY: -Math.PI * 0.5, label: 'Кристалл Огня', onActivate: () => hitCrys('Огонь') });
  b.puzzle({ id: 'l6_c_ice', puzzleType: 'F', requiredElement: 'ice', pos: new THREE.Vector3(33, 1.5, -1.5), rotY: -Math.PI * 0.5, label: 'Кристалл Льда', onActivate: () => hitCrys('Лёд') });
  b.puzzle({ id: 'l6_c_lit', puzzleType: 'F', requiredElement: 'lightning', pos: new THREE.Vector3(33, 1.5, 3.5), rotY: -Math.PI * 0.5, label: 'Кристалл Молнии', onActivate: () => hitCrys('Молния') });
  b.puzzle({ id: 'l6_c_acid', puzzleType: 'F', requiredElement: 'acid', pos: new THREE.Vector3(33, 1.5, 7.5), rotY: -Math.PI * 0.5, label: 'Кристалл Кислоты', onActivate: () => hitCrys('Кислота') });

  b.door('l6_altar_niche', 40, 1.5, 1, 0.7, 4.2, 4.5, 'gate');
  b.room(44, 1.5, 1, 8, 7, 5.5, 'dungeon_floor', 'dungeon_wall', {
    openW: 4.5,
    ceil: 'dungeon_wall',
    zoneName: 'Святилище рычага',
  });
  b.puzzle({
    id: 'l6_lever_altar',
    puzzleType: 'A',
    pos: new THREE.Vector3(46.2, 1.5, 1),
    rotY: -Math.PI * 0.5,
    label: 'Древний рычаг',
    countsForPortal: true,
    onActivate: () => {
      cb.addPortalSeal('l6_2');
      cb.showBanner('Механизм сработал. На портале зажглась руна.', 'success');
    },
  });

  // === SPOKE 3 (NORTH): СКЛАД (Acid Wand, Crossbow mech, Unstable crystal, Type D plate under Type E crates!) ===
  b.room(0, 0, -22, 24, 20, 7.0, 'dungeon_floor', 'dungeon_wall', {
    openS: 6.0,
    openN: 6.5,
    openH: 4.8,
    ceil: 'dungeon_wall',
    zoneName: 'Склад крепости',
  });
  b.brazier(-8, 0, -22, 0x7dff42, true);
  b.pickup({ kind: 'weapon', weaponId: 'acidwand', pos: new THREE.Vector3(-8.5, 0, -18), label: 'Жезл Кислоты [6]' });
  b.pickup({ kind: 'part', partId: 'crossbow_mech', pos: new THREE.Vector3(8.5, 0, -18), label: 'Ядовитый механизм (Арбалет III)' });
  b.pickup({ kind: 'part', partId: 'unstable_crystal', pos: new THREE.Vector3(8.5, 0, -26), label: 'Нестабильный кристалл (Рогатка IV)' });

  // Pressure plate hidden under breakable crates!
  b.puzzle({
    id: 'l6_plate_store',
    puzzleType: 'D',
    pos: new THREE.Vector3(-6, 0, -26.5),
    label: 'Каменная плита',
    latchSeconds: 0,
    onActivate: () => {
      cb.openDoor('l6_boss_gate');
      cb.addPuzzleSolved();
      cb.showBanner('Северные врата склада открылись!', 'danger');
    },
  });
  b.puzzle({ id: 'l6_crate_1', puzzleType: 'E', isCrate: true, pos: new THREE.Vector3(-6, 0, -26.5), size: [1.9, 1.8, 1.9], hp: 10, label: 'Ящик' });
  b.puzzle({ id: 'l6_crate_2', puzzleType: 'E', isCrate: true, pos: new THREE.Vector3(-4.0, 0, -26.5), size: [1.5, 1.5, 1.5], hp: 10, label: 'Ящик' });
  b.pickup({ kind: 'bolts', amount: 20, pos: new THREE.Vector3(8.5, 0, -22), label: 'Колчан стрел (+20)' });
  b.pickup({ kind: 'bolts', amount: 15, pos: new THREE.Vector3(-36, 0, 5), label: 'Колчан стрел (+15)' });

  // === HERESIARCH ARENA ===
  b.door('l6_boss_gate', 0, 0, -32, 6.5, 4.8, 0.7, 'gate');
  b.room(0, 0, -47, 30, 30, 11, 'dungeon_floor', 'dungeon_wall', {
    openS: 6.5,
    openH: 4.8,
    ceil: 'obsidian',
    zoneName: 'Зал Хересиарха',
  });
  b.brazier(-11, 0, -47, 0xc026d3, true);
  b.brazier(11, 0, -47, 0xc026d3, true);
  b.pickup({ kind: 'health', amount: 45, pos: new THREE.Vector3(-11, 0, -37), label: 'Колба здоровья' });
  b.pickup({ kind: 'mana_flask', amount: 60, pos: new THREE.Vector3(11, 0, -37), label: 'Колба маны', respawnSec: 24 });
  b.pickup({ kind: 'mana_flask', amount: 45, pos: new THREE.Vector3(-6.5, 0, 8.5), label: 'Колба маны' });
  b.pickup({ kind: 'mana_flask', amount: 45, pos: new THREE.Vector3(-26, 0, 6.5), label: 'Колба маны' });
  b.pickup({ kind: 'mana_flask', amount: 45, pos: new THREE.Vector3(-8.5, 0, -22), label: 'Колба маны' });
  b.pickup({ kind: 'bolts', amount: 20, pos: new THREE.Vector3(-11, 0, -56), label: 'Колчан стрел (+20)' });
  b.pickup({ kind: 'bolts', amount: 20, pos: new THREE.Vector3(11, 0, -56), label: 'Колчан стрел (+20)' });

  const hAnchors = [
    new THREE.Vector3(0, 0, -52),
    new THREE.Vector3(-9, 0, -44),
    new THREE.Vector3(9, 0, -44),
    new THREE.Vector3(-8, 0, -55),
    new THREE.Vector3(8, 0, -55),
  ];
  b.addBoss(new Heresiarch(hAnchors[0], hAnchors));
  b.trigger('l6_boss_start', 0, 0, -39, 24, 6, 10, () => {
    cb.activateBoss('heresiarch');
    cb.playSfx('boss_roar', 1.0);
    cb.showBanner('Хересиарх, Отступник Бездны, преграждает путь!', 'danger');
  });

  // === ENEMIES: 3 Revenant, 2 Banshee, 2 Golem, 2 ChaosSerpent ===
  b.enemy('revenant', -19, 0, 3);
  b.enemy('revenant', -29, 0, 3);
  b.enemy('revenant', 0, 0, -21);
  b.enemy('banshee', -24, 0.5, 6);
  b.enemy('banshee', 27, 2.0, -3);
  b.enemy('golem', -4, 0, -22);
  b.enemy('golem', 5, 0, -24);
  b.enemy('chaos_serpent', 28, 1.5, 4);
  b.enemy('chaos_serpent', 29, 1.5, -5);
  // Hidden Stalker guardians (altar lever sanctuary & behind storehouse crates)
  b.stalkerGuard(43.2, 1.5, -0.4, 56);
  b.stalkerGuard(43.2, 1.5, 2.4, 56);
  b.stalkerGuard(-8.8, 0, -28.0, 56);

  b.ambientMotes(0xd8b4fe, 90, 75, 7);

  return b.finalize(6, {
    skyTop: '#0a070d',
    skyMid: '#181020',
    skyBottom: '#24172b',
    fogColor: 0x1a1220,
    fogDensity: 0.016,
    hemiSky: 0xb89cc9,
    hemiGround: 0x261a16,
    hemiIntensity: 1.0,
    sunColor: 0xffb878,
    sunIntensity: 0.9,
    sunPos: [10, 30, 10],
    ambientColor: 0x544459,
    ambientIntensity: 0.68,
  });
}
