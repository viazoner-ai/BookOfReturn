import * as THREE from 'three';
import type { PhysicsWorld } from '../game/Physics';
import { LevelBuilder, type BuiltLevel, type LevelCallbacks } from './LevelBuilder';
import { DeathWyvern } from '../entities/bosses';

/**
 * Уровень 4. «Пески Забвения» (пустыня + оазис + гробница + арена Виверны)
 * Спицы: 3 (дюны -> оазис на западе, гробница на востоке, арена Виверны на севере).
 * Головоломки: D (плита под песком -> оазис), A (рычаг 1 за пальмой/колонной), F (3 кристалла: огонь, лёд, молния -> саркофаг с рычагом 2).
 * Босс: Виверна (HP 200, полёт по кругу, грудь/3 попадания в крылья, дропает Страницу 4).
 * Враги: 3 Slaughtaur, 2 Golem, 2 Afrit, 1 Ophidian + DeathWyvern.
 */
export function buildLevel4(physics: PhysicsWorld, cb: LevelCallbacks): BuiltLevel {
  const b = new LevelBuilder(physics, cb);
  b.spawnPos.set(0, 0.1, 16);
  b.spawnYaw = 0;
  b.initialObjective = 'Активируйте 2 рычага пустыни и добудьте Страницу IV';

  // === CENTRAL DESERT HUB + DUNES ===
  b.floor(-8, 0, 2, 48, 36, 'sand', 'sand');
  b.zone(0, 0, 2, 28, 36, 12, 'sand', 'Пески Забвения');
  // Sandstorm trigger zone in the western dunes!
  b.zone(-20, 0, 2, 20, 28, 10, 'sand', 'Дюны (песчаная буря)', true);

  b.wallX(-8, 0, 20, 48, 9, 'sandstone');
  b.wallX(-8, 0, -16, 48, 9, 'sandstone', 8, 5.5, 1.2, 8); // x=0 to Wyvern arena
  b.wallZ(-32, 0, 2, 36, 9, 'sandstone', 6, 5, 1.2, -2);   // z=0 to Oasis
  b.wallZ(16, 0, 2, 36, 9, 'sandstone', 5.6, 4.6, 1.2, -2); // z=0 to Tomb

  // Sculpted sand dune ridges (verticality)
  b.floor(-18, 1.0, -8, 10, 8, 'sand', 'sand', 1.0, null);
  b.stairs(-18, -2.5, 0, 1.0, 6, 3.2, 'n', 'sand', 'sand');
  b.floor(-20, 0.9, 10, 10, 7, 'sand', 'sand', 0.9, null);

  b.setPortal(0, 0, 6, 0, 2);
  b.brazier(-4.5, 0, 8, 0xffaa33, true);
  b.brazier(4.5, 0, 8, 0xffaa33, true);
  b.sign(-4.2, 1.8, 11.8, 0.2, '← ДЮНЫ   ГРОБНИЦА →\n↑ АРЕНА', 'ᛊ', '#fde68a', 1.6, 0);
  b.pickup({ kind: 'bolts', amount: 15, pos: new THREE.Vector3(5.5, 0, 13), label: 'Колчан стрел (+15)' });

  // === DUNE PRESSURE PLATE (Type D) -> opens Oasis ===
  b.door('l4_oasis_gate', -32, 0, 0, 0.8, 5.0, 6, 'stone');
  b.puzzle({
    id: 'l4_dune_plate',
    puzzleType: 'D',
    pos: new THREE.Vector3(-23, 0, 0),
    label: 'Каменная плита',
    latchSeconds: 0,
    onActivate: () => {
      cb.openDoor('l4_oasis_gate');
      cb.addPuzzleSolved();
      cb.showBanner('Каменные врата на западе сдвинулись.', 'success');
    },
  });

  // === SPOKE 1 (WEST): ОАЗИС (healing water +5 HP/s + Type A lever behind palm/column) ===
  b.room(-44, 0, 0, 24, 22, 8.5, 'sand', 'sandstone', {
    surface: 'sand',
    openE: 6,
    openH: 5,
    zoneName: 'Оазис (вода лечит)',
  });
  b.liquid(-44, 0.02, 0, 10, 10, 'heal_water', 'heal');
  b.tree(-38, 0, -6, 'palm');
  b.tree(-38, 0, 6, 'palm');
  b.tree(-49, 0, 6, 'palm');
  b.tree(-51, 0, -4.5, 'palm');
  b.pillar(-51, 0, -2.2, 1.0, 5.8, 'sandstone');
  b.pickup({ kind: 'bolts', amount: 15, pos: new THREE.Vector3(-44, 0, 7.5), label: 'Колчан стрел (+15)' });
  b.puzzle({
    id: 'l4_lever_oasis',
    puzzleType: 'A',
    pos: new THREE.Vector3(-52.5, 0, -2.2),
    rotY: -Math.PI * 0.5,
    label: 'Древний рычаг',
    countsForPortal: true,
    onActivate: () => {
      cb.addPortalSeal('l4_1');
      cb.addPuzzleSolved();
      cb.showBanner('Механизм сработал. На портале зажглась руна.', 'success');
    },
  });

  // === SPOKE 2 (EAST): ГРОБНИЦА (Type F — 3 elemental crystals: fire, ice, lightning) ===
  b.stairs(20.5, 0, 0, -2.2, 5.2, 9, 'e', 'sandstone');
  b.wallX(20.5, -2.2, -2.8, 9, 7, 'tomb_wall');
  b.wallX(20.5, -2.2, 2.8, 9, 7, 'tomb_wall');
  b.ceiling(20.5, 4.6, 0, 9, 6, 'tomb_wall');

  b.room(36, -2.2, 0, 22, 18, 6.8, 'sandstone', 'tomb_wall', {
    openW: 5.2,
    openE: 4.5,
    ceil: 'tomb_wall',
    zoneName: 'Древняя гробница',
  });
  b.brazier(30, -2.2, -6, 0xff9933, true);
  b.brazier(30, -2.2, 6, 0xff9933, true);

  // Crossbow magazine upgrade + anti-softlock elemental supplies (Spark Wand, Ice Sphere, Fire Urn, Mana)
  b.pickup({ kind: 'part', partId: 'crossbow_mag', pos: new THREE.Vector3(31, -2.2, -4), label: 'Кислотный магазин (Арбалет II)' });
  b.pickup({ kind: 'part', partId: 'spark_wand', pos: new THREE.Vector3(31, -2.2, 4), label: 'Жезл Энергии (Посох II)' });
  b.pickup({ kind: 'fire_urn', pos: new THREE.Vector3(34.5, -2.2, -6.2), label: 'Жаровня огня (зарядить оружие огнём + бомба)', respawnSec: 4 });
  b.pickup({ kind: 'mana', amount: 60, pos: new THREE.Vector3(34.5, -2.2, 6.2), label: 'Кристалл маны', respawnSec: 10 });
  b.pickup({ kind: 'bolts', amount: 15, pos: new THREE.Vector3(28, -2.2, 4.5), label: 'Колчан стрел (+15)' });

  let crystalsLit = 0;
  const onCrystal = (name: string) => {
    crystalsLit++;
    if (crystalsLit < 3) {
      cb.showBanner(`Кристалл «${name}» заряжен (${crystalsLit}/3)!`, 'info');
    } else {
      cb.openDoor('l4_sarcophagus');
      cb.addPuzzleSolved();
      cb.showBanner('Все 3 кристалла сияют! Саркофаг открылся.', 'gold');
    }
  };
  b.puzzle({ id: 'l4_cr_fire', puzzleType: 'F', requiredElement: 'fire', pos: new THREE.Vector3(41, -2.2, -4.8), rotY: -Math.PI * 0.5, label: 'Кристалл Огня', onActivate: () => onCrystal('Огонь') });
  b.puzzle({ id: 'l4_cr_ice', puzzleType: 'F', requiredElement: 'ice', pos: new THREE.Vector3(41, -2.2, 0), rotY: -Math.PI * 0.5, label: 'Кристалл Льда', onActivate: () => onCrystal('Лёд') });
  b.puzzle({ id: 'l4_cr_lit', puzzleType: 'F', requiredElement: 'lightning', pos: new THREE.Vector3(41, -2.2, 4.8), rotY: -Math.PI * 0.5, label: 'Кристалл Молнии', onActivate: () => onCrystal('Молния') });

  b.door('l4_sarcophagus', 47, -2.2, 0, 0.8, 4.2, 4.5, 'sarcophagus', [0, 4.4, 0]);
  b.room(51, -2.2, 0, 8, 7, 5.2, 'sandstone', 'tomb_wall', {
    openW: 4.5,
    ceil: 'tomb_wall',
    zoneName: 'Саркофаг жреца',
  });
  b.puzzle({
    id: 'l4_lever_tomb',
    puzzleType: 'A',
    pos: new THREE.Vector3(53.2, -2.2, 0),
    rotY: -Math.PI * 0.5,
    label: 'Древний рычаг',
    countsForPortal: true,
    onActivate: () => {
      cb.addPortalSeal('l4_2');
      cb.showBanner('Механизм сработал. На портале зажглась руна.', 'success');
    },
  });

  // === SPOKE 3 (NORTH): АРЕНА ВИВЕРНЫ (open courtyard with cover columns) ===
  b.door('l4_wyvern_gate', 0, 0, -16, 8, 5.5, 0.7, 'gate');
  b.room(0, 0, -34, 32, 34, 10, 'sand', 'sandstone', {
    surface: 'sand',
    openS: 8,
    openH: 5.5,
    zoneName: 'Арена Виверны',
  });
  for (const [px, pz] of [[-9, -25], [9, -25], [-9, -43], [9, -43]] as const) {
    b.pillar(px, 0, pz, 1.15, 7.5, 'sandstone');
  }
  b.pickup({ kind: 'health', amount: 40, pos: new THREE.Vector3(-12, 0, -34), label: 'Сфера жизни' });
  b.pickup({ kind: 'mana_flask', amount: 50, pos: new THREE.Vector3(12, 0, -34), label: 'Колба маны', respawnSec: 26 });
  b.pickup({ kind: 'mana_flask', amount: 45, pos: new THREE.Vector3(-12, 0, -45), label: 'Колба маны' });
  b.pickup({ kind: 'mana_flask', amount: 40, pos: new THREE.Vector3(-44, 0, -7.5), label: 'Колба маны' });
  b.pickup({ kind: 'mana_flask', amount: 40, pos: new THREE.Vector3(7.5, 0, 4), label: 'Колба маны' });
  b.pickup({ kind: 'potion', potionType: 'health', pos: new THREE.Vector3(0, 0, -21), label: 'Колба здоровья' });
  b.pickup({ kind: 'bolts', amount: 18, pos: new THREE.Vector3(-12, 0, -22), label: 'Колчан стрел (+18)' });
  b.pickup({ kind: 'bolts', amount: 18, pos: new THREE.Vector3(12, 0, -22), label: 'Колчан стрел (+18)' });

  b.addBoss(new DeathWyvern(new THREE.Vector3(0, 0, -34)));
  b.onAllLevers = () => {
    cb.openDoor('l4_wyvern_gate');
    cb.activateBoss('wyvern');
    cb.playSfx('boss_roar', 1.0);
    cb.showBanner('Северные врата открыты! Над ареной кружит Виверна Смерти!', 'danger');
  };

  // === ENEMIES: 3 Slaughtaur, 2 Golem, 2 Afrit, 1 Ophidian ===
  b.enemy('slaughtaur', -15, 0, -2);
  b.enemy('slaughtaur', -40, 0, -4);
  b.enemy('slaughtaur', -45, 0, 6);
  b.enemy('ophidian', -47, 0, -5);
  b.enemy('golem', 36, -2.2, -2);
  b.enemy('golem', 36, -2.2, 3.5);
  b.enemy('afrit', -22, 1.5, 4);
  b.enemy('afrit', 6, 1.5, -8);
  // Hidden Stalker guardians (sarcophagus lever niche & behind oasis column)
  b.stalkerGuard(50.2, -2.2, 0.4, 46);
  b.stalkerGuard(-53.8, 0, 0.5, 46);

  b.ambientMotes(0xfde68a, 140, 85, 8);

  return b.finalize(4, {
    skyTop: '#245c8a',
    skyMid: '#c48f52',
    skyBottom: '#f2cf94',
    fogColor: 0xd4a468,
    fogDensity: 0.011,
    hemiSky: 0xfff0cc,
    hemiGround: 0x8a5b2b,
    hemiIntensity: 1.35,
    sunColor: 0xfff2cc,
    sunIntensity: 2.3,
    sunPos: [30, 52, 20],
    ambientColor: 0x9c7b52,
    ambientIntensity: 0.55,
  });
}
