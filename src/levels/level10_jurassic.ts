import * as THREE from 'three';
import type { PhysicsWorld } from '../game/Physics';
import { LevelBuilder, type BuiltLevel, type LevelCallbacks } from './LevelBuilder';

/** Bonus world unlocked after an Archmage victory: the Lost Jurassic valley. */
export function buildLevel10(physics: PhysicsWorld, cb: LevelCallbacks): BuiltLevel {
  const b = new LevelBuilder(physics, cb);
  b.isBonus = true;
  // Keep the arrival point clear of the return portal so it cannot fill the view or trap the player.
  b.spawnPos.set(0, 0.1, 15);
  b.spawnYaw = 0;
  b.initialObjective = 'Исследуйте затерянную долину. Найдите Ящера-Мать и одолейте её, чтобы открыть портал домой.';

  // Broad jungle arena with a stepped Maya ruin at its heart.
  b.floor(0, 0, 0, 62, 58, 'bone_dirt', 'grass');
  b.zone(0, 0, 0, 62, 58, 14, 'grass', 'Затерянная долина');
  b.wallX(0, 0, -29, 62, 8, 'moss_stone');
  b.wallX(0, 0, 29, 62, 8, 'moss_stone');
  b.wallZ(-31, 0, 0, 58, 8, 'moss_stone');
  b.wallZ(31, 0, 0, 58, 8, 'moss_stone');

  // Jagged jungle canopy and ruined stone markers around the playable arena.
  const palms: [number, number][] = [
    [-25, -20], [-19, -24], [-10, -23], [2, -24], [15, -22], [24, -18],
    [-26, -8], [25, -5], [-25, 9], [26, 12], [-22, 22], [-13, 24], [15, 23], [24, 21],
  ];
  for (const [x, z] of palms) b.tree(x, 0, z, 'palm');
  for (const [x, z] of [[-14, -13], [14, -13], [-14, 13], [14, 13]] as const) {
    b.pillar(x, 0, z, 1.3, 5.5, 'moss_stone');
    b.brazier(x, 0, z, 0x7cfc9a, true);
  }
  b.floorRune(0, 0, 0, 'acid', undefined, 4.8);
  b.ambientMotes(0xa3e635, 100, 58, 8);

  // Three broken Maya stelae hint at the way to wake the Matriarch.
  for (const [x, z, rot] of [[-5.8, -5.2, 0.2], [5.8, -5.2, -0.2], [0, -10.2, 0]] as const) {
    const stele = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 3.2, 0.52),
      new THREE.MeshStandardMaterial({ color: 0x596247, roughness: 0.92, emissive: 0x24371a, emissiveIntensity: 0.22 })
    );
    stele.position.set(x, 1.6, z);
    stele.rotation.z = rot;
    stele.castShadow = true;
    b.group.add(stele);
  }

  // The return portal stays dormant until the Matriarch falls.
  b.setPortal(0, 0, 24.6, Math.PI, 1, 'void', 0.78);
  b.pickup({ kind: 'health', amount: 55, pos: new THREE.Vector3(-5, 0, 21), label: 'Лекарственная трава' });
  b.pickup({ kind: 'mana_flask', amount: 60, pos: new THREE.Vector3(5, 0, 21), label: 'Кристалл маны' });
  b.pickup({ kind: 'potion', potionType: 'health', pos: new THREE.Vector3(-25, 0, 0), label: 'Колба здоровья' });
  b.pickup({ kind: 'mana_flask', amount: 55, pos: new THREE.Vector3(25, 0, 0), label: 'Колба маны' });

  const raptors: [number, number, number, number][] = [
    [-22, -14, 55, 1.05], [-16, -4, 48, 1], [-23, 5, 55, 1.08],
    [-18, 17, 62, 1.12], [-8, 18, 48, 1], [8, 18, 48, 1],
    [18, 15, 62, 1.12], [23, 4, 55, 1.08], [18, -5, 48, 1],
    [23, -15, 62, 1.12], [10, -19, 48, 1], [-9, -18, 48, 1],
    [-4, 8, 52, 1], [4, 8, 52, 1], [-9, 2, 58, 1.1], [9, 2, 58, 1.1],
  ];
  for (const [x, z, hp, size] of raptors) b.stalkerGuard(x, 0, z, hp, 'jurassic_raptor', size);

  const matriarch = b.stalkerGuard(0, 0, -3, 650, 'jurassic_matriarch', 2.65);
  matriarch.isBoss = true;
  matriarch.bossKind = 'lizard_mother';
  matriarch.damage = 34;
  matriarch.speed = 4.6;
  matriarch.resistances = ['physical'];
  matriarch.active = false;
  matriarch.hidden = true;
  matriarch.rig.root.visible = false;
  matriarch.getBossHud = () => matriarch.dead || !matriarch.active ? null : ({
    id: matriarch.id,
    kind: 'lizard_mother',
    name: 'Ящер-Мать',
    subtitle: 'Хозяйка Затерянной долины',
    hp: matriarch.hp,
    maxHp: matriarch.maxHp,
    resistances: matriarch.resistances,
    stateLabel: matriarch.hp < matriarch.maxHp * 0.35 ? 'В ярости — защищает кладку!' : undefined,
  });
  matriarch.onDeath = () => {
    cb.addPortalSeal('jurassic_matriarch');
    cb.showBanner('Матриарх пала! Портал домой снова открыт.', 'success');
    cb.playSfx('victory', 1.0);
  };

  b.trigger('jurassic_nest_wake', 0, 0, 2.5, 9, 3.8, 9, () => {
    if (matriarch.dead) return;
    matriarch.hidden = false;
    matriarch.active = true;
    matriarch.rig.root.visible = true;
    matriarch.state = 'chase';
    cb.playSfx('boss_roar', 1.25);
    cb.showBanner('Земля дрожит… Ящер-Мать выходит защищать гнездо!', 'danger');
    cb.setSubObjective('Одолейте Ящера-Мать и откройте портал возврата');
    const brood: THREE.Vector3[] = [
      new THREE.Vector3(-9, 0, -2), new THREE.Vector3(9, 0, -2),
      new THREE.Vector3(-10, 0, 6), new THREE.Vector3(10, 0, 6),
      new THREE.Vector3(-4, 0, -12), new THREE.Vector3(4, 0, -12),
    ];
    cb.spawnPack?.('stalker', brood, 'jurassic_brood');
  });

  return b.finalize(10, {
    fogColor: 0x536b40,
    fogDensity: 0.008,
    skyTop: '#173d2b',
    skyMid: '#57945b',
    skyBottom: '#d7bf79',
    hemiSky: 0xc5e6ba,
    hemiGround: 0x40382c,
    hemiIntensity: 1.35,
    sunColor: 0xffe6a0,
    sunIntensity: 1.65,
    sunPos: [-32, 55, -26],
    ambientColor: 0x9bcf87,
    ambientIntensity: 0.9,
  });
}
