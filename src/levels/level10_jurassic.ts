import * as THREE from 'three';
import type { BossHudInfo } from '../game/types';
import type { PhysicsWorld } from '../game/Physics';
import { LevelBuilder, type BuiltLevel, type LevelCallbacks } from './LevelBuilder';

/** A broad, tree-walled jungle trail laid out as a five-leg serpent road. */
export function buildLevel10(physics: PhysicsWorld, cb: LevelCallbacks): BuiltLevel {
  const b = new LevelBuilder(physics, cb);
  b.isBonus = true;
  b.requiredSeals = 6;
  b.spawnPos.set(-38, 0.12, 94);
  b.spawnYaw = 0; // forward along the first, northbound jungle road
  b.initialObjective = 'Пройдите по широкой тропе-змейке, победите четырёх матриархов и братьев-ящеров у портала.';

  // A continuous grassy floor supports the whole forest, while the dirt road guides the player through it.
  b.floor(0, 0, 18, 128, 190, 'sand', 'sand', 1, null);
  b.zone(0, 0, 18, 128, 190, 18, 'grass', 'Тропа Затерянной долины');
  const pathTop = 0.055;
  b.floor(-38, pathTop, 67, 16, 54, 'sand', 'sand', 0.11, null);
  b.floor(0, pathTop, 42, 88, 16, 'sand', 'sand', 0.11, null);
  b.floor(38, pathTop, 21, 16, 58, 'sand', 'sand', 0.11, null);
  b.floor(0, pathTop, 0, 88, 16, 'sand', 'sand', 0.11, null);
  b.floor(-38, pathTop, -22, 16, 58, 'sand', 'sand', 0.11, null);

  // Dense palm-and-vine maze walls: continuous hidden colliders close gaps between trunks,
  // while matching wall strips make the labyrinth legible on the minimap.
  const palmBarrierX = (x: number, z1: number, z2: number): void => {
    const lo = Math.min(z1, z2), hi = Math.max(z1, z2);
    const length = hi - lo;
    physics.addBox(x, 3.1, (lo + hi) * 0.5, 1.35, 6.2, length, 'wood');
    b.fakeMapWall(x - 0.675, lo, 1.35, length);
    for (let z = lo + 0.8, i = 0; z < hi; z += 2.15, i++) {
      b.tree(x + (i % 2 ? 0.35 : -0.35), 0, z, i % 4 === 0 ? 'palm' : 'swamp');
    }
  };
  const palmBarrierZ = (z: number, x1: number, x2: number): void => {
    const lo = Math.min(x1, x2), hi = Math.max(x1, x2);
    const length = hi - lo;
    physics.addBox((lo + hi) * 0.5, 3.1, z, length, 6.2, 1.35, 'wood');
    b.fakeMapWall(lo, z - 0.675, length, 1.35);
    for (let x = lo + 0.8, i = 0; x < hi; x += 2.15, i++) {
      b.tree(x, 0, z + (i % 2 ? 0.35 : -0.35), i % 4 === 0 ? 'palm' : 'swamp');
    }
  };
  // Outer edges and inner dividers of the winding route; intersections remain open only at the bends.
  for (const x of [-47.2, -28.8]) palmBarrierX(x, 52, 102);
  palmBarrierZ(33.2, -48, 48);
  palmBarrierZ(50.8, -48, 26);
  palmBarrierZ(50.8, 49, 48);
  for (const x of [27.2, 48.8]) palmBarrierX(x, -7, 32);
  palmBarrierZ(-8.8, -48, -47);
  palmBarrierZ(-8.8, -29, 27);
  palmBarrierZ(-8.8, 49, 48);
  palmBarrierZ(8.8, -48, -47);
  palmBarrierZ(8.8, -29, 27);
  palmBarrierZ(8.8, 49, 48);
  for (const x of [-47.2, -28.8]) palmBarrierX(x, -56, -9);
  // A short offset divider forms a side spur/dead end beside the southern bend.
  palmBarrierZ(-19.2, -48, -8);

  // Place staggered tree rows. Their overlapping canopies read as jungle walls, but the road stays ~20m wide.
  const placedTrees = new Set<string>();
  const placeTree = (x: number, z: number, i: number): void => {
    const key = `${Math.round(x * 10)}:${Math.round(z * 10)}`;
    if (placedTrees.has(key)) return;
    placedTrees.add(key);
    const variant = i % 3 === 0 ? 'palm' : 'swamp';
    b.tree(x, 0, z, variant);
  };
  const treeLineX = (z: number, x1: number, x2: number, outward: number, phase = 0, step = 8.2, layered = true): void => {
    const count = Math.floor(Math.abs(x2 - x1) / step);
    for (let i = 0; i <= count; i++) {
      const x = x1 + Math.sign(x2 - x1) * Math.min(i * step + phase, Math.abs(x2 - x1));
      placeTree(x, z, i);
      if (layered) placeTree(x + Math.sign(x2 - x1) * step * 0.5, z + outward * 3.4, i + 2);
    }
  };
  const treeLineZ = (x: number, z1: number, z2: number, outward: number, phase = 0, step = 8.2, layered = true): void => {
    const count = Math.floor(Math.abs(z2 - z1) / step);
    for (let i = 0; i <= count; i++) {
      const z = z1 + Math.sign(z2 - z1) * Math.min(i * step + phase, Math.abs(z2 - z1));
      placeTree(x, z, i);
      if (layered) placeTree(x + outward * 3.4, z + Math.sign(z2 - z1) * step * 0.5, i + 2);
    }
  };

  // First northbound leg and the eastward bend.
  treeLineZ(-49, 31, 101, -1);
  treeLineZ(-27, 31, 101, 1, 4.1);
  treeLineX(31, -49, 49, -1);
  treeLineX(53, -49, 49, 1, 4.1);
  // Second southbound leg and the westward bend.
  treeLineZ(27, -7, 53, -1, 2.0);
  treeLineZ(49, -7, 53, 1, 6.1);
  treeLineX(-11, -49, 49, -1, 4.1);
  treeLineX(11, -49, 49, 1);
  // Final northbound leg to the exit portal.
  treeLineZ(-49, -55, 11, -1, 6.1);
  treeLineZ(-27, -55, 11, 1, 2.0);

  // Distant forest curtain: no brick perimeter, just a wooded horizon around the playable trail.
  treeLineZ(-60, -72, 108, -1, 3.0, 14, false);
  treeLineZ(60, -72, 108, 1, 7.0, 14, false);
  treeLineX(-72, -62, 62, -1, 2.0, 14, false);
  treeLineX(108, -62, 62, 1, 6.0, 14, false);

  // Luminous jungle markers, old standing stones and a readable arrival sign.
  b.sign(-38, 3.0, 91, Math.PI, 'ТРОПА ЗАТЕРЯННОЙ ДОЛИНЫ', 'ᛞ', '#b6ed8a', 2.2, 0);
  for (const [x, z] of [[-45, 60], [-31, 60], [31, 42], [45, 42], [31, 8], [45, 8], [-31, 0], [-45, 0]] as const) {
    b.brazier(x, 0, z, 0x76e879, true);
  }
  for (const [x, z, h] of [[-57, 77, 7], [-19, 75, 5], [20, 27, 6], [57, -22, 8], [-19, -38, 5], [8, 75, 6]] as const) {
    b.pillar(x, 0, z, 1.1, h, 'moss_stone');
  }
  b.floorRune(-38, 0.07, 42, 'acid', 'I', 3.4);
  b.floorRune(38, 0.07, 0, 'acid', 'II', 3.4);
  b.ambientMotes(0xb5ed64, 190, 100, 11);

  const portalX = -38;
  const portalZ = -61;
  b.setPortal(portalX, 0, portalZ, 0, 6, 'void', 0.9);
  b.sign(portalX, 3.0, portalZ + 4, 0, 'ПОРТАЛ В ЗАЛ КНИГИ', 'ᛟ', '#a8f080', 2.0, 0);

  const supplies: [number, number, 'health' | 'mana_flask'][] = [
    [-38, 72, 'health'], [-38, 31, 'mana_flask'], [38, 32, 'health'], [38, 12, 'mana_flask'],
    [10, 0, 'health'], [-38, -5, 'mana_flask'], [-38, -17, 'health'],
  ];
  for (const [x, z, kind] of supplies) {
    if (kind === 'health') b.pickup({ kind, amount: 45, pos: new THREE.Vector3(x, 0.06, z), label: 'Джунглевые ягоды' });
    else b.pickup({ kind, amount: 55, pos: new THREE.Vector3(x, 0.06, z), label: 'Кристалл маны' });
  }

  const createMatriarch = (name: string, x: number, z: number, hp: number, sealId: string): ReturnType<LevelBuilder['stalkerGuard']> => {
    const boss = b.stalkerGuard(x, 0, z, hp, `jurassic_${sealId}`, 2.25);
    boss.isBoss = true;
    boss.bossKind = 'lizard_mother';
    boss.damage = 32;
    boss.speed = 3.6;
    boss.resistances = ['physical'];
    boss.active = false;
    boss.hidden = true;
    boss.rig.root.visible = false;
    boss.getBossHud = (): BossHudInfo | null => boss.dead || !boss.active ? null : ({
      id: boss.id,
      kind: 'lizard_mother',
      name,
      subtitle: 'Матриарх джунглей',
      hp: boss.hp,
      maxHp: boss.maxHp,
      resistances: boss.resistances,
      stateLabel: boss.hp < boss.maxHp * 0.3 ? 'В ярости и защищает тропу!' : 'Страж прохода',
    });
    boss.onDeath = () => {
      cb.addPortalSeal(sealId);
      cb.showBanner(`${name} повержена. Тропа дальше свободна.`, 'success');
      cb.playSfx('victory', 0.85);
    };
    return boss;
  };

  const wakeEncounter = (
    id: string,
    bossList: ReturnType<typeof createMatriarch>[],
    cx: number,
    cz: number,
    w: number,
    d: number,
    pack: THREE.Vector3[],
    title: string,
    objective: string,
  ): void => {
    b.trigger(id, cx, 0, cz, w, 6, d, () => {
      for (const boss of bossList) {
        if (boss.dead) continue;
        boss.hidden = false;
        boss.active = true;
        boss.rig.root.visible = true;
        boss.state = 'chase';
      }
      cb.spawnPack?.('stalker', pack, id);
      cb.playSfx('boss_roar', 1.15);
      cb.showBanner(title, 'danger');
      cb.setSubObjective(objective);
    });
  };

  // Four single-matriarch encounters, each positioned just before the next 90-degree bend.
  const boss1 = createMatriarch('Ящер-Мать — Страж первой тропы', -38, 50, 610, 'jurassic_boss_1');
  const boss2 = createMatriarch('Ящер-Мать — Страж восточной петли', 27, 42, 650, 'jurassic_boss_2');
  const boss3 = createMatriarch('Ящер-Мать — Страж южной петли', 38, 8, 690, 'jurassic_boss_3');
  const boss4 = createMatriarch('Ящер-Мать — Страж западной петли', -27, 0, 730, 'jurassic_boss_4');
  wakeEncounter(
    'jurassic_encounter_1', [boss1], -38, 59, 18, 12,
    [new THREE.Vector3(-43, 0, 55), new THREE.Vector3(-33, 0, 55)],
    'Шорох в кронах! Матриарх преграждает первую тропу.',
    'Победите матриарха у первого поворота',
  );
  wakeEncounter(
    'jurassic_encounter_2', [boss2], 19, 42, 16, 20,
    [new THREE.Vector3(15, 0, 37), new THREE.Vector3(20, 0, 47)],
    'На восточной петле из джунглей выходят ящеры и матриарх.',
    'Одолейте стража перед вторым поворотом',
  );
  wakeEncounter(
    'jurassic_encounter_3', [boss3], 38, 16, 20, 12,
    [new THREE.Vector3(33, 0, 18), new THREE.Vector3(43, 0, 18)],
    'Южный проход сотрясает рёв третьей матриарха.',
    'Победите стража перед третьим поворотом',
  );
  wakeEncounter(
    'jurassic_encounter_4', [boss4], -19, 0, 16, 20,
    [new THREE.Vector3(-15, 0, -5), new THREE.Vector3(-21, 0, 5)],
    'Западная петля охраняется последней матриархом.',
    'Победите стража перед четвёртым поворотом',
  );

  // At the end of the fifth leg, both ancient brothers guard the return portal together.
  const twinA = createMatriarch('Гром — древний брат', -41.5, -34, 860, 'jurassic_boss_5');
  const twinB = createMatriarch('Иней — древний брат', -34.5, -34, 860, 'jurassic_boss_6');
  wakeEncounter(
    'jurassic_final_twins', [twinA, twinB], -38, -23, 20, 12,
    [new THREE.Vector3(-44, 0, -19), new THREE.Vector3(-32, 0, -19), new THREE.Vector3(-38, 0, -15)],
    'У портала просыпаются два древних брата-ящера!',
    'Победите обоих братьев и откройте портал домой',
  );

  return b.finalize(10, {
    fogColor: 0x536b40,
    fogDensity: 0.008,
    skyTop: '#1685c5',
    skyMid: '#4ec5e8',
    skyBottom: '#ffd47a',
    hemiSky: 0xd8f5ff,
    hemiGround: 0x78603b,
    hemiIntensity: 1.65,
    sunColor: 0xfff0bd,
    sunIntensity: 2.35,
    sunPos: [-32, 62, -26],
    ambientColor: 0xffd18a,
    ambientIntensity: 1.12,
  });
}
