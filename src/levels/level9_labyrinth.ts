import * as THREE from 'three';
import type { PhysicsWorld } from '../game/Physics';
import { LevelBuilder, type BuiltLevel, type LevelCallbacks } from './LevelBuilder';
import { BONUS_LEVEL_INDEX } from '../i18n/ru';

/**
 * Бонусный уровень 9. «Лабиринт Гончих»
 * Попадание: через скрытый проход (отсутствует на мини-карте) в подземном склепе уровня 3.
 * Населён ИСКЛЮЧИТЕЛЬНО сталкерами (полусобаками-полудинозаврами) — их много, в т.ч. вожаки стаи!
 * В конце лабиринта — Святилище Тьмы с бонусным оружием «Тёмная Материя» [9] и порталом возврата.
 */
export const LABYRINTH_GRID: string[] = [
  '######.######', // r0  (north exit at c=6 -> Sanctum of Dark Matter)
  '#...#.....#.#', // r1
  '#.#.#####.#.#', // r2
  '#.#.....#...#', // r3
  '#.###.#.###.#', // r4
  '#...#...#...#', // r5  (c=5..7 central hunting courtyard)
  '###.#.....###', // r6  (courtyard opens east to c=9)
  '#...#...#...#', // r7
  '#.#.###.###.#', // r8
  '#.#...###...#', // r9
  '#.###.###.#.#', // r10
  '#...#.....#.#', // r11
  '######.######', // r12 (south entry at c=6 <- Entry Hall)
];

export const LABYRINTH_CELL = 4.6;

export function buildLevel9(physics: PhysicsWorld, cb: LevelCallbacks): BuiltLevel {
  const b = new LevelBuilder(physics, cb);
  b.isBonus = true;

  const rows = LABYRINTH_GRID.length;
  const cols = LABYRINTH_GRID[0].length;
  const C = LABYRINTH_CELL;
  const halfW = (cols * C) * 0.5; // 29.9
  const halfD = (rows * C) * 0.5; // 29.9
  const cellX = (c: number) => -halfW + (c + 0.5) * C;
  const cellZ = (r: number) => -halfD + (r + 0.5) * C;

  // === MAIN MAZE FLOOR ===
  b.floor(0, 0, 0, cols * C, rows * C, 'obsidian', 'stone');
  b.zone(0, 0, 0, cols * C, rows * C, 10, 'stone', 'Лабиринт Гончих');

  // Merge contiguous horizontal '#' runs into single wall colliders for crisp performance
  const wallH = 5.6;
  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      if (LABYRINTH_GRID[r][c] !== '#') {
        c++;
        continue;
      }
      let end = c;
      while (end + 1 < cols && LABYRINTH_GRID[r][end + 1] === '#') end++;
      const span = end - c + 1;
      const cx = (cellX(c) + cellX(end)) * 0.5;
      const cz = cellZ(r);
      const tex = r === 0 || r === rows - 1 ? 'obsidian' : (r + c) % 2 === 0 ? 'crypt_stone' : 'obsidian';
      b.wall(cx, 0, cz, span * C, wallH, C, tex, true);
      c = end + 1;
    }
  }

  // === SOUTH ENTRY HALL (z: halfD .. halfD + 11) ===
  const entryZ = halfD + 5.5;
  b.floor(0, 0, entryZ, 12, 11, 'crypt_stone', 'stone');
  b.wallX(0, 0, halfD + 11, 12, 6.5, 'obsidian');
  b.wallZ(-6, 0, entryZ, 11, 6.5, 'obsidian');
  b.wallZ(6, 0, entryZ, 11, 6.5, 'obsidian');
  b.zone(0, 0, entryZ, 12, 11, 8, 'stone', 'Врата Лабиринта');
  b.arch(0, 0, halfD, 4.4, 4.8, 0, 'obsidian');
  b.brazier(-3.6, 0, halfD + 2.2, 0xa855f7, true);
  b.brazier(3.6, 0, halfD + 2.2, 0xa855f7, false);

  b.spawnPos.set(0, 0.1, halfD + 7.2);
  b.spawnYaw = 0; // facing north into the maze
  b.initialObjective = 'Пробейтесь сквозь лабиринт и заберите реликвию Тьмы на севере';

  // Entry supplies
  b.pickup({ kind: 'mana_flask', amount: 50, pos: new THREE.Vector3(-3.4, 0, halfD + 5.5), label: 'Колба маны' });
  b.pickup({ kind: 'potion', potionType: 'health', pos: new THREE.Vector3(3.4, 0, halfD + 5.5), label: 'Колба здоровья' });
  b.pickup({ kind: 'bolts', amount: 24, pos: new THREE.Vector3(-3.4, 0, halfD + 8.0), label: 'Колчан стрел (+24)' });
  b.pickup({ kind: 'potion', potionType: 'firebomb', pos: new THREE.Vector3(3.4, 0, halfD + 8.0), label: 'Огненная бомба' });

  // === CENTRAL HUNTING COURTYARD (r5..7, c5..7 -> centered at (0, 0)) ===
  b.zone(0, 0, 0, C * 3, C * 3, 8, 'stone', 'Охотничий двор');
  b.floorRune(0, 0, 0, 'dark', undefined, 3.2);
  b.brazier(-4.2, 0, -4.2, 0xc026d3, true);
  b.brazier(4.2, 0, 4.2, 0xc026d3, false);
  b.pickup({ kind: 'health', amount: 45, pos: new THREE.Vector3(-2.6, 0, 0), label: 'Колба здоровья' });
  b.pickup({ kind: 'mana_flask', amount: 55, pos: new THREE.Vector3(2.6, 0, 0), label: 'Колба маны' });
  b.pickup({ kind: 'bolts', amount: 20, pos: new THREE.Vector3(0, 0, -2.6), label: 'Колчан стрел (+20)' });

  // Atmospheric braziers at key maze junctions (capped lights for smooth FPS)
  const braziers: [number, number, boolean][] = [
    [11, 6, true],
    [7, 3, true],
    [1, 1, false],
    [3, 5, true],
    [9, 9, true],
    [5, 11, false],
    [1, 9, true],
    [1, 6, false],
  ];
  for (const [r, c, lit] of braziers) {
    b.brazier(cellX(c) + 1.45, 0, cellZ(r) - 1.45, 0xa855f7, lit);
  }

  // Dead-end & corridor supply caches (rewarding exploration!)
  const supplyAt = (r: number, c: number, kind: 'mana_flask' | 'health' | 'bolts' | 'potion', amount: number, label: string, potionType?: 'health' | 'speed' | 'firebomb') => {
    b.pickup({ kind, amount, potionType, pos: new THREE.Vector3(cellX(c), 0, cellZ(r)), label });
  };
  // SW dead end (11,3)
  supplyAt(11, 3, 'potion', 1, 'Колба здоровья', 'health');
  supplyAt(11, 2, 'bolts', 20, 'Колчан стрел (+20)');
  // SE dead end (11,11)
  supplyAt(11, 11, 'mana_flask', 55, 'Колба маны');
  supplyAt(10, 11, 'potion', 1, 'Эликсир скорости', 'speed');
  // NE dead end (1,11)
  supplyAt(1, 11, 'potion', 1, 'Огненная бомба', 'firebomb');
  supplyAt(2, 11, 'mana_flask', 50, 'Колба маны');
  // NW loop & mid corridors
  supplyAt(1, 2, 'health', 40, 'Колба здоровья');
  supplyAt(3, 1, 'mana_flask', 45, 'Колба маны');
  supplyAt(5, 2, 'bolts', 18, 'Колчан стрел (+18)');
  supplyAt(7, 11, 'health', 40, 'Колба здоровья');
  supplyAt(5, 10, 'mana_flask', 45, 'Колба маны');
  supplyAt(1, 5, 'bolts', 18, 'Колчан стрел (+18)');

  // === NORTH SANCTUM OF DARK MATTER (z: -halfD - 22 .. -halfD) ===
  const sancZ = -halfD - 11; // -40.9
  b.floor(0, 0, sancZ, 24, 22, 'obsidian', 'stone');
  b.wallX(0, 0, -halfD - 22, 24, 9.5, 'obsidian');
  b.wallZ(-12, 0, sancZ, 22, 9.5, 'obsidian');
  b.wallZ(12, 0, sancZ, 22, 9.5, 'obsidian');
  b.zone(0, 0, sancZ, 24, 22, 11, 'stone', 'Святилище Тёмной Материи');
  b.arch(0, 0, -halfD, 4.4, 5.2, 0, 'obsidian');

  // Four obsidian pillars & purple braziers framing the relic dais
  for (const [px, pz] of [[-7.2, sancZ + 5.5], [7.2, sancZ + 5.5], [-7.2, sancZ - 5.2], [7.2, sancZ - 5.2]] as const) {
    b.pillar(px, 0, pz, 0.85, 8.8, 'obsidian');
  }
  b.brazier(-4.8, 0, sancZ - 1.5, 0xe879f9, true);
  b.brazier(4.8, 0, sancZ - 1.5, 0xe879f9, true);
  b.floorRune(0, 0, sancZ + 0.5, 'dark', undefined, 3.6);

  // Low circular dais under the bonus weapon
  const dais = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 2.9, 0.28, 12),
    new THREE.MeshStandardMaterial({ color: 0x241338, emissive: 0x4c1d95, emissiveIntensity: 0.45, roughness: 0.35, metalness: 0.5 })
  );
  dais.position.set(0, 0.14, sancZ + 0.5);
  b.group.add(dais);

  // Bonus Weapon: «Тёмная Материя» [9]!
  b.pickup({
    id: 'l9_darkmatter_relic',
    kind: 'weapon',
    weaponId: 'darkmatter',
    pos: new THREE.Vector3(0, 0.15, sancZ + 0.5),
    label: 'Тёмная Материя [9]',
    isSecret: true,
  });

  // Respawning mana flasks so the player can joyfully test LMB siphon & RMB black hole!
  b.pickup({ kind: 'mana_flask', amount: 65, pos: new THREE.Vector3(-8.8, 0, sancZ), label: 'Колба маны', respawnSec: 12 });
  b.pickup({ kind: 'mana_flask', amount: 65, pos: new THREE.Vector3(8.8, 0, sancZ), label: 'Колба маны', respawnSec: 12 });
  b.pickup({ kind: 'health', amount: 50, pos: new THREE.Vector3(-8.8, 0, sancZ + 7.5), label: 'Колба здоровья' });

  // Return void portal at the far north end (activates once the Dark Matter relic is claimed!)
  b.setPortal(0, 0, sancZ - 7.8, 0, 1, 'void', 0.92);

  // === EXCLUSIVELY STALKERS (34 base -> 68 on Archmage!) ===
  const stalkerCells: [number, number, number?, number?][] = [
    // South fork
    [11, 5], [11, 8],
    // West wing
    [9, 5], [9, 3], [7, 3], [7, 1], [9, 1], [11, 1],
    [5, 3], [5, 1], [3, 1], [1, 1], [1, 3], [3, 3], [3, 5], [3, 7],
    // Central courtyard pack (with 2 larger alphas!)
    [5, 5], [5, 7], [7, 5], [7, 7], [6, 6, 68, 1.24], [6, 5, 68, 1.24],
    // East wing
    [10, 9], [9, 10], [9, 11], [7, 10], [7, 9], [5, 9], [5, 11],
    [3, 11], [3, 9], [1, 9], [1, 7],
  ];
  for (const [r, c, hp, scale] of stalkerCells) {
    const ox = ((r * 7 + c * 3) % 3 - 1) * 0.45;
    const oz = ((r * 5 + c * 11) % 3 - 1) * 0.45;
    b.stalkerGuard(cellX(c) + ox, 0, cellZ(r) + oz, hp ?? 36, 'maze_stalker', scale ?? 1.0);
  }
  // Sanctum alpha guardians (2 alphas + 2 regular stalkers = 37 total stalkers!)
  b.stalkerGuard(-3.6, 0, sancZ + 3.8, 72, 'maze_stalker', 1.26);
  b.stalkerGuard(3.6, 0, sancZ + 3.8, 72, 'maze_stalker', 1.26);
  b.stalkerGuard(-4.5, 0, sancZ - 3.0, 38, 'maze_stalker', 1.0);
  b.stalkerGuard(4.5, 0, sancZ - 3.0, 38, 'maze_stalker', 1.0);

  // The giant Matriarch waits unseen beyond the relic dais. Taking the Dark Matter
  // wakes her together with the pack, turning the secret weapon into a real trial.
  const mother = b.stalkerGuard(0, 0, sancZ - 5.0, 550, 'lizard_mother', 2.15);
  mother.isBoss = true;
  mother.bossKind = 'lizard_mother';
  mother.damage = 28;
  mother.speed = 4.8;
  mother.resistances = ['physical'];
  mother.active = false;
  mother.hidden = true;
  mother.rig.root.visible = false;
  mother.getBossHud = () => mother.dead || !mother.active ? null : ({
    id: mother.id,
    kind: 'lizard_mother',
    name: 'Ящер-Мать',
    subtitle: 'Матриарх стаи из Затерянного мира',
    hp: mother.hp,
    maxHp: mother.maxHp,
    resistances: mother.resistances,
    stateLabel: mother.hp < mother.maxHp * 0.35 ? 'Защищает выводок!' : undefined,
  });

  // Taking the relic wakes the hidden Matriarch and calls the brood into the shrine.
  b.trigger('l9_relic_ambush', 0, 0, sancZ + 0.5, 3.1, 4.0, 3.1, () => {
    cb.addPortalSeal('l9_relic');
    mother.hidden = false;
    mother.active = true;
    mother.rig.root.visible = true;
    cb.playSfx('boss_roar', 1.2);
    cb.showBanner('Из тьмы выходит Ящер-Мать — стая защищает свою матриархиню!', 'danger');
    const pack: THREE.Vector3[] = [
      new THREE.Vector3(-4.2, 0, sancZ + 7.8),
      new THREE.Vector3(-1.8, 0, sancZ + 8.4),
      new THREE.Vector3(1.8, 0, sancZ + 8.4),
      new THREE.Vector3(4.2, 0, sancZ + 7.8),
      new THREE.Vector3(-6.0, 0, sancZ + 2.0),
      new THREE.Vector3(6.0, 0, sancZ + 2.0),
      new THREE.Vector3(-3.0, 0, sancZ + 6.0),
      new THREE.Vector3(3.0, 0, sancZ + 6.0),
    ];
    cb.spawnPack?.('stalker', pack, 'maze_ambush');
    cb.playSfx('growl', 1.1);
  });

  // Dramatic floating dark-violet eclipse moon high above the northern sanctum
  const eclipse = new THREE.Group();
  eclipse.position.set(0, 42, -95);
  const moonDark = new THREE.Mesh(new THREE.SphereGeometry(9.5, 20, 16), new THREE.MeshBasicMaterial({ color: 0x07020f, fog: false }));
  const moonRing = new THREE.Mesh(
    new THREE.RingGeometry(9.3, 12.2, 32),
    new THREE.MeshBasicMaterial({ color: 0xc084fc, side: THREE.DoubleSide, transparent: true, opacity: 0.75, fog: false })
  );
  eclipse.add(moonDark, moonRing);
  b.group.add(eclipse);

  b.ambientMotes(0xd8b4fe, 180, 75, 10);

  return b.finalize(BONUS_LEVEL_INDEX, {
    skyTop: '#070212',
    skyMid: '#1f0b3a',
    skyBottom: '#4a1d6e',
    fogColor: 0x1b0d2e,
    fogDensity: 0.015,
    hemiSky: 0xd8b4fe,
    hemiGround: 0x1e1429,
    hemiIntensity: 1.25,
    sunColor: 0xe9d5ff,
    sunIntensity: 1.45,
    sunPos: [16, 52, -28],
    ambientColor: 0x604880,
    ambientIntensity: 0.72,
  });
}
