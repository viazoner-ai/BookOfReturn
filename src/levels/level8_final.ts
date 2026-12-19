import * as THREE from 'three';
import type { PhysicsWorld } from '../game/Physics';
import { LevelBuilder, type BuiltLevel, type LevelCallbacks } from './LevelBuilder';
import { Korax } from '../entities/bosses';
import { LEVELS_META } from '../i18n/ru';

/**
 * Уровень 8. «Разлом Реальности» (финал)
 * Преддверие (Артефакт Портала + колокол G + тайник E) -> 2-ярусная Арена Коракса (лава, безопасный центр)
 * -> Комната Алтаря (Страница 8 уже в алтаре, 7 рунных слотов, фрески-подсказки, drag-n-drop + 2 концовки).
 */
export function buildLevel8(physics: PhysicsWorld, cb: LevelCallbacks): BuiltLevel {
  const b = new LevelBuilder(physics, cb);
  b.spawnPos.set(0, 0.1, 34);
  b.spawnYaw = 0;
  b.requiredSeals = 0;
  b.initialObjective = 'Откройте врата арены, сразите Коракса и соберите Книгу';

  // === ANTECHAMBER (z 22..38) ===
  b.room(0, 0, 30, 18, 16, 8.5, 'obsidian', 'obsidian', {
    openN: 7.0,
    openE: 4.0,
    openH: 5.2,
    zoneName: 'Преддверие Разлома',
  });
  b.pickup({ kind: 'weapon', weaponId: 'portalartifact', pos: new THREE.Vector3(0, 0, 30), label: 'Артефакт Портала [8]' });
  b.pickup({ kind: 'potion', potionType: 'health', pos: new THREE.Vector3(-4.5, 0, 31), label: 'Зелье лечения' });
  b.pickup({ kind: 'potion', potionType: 'health', pos: new THREE.Vector3(-4.5, 0, 28), label: 'Зелье лечения' });
  b.pickup({ kind: 'potion', potionType: 'speed', pos: new THREE.Vector3(4.5, 0, 31), label: 'Эликсир скорости' });
  b.pickup({ kind: 'mana', amount: 100, pos: new THREE.Vector3(4.5, 0, 28), label: 'Кристалл маны' });

  // Bonus secret stash (Type E)
  b.puzzle({
    id: 'l8_secret_wall',
    puzzleType: 'E',
    pos: new THREE.Vector3(9, 0, 30),
    size: [1.0, 4.2, 4.0],
    hp: 16,
    label: 'Треснувшая стена',
    onActivate: () => cb.showBanner('Тайник Разлома открыт!', 'gold'),
  });
  b.room(13, 0, 30, 7, 7, 5.5, 'obsidian', 'obsidian', { openW: 4.0, ceil: 'obsidian' });
  b.pickup({ kind: 'potion', potionType: 'invisibility', pos: new THREE.Vector3(13.5, 0, 29), label: 'Зелье невидимости', isSecret: true });
  b.pickup({ kind: 'potion', potionType: 'holywater', pos: new THREE.Vector3(13.5, 0, 31.5), label: 'Святая вода' });
  // Hidden Stalker guardian behind the secret cracked wall
  b.stalkerGuard(12.2, 0, 30.2, 62);

  // Bell (Type G) opening Korax's arena
  b.door('l8_arena_gate', 0, 0, 22, 7.0, 5.2, 0.6, 'gate');
  b.puzzle({
    id: 'l8_bell',
    puzzleType: 'G',
    isBell: true,
    pos: new THREE.Vector3(-5.5, 0, 24.5),
    label: 'Колокол Разлома',
    onActivate: () => {
      cb.openDoor('l8_arena_gate');
      cb.addPuzzleSolved();
      cb.showBanner('Колокол прозвучал! Врата на Арену Коракса открыты!', 'danger');
    },
  });

  // === KORAX 2-TIER ARENA (x -22..22, z -22..22) ===
  b.room(0, 0, 0, 44, 44, 14, 'obsidian', 'obsidian', {
    openS: 7.0,
    openN: 7.0,
    openH: 5.5,
    zoneName: 'Арена Коракса',
  });

  // Marked SAFE ZONE in the exact center (Phase 1!)
  const safeRing = new THREE.Mesh(
    new THREE.RingGeometry(2.7, 3.2, 32),
    new THREE.MeshBasicMaterial({ color: 0x67fff0, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  safeRing.rotation.x = -Math.PI * 0.5;
  safeRing.position.set(0, 0.06, 0);
  b.group.add(safeRing);
  const safeDisc = new THREE.Mesh(
    new THREE.CircleGeometry(2.7, 32),
    new THREE.MeshBasicMaterial({ color: 0x164e63, side: THREE.DoubleSide, transparent: true, opacity: 0.35 })
  );
  safeDisc.rotation.x = -Math.PI * 0.5;
  safeDisc.position.set(0, 0.04, 0);
  b.group.add(safeDisc);

  // Lava fissures in the floor
  b.liquid(-10, 0.01, 0, 2.6, 12, 'lava', 'lava');
  b.liquid(10, 0.01, 0, 2.6, 12, 'lava', 'lava');
  b.liquid(0, 0.01, 10.5, 11, 2.4, 'lava', 'lava');
  b.liquid(0, 0.01, -10.5, 11, 2.4, 'lava', 'lava');

  // Cover pillars
  for (const [px, pz] of [[-11, -11], [11, -11], [-11, 11], [11, 11]] as const) {
    b.pillar(px, 0, pz, 1.15, 12, 'obsidian');
  }

  // Upper tier galleries (y = 3.6) on west & east with stairs
  b.floor(-18.5, 3.6, -1, 6, 22, 'obsidian', 'stone', 3.6);
  b.floor(18.5, 3.6, -1, 6, 22, 'obsidian', 'stone', 3.6);
  b.stairs(-18.5, 14.2, 0, 3.6, 4.4, 8.4, 'n', 'obsidian');
  b.stairs(18.5, 14.2, 0, 3.6, 4.4, 8.4, 'n', 'obsidian');
  b.pickup({ kind: 'health', amount: 50, pos: new THREE.Vector3(-18.5, 3.6, 0), label: 'Колба здоровья', respawnSec: 22 });
  b.pickup({ kind: 'mana_flask', amount: 75, pos: new THREE.Vector3(18.5, 3.6, 0), label: 'Колба маны', respawnSec: 18 });
  b.pickup({ kind: 'mana_flask', amount: 55, pos: new THREE.Vector3(-14, 0, -17), label: 'Колба маны', respawnSec: 26 });
  b.pickup({ kind: 'mana_flask', amount: 55, pos: new THREE.Vector3(14, 0, -17), label: 'Колба маны', respawnSec: 26 });
  b.pickup({ kind: 'bolts', amount: 24, pos: new THREE.Vector3(0, 0, 26), label: 'Колчан стрел (+24)' });
  b.pickup({ kind: 'bolts', amount: 20, pos: new THREE.Vector3(-18.5, 3.6, -7), label: 'Колчан стрел (+20)' });
  b.pickup({ kind: 'bolts', amount: 20, pos: new THREE.Vector3(18.5, 3.6, -7), label: 'Колчан стрел (+20)' });
  b.pickup({ kind: 'bolts', amount: 18, pos: new THREE.Vector3(-14, 0, 17), label: 'Колчан стрел (+18)' });
  b.pickup({ kind: 'bolts', amount: 18, pos: new THREE.Vector3(14, 0, 17), label: 'Колчан стрел (+18)' });

  b.brazier(-14, 0, -14, 0xff4500, true);
  b.brazier(14, 0, -14, 0xff4500, true);
  b.brazier(-14, 0, 14, 0xc026d3, true);
  b.brazier(14, 0, 14, 0xc026d3, true);

  // Korax (5 teleport points for Phase 3)
  const tpPoints = [
    new THREE.Vector3(0, 0, -16),
    new THREE.Vector3(-18, 3.6, -8),
    new THREE.Vector3(18, 3.6, -8),
    new THREE.Vector3(-14, 0, 6),
    new THREE.Vector3(14, 0, 6),
  ];
  b.addBoss(new Korax(tpPoints[0], new THREE.Vector3(0, 0, 0), tpPoints));
  b.trigger('l8_korax_start', 0, 0, 14, 28, 8, 10, () => {
    cb.activateBoss('korax');
    cb.playSfx('boss_roar', 1.2);
    cb.showBanner('Коракс, Второй Змеиный Всадник, бросает вам вызов!', 'danger');
  });

  // === ALTAR ROOM (z -46..-22, opens after Korax dies) ===
  b.door('altar_door', 0, 0, -22, 7.0, 5.5, 0.6, 'seal');
  b.room(0, 0, -34, 24, 24, 10.5, 'obsidian', 'obsidian', {
    openS: 7.0,
    openH: 5.5,
    zoneName: 'Комната Алтаря Книги',
  });

  // Stone Altar with 7 rune sockets & floating Page 8
  const altarPos = new THREE.Vector3(0, 0, -34);
  b.altarPos = altarPos;
  const dais = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 4.0, 0.6, 14),
    new THREE.MeshStandardMaterial({ color: 0x45394f, roughness: 0.5, metalness: 0.3 })
  );
  dais.position.set(0, 0.3, -34);
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(1.3, 1.6, 1.35, 8),
    new THREE.MeshStandardMaterial({ color: 0xc99a45, roughness: 0.3, metalness: 0.8 })
  );
  pedestal.position.set(0, 1.1, -34);
  const page8 = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 1.05, 0.1),
    new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffc43d, emissiveIntensity: 1.8 })
  );
  page8.position.set(0, 2.55, -34);
  b.group.add(dais, pedestal, page8);
  b.brazier(-6, 0, -34, 0x67fff0, true);
  b.brazier(6, 0, -34, 0x67fff0, true);

  // 7 rune pedestals + fresco hints around the altar room
  for (let i = 0; i < 7; i++) {
    const meta = LEVELS_META[i];
    const ang = (i / 7) * Math.PI * 2 - Math.PI * 0.5;
    const rx = Math.cos(ang) * 2.6;
    const rz = -34 + Math.sin(ang) * 2.6;
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(meta.accentColor) })
    );
    gem.position.set(rx, 0.95, rz);
    b.group.add(gem);

    // Wall frescoes
    const fx = Math.cos(ang) * 9.8;
    const fz = -34 + Math.sin(ang) * 9.8;
    if (fz < -24.5) {
      b.sign(fx, 3.0, fz, Math.atan2(-Math.cos(ang), -Math.sin(ang)), `${i + 1}. ${meta.realmRune.toUpperCase()}`, meta.runeSymbol, meta.accentColor, 2.1);
    }
  }

  b.ambientMotes(0xff77aa, 160, 80, 13);

  return b.finalize(8, {
    skyTop: '#12031c',
    skyMid: '#3d0f38',
    skyBottom: '#8f2820',
    fogColor: 0x260c26,
    fogDensity: 0.011,
    hemiSky: 0xf0a8d8,
    hemiGround: 0x4a1610,
    hemiIntensity: 1.25,
    sunColor: 0xff9e6d,
    sunIntensity: 1.75,
    sunPos: [20, 46, 15],
    ambientColor: 0x6b3a59,
    ambientIntensity: 0.65,
  });
}
