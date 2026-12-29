import type { BossKind, ElementType, EnemyKind, LevelMeta, PotionType, PuzzleType, UpgradePartId, WeaponId } from '../game/types';

export const PORTAL_UNSTABLE_MSG = 'Портал нестабилен. Не хватает страницы Книги Возвращения';

export const ELEMENT_LABELS: Record<ElementType, { name: string; color: string; symbol: string }> = {
  physical: { name: 'Физический', color: '#d6cbb8', symbol: '⚔' },
  fire: { name: 'Огонь', color: '#ff6b2b', symbol: '🔥' },
  ice: { name: 'Лёд', color: '#58d5ff', symbol: '❄' },
  lightning: { name: 'Молния', color: '#ffe04d', symbol: '⚡' },
  acid: { name: 'Кислота', color: '#7dff42', symbol: '☣' },
  dark: { name: 'Тьма', color: '#b46bff', symbol: '☠' },
  holy: { name: 'Святость', color: '#fff3b0', symbol: '✦' },
  arcane: { name: 'Эфир', color: '#7cf2d4', symbol: '◈' },
};

export const PUZZLE_LABELS: Record<PuzzleType, string> = {
  A: 'Скрытый механизм',
  B: 'Последовательность рун',
  C: 'Запертый механизм',
  D: 'Напольная плита',
  E: 'Хрупкая преграда',
  F: 'Кристаллы стихий',
  G: 'Древний идол / колокол',
};

export const LEVELS_META: LevelMeta[] = [
  {
    index: 1,
    id: 'level1_forest',
    name: 'Пробуждение',
    subtitle: 'Древний лес',
    biome: 'Лесной мини-хаб (2 спицы)',
    realmRune: 'Лес',
    runeSymbol: 'ᛉ',
    frescoHint: '«Где старые корни пьют утреннюю росу и шумят зелёные кроны — там пробудился первый лист».',
    pageTitle: 'Страница I — Лист Корней',
    pageLore: 'Амулет пробудил тебя среди замшелых камней. Чтобы сшить разлом, нужно собрать восемь страниц Книги Возвращения и зажечь семь печатей.',
    puzzles: ['A', 'D', 'E'],
    bossName: null,
    accentColor: '#5ec97a',
  },
  {
    index: 2,
    id: 'level2_swamp',
    name: 'Гнилые топи',
    subtitle: 'Болото, пещера и руины',
    biome: 'Болотный мини-хаб (3 спицы)',
    realmRune: 'Болото',
    runeSymbol: 'ᛚ',
    frescoHint: '«Под зелёной трясиной дышит яд, и рогатый зверь топчет тлеющие угли».',
    pageTitle: 'Страница II — Печать Трясины',
    pageLore: 'Маулотавр стерёг вторую страницу на каменном острове среди ядовитых вод. Его копыта оставили выжженные знаки Змеиного Всадника.',
    puzzles: ['A', 'D', 'E'],
    bossName: 'Маулотавр',
    accentColor: '#8bc34a',
  },
  {
    index: 3,
    id: 'level3_bone_forest',
    name: 'Костяной лес',
    subtitle: 'Тёмный лес, склеп и часовня',
    biome: 'Ночной хаб со склепом (3 спицы)',
    realmRune: 'Кости',
    runeSymbol: 'ᚺ',
    frescoHint: '«Мёртвые стволы тянутся к луне, а в сырых склепах дремлет прах старого ордена».',
    pageTitle: 'Страница III — Шёпот Склепа',
    pageLore: 'Мёртвые стволы помнят падение старого ордена. Лишь тишина разрушенных идолов и клятва трёх стихий открыли забытую часовню.',
    puzzles: ['G', 'B', 'C', 'E'],
    bossName: null,
    accentColor: '#b39ddb',
  },
  {
    index: 4,
    id: 'level4_desert',
    name: 'Пески Забвения',
    subtitle: 'Дюны, оазис и гробница',
    biome: 'Пустынный мини-хаб (3 спицы)',
    realmRune: 'Пустыня',
    runeSymbol: 'ᛊ',
    frescoHint: '«Жаркое солнце точит барханы, а крылатая тень кружит над живой водой».',
    pageTitle: 'Страница IV — Пепел Дюн',
    pageLore: 'В гробнице под барханами жрецы запечатали три кристалла. Над оазисом парила Виверна, чья грудь пылала огнём старого мира.',
    puzzles: ['D', 'A', 'F'],
    bossName: 'Виверна',
    accentColor: '#f0b44c',
  },
  {
    index: 5,
    id: 'level5_fortress',
    name: 'Крепость Чёрного Рыцаря',
    subtitle: 'Ров, стены, башня и подземелье',
    biome: 'Замковый хаб (4 спицы)',
    realmRune: 'Крепость',
    runeSymbol: 'ᛏ',
    frescoHint: '«Над тёмным рвом возвышаются каменные башни, где железный череп сторожит корону».',
    pageTitle: 'Страница V — Железная Корона',
    pageLore: 'Железный лич не носил страницу при себе — он запер её в сокровищнице, питая магическую печать собственной нежитью.',
    puzzles: ['A', 'B', 'C'],
    bossName: 'Железный лич',
    accentColor: '#d96b52',
  },
  {
    index: 6,
    id: 'level6_dungeon',
    name: 'Подземелья Крепости',
    subtitle: 'Тюрьма, алтарь и склад',
    biome: 'Подземный хаб (3 спицы)',
    realmRune: 'Подземелье',
    runeSymbol: 'ᛈ',
    frescoHint: '«Во тьме казематов звенят цепи, и отступник призывает падающие звёзды».',
    pageTitle: 'Страница VI — Узы Бездны',
    pageLore: 'Хересиарх предал храм ради власти над метеорами, но его тёмная сфера не выдержала натиска.',
    puzzles: ['A', 'F', 'D', 'E'],
    bossName: 'Хересиарх',
    accentColor: '#c06cff',
  },
  {
    index: 7,
    id: 'level7_ice',
    name: 'Ледяные Чертоги',
    subtitle: 'Ледяные залы, часовня и тронный зал',
    biome: 'Ледяной хаб (3 спицы)',
    realmRune: 'Лёд',
    runeSymbol: 'ᛁ',
    frescoHint: '«В залах вечного инея трое падших вождей скованы единой клятвой».',
    pageTitle: 'Страница VII — Осколок Вечности',
    pageLore: 'Зедек, Традуктус и Менелкир некогда защищали этот мир. Разрушив их тройной союз, ты открыл пятый слот пояса и дорогу к Разлому.',
    puzzles: ['B', 'A', 'C'],
    bossName: 'Триада магов',
    accentColor: '#66d9ff',
  },
  {
    index: 8,
    id: 'level8_final',
    name: 'Разлом Реальности',
    subtitle: 'Арена Коракса и Алтарь Книги',
    biome: 'Финальная арена + Алтарь',
    realmRune: 'Разлом',
    runeSymbol: 'ᛟ',
    frescoHint: '«Восьмая страница уже ждёт в сердце камня. Собери семь миров вокруг неё».',
    pageTitle: 'Страница VIII — Ключ Возвращения',
    pageLore: 'Последний лист вплавлен в Алтарь Разлома. Когда Коракс падёт, лишь твоя воля решит — закрыть врата домой или принять бремя Хранителя.',
    puzzles: ['G', 'E'],
    bossName: 'Коракс',
    accentColor: '#ff5c7c',
  },
];

export const BONUS_LEVEL_INDEX = 9;
export const JURASSIC_LEVEL_INDEX = 10;
export const YETI_LEVEL_INDEX = 11;

export const BONUS_LEVEL_META: LevelMeta = {
  index: BONUS_LEVEL_INDEX,
  id: 'level9_labyrinth',
  name: 'Лабиринт Гончих',
  subtitle: 'Тайный мир Тёмной Материи',
  biome: 'Бонусный уровень-лабиринт',
  realmRune: 'Бездна',
  runeSymbol: 'ᛝ',
  frescoHint: '«Вне карты и времени кружат стаи чешуйчатых гончих, охраняя осколок самой Тьмы».',
  pageTitle: 'Реликвия Тьмы',
  pageLore: 'Скрытый лабиринт, куда ведёт забытый портал.',
  puzzles: ['E'],
  bossName: null,
  accentColor: '#c084fc',
  isBonus: true,
};

export const JURASSIC_LEVEL_META: LevelMeta = {
  index: JURASSIC_LEVEL_INDEX,
  id: 'level10_jurassic',
  name: 'Затерянная долина',
  subtitle: 'Юрский период · гнездо Ящера-Матери',
  biome: 'Бонусный уровень — доисторические джунгли',
  realmRune: 'Юрский мир',
  runeSymbol: 'ᛞ',
  frescoHint: '«Там, где луна застыла над древней зеленью, мать выводка хранит своё гнездо».',
  pageTitle: 'Знак Матриарха',
  pageLore: 'Портал из комнаты Книги привёл Макса в долину, где время остановилось миллионы лет назад.',
  puzzles: ['G'],
  bossName: 'Ящер-Мать',
  accentColor: '#8bd451',
  isBonus: true,
};

export const YETI_LEVEL_META: LevelMeta = {
  index: YETI_LEVEL_INDEX,
  id: 'level11_yeti',
  name: 'Братья Ледяной Горы',
  subtitle: 'Вечная зима · два великана-йети',
  biome: 'Бонусный уровень — ледяная пустошь',
  realmRune: 'Северный предел',
  runeSymbol: 'ᛇ',
  frescoHint: '«За вторым кругом откроется путь к двум братьям, чьи шаги сковывают горы льдом».',
  pageTitle: 'Ледяной артефакт',
  pageLore: 'Реликвия братьев-йети открывает дорогу обратно в зал Книги.',
  puzzles: [],
  bossName: 'Гром и Иней',
  accentColor: '#9be7ff',
  isBonus: true,
};

export function getLevelMeta(index: number): LevelMeta {
  if (index === BONUS_LEVEL_INDEX) return BONUS_LEVEL_META;
  if (index === JURASSIC_LEVEL_INDEX) return JURASSIC_LEVEL_META;
  if (index === YETI_LEVEL_INDEX) return YETI_LEVEL_META;
  return LEVELS_META[Math.max(0, Math.min(LEVELS_META.length - 1, index - 1))];
}

export const WEAPON_TEXT: Record<
  WeaponId,
  {
    key: string;
    name: string;
    short: string;
    elementTag: string;
    stages: Record<1 | 2 | 3 | 4, { title: string; desc: string; hint: string; unlockHint: string } | null>;
  }
> = {
  fists: {
    key: '1',
    name: 'Перчатки',
    short: 'Руки',
    elementTag: 'Огонь',
    stages: {
      1: {
        title: 'Голые руки',
        desc: 'ЛКМ: быстрый удар кулаком (6–9 физ.).',
        hint: 'ЛКМ: кулак',
        unlockHint: 'С начала игры',
      },
      2: {
        title: 'Окованные перчатки',
        desc: 'ЛКМ: кулак (11–14, огонь + поджог). ПКМ: огненная волна по земле на 11 м с поджогом (4 маны) и удержание — огненный блок (−60%).',
        hint: 'ЛКМ: кулак · ПКМ: волна огня / блок',
        unlockHint: 'Награда за Маулотавра (ур. 2)',
      },
      3: {
        title: 'Огненные перчатки',
        desc: 'ЛКМ: комбо пылающих ударов (16–20, 3-й удар — малая волна огня). ПКМ: огненная волна по земле на 14 м (22–26, 5 маны) + блок (−65%).',
        hint: 'ЛКМ: огн. комбо · ПКМ: волна огня / блок',
        unlockHint: 'Достижение: 20 убийств в ближнем бою',
      },
      4: {
        title: 'Перчатки Инферно',
        desc: 'ЛКМ: комбо инферно (22–26, 3-й удар — волна пламени). ПКМ: широкая волна инферно по земле на 17 м (34–40, 6 маны) + блок (−70%).',
        hint: 'ЛКМ: инферно · ПКМ: волна инферно / блок',
        unlockHint: 'Босс только перчатками (с ур. 4) + рунный камень (ур. 7)',
      },
    },
  },
  staff: {
    key: '2',
    name: 'Посох',
    short: 'Посох',
    elementTag: 'Эфир / Буря',
    stages: {
      1: {
        title: 'Палка путника',
        desc: 'ЛКМ: широкий удар посохом вблизи (10 физ.).',
        hint: 'ЛКМ: удар',
        unlockHint: 'С начала игры',
      },
      2: {
        title: 'Жезл Энергии',
        desc: 'ЛКМ: сгустки энергии молнии (10–12, 2 маны; без маны — удар вблизи).',
        hint: 'ЛКМ: сгусток энергии',
        unlockHint: 'Находка на ур. 2 / ур. 4 / ур. 5',
      },
      3: {
        title: 'Эфирный посох',
        desc: 'ЛКМ: сгустки энергии (18–22, AoE, 4 маны). ПКМ: пронзающая эфирная волна (28, отбрасывает врагов, 9 маны).',
        hint: 'ЛКМ: энергия · ПКМ: эфирная волна',
        unlockHint: '30 убийств из посоха + эфирный кристалл (ур. 5)',
      },
      4: {
        title: 'Посох Бури',
        desc: 'ЛКМ: грозовые сгустки с цепной искрой (24–28, 5 маны). ПКМ: воздушный смерч (затягивает, оглушает, 12 маны) или эфирная волна ([R]).',
        hint: 'ЛКМ: гроза · ПКМ: смерч / волна [R]',
        unlockHint: 'Находка в часовне (ур. 7)',
      },
    },
  },
  slingshot: {
    key: '3',
    name: 'Рогатка',
    short: 'Рогатка',
    elementTag: 'Лёд',
    stages: {
      1: {
        title: 'Обычная рогатка',
        desc: 'ЛКМ: быстрый камень (6–7 физ., без расхода маны).',
        hint: 'ЛКМ: камень',
        unlockHint: 'Поляна на ур. 1',
      },
      2: {
        title: 'Ледяная рогатка',
        desc: 'ЛКМ: морозный заряд (11–13, замедление, 1 мана). ПКМ: ледяной шар (14, AoE, заморозка 2.5 с, замедление и хрупкость +50% урона, 6 маны).',
        hint: 'ЛКМ: заряд · ПКМ: ледяной шар',
        unlockHint: 'Ледяной кристалл на ур. 3',
      },
      3: null,
      4: {
        title: 'Вьюжная рогатка',
        desc: 'ЛКМ: разрывной ледяной заряд (22–25, AoE, 2 маны). ПКМ: великий ледяной шар (24, AoE 3.8 м, заморозка 3.5 с, хрупкость +65% урона, 8 маны).',
        hint: 'ЛКМ: разрыв. лёд · ПКМ: ледяной шар',
        unlockHint: '10 попаданий в слабую точку + нестабильный кристалл (ур. 6)',
      },
    },
  },
  crossbow: {
    key: '4',
    name: 'Арбалет',
    short: 'Арбалет',
    elementTag: 'Кислота / Яд',
    stages: {
      1: {
        title: 'Ручной арбалет',
        desc: 'ЛКМ: стрела (18 физ.). ПКМ: 3 стрелы сразу (×3 урон, 3 стрелы). Запас стрел ограничен — собирайте колчаны.',
        hint: 'ЛКМ: стрела · ПКМ: 3 стрелы (×3)',
        unlockHint: 'Начало ур. 2',
      },
      2: {
        title: 'Кислотный арбалет',
        desc: 'Магазин 8. ЛКМ: стрела с магией кислоты (24, разъедает броню). ПКМ: 3 кислотные стрелы (×3 урон).',
        hint: 'ЛКМ: кислота · ПКМ: 3 стрелы (×3)',
        unlockHint: 'Кислотный магазин (ур. 4)',
      },
      3: {
        title: 'Ядовитый арбалет',
        desc: 'Магазин 20, скорострельный. ЛКМ: кислота (22) + отравление (6/с на 5 с). ПКМ: 3 отравленные стрелы (×3 урон).',
        hint: 'ЛКМ: кислота+яд · ПКМ: 3 стрелы (×3)',
        unlockHint: 'Ядовитый механизм (ур. 6)',
      },
      4: {
        title: 'Чумной арбалет',
        desc: 'Магазин 20. ЛКМ: кислота (26) + сильный яд (8/с на 6 с) + лужа кислоты. ПКМ: 3 чумные стрелы (×3 урон).',
        hint: 'ЛКМ: чума · ПКМ: 3 стрелы (×3)',
        unlockHint: '15 убийств из арбалета + кислотный наконечник (ур. 7)',
      },
    },
  },
  firebook: {
    key: '5',
    name: 'Книга Огня',
    short: 'Огонь',
    elementTag: 'Огонь',
    stages: {
      1: null,
      2: null,
      3: {
        title: 'Книга Огня',
        desc: 'ЛКМ: огненный шар (25, AoE 3 м, поджог, 10 маны).',
        hint: 'ЛКМ: огненный шар',
        unlockHint: 'Сокровищница на ур. 5',
      },
      4: null,
    },
  },
  acidwand: {
    key: '6',
    name: 'Жезл Кислоты',
    short: 'Кислота',
    elementTag: 'Кислота',
    stages: {
      1: null,
      2: null,
      3: {
        title: 'Жезл Кислоты',
        desc: 'ЛКМ: сгусток кислоты (12–14 + лужа 5/с на 5 с, 8 маны).',
        hint: 'ЛКМ: лужа кислоты',
        unlockHint: 'Склад на ур. 6',
      },
      4: null,
    },
  },
  icesphere: {
    key: '7',
    name: 'Сфера Льда',
    short: 'Лёд',
    elementTag: 'Лёд',
    stages: {
      1: null,
      2: {
        title: 'Сфера Льда',
        desc: 'ЛКМ: ледяной взрыв (16, заморозка 3 с, замедление и хрупкость +35%, 12 маны).',
        hint: 'ЛКМ: сфера льда',
        unlockHint: 'Склеп на ур. 3',
      },
      3: null,
      4: null,
    },
  },
  portalartifact: {
    key: '8',
    name: 'Артефакт Портала',
    short: 'Портал',
    elementTag: 'Эфир',
    stages: {
      1: null,
      2: null,
      3: {
        title: 'Артефакт Портала',
        desc: 'ЛКМ: залп разлома (55, AoE). ПКМ: отброс-телепорт врагов (30 маны).',
        hint: 'ЛКМ: залп · ПКМ: телепорт врагов',
        unlockHint: 'Преддверие арены (ур. 8)',
      },
      4: null,
    },
  },
  darkmatter: {
    key: '9',
    name: 'Тёмная Материя',
    short: 'Тьма',
    elementTag: 'Тьма · Бонус',
    stages: {
      1: null,
      2: null,
      3: null,
      4: {
        title: 'Око Тёмной Материи',
        desc: 'ЛКМ: сгусток тьмы (22–26, поглощает 45% урона в ОЗ, 4 маны). ПКМ: гравитатор — чёрная дыра, стягивает врагов в тёмный шар и исчезает с ними (26 маны).',
        hint: 'ЛКМ: поглощение жизни · ПКМ: чёрная дыра',
        unlockHint: 'Награда в тайном бонусном лабиринте',
      },
    },
  },
};

export const POTION_TEXT: Record<PotionType, { name: string; short: string; desc: string; color: string }> = {
  health: { name: 'Колба здоровья', short: 'Здор.', desc: 'Восстанавливает 45 HP.', color: '#e53935' },
  acid: { name: 'Фляга кислоты', short: 'Кисл.', desc: 'Бросок: лужа кислоты (10 + 5/с).', color: '#76ff03' },
  firebomb: { name: 'Огненная бомба', short: 'Огонь', desc: 'Бросок: взрыв огня (30, AoE, поджог).', color: '#ff6d00' },
  antidote: { name: 'Антидот', short: 'Антид.', desc: 'Снимает яд и ожог, +15 HP.', color: '#26c6da' },
  speed: { name: 'Эликсир скорости', short: 'Скор.', desc: '+50% к скорости на 10 с.', color: '#ffd54f' },
  invisibility: { name: 'Зелье невидимости', short: 'Тень', desc: 'Враги теряют вас на 8 с.', color: '#b39ddb' },
  holywater: { name: 'Святая вода', short: 'Свят.', desc: 'Бросок: 40 святого урона (сильна против нежити).', color: '#fff8c4' },
};

export const PART_TEXT: Record<UpgradePartId, string> = {
  magic_crystal: 'Ледяной кристалл',
  unstable_crystal: 'Нестабильный кристалл',
  crossbow_mag: 'Кислотный магазин арбалета',
  crossbow_mech: 'Ядовитый механизм',
  acid_tip: 'Кислотный наконечник',
  flurry_barrel: 'Ствол «Шквал»',
  ether_crystal: 'Эфирный кристалл',
  rune_stone: 'Рунный камень',
  spark_wand: 'Жезл Энергии',
  lightning_wand: 'Жезл Молний',
  storm_staff: 'Посох Бури',
  leather_gloves: 'Окованные перчатки пламени',
};

export const BESTIARY_TEXT: Record<
  EnemyKind,
  { name: string; hp: number; dmg: string; behavior: string; weakness: ElementType; levels: string }
> = {
  stalker: { name: 'Сталкер (ящер)', hp: 30, dmg: '8 (укус)', behavior: 'Вёрткий стайный хищник, стережёт тайники, рычаги и страницы; заходит с фланга и прыгает на добычу.', weakness: 'fire', levels: '1–8, бонус' },
  ettin: { name: 'Эттин', hp: 80, dmg: '15 (дубина)', behavior: 'Двухголовый громила с тяжёлой поступью и широким замахом.', weakness: 'ice', levels: '1, 2, 8' },
  centaur_archer: { name: 'Кентавр-лучник', hp: 40, dmg: '8 (стрела)', behavior: 'Держит дистанцию и стреляет на скаку. Иногда роняет стрелы.', weakness: 'lightning', levels: '2, 8' },
  centaur_swordsman: { name: 'Кентавр-мечник', hp: 50, dmg: '15 (рывок)', behavior: 'Стремительный галоп и рывок со щитом и клинком.', weakness: 'acid', levels: '3, 5, 8' },
  ophidian: { name: 'Офидиан', hp: 35, dmg: '10 + яд 5/с', behavior: 'Извивающийся змеелюд, плюющийся ядом издалека.', weakness: 'fire', levels: '2, 4, 8' },
  slaughtaur: { name: 'Слотавр', hp: 60, dmg: '10×3 (веер)', behavior: 'Выпускает тройной веер огненных стрел. Иногда роняет стрелы.', weakness: 'ice', levels: '4, 8' },
  golem: { name: 'Голем', hp: 120, dmg: '25 (удар)', behavior: 'Оживший рунный камень, медлителен и крайне прочен.', weakness: 'acid', levels: '4, 5, 6, 8' },
  revenant: { name: 'Ревенант', hp: 70, dmg: '15 (секиры)', behavior: 'Мрачный воин-призрак, способный возникнуть за спиной.', weakness: 'lightning', levels: '5, 6, 8' },
  banshee: { name: 'Банши', hp: 50, dmg: '10 + стан 2 с', behavior: 'Парящий дух, оглушающий жертву пронзительным воплем.', weakness: 'fire', levels: '3, 6, 7, 8' },
  afrit: { name: 'Африт', hp: 60, dmg: '12 (огонь)', behavior: 'Крылатый демон пламени, кружащий в воздухе.', weakness: 'ice', levels: '3, 4, 8' },
  dark_bishop: { name: 'Тёмный епископ', hp: 90, dmg: '20 (тьма)', behavior: 'Парит среди тёмных рун, телепортируется и бьёт магией.', weakness: 'holy', levels: '5, 6, 7, 8' },
  wendigo: { name: 'Вендиго', hp: 60, dmg: '12 + холод', behavior: 'Свирепый ледяной зверь, метающий осколки стужи.', weakness: 'fire', levels: '7, 8' },
  chaos_serpent: { name: 'Змей Хаоса', hp: 100, dmg: '15 огонь / 12 яд', behavior: 'Древний чешуйчатый зверь, опасный вблизи и издали.', weakness: 'lightning', levels: '6, 8' },
  reiver: { name: 'Ривер', hp: 55, dmg: '12 (искра/когти)', behavior: 'Восставший дух из склепов и ледяных чертогов.', weakness: 'fire', levels: '3, 7' },
  skeleton_guard: { name: 'Скелет-страж', hp: 30, dmg: '9 (клинок)', behavior: 'Костяной слуга, призываемый Железным личом.', weakness: 'holy', levels: '5' },
  monkey: { name: 'Кроновая обезьяна', hp: 28, dmg: '13 (прыжок) / 10 (кокос)', behavior: 'Юрко мечется по кронам, прыгает на героя и возвращается на пальму; отдельные особи бросают кокосы.', weakness: 'fire', levels: 'Бонус: Долина' },
};

export const BOSS_TEXT: Record<
  BossKind,
  { name: string; subtitle: string; hp: number; hint: string; immune: string; resist: string; weak: string }
> = {
  maulotaur: {
    name: 'Маулотавр',
    subtitle: 'Страж Гнилых топей',
    hp: 280,
    hint: 'Свирепый рогатый исполин: впадает в ярость при ранении, бьёт огненным следом и углями.',
    immune: 'Огонь',
    resist: 'Кислота',
    weak: 'Лёд',
  },
  wyvern: {
    name: 'Виверна Смерти',
    subtitle: 'Владычица Песков',
    hp: 360,
    hint: 'Крепкая чешуя на спине, но пылающая грудь и крылья уязвимы. Засыпает арену огнём.',
    immune: 'Огонь',
    resist: 'Молния',
    weak: 'Лёд',
  },
  iron_lich: {
    name: 'Железный лич',
    subtitle: 'Хранитель Сокровищницы',
    hp: 440,
    hint: 'Поддерживает печать сокровищницы, бьёт тёмными и ледяными залпами, призывает нежить.',
    immune: 'Лёд',
    resist: 'Кислота, Тьма',
    weak: 'Святость, Молния',
  },
  heresiarch: {
    name: 'Хересиарх',
    subtitle: 'Отступник Бездны',
    hp: 520,
    hint: 'Укрывается четырьмя тёмными сферами, обрушивает метеоры и призывает епископов.',
    immune: 'Кислота, Тьма',
    resist: 'Молния',
    weak: 'Святость, Огонь',
  },
  zedek: {
    name: 'Зедек',
    subtitle: 'Падший Маршал (Воин)',
    hp: 320,
    hint: 'Яростный рывок с мечом и парные метательные топоры. Связан щитом с Триадой.',
    immune: 'Кислота',
    resist: 'Физический',
    weak: 'Огонь',
  },
  traductus: {
    name: 'Традуктус',
    subtitle: 'Падший Патриарх (Лекарь)',
    hp: 320,
    hint: 'Исцеляет себя и союзников, пока жив Зедек; разит двойными молниями.',
    immune: 'Молния',
    resist: 'Лёд',
    weak: 'Огонь',
  },
  menelkir: {
    name: 'Менелкир',
    subtitle: 'Падший Архимаг',
    hp: 320,
    hint: 'Телепортируется по залу и выпускает веер стихийных шаров.',
    immune: 'Лёд',
    resist: 'Огонь',
    weak: 'Молния, Кислота',
  },
  korax: {
    name: 'Коракс',
    subtitle: 'Второй Змеиный Всадник',
    hp: 900,
    hint: 'Шестирукий владыка Разлома. В III фазе меняет стихийный иммунитет при каждом телепорте.',
    immune: 'Огонь (III фаза: меняется)',
    resist: 'Тьма',
    weak: 'Эфир, Святость',
  },
  lizard_mother: {
    name: 'Ящер-Мать',
    subtitle: 'Матриарх стаи из Затерянного мира',
    hp: 550,
    hint: 'Гигантский сталкер защищает выводок, быстро сокращает дистанцию и атакует когтями.',
    immune: 'Нет',
    resist: 'Физический',
    weak: 'Огонь',
  },
  frost_twins: {
    name: 'Братья Ледяной Горы',
    subtitle: 'Два древних великана-йети',
    hp: 720,
    hint: 'Братья прикрывают друг друга ледяными залпами и сокрушительными прыжками.',
    immune: 'Лёд',
    resist: 'Физический',
    weak: 'Огонь',
  },
};

export const POTION_KEYS = ['Q', 'Z', 'X', 'N', 'V'];
