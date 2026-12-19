import type { LevelDef } from '../game/types';

/**
 * Бонусный уровень 10 (открывается после прохождения режима «Архимаг»):
 * Юрский период — джунгли, вода, песок, стаи малых и больших ящеров, 2 головоломки майя.
 */
export const LEVEL_10_JURASSIC: LevelDef = {
  id: 10,
  name: 'Бонус: Юрский Период',
  subtitle: 'Джунгли, пески и храмы майя',
  biome: 'swamp',
  ambientColor: 0x3b5e3c,
  fogColor: 0x263f2c,
  fogNear: 12,
  fogFar: 62,
  skyTop: 0x38bdf8,
  skyBottom: 0xd9f99d,
  spawn: [0, 0.05, 22],
  exitPos: [0, 0.05, -34],
  requiredSeals: 2,
  bounds: { minX: -32, maxX: 32, minZ: -40, maxZ: 28 },
  boxes: [
    // Центральная песчаная поляна и берега
    { x: 0, y: -0.5, z: -6, w: 68, h: 1, d: 72, color: 0xc2b280, texture: 'sand' },
    // Водный пролив (декоративная зона брода)
    { x: -16, y: -0.35, z: -6, w: 12, h: 0.3, d: 44, color: 0x0ea5e9, texture: 'water', walkThrough: true },
    { x: 16, y: -0.35, z: -6, w: 12, h: 0.3, d: 44, color: 0x0ea5e9, texture: 'water', walkThrough: true },
    // Руины пирамиды майя (Головоломка 1 — запад, Головоломка 2 — восток)
    { x: -24, y: 2.0, z: -18, w: 8, h: 4, d: 8, color: 0x78716c, texture: 'stone' },
    { x: 24, y: 2.0, z: -18, w: 8, h: 4, d: 8, color: 0x78716c, texture: 'stone' },
    // Алтарь на севере
    { x: 0, y: 0.4, z: -34, w: 10, h: 0.8, d: 10, color: 0x57534e, texture: 'stone' },
  ],
  levers: [
    {
      id: 'maya_puzzle_west',
      pos: [-20, 0.05, -18],
      label: 'Печать Майя: Солнце (поверните каменный диск)',
    },
    {
      id: 'maya_puzzle_east',
      pos: [20, 0.05, -18],
      label: 'Печать Майя: Змей (совместите руны джунглей)',
    },
  ],
  pickups: [
    { id: 'jurassic_mana_1', kind: 'mana', pos: [-8, 0.5, 10], amount: 50 },
    { id: 'jurassic_health_1', kind: 'health', pos: [8, 0.5, 10], amount: 50 },
    { id: 'jurassic_mana_2', kind: 'mana', pos: [0, 0.5, -14], amount: 75 },
  ],
  enemies: [
    // Малые и средние ящеры
    { kind: 'chaos_serpent', pos: [-8, 0.05, 8] },
    { kind: 'chaos_serpent', pos: [8, 0.05, 8] },
    { kind: 'stalker', pos: [-14, 0.05, 0] },
    { kind: 'stalker', pos: [14, 0.05, 0] },
    { kind: 'chaos_serpent', pos: [-6, 0.05, -10] },
    { kind: 'chaos_serpent', pos: [6, 0.05, -10] },
    { kind: 'ophidian', pos: [-22, 0.05, -14] },
    { kind: 'ophidian', pos: [22, 0.05, -14] },
    // Большие ящеры (усиленные)
    { kind: 'chaos_serpent', pos: [-4, 0.05, -24], scale: 1.65, hpMult: 2.2 },
    { kind: 'chaos_serpent', pos: [4, 0.05, -24], scale: 1.65, hpMult: 2.2 },
    // Босс: Мать Ящеров на алтаре джунглей
    { kind: 'chaos_serpent', pos: [0, 0.05, -31], scale: 2.4, hpMult: 5.0, isBoss: true, name: 'Мать Ящеров' },
  ],
} as unknown as LevelDef;
