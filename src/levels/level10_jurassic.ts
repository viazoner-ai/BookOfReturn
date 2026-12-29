import * as THREE from 'three';
import type { BossHudInfo } from '../game/types';
import type { PhysicsWorld } from '../game/Physics';
import { LevelBuilder, type BuiltLevel, type LevelCallbacks } from './LevelBuilder';

/** A broad, tree-walled jungle trail laid out as a five-leg serpent road. */
export function buildLevel10(physics: PhysicsWorld, cb: LevelCallbacks): BuiltLevel {
  const b = new LevelBuilder(physics, cb);
  b.isBonus = true;
  b.requiredSeals = 6;
  b.spawnPos.set(-42, 0.12, -69);
  b.spawnYaw = 0; // enter the first lane and head north
  b.initialObjective = 'Пройдите непрерывную тропу-змейку через джунгли, победите стражей и откройте портал.';

  // Broad sun-baked clearing with one continuous, four-lane serpentine trail.
  b.floor(0, 0, 16, 128, 192, 'sand', 'sand', 1, null);
  b.zone(0, 0, 16, 128, 192, 18, 'sand', 'Песчаная тропа Затерянной долины');
  const pathTop = 0.06;
  const laneHalf = 7.2;
  const pathSegments: [number, number, number, number][] = [
    [-42, -65, -42, 95], [-42, 95, -14, 95],
    [-14, 95, -14, -65], [-14, -65, 14, -65],
    [14, -65, 14, 95], [14, 95, 42, 95],
    [42, 95, 42, -65],
  ];
  // Sand ribbons form a continuous route; there are no shortcut floors between the lanes.
  for (const [x1, z1, x2, z2] of pathSegments) {
    if (Math.abs(x2 - x1) > 0.01) {
      const width = Math.abs(x2 - x1) + laneHalf * 2;
      b.floor((x1 + x2) * 0.5, pathTop, z1, width, laneHalf * 2, 'sand', 'sand', 0.12, null);
      b.minimapRects.push({ x: (x1 + x2) * 0.5 - width * 0.5, z: z1 - laneHalf, w: width, d: laneHalf * 2, kind: 'floor' });
    } else {
      const depth = Math.abs(z2 - z1) + laneHalf * 2;
      b.floor(x1, pathTop, (z1 + z2) * 0.5, laneHalf * 2, depth, 'sand', 'sand', 0.12, null);
      b.minimapRects.push({ x: x1 - laneHalf, z: (z1 + z2) * 0.5 - depth * 0.5, w: laneHalf * 2, d: depth, kind: 'floor' });
    }
  }

  // Convert the route footprint into its outside edge. The palm walls follow that edge
  // without crossing the trail, so each lane can only be reached by its U-turn connector.
  const cell = 2;
  const x0 = -64, z0 = -80;
  const cols = 64, rows = 96;
  const walkable = new Set<string>();
  const key = (i: number, j: number) => `${i},${j}`;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = x0 + (i + 0.5) * cell;
    const z = z0 + (j + 0.5) * cell;
    const onTrail = pathSegments.some(([ax, az, bx, bz]) => {
      if (Math.abs(ax - bx) < 0.01) return Math.abs(x - ax) <= laneHalf && z >= Math.min(az, bz) - laneHalf && z <= Math.max(az, bz) + laneHalf;
      return Math.abs(z - az) <= laneHalf && x >= Math.min(ax, bx) - laneHalf && x <= Math.max(ax, bx) + laneHalf;
    });
    if (onTrail) walkable.add(key(i, j));
  }
  const verticalEdges = new Map<number, number[]>();
  const horizontalEdges = new Map<number, number[]>();
  const addEdge = (map: Map<number, number[]>, line: number, segment: number): void => {
    const list = map.get(line) ?? [];
    list.push(segment);
    map.set(line, list);
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    if (!walkable.has(key(i, j))) continue;
    if (!walkable.has(key(i - 1, j))) addEdge(verticalEdges, x0 + i * cell, j);
    if (!walkable.has(key(i + 1, j))) addEdge(verticalEdges, x0 + (i + 1) * cell, j);
    if (!walkable.has(key(i, j - 1))) addEdge(horizontalEdges, z0 + j * cell, i);
    if (!walkable.has(key(i, j + 1))) addEdge(horizontalEdges, z0 + (j + 1) * cell, i);
  }
  const tropicalWall = (vertical: boolean, line: number, indices: number[]): void => {
    indices.sort((a, b) => a - b);
    for (let n = 0; n < indices.length;) {
      let m = n + 1;
      while (m < indices.length && indices[m] === indices[m - 1] + 1) m++;
      const first = indices[n], count = m - n;
      const along = (vertical ? z0 : x0) + (first + count * 0.5) * cell;
      const len = count * cell;
      const cx = vertical ? line : along;
      const cz = vertical ? along : line;
      physics.addBox(cx, 4.2, cz, vertical ? 1.8 : len, 8.4, vertical ? len : 1.8, 'wood');
      b.fakeMapWall(cx - (vertical ? 0.9 : len * 0.5), cz - (vertical ? len * 0.5 : 0.9), vertical ? 1.8 : len, vertical ? len : 1.8);
      // Palm crowns, baobab-like canopies and scrub make a dense natural wall; the invisible collider closes gaps.
      for (let t = first + 1.5, k = 0; t < first + count - 0.5; t += 3.8, k++) {
        const p = (vertical ? z0 : x0) + t * cell;
        const variant = k % 5 === 0 ? 'palm' : k % 5 === 1 ? 'giant_oak' : k % 5 === 2 ? 'dead' : 'swamp';
        b.tree(vertical ? line : p, 0, vertical ? p : line, variant, false);
      }
      n = m;
    }
  };
  for (const [line, ids] of verticalEdges) tropicalWall(true, line, ids);
  for (const [line, ids] of horizontalEdges) tropicalWall(false, line, ids);

  // Scattered acacia palms and scrub on the sandy flats outside the route.
  const desertTrees: [number, number, 'palm' | 'dead' | 'giant_oak' | 'swamp'][] = [
    [-58, -55, 'dead'], [-58, -18, 'palm'], [-58, 28, 'giant_oak'], [-58, 82, 'palm'],
    [-31, -74, 'swamp'], [-2, -74, 'dead'], [30, -74, 'palm'], [58, -46, 'giant_oak'],
    [58, -3, 'palm'], [58, 44, 'swamp'], [58, 104, 'dead'], [-30, 106, 'palm'], [5, 107, 'giant_oak'],
  ];
  for (const [x, z, kind] of desertTrees) b.tree(x, 0, z, kind);

  // Luminous jungle markers, old standing stones and a readable arrival sign.
  b.sign(-38, 3.0, 91, Math.PI, 'ТРОПА ЗАТЕРЯННОЙ ДОЛИНЫ', 'ᛞ', '#b6ed8a', 2.2, 0);
  b.ambientMotes(0xb5ed64, 150, 110, 12);

  const portalX = 42;
  const portalZ = -70;
  b.setPortal(portalX, 0, portalZ, 0, 6, 'void', 0.9);
  b.sign(portalX, 3.0, portalZ + 4, 0, 'ПОРТАЛ В ЗАЛ КНИГИ', 'ᛟ', '#a8f080', 2.0, 0);

  const supplies: [number, number, 'health' | 'mana_flask'][] = [
    [-42, -24, 'health'], [-14, 66, 'mana_flask'], [14, 15, 'health'], [42, 38, 'mana_flask'],
    [-14, -48, 'health'], [14, 72, 'mana_flask'], [42, -34, 'health'],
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
  const boss1 = createMatriarch('Ящер-Мать — Страж первой тропы', -42, 32, 610, 'jurassic_boss_1');
  const boss2 = createMatriarch('Ящер-Мать — Страж второй полосы', -14, 34, 650, 'jurassic_boss_2');
  const boss3 = createMatriarch('Ящер-Мать — Страж третьей полосы', 14, 36, 690, 'jurassic_boss_3');
  const boss4 = createMatriarch('Ящер-Мать — Страж четвёртой полосы', 42, 18, 730, 'jurassic_boss_4');
  wakeEncounter(
    'jurassic_encounter_1', [boss1], -42, 32, 12, 15,
    [new THREE.Vector3(-46, 0, 28), new THREE.Vector3(-38, 0, 36), new THREE.Vector3(-42, 0, 22)],
    'Шорох в кронах! Матриарх преграждает первую тропу.',
    'Победите матриарха у первого поворота',
  );
  wakeEncounter(
    'jurassic_encounter_2', [boss2], -14, 34, 12, 15,
    [new THREE.Vector3(-18, 0, 28), new THREE.Vector3(-10, 0, 39), new THREE.Vector3(-14, 0, 46)],
    'На восточной петле из джунглей выходят ящеры и матриарх.',
    'Одолейте стража перед вторым поворотом',
  );
  wakeEncounter(
    'jurassic_encounter_3', [boss3], 14, 36, 12, 15,
    [new THREE.Vector3(10, 0, 29), new THREE.Vector3(18, 0, 41), new THREE.Vector3(14, 0, 48)],
    'Южный проход сотрясает рёв третьей матриарха.',
    'Победите стража перед третьим поворотом',
  );
  wakeEncounter(
    'jurassic_encounter_4', [boss4], 42, 18, 12, 15,
    [new THREE.Vector3(38, 0, 9), new THREE.Vector3(46, 0, 25), new THREE.Vector3(42, 0, 31)],
    'Западная петля охраняется последней матриархом.',
    'Победите стража перед четвёртым поворотом',
  );

  // At the end of the fifth leg, both ancient brothers guard the return portal together.
  const twinA = createMatriarch('Гром — древний брат', 39, -44, 860, 'jurassic_boss_5');
  const twinB = createMatriarch('Иней — древний брат', 45, -44, 860, 'jurassic_boss_6');
  wakeEncounter(
    'jurassic_final_twins', [twinA, twinB], 42, -44, 14, 14,
    [new THREE.Vector3(36, 0, -50), new THREE.Vector3(48, 0, -38), new THREE.Vector3(42, 0, -56)],
    'У портала просыпаются два древних брата-ящера!',
    'Победите обоих братьев и откройте портал домой',
  );

  return b.finalize(10, {
    fogColor: 0xe9bd76,
    fogDensity: 0.0035,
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
