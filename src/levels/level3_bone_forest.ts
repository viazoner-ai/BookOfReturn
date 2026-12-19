import * as THREE from 'three';
import type { PhysicsWorld } from '../game/Physics';
import { LevelBuilder, type BuiltLevel, type LevelCallbacks } from './LevelBuilder';

/**
 * Уровень 3. «Костяной лес» (тёмный лес + склепы + руины часовни)
 * Спицы: 3 (лес — запад/центр, склеп с винтовой лестницей — восток, часовня — север).
 * Головоломки: G (4 тотема -> открывают склеп + магический кристалл), B (3 рычага: огонь -> лёд -> молния),
 *              C (рычаг 3 в часовне за дверью из склепа), E (разрушаемая стена за тотемом -> Страница 3).
 * Враги: 2 Banshee, 2 Reiver, 2 CentaurSwordsman, 1 Afrit.
 */
export function buildLevel3(physics: PhysicsWorld, cb: LevelCallbacks): BuiltLevel {
  const b = new LevelBuilder(physics, cb);
  b.spawnPos.set(0, 0.1, 16);
  b.spawnYaw = 0;
  b.initialObjective = 'Исследуйте Костяной лес, снимите 2 печати и найдите Страницу III';

  // === CENTRAL HUB + DEAD FOREST (x -36..16, z -16..20) ===
  b.floor(-10, 0, 2, 52, 36, 'bone_dirt', 'grass');
  b.zone(-10, 0, 2, 52, 36, 12, 'grass', 'Костяной лес');
  b.wallX(-10, 0, 20, 52, 9, 'crypt_stone');
  b.wallX(-10, 0, -16, 52, 9, 'crypt_stone', 6, 5, 1.2, 10); // opening at x=0 to Chapel
  b.wallZ(-36, 0, 2, 36, 9, 'crypt_stone', 4.4, 4.2, 1.2, -10); // opening at z=-8 for Page 3 secret!
  b.wallZ(16, 0, 2, 36, 9, 'crypt_stone', 6, 5, 1.2, -2); // opening at z=0 to Crypt spiral tower

  // Central Portal (3 seals: crypt sequence = 2, chapel lever = 1 -> or 2 seals: crypt + chapel; use 2 clear seals + 4 totems)
  b.setPortal(0, 0, 4, 0, 2);
  b.brazier(-4.5, 0, 6, 0xff9436, true);
  b.brazier(4.5, 0, 6, 0xff9436, true);
  b.brazier(-18, 0, 0, 0xff9436, true);
  b.brazier(-28, 0, -8, 0xff9436, true);
  b.sign(-4.2, 1.8, 11.2, 0.2, '← ЧАЩА   СКЛЕП →\n↑ ЧАСОВНЯ', 'ᚺ', '#d8b4fe', 1.6, 0);
  b.pickup({ kind: 'bolts', amount: 12, pos: new THREE.Vector3(4.5, 0, 13.5), label: 'Колчан стрел (+12)' });
  b.pickup({ kind: 'bolts', amount: 12, pos: new THREE.Vector3(-22, 0, 3), label: 'Колчан стрел (+12)' });

  // Dead trees
  for (const [tx, tz] of [[-12, 12], [-22, 13], [-30, 10], [-14, -10], [-24, -11], [-8, -12], [10, 12], [10, -11]] as const) {
    b.tree(tx, 0, tz, 'dead');
  }

  // === 4 TOTEMS (Type G) ===
  let totemsBroken = 0;
  const totemCoords: [number, number][] = [
    [-16, 7],
    [-16, -6],
    [-29, 7],
    [-31, -8], // right in front of the cracked wall hiding Page 3!
  ];
  totemCoords.forEach(([tx, tz], i) => {
    b.puzzle({
      id: `l3_totem_${i + 1}`,
      puzzleType: 'G',
      pos: new THREE.Vector3(tx, 0, tz),
      hp: 15,
      label: `Костяной тотем ${i + 1}/4`,
      onActivate: () => {
        totemsBroken++;
        if (totemsBroken < 4) {
          cb.showBanner(`Тотем разрушен (${totemsBroken}/4)!`, 'info');
        } else {
          cb.openDoor('l3_crypt_gate');
          cb.addPuzzleSolved();
          cb.spawnPickup({
            id: 'l3_magic_crystal',
            kind: 'part',
            partId: 'magic_crystal',
            pos: new THREE.Vector3(tx, 0, tz),
            label: 'Ледяной кристалл (Рогатка II)',
          });
          cb.showBanner('Последний идол пал! Где-то на востоке поднялась решётка.', 'gold');
        }
      },
    });
  });

  // === PAGE 3 BEHIND DESTRUCTIBLE WALL (Type E) behind totem #4 ===
  b.puzzle({
    id: 'l3_page_wall',
    puzzleType: 'E',
    pos: new THREE.Vector3(-36, 0, -8),
    size: [1.0, 4.2, 4.4],
    hp: 18,
    label: 'Треснувшая стена',
    onActivate: () => {
      cb.addPuzzleSolved();
      cb.showBanner('Древняя стена обрушилась, открыв тайник!', 'gold');
    },
  });
  b.room(-40.5, 0, -8, 8, 7, 5.2, 'crypt_stone', 'crypt_stone', {
    openE: 4.4,
    ceil: 'crypt_stone',
    zoneName: 'Тайник за тотемом',
  });
  b.pickup({ kind: 'page', pageNumber: 3, pos: new THREE.Vector3(-41.5, 0, -8), label: 'Страница III', isSecret: true });

  // === SPOKE 2 (EAST): СКЛЕП (Spiral staircase down + Type B sequence: Fire -> Ice -> Lightning) ===
  b.door('l3_crypt_gate', 16, 0, 0, 0.6, 5.0, 6, 'gate');
  // Spiral shaft room (x 16..28, z -6..6), descends from y=0 to y=-5.4
  b.floor(22, -5.4, 0, 12, 12, 'crypt_stone', 'stone');
  b.floor(17.5, 0, 0, 3.0, 4.5, 'crypt_stone', 'stone', 0.4, null); // top landing
  b.wallX(22, -5.4, -6, 12, 11.4, 'crypt_stone');
  b.wallX(22, -5.4, 6, 12, 11.4, 'crypt_stone');
  b.wallZ(16, -5.4, 0, 12, 5.4, 'crypt_stone', 0);
  b.wallZ(28, -5.4, 0, 12, 11.4, 'crypt_stone', 5.5, 4.4);
  b.ceiling(22, 6.0, 0, 12, 12, 'crypt_stone');
  b.spiralStairs(22, 0, 0, -5.4, 3.3, 1.0, Math.PI, 'crypt_stone');
  b.brazier(22, 0.2, 0, 0x8b5cf6, false);

  // Crypt chamber (x 28..48, z -9..9, y=-5.4) — north wall hides an UNMAPPED secret passage to Level 9!
  b.room(38, -5.4, 0, 20, 18, 6.8, 'crypt_stone', 'crypt_stone', {
    openW: 5.5,
    openN: 3.8,
    openH: 4.2,
    ceil: 'crypt_stone',
    zoneName: 'Подземный склеп',
  });
  // Mask the doorway on the minimap so the crypt's north wall appears completely solid
  b.fakeMapWall(38, -9, 4.2, 1.0);

  // Subtle violet-fractured destructible wall sealing the unmapped passage
  b.puzzle({
    id: 'l3_void_secret_wall',
    puzzleType: 'E',
    isVoidWall: true,
    pos: new THREE.Vector3(38, -5.4, -9),
    size: [3.8, 4.2, 1.0],
    hp: 20,
    label: 'Треснувшая стена',
    onActivate: () => {
      cb.addPuzzleSolved();
      cb.showBanner('Стена рассыпалась... За ней — потайной ход, которого нет на карте!', 'gold');
    },
  });

  // === UNMAPPED SECRET PASSAGE -> SECONDARY PORTAL (Level 9: «Лабиринт Гончих») ===
  // Segment 1 (north): x 35.6..40.4, z -22.4..-9 (completely omitted from minimap!)
  b.floor(38, -5.4, -15.7, 4.8, 13.4, 'obsidian', 'stone', 1.0, null);
  b.ceiling(38, -0.8, -15.7, 5.2, 13.8, 'obsidian');
  b.wall(35.6, -5.4, -15.7, 0.8, 4.8, 13.4, 'obsidian', false);
  b.wall(38, -5.4, -22.4, 5.2, 4.8, 0.8, 'obsidian', false);
  b.wall(40.4, -5.4, -13.3, 0.8, 4.8, 8.6, 'obsidian', false); // leaves z -22.4..-17.6 open east

  // Segment 2 (east): x 40.4..48, z -22.4..-17.6 (omitted from minimap!)
  b.floor(44.2, -5.4, -20, 7.6, 4.8, 'obsidian', 'stone', 1.0, null);
  b.ceiling(44.2, -0.8, -20, 8.0, 5.2, 'obsidian');
  b.wall(44.2, -5.4, -22.4, 7.6, 4.8, 0.8, 'obsidian', false);
  b.wall(44.2, -5.4, -17.6, 7.6, 4.8, 0.8, 'obsidian', false);
  b.zone(41, -5.4, -17, 14, 14, 5.5, 'stone', 'Неизведанный ход');

  // Hidden Void Portal Sanctum (x 48..60, z -26..-14, omitted from minimap!)
  b.room(54, -5.4, -20, 12, 12, 6.8, 'obsidian', 'obsidian', {
    openW: 4.4,
    openH: 4.4,
    ceil: 'obsidian',
    hiddenOnMap: true,
    zoneName: 'Забытый разлом',
  });
  b.floorRune(53.2, -5.4, -20, 'dark', undefined, 2.0);
  b.brazier(51, -5.4, -23.5, 0xa855f7, false);
  b.brazier(51, -5.4, -16.5, 0xa855f7, false);
  b.setSecretPortal(
    57.4,
    -5.4,
    -20,
    -Math.PI * 0.5,
    9,
    new THREE.Vector3(52.2, -5.3, -20),
    Math.PI * 0.5,
    0.78
  );
  b.brazier(33, -5.4, -6, 0x60a5fa, true);
  b.brazier(33, -5.4, 6, 0x60a5fa, true);
  b.brazier(44, -5.4, 0, 0xff9436, true);

  // Ice Sphere pickup in crypt!
  b.pickup({ kind: 'weapon', weaponId: 'icesphere', pos: new THREE.Vector3(35, -5.4, 0), label: 'Сфера Льда [7]' });
  b.pickup({ kind: 'mana_flask', amount: 50, pos: new THREE.Vector3(35, -5.4, 4.5), label: 'Колба маны' });
  b.pickup({ kind: 'mana_flask', amount: 40, pos: new THREE.Vector3(-11, 0, 8), label: 'Колба маны' });
  b.pickup({ kind: 'mana_flask', amount: 40, pos: new THREE.Vector3(-25, 0, -2), label: 'Колба маны' });
  b.pickup({ kind: 'mana_flask', amount: 45, pos: new THREE.Vector3(4.2, 2.0, -26.5), label: 'Колба маны' });

  // Floor rune hint showing exact order: I Огонь -> II Лёд -> III Молния
  b.floorRune(39.5, -5.4, -3.5, 'fire', 'I', 1.6);
  b.floorRune(39.5, -5.4, 0, 'ice', 'II', 1.6);
  b.floorRune(39.5, -5.4, 3.5, 'lightning', 'III', 1.6);

  // Levers intentionally placed out of linear order so player reads the runes!
  b.puzzle({ id: 'l3_seq_ice', puzzleType: 'B', pos: new THREE.Vector3(46.5, -5.4, -4.5), rotY: -Math.PI * 0.5, label: 'Рычаг: Лёд', sequenceGroup: 'l3_crypt', sequenceElement: 'ice' });
  b.puzzle({ id: 'l3_seq_fire', puzzleType: 'B', pos: new THREE.Vector3(46.5, -5.4, 0), rotY: -Math.PI * 0.5, label: 'Рычаг: Огонь', sequenceGroup: 'l3_crypt', sequenceElement: 'fire' });
  b.puzzle({ id: 'l3_seq_lit', puzzleType: 'B', pos: new THREE.Vector3(46.5, -5.4, 4.5), rotY: -Math.PI * 0.5, label: 'Рычаг: Молния', sequenceGroup: 'l3_crypt', sequenceElement: 'lightning' });

  b.sequences.set('l3_crypt', {
    group: 'l3_crypt',
    order: ['fire', 'ice', 'lightning'],
    progress: 0,
    solved: false,
    onStep: (step) => {
      if (step === 2) {
        cb.openDoor('l3_chapel_door');
        cb.showBanner('Второй рычаг щёлкнул — вдали открылась дверь часовни!', 'info');
      }
    },
    onSolved: () => {
      cb.openDoor('l3_chapel_door');
      cb.addPortalSeal('l3_1');
      cb.addPuzzleSolved();
      cb.showBanner('Последовательность верна! Печать склепа снята, часовня открыта!', 'success');
    },
  });

  // === SPOKE 3 (NORTH): РУИНЫ ЧАСОВНИ (Type C lever behind door opened from crypt) ===
  b.stairs(0, -19.5, 0, 2.0, 5.6, 7, 'n', 'crypt_stone');
  b.wallZ(-3.2, 0, -19.5, 7, 7, 'crypt_stone');
  b.wallZ(3.2, 0, -19.5, 7, 7, 'crypt_stone');
  b.door('l3_chapel_door', 0, 2.0, -23, 5.8, 4.8, 0.7, 'stone');
  b.sign(-3.8, 3.8, -22.3, 0, '', '❄', '#7dd3fc', 1.1);

  b.room(0, 2.0, -31, 14, 16, 7.5, 'crypt_stone', 'crypt_stone', {
    openS: 5.8,
    openH: 4.8,
    zoneName: 'Руины часовни',
  });
  b.pillar(-4.5, 2.0, -28, 0.7, 6.2, 'crypt_stone');
  b.pillar(4.5, 2.0, -28, 0.7, 6.2, 'crypt_stone');
  b.brazier(0, 2.0, -32, 0xc084fc, true);
  b.puzzle({
    id: 'l3_lever_chapel',
    puzzleType: 'C',
    pos: new THREE.Vector3(0, 2.0, -37.2),
    rotY: 0,
    label: 'Древний рычаг',
    countsForPortal: true,
    onActivate: () => {
      cb.addPortalSeal('l3_2');
      cb.addPuzzleSolved();
      cb.showBanner('Печать часовни снята!', 'success');
    },
  });
  b.pickup({ kind: 'potion', potionType: 'holywater', pos: new THREE.Vector3(4.5, 2.0, -35), label: 'Святая вода' });
  b.pickup({ kind: 'potion', potionType: 'health', pos: new THREE.Vector3(-4.5, 2.0, -35), label: 'Колба здоровья' });
  b.pickup({ kind: 'bolts', amount: 15, pos: new THREE.Vector3(35, -5.4, -4.5), label: 'Колчан стрел (+15)' });
  b.pickup({ kind: 'bolts', amount: 12, pos: new THREE.Vector3(0, 2.0, -26.5), label: 'Колчан стрел (+12)' });

  // === ENEMIES: 2 Banshee, 2 Reiver, 2 CentaurSwordsman, 1 Afrit ===
  b.enemy('banshee', -19, 0.5, 4);
  b.enemy('banshee', -26, 0.5, -5);
  b.enemy('centaur_swordsman', -12, 0, -2);
  b.enemy('centaur_swordsman', 0, 2.0, -30);
  b.enemy('reiver', 36, -4.9, -4);
  b.enemy('reiver', 40, -4.9, 4);
  b.enemy('afrit', -28, 1.0, 2);
  // Hidden Stalker guardians (Page III secret room, chapel lever, and unmapped portal passage)
  b.stalkerGuard(-39.4, 0, -7.2, 38);
  b.stalkerGuard(-2.8, 2.0, -34.5, 38);
  b.stalkerGuard(44.2, -5.4, -20, 40, 'unmapped');
  b.stalkerGuard(52.5, -5.4, -17.8, 40, 'unmapped');

  b.ambientMotes(0xc4b5fd, 130, 80, 9);

  return b.finalize(3, {
    skyTop: '#0b0a18',
    skyMid: '#1d1b38',
    skyBottom: '#39335c',
    fogColor: 0x1e1c36,
    fogDensity: 0.017,
    hemiSky: 0x9fa8da,
    hemiGround: 0x221e2e,
    hemiIntensity: 1.05,
    sunColor: 0xb8c4ff,
    sunIntensity: 1.25,
    sunPos: [18, 42, -20],
    ambientColor: 0x4b466b,
    ambientIntensity: 0.6,
  });
}
