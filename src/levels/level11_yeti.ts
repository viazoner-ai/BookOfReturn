import * as THREE from 'three';
import type { PhysicsWorld } from '../game/Physics';
import type { BossHudInfo } from '../game/types';
import { LevelBuilder, type BuiltLevel, type LevelCallbacks } from './LevelBuilder';

/** Second-cycle Archmage bonus: the frozen home of the twin yeti chieftains. */
export function buildLevel11(physics: PhysicsWorld, cb: LevelCallbacks): BuiltLevel {
  const b = new LevelBuilder(physics, cb);
  b.isBonus = true;
  // Leave space between the arrival point and the dormant portal back to the Book chamber.
  b.spawnPos.set(0, 0.1, 15);
  b.spawnYaw = 0;
  b.initialObjective = 'Переживите вечную стужу, победите обоих братьев-йети и заберите ледяной артефакт.';

  b.room(0, 0, 0, 62, 62, 12, 'ice_floor', 'ice_wall', {
    surface: 'ice',
    mapKind: 'ice',
    zoneName: 'Вечная зима',
  });
  b.setPortal(0, 0, 25.4, Math.PI, 1, 'void', 0.9);
  b.sign(0, 2.3, 18.5, Math.PI, 'ЗАЛ ЛЕДЯНОЙ ГОРЫ', 'ᛇ', '#b9efff', 2.2, 0);
  b.sign(0, 2.3, -15, 0, 'ВЛАДЕНИЯ ДВУХ БРАТЬЕВ', 'ᛁ', '#b9efff', 2.0, 0);

  // Ice ridges and frozen monoliths shape the open arena into lanes and cover.
  for (const [x, z, h, r] of [
    [-24, -20, 7, 2.4], [-18, -11, 5, 1.8], [-25, -2, 8, 2.3],
    [24, -19, 8, 2.3], [18, -9, 5, 1.8], [25, 2, 7, 2.2],
    [-22, 17, 6, 2.0], [22, 16, 6, 2.0], [-12, -25, 5, 1.7], [13, -25, 6, 1.8],
  ] as const) {
    b.pillar(x, 0, z, r, h, 'ice_wall');
  }
  for (const [x, z] of [[-8, -8], [8, -8], [-8, 8], [8, 8]] as const) {
    b.brazier(x, 0, z, 0x68dfff, true);
  }
  b.floorRune(0, 0, -3, 'ice', undefined, 7.2);
  b.iceTrap(-13, 0, -3, 0.2);
  b.iceTrap(13, 0, -3, 1.1);
  b.iceTrap(0, 0, -13, 2.0);
  b.ambientMotes(0xc9f5ff, 210, 62, 12);

  // Supplies on the approach and around the frozen arena.
  b.pickup({ kind: 'health', amount: 55, pos: new THREE.Vector3(-5, 0, 20), label: 'Ледяная трава' });
  b.pickup({ kind: 'mana_flask', amount: 60, pos: new THREE.Vector3(5, 0, 20), label: 'Кристалл маны' });
  b.pickup({ kind: 'potion', potionType: 'health', pos: new THREE.Vector3(-25, 0, 10), label: 'Колба здоровья' });
  b.pickup({ kind: 'mana_flask', amount: 55, pos: new THREE.Vector3(25, 0, 10), label: 'Колба маны' });
  b.pickup({ kind: 'bolts', amount: 24, pos: new THREE.Vector3(0, 0, 10), label: 'Колчан стрел (+24)' });

  const patrols: [number, number, number][] = [
    [-20, -16, 68], [-13, 12, 62], [-23, 1, 76], [-18, -25, 72],
    [20, -15, 68], [13, 12, 62], [23, 1, 76], [18, -25, 72],
    [-5, -23, 62], [6, -22, 62], [-25, -10, 66], [25, -8, 66],
  ];
  for (const [x, z, hp] of patrols) {
    const enemy = b.enemy('wendigo', x, 0, z, 'yeti_wilds');
    enemy.maxHp = hp;
    enemy.hp = hp;
  }
  b.enemy('reiver', -27, 0, -16, 'yeti_wilds');
  b.enemy('reiver', 27, 0, -17, 'yeti_wilds');
  b.enemy('banshee', -15, 0, 0, 'yeti_wilds');
  b.enemy('banshee', 15, 0, 0, 'yeti_wilds');

  const fallen = new Set<string>();
  let relicSpawned = false;
  const recordBrotherDeath = (name: string) => {
    fallen.add(name);
    if (fallen.size === 2 && !relicSpawned) {
      relicSpawned = true;
      cb.spawnPickup({
        id: 'yeti_return_artifact',
        kind: 'artifact',
        pos: new THREE.Vector3(0, 0, -3),
        label: 'Ледяной артефакт — [E]',
        requireInteract: true,
        isDropped: true,
      });
      cb.showBanner('Оба брата пали! В центре арены появился артефакт возврата.', 'gold');
    }
  };

  const createBrother = (name: string, x: number, z: number, hp: number, scale: number): void => {
    const boss = b.enemy('wendigo', x, 0, z, 'yeti_brothers');
    boss.setScale(scale);
    boss.maxHp = hp;
    boss.hp = hp;
    boss.damage = 31;
    boss.speed = 3.3;
    boss.isBoss = true;
    boss.bossKind = 'frost_twins';
    boss.resistances = ['ice'];
    boss.weakness = 'fire';
    boss.active = false;
    boss.hidden = true;
    boss.rig.root.visible = false;
    boss.getBossHud = (): BossHudInfo | null => boss.dead || !boss.active ? null : ({
      id: boss.id,
      kind: 'frost_twins',
      name,
      subtitle: 'Братство Ледяной Горы',
      hp: boss.hp,
      maxHp: boss.maxHp,
      resistances: boss.resistances,
      immunities: ['ice'],
      stateLabel: boss.hp < boss.maxHp * 0.3 ? 'В ярости ледяного шторма!' : 'Братья сражаются вместе',
    });
    boss.onDeath = () => recordBrotherDeath(name);
  };
  createBrother('Гром, Старший', -6.4, -4, 780, 2.25);
  createBrother('Иней, Младший', 6.4, -4, 720, 2.15);

  b.trigger('yeti_twins_wake', 0, 0, 7, 22, 8, 10, () => {
    for (const boss of b.enemies.filter((enemy) => enemy.bossKind === 'frost_twins')) {
      boss.hidden = false;
      boss.active = true;
      boss.rig.root.visible = true;
      boss.state = 'chase';
    }
    cb.playSfx('boss_roar', 1.25);
    cb.showBanner('Два брата-йети пробудились под грохот ледника!', 'danger');
    cb.setSubObjective('Победите Грома и Инея, затем заберите ледяной артефакт');
  });

  return b.finalize(11, {
    skyTop: '#081a2d',
    skyMid: '#285a79',
    skyBottom: '#c4efff',
    fogColor: 0x78a9c4,
    fogDensity: 0.018,
    hemiSky: 0xdaf7ff,
    hemiGround: 0x283e52,
    hemiIntensity: 1.25,
    sunColor: 0xe3f7ff,
    sunIntensity: 1.55,
    sunPos: [-20, 52, 16],
    ambientColor: 0x80b9d7,
    ambientIntensity: 0.7,
  });
}
