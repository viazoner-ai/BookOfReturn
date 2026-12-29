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

  // Living details beyond the walking lane: low scrub, tough grass, shallow pools, and dune hummocks.
  const shrubMats = [0x477336, 0x68823a, 0x365f32].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.96 }));
  const tuftMat = new THREE.MeshStandardMaterial({ color: 0x9b9a45, roughness: 1 });
  const poolMat = new THREE.MeshStandardMaterial({ color: 0x4b9b8a, roughness: 0.26, metalness: 0.08, transparent: true, opacity: 0.78 });
  const addScrub = (x: number, z: number, size: number): void => {
    const bush = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const blob = new THREE.Mesh(new THREE.DodecahedronGeometry(size * (0.38 + i * 0.04), 0), shrubMats[i]);
      blob.position.set((i - 1) * size * 0.38, size * (0.35 + (i % 2) * 0.16), (i % 2 ? 1 : -1) * size * 0.18);
      blob.scale.y = 0.58;
      bush.add(blob);
    }
    bush.position.set(x, 0, z);
    b.group.add(bush);
  };
  const scrubSpots: [number, number, number][] = [
    [-55, -68, 2.0], [-55, -42, 2.2], [-56, -18, 2.1], [-56, 12, 2.6], [-57, 40, 1.9], [-54, 68, 2.4], [-55, 94, 2.1],
    [-38, 106, 2.0], [-26, 105, 2.3], [-2, 106, 2.7], [18, 106, 2.1], [29, 105, 2.1], [50, 105, 2.4],
    [55, 82, 2.1], [55, 58, 2.5], [56, 32, 1.9], [55, 8, 2.0], [56, -15, 2.2], [55, -38, 2.8], [54, -62, 2.2],
    [24, -75, 2.4], [0, -75, 2.0], [-20, -75, 2.3],
  ];
  for (const [x, z, size] of scrubSpots) {
    addScrub(x, z, size);
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.13 + (i % 2) * 0.06, 0.9 + (i % 3) * 0.2, 4), tuftMat);
      blade.position.set(x + (i - 1.5) * 0.35, 0.45, z + ((i * 7) % 3 - 1) * 0.28);
      blade.rotation.z = (i - 1.5) * 0.18;
      b.group.add(blade);
    }
  }
  for (const [x, z, rx, rz] of [[-54, -4, 3.6, 2.2], [55, 55, 3.2, 2.0], [1, 106, 2.8, 1.8]] as const) {
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 18), poolMat);
    pool.rotation.x = -Math.PI * 0.5;
    pool.position.set(x, 0.035, z);
    pool.scale.set(rx, rz, 1);
    b.group.add(pool);
  }
  for (const [x, z, radius, height] of [[-55, 45, 4, 1.7], [54, -58, 5, 2.1], [55, -6, 3.6, 1.4], [-55, -68, 3.8, 1.5]] as const) {
    const dune = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), new THREE.MeshStandardMaterial({ color: 0xc79c56, roughness: 1 }));
    dune.position.set(x, height * 0.45, z);
    dune.scale.set(radius, height, radius * 0.75);
    dune.receiveShadow = true;
    b.group.add(dune);
  }

  // Roaming reptiles are present from the start; these are not tied to encounter triggers.
  const roamingRaptors: [number, number][] = [
    [-42, -20], [-42, 5], [-42, 64], [-14, 65], [-14, -24],
    [14, -40], [14, 12], [14, 66], [42, 62], [42, -4],
  ];
  for (const [x, z] of roamingRaptors) b.enemy('stalker', x, 0, z, 'jurassic_roamer');

  // Canopy patrols perch on both sides of the trail. Jumpers pounce and retreat; others rain coconuts.
  const treeMonkeys: [number, number, boolean][] = [
    [-47.5, -18, false], [-36.5, 27, false], [-47.5, 73, true], [-36.5, 82, false],
    [-19.5, 58, true], [-8.5, -34, false], [-19.5, -4, false], [8.5, 24, true],
    [19.5, -38, false], [8.5, 74, false], [36.5, 42, true], [47.5, -21, false],
    [36.5, 78, false], [47.5, 58, true],
  ];
  const palmSites: THREE.Vector3[] = [];
  const plantedPalmKeys = new Set<string>();
  for (const [x, z] of treeMonkeys) {
    const laneCenter = [-42, -14, 14, 42].reduce((nearest, value) => Math.abs(value - x) < Math.abs(nearest - x) ? value : nearest);
    const trunkOffset = Math.sign(laneCenter - x) * 0.22;
    // Build a connected chain of coconut palms; every evasive leap destination has a real palm trunk.
    for (const palmZ of [z - 7.6, z, z + 7.6]) {
      const palmKey = `${x.toFixed(1)}:${palmZ.toFixed(1)}`;
      if (!plantedPalmKeys.has(palmKey)) {
        plantedPalmKeys.add(palmKey);
        b.tree(x, 0, palmZ, 'palm', false);
      }
      palmSites.push(new THREE.Vector3(x + trunkOffset, trunkOffset, palmZ));
    }
  }
  for (let i = 0; i < treeMonkeys.length; i++) {
    const [x, z, throwsCoconuts] = treeMonkeys[i];
    const site = palmSites[i * 3 + 1];
    const monkey = b.enemy('monkey', site.x, 5.2, site.z, throwsCoconuts ? 'coconut_thrower' : 'canopy_pouncer');
    monkey.monkeyTreePos.set(x, 0, z);
    monkey.monkeyTrunkOffset = site.y;
    monkey.monkeyPalmSites = palmSites.map((palm) => palm.clone());
    monkey.homePos.copy(monkey.pos);
  }

  const surpriseWave = (id: string, x: number, z: number, step: number, title: string): void => {
    b.trigger(id, x, 0, z, 12, 6, 12, () => {
      const positions = Array.from({ length: 4 }, (_, i) => new THREE.Vector3(x + ((i % 2) ? 4.2 : -4.2), 0, z + (i < 2 ? -step : step)));
      cb.spawnPack?.('stalker', positions.slice(0, 2), `${id}_raptors`);
      cb.spawnPack?.('ophidian', positions.slice(2), `${id}_ophidians`);
      cb.playSfx('boss_roar', 0.72);
      cb.showBanner(title, 'danger');
    });
  };
  surpriseWave('jurassic_ambush_a', -14, 73, 5, 'Шорох в лианах! Засада на тропе!');
  surpriseWave('jurassic_ambush_b', 14, -36, 5, 'Из зарослей выскакивает вторая стая!');
  surpriseWave('jurassic_ambush_c', 42, 66, 5, 'Кроны взрываются движением — новая волна!');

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
