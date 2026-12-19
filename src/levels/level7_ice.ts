import * as THREE from 'three';
import type { PhysicsWorld } from '../game/Physics';
import { LevelBuilder, type BuiltLevel, type LevelCallbacks } from './LevelBuilder';
import { TriadMage } from '../entities/bosses';

/**
 * Уровень 7. «Ледяные Чертоги» (ледяной замок + триада магов)
 * Спицы: 3 (ледяные залы — запад, часовня — восток, тронный зал — север).
 * Головоломки: B (4 рычага на льду, ошибка = −10 HP), A (скрытый рычаг за алтарём часовни -> тронный зал),
 *              C (3 рычага за дверями, открываемыми после смерти каждого мага триады).
 * Босс: Триада магов (Зедек, Традуктус, Менелкир — по 200 HP, щит −50% пока живы все трое).
 * Враги: 2 Wendigo, 2 Reiver, 2 DarkBishop, 2 Banshee + Триада.
 */
export function buildLevel7(physics: PhysicsWorld, cb: LevelCallbacks): BuiltLevel {
  const b = new LevelBuilder(physics, cb);
  b.spawnPos.set(0, 0.1, 11);
  b.spawnYaw = 0;
  b.initialObjective = 'Снимите 4 печати чертогов и добудьте Страницу VII';

  // === CENTRAL ICE HUB (slippery ice!) ===
  b.room(0, 0, 1, 24, 26, 9, 'ice_floor', 'ice_wall', {
    surface: 'ice',
    mapKind: 'ice',
    openW: 5.8,
    openE: 5.8,
    openN: 7.0,
    openH: 5.2,
    zoneName: 'Ледяные Чертоги',
  });
  b.setPortal(0, 0, 3, 0, 4); // 1 (ice halls) + 3 (triad levers)
  b.brazier(-5, 0, 5, 0x38bdf8, true);
  b.brazier(5, 0, 5, 0x38bdf8, true);
  b.sign(-4.4, 1.8, -5.5, 0.2, '← ЗАЛЫ  ЧАСОВНЯ →\n↑ ТРОННЫЙ ЗАЛ', 'ᛁ', '#bae6fd', 1.6, 0);

  // === SPOKE 1 (WEST): ЛЕДЯНЫЕ ЗАЛЫ (ice traps + Type B 4-lever sequence, error = 10 dmg) ===
  b.room(-26, 0, 1, 28, 20, 8.5, 'ice_floor', 'ice_wall', {
    surface: 'ice',
    mapKind: 'ice',
    openE: 5.8,
    zoneName: 'Ледяные залы',
  });
  b.iceTrap(-17, 0, -2, 0);
  b.iceTrap(-17, 0, 4, 1.5);
  b.iceTrap(-24, 0, 1, 0.8);
  b.iceTrap(-29, 0, -3, 2.1);
  b.iceTrap(-29, 0, 5, 0.4);
  b.brazier(-26, 0, -7, 0x67e8f9, true);

  // Rune order on ice: I Ice -> II Lightning -> III Fire -> IV Dark
  b.floorRune(-31.5, 0, -4.5, 'ice', 'I', 1.5);
  b.floorRune(-31.5, 0, -1.2, 'lightning', 'II', 1.5);
  b.floorRune(-31.5, 0, 2.2, 'fire', 'III', 1.5);
  b.floorRune(-31.5, 0, 5.5, 'dark', 'IV', 1.5);

  b.puzzle({ id: 'l7_s_fire', puzzleType: 'B', pos: new THREE.Vector3(-38.4, 0, -5.5), rotY: Math.PI * 0.5, label: 'Рычаг: Огонь', sequenceGroup: 'l7_ice', sequenceElement: 'fire' });
  b.puzzle({ id: 'l7_s_ice', puzzleType: 'B', pos: new THREE.Vector3(-38.4, 0, -1.8), rotY: Math.PI * 0.5, label: 'Рычаг: Лёд', sequenceGroup: 'l7_ice', sequenceElement: 'ice' });
  b.puzzle({ id: 'l7_s_dark', puzzleType: 'B', pos: new THREE.Vector3(-38.4, 0, 2.0), rotY: Math.PI * 0.5, label: 'Рычаг: Тьма', sequenceGroup: 'l7_ice', sequenceElement: 'dark' });
  b.puzzle({ id: 'l7_s_lit', puzzleType: 'B', pos: new THREE.Vector3(-38.4, 0, 5.8), rotY: Math.PI * 0.5, label: 'Рычаг: Молния', sequenceGroup: 'l7_ice', sequenceElement: 'lightning' });

  b.sequences.set('l7_ice', {
    group: 'l7_ice',
    order: ['ice', 'lightning', 'fire', 'dark'],
    progress: 0,
    solved: false,
    errorDamage: 10,
    onSolved: () => {
      cb.addPortalSeal('l7_ice');
      cb.addPuzzleSolved();
      cb.showBanner('Ледяная печать снята! (1/4 рун портала)', 'success');
    },
  });

  // === SPOKE 2 (EAST): ЧАСОВНЯ (Storm Staff, Acid Tip, Rune Stone, Type A lever behind altar) ===
  b.stairs(15.5, 1, 0, 2.0, 5.4, 7, 'e', 'ice_wall');
  b.wallX(15.5, 0, -2.1, 7, 8, 'ice_wall');
  b.wallX(15.5, 0, 4.1, 7, 8, 'ice_wall');

  b.room(29, 2.0, 1, 20, 18, 8.5, 'castle_floor', 'ice_wall', {
    openW: 5.4,
    zoneName: 'Ледяная часовня',
  });
  b.brazier(25, 2.0, -5, 0x38bdf8, true);
  b.brazier(25, 2.0, 7, 0x38bdf8, true);
  // Altar block hiding lever
  b.wall(33.5, 2.0, 1, 2.0, 2.4, 5.2, 'ice_wall', false);
  b.puzzle({
    id: 'l7_lever_chapel',
    puzzleType: 'A',
    pos: new THREE.Vector3(35.1, 2.0, 1),
    rotY: Math.PI * 0.5,
    label: 'Ледяной рычаг',
    onActivate: () => {
      cb.openDoor('l7_throne_door');
      cb.addPuzzleSolved();
      cb.showBanner('Врата в Тронный зал открылись!', 'danger');
    },
  });
  b.pickup({ kind: 'part', partId: 'storm_staff', pos: new THREE.Vector3(27, 2.0, 1), label: 'Посох Бури (Посох IV)' });
  b.pickup({ kind: 'part', partId: 'acid_tip', pos: new THREE.Vector3(27, 2.0, -4.5), label: 'Кислотный наконечник (Арбалет IV)' });
  b.pickup({ kind: 'part', partId: 'rune_stone', pos: new THREE.Vector3(27, 2.0, 6.5), label: 'Рунный камень (Перчатки IV)' });

  // === SPOKE 3 (NORTH): ТРОННЫЙ ЗАЛ (Triad of Mages + 3 Type C gated levers) ===
  b.door('l7_throne_door', 0, 0, -12, 7.0, 5.2, 0.7, 'gate');
  b.room(0, 0, -29, 32, 34, 11, 'ice_floor', 'ice_wall', {
    surface: 'ice',
    mapKind: 'ice',
    openS: 7.0,
    openH: 5.2,
    zoneName: 'Тронный зал Триады',
  });
  // Solid stone traction ring in center for crisp combat
  b.floor(0, 0.05, -29, 14, 14, 'castle_floor', 'stone', 0.2, null);
  b.brazier(-12, 0, -29, 0x38bdf8, true);
  b.brazier(12, 0, -29, 0x38bdf8, true);
  b.pickup({ kind: 'health', amount: 45, pos: new THREE.Vector3(-12, 0, -18), label: 'Колба здоровья' });
  b.pickup({ kind: 'mana_flask', amount: 60, pos: new THREE.Vector3(12, 0, -18), label: 'Колба маны', respawnSec: 24 });
  b.pickup({ kind: 'mana_flask', amount: 50, pos: new THREE.Vector3(-6.5, 0, 9), label: 'Колба маны' });
  b.pickup({ kind: 'mana_flask', amount: 50, pos: new THREE.Vector3(-22, 0, -6.5), label: 'Колба маны' });
  b.pickup({ kind: 'mana_flask', amount: 50, pos: new THREE.Vector3(23, 2.0, 7.5), label: 'Колба маны' });
  b.pickup({ kind: 'potion', potionType: 'health', pos: new THREE.Vector3(0, 0, -17), label: 'Колба здоровья' });
  b.pickup({ kind: 'bolts', amount: 20, pos: new THREE.Vector3(6.5, 0, 9), label: 'Колчан стрел (+20)' });
  b.pickup({ kind: 'bolts', amount: 18, pos: new THREE.Vector3(-22, 0, 7.5), label: 'Колчан стрел (+18)' });
  b.pickup({ kind: 'bolts', amount: 18, pos: new THREE.Vector3(23, 2.0, -6.5), label: 'Колчан стрел (+18)' });
  b.pickup({ kind: 'bolts', amount: 20, pos: new THREE.Vector3(-12, 0, -35), label: 'Колчан стрел (+20)' });
  b.pickup({ kind: 'bolts', amount: 20, pos: new THREE.Vector3(12, 0, -35), label: 'Колчан стрел (+20)' });

  // 3 gated lever alcoves along the north wall (one per Triad mage!)
  const alcoves: { role: 'zedek' | 'traductus' | 'menelkir'; x: number; label: string }[] = [
    { role: 'zedek', x: -9, label: 'Рычаг Зедека' },
    { role: 'traductus', x: 0, label: 'Рычаг Традуктуса' },
    { role: 'menelkir', x: 9, label: 'Рычаг Менелкира' },
  ];
  for (const a of alcoves) {
    b.wall(a.x - 2.6, 0, -43, 0.6, 5, 5.5, 'ice_wall', false);
    b.wall(a.x + 2.6, 0, -43, 0.6, 5, 5.5, 'ice_wall', false);
    b.door(`triad_door_${a.role}`, a.x, 0, -40.3, 4.6, 4.4, 0.5, 'seal');
    b.puzzle({
      id: `l7_lever_${a.role}`,
      puzzleType: 'C',
      pos: new THREE.Vector3(a.x, 0, -44.2),
      rotY: 0,
      label: a.label,
      countsForPortal: true,
      onActivate: () => {
        cb.addPortalSeal(`l7_${a.role}`);
        cb.addPuzzleSolved();
        cb.showBanner(`${a.label} активирован!`, 'success');
      },
    });
  }

  const tAnchors = [
    new THREE.Vector3(-9, 0, -34),
    new THREE.Vector3(9, 0, -34),
    new THREE.Vector3(-9, 0, -22),
    new THREE.Vector3(9, 0, -22),
  ];
  b.addBoss(new TriadMage('zedek', new THREE.Vector3(-8, 0, -32), tAnchors));
  b.addBoss(new TriadMage('traductus', new THREE.Vector3(0, 0, -34), tAnchors));
  b.addBoss(new TriadMage('menelkir', new THREE.Vector3(8, 0, -32), tAnchors));
  b.trigger('l7_triad_start', 0, 0, -20, 26, 6, 10, () => {
    cb.activateBoss('zedek');
    cb.activateBoss('traductus');
    cb.activateBoss('menelkir');
    cb.playSfx('boss_roar', 1.0);
    cb.showBanner('Триада падших вождей пробудилась!', 'danger');
  });

  // === ENEMIES: 2 Wendigo, 2 Reiver, 2 DarkBishop, 2 Banshee ===
  b.enemy('wendigo', -21, 0, -4);
  b.enemy('wendigo', -21, 0, 6);
  b.enemy('reiver', -29, 0.5, 1);
  b.enemy('reiver', 24, 2.5, -3);
  b.enemy('dark_bishop', 28, 2.8, 4);
  b.enemy('dark_bishop', -33, 1.0, -2);
  b.enemy('banshee', 23, 2.5, 5);
  b.enemy('banshee', -26, 1.0, 5);
  // Hidden Stalker guardians (behind chapel altar lever & inside each sealed Triad lever alcove)
  b.stalkerGuard(36.6, 2.0, -1.2, 60);
  b.stalkerGuard(36.6, 2.0, 3.2, 60);
  b.stalkerGuard(-9, 0, -42.4, 58);
  b.stalkerGuard(0, 0, -42.4, 58);
  b.stalkerGuard(9, 0, -42.4, 58);

  b.ambientMotes(0xe0f2fe, 160, 85, 11);

  return b.finalize(7, {
    skyTop: '#0b2239',
    skyMid: '#1f567d',
    skyBottom: '#8ad4f5',
    fogColor: 0x3b789e,
    fogDensity: 0.012,
    hemiSky: 0xd9f4ff,
    hemiGround: 0x224459,
    hemiIntensity: 1.35,
    sunColor: 0xe6f7ff,
    sunIntensity: 1.8,
    sunPos: [24, 48, 20],
    ambientColor: 0x689ab8,
    ambientIntensity: 0.6,
  });
}
