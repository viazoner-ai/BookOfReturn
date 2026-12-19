import type { WeaponId } from '../game/types';

export type ChargeSuperButton = 'lmb' | 'rmb';

export interface ChargeSuperSpec {
  id: string;
  weaponId: WeaponId;
  button: ChargeSuperButton;
  holdSec: number;
  manaCost: number;
  nameRu: string;
  descRu: string;
  kind:
    | 'fire_blast'
    | 'fire_rain'
    | 'chain_lightning'
    | 'tornado_storm'
    | 'frost_needles'
    | 'ice_rain'
    | 'acid_piercer'
    | 'acid_arrow_rain'
    | 'portal_banish'
    | 'portal_sky_drop'
    | 'super_darkness';
  color: number;
  easterEggs?: string[];
}

export const CHARGE_HOLD_SEC = 1.0;

export const ARCHMAGE_SUPERS: ChargeSuperSpec[] = [
  {
    id: 'fists_lmb',
    weaponId: 'fists',
    button: 'lmb',
    holdSec: CHARGE_HOLD_SEC,
    manaCost: 35,
    nameRu: 'Сгусток Инферно',
    descRu: 'Массовый взрывной сгусток огня по площади.',
    kind: 'fire_blast',
    color: 0xff5a1f,
  },
  {
    id: 'fists_rmb',
    weaponId: 'fists',
    button: 'rmb',
    holdSec: CHARGE_HOLD_SEC,
    manaCost: 45,
    nameRu: 'Огненный Дождь',
    descRu: 'С неба обрушивается шквал пылающих камней по зоне.',
    kind: 'fire_rain',
    color: 0xff3b00,
  },
  {
    id: 'staff_lmb',
    weaponId: 'staff',
    button: 'lmb',
    holdSec: CHARGE_HOLD_SEC,
    manaCost: 40,
    nameRu: 'Цепь Молний',
    descRu: 'Грозовой разряд с неба поражает целую кучку монстров.',
    kind: 'chain_lightning',
    color: 0x60a5fa,
  },
  {
    id: 'staff_rmb',
    weaponId: 'staff',
    button: 'rmb',
    holdSec: CHARGE_HOLD_SEC,
    manaCost: 48,
    nameRu: 'Буря Смерчей',
    descRu: 'Вызывает серию массовых смерчей, раскидывающих врагов.',
    kind: 'tornado_storm',
    color: 0x93c5fd,
  },
  {
    id: 'slingshot_lmb',
    weaponId: 'slingshot',
    button: 'lmb',
    holdSec: CHARGE_HOLD_SEC,
    manaCost: 35,
    nameRu: 'Морозные Иглы',
    descRu: 'Широкий веер ледяных игл с массовой заморозкой.',
    kind: 'frost_needles',
    color: 0x38bdf8,
  },
  {
    id: 'slingshot_rmb',
    weaponId: 'slingshot',
    button: 'rmb',
    holdSec: CHARGE_HOLD_SEC,
    manaCost: 45,
    nameRu: 'Ледяной Дождь',
    descRu: 'Сосульки падают с неба и пробивают хрупких врагов.',
    kind: 'ice_rain',
    color: 0x7dd3fc,
  },
  {
    id: 'crossbow_lmb',
    weaponId: 'crossbow',
    button: 'lmb',
    holdSec: CHARGE_HOLD_SEC,
    manaCost: 38,
    nameRu: 'Кислотный Прожигатель',
    descRu: 'Огромный кислотный сгусток, прожигающий монстров насквозь.',
    kind: 'acid_piercer',
    color: 0x84cc16,
  },
  {
    id: 'crossbow_rmb',
    weaponId: 'crossbow',
    button: 'rmb',
    holdSec: CHARGE_HOLD_SEC,
    manaCost: 48,
    nameRu: 'Небесный Залп Стрел',
    descRu: 'Пулемётный залп вверх — кислотные стрелы падают на врагов с неба.',
    kind: 'acid_arrow_rain',
    color: 0x4ade80,
  },
  {
    id: 'firebook_lmb',
    weaponId: 'firebook',
    button: 'lmb',
    holdSec: CHARGE_HOLD_SEC,
    manaCost: 40,
    nameRu: 'Сверхновый Огонь',
    descRu: 'Усиленный сгусток пламени (стихия 5, уровень IV).',
    kind: 'fire_blast',
    color: 0xff6b1a,
  },
  {
    id: 'firebook_rmb',
    weaponId: 'firebook',
    button: 'rmb',
    holdSec: CHARGE_HOLD_SEC,
    manaCost: 50,
    nameRu: 'Апокалипсис Пламени',
    descRu: 'Массовый огненный дождь над ареной.',
    kind: 'fire_rain',
    color: 0xf97316,
  },
  {
    id: 'acidwand_lmb',
    weaponId: 'acidwand',
    button: 'lmb',
    holdSec: CHARGE_HOLD_SEC,
    manaCost: 38,
    nameRu: 'Ядовитая Сфера',
    descRu: 'Сквозной сгусток кислоты с лужами яда.',
    kind: 'acid_piercer',
    color: 0x7dff42,
  },
  {
    id: 'acidwand_rmb',
    weaponId: 'acidwand',
    button: 'rmb',
    holdSec: CHARGE_HOLD_SEC,
    manaCost: 48,
    nameRu: 'Кислотный Ливень',
    descRu: 'Стрелы и капли кислоты заливают поле боя.',
    kind: 'acid_arrow_rain',
    color: 0x22c55e,
  },
  {
    id: 'icesphere_lmb',
    weaponId: 'icesphere',
    button: 'lmb',
    holdSec: CHARGE_HOLD_SEC,
    manaCost: 38,
    nameRu: 'Ледяная Нова',
    descRu: 'Массовые морозные иглы и глубокая заморозка.',
    kind: 'frost_needles',
    color: 0x5ce1ff,
  },
  {
    id: 'icesphere_rmb',
    weaponId: 'icesphere',
    button: 'rmb',
    holdSec: CHARGE_HOLD_SEC,
    manaCost: 48,
    nameRu: 'Метель с Неба',
    descRu: 'Длительный ледяной дождь по всей видимой области.',
    kind: 'ice_rain',
    color: 0x06b6d4,
  },
  {
    id: 'portalartifact_lmb',
    weaponId: 'portalartifact',
    button: 'lmb',
    holdSec: CHARGE_HOLD_SEC,
    manaCost: 45,
    nameRu: 'Портал Изгнания',
    descRu: 'Открывает портал под ногами монстров и телепортирует их в другой мир.',
    kind: 'portal_banish',
    color: 0x67fff0,
  },
  {
    id: 'portalartifact_rmb',
    weaponId: 'portalartifact',
    button: 'rmb',
    holdSec: CHARGE_HOLD_SEC,
    manaCost: 45,
    nameRu: 'Небесный Сюрприз',
    descRu: 'Из портала в небе падает рояль, ретро-автомобиль, наковальня или гигантская утка и плющит врагов!',
    kind: 'portal_sky_drop',
    color: 0xc084fc,
    easterEggs: ['piano_chord', 'car_horn', 'anvil_clang', 'rubber_duck_squeak'],
  },
  {
    id: 'darkmatter_lmb',
    weaponId: 'darkmatter',
    button: 'lmb',
    holdSec: CHARGE_HOLD_SEC,
    manaCost: 50,
    nameRu: 'Супертьма',
    descRu: 'Резко гасит свет, звучит адский смех и крики — когда свет возвращается, обычные монстры вокруг поглощены тьмой.',
    kind: 'super_darkness',
    color: 0x9333ea,
    easterEggs: ['hell_laugh', 'rare_power_outage_joke'],
  },
  {
    id: 'darkmatter_rmb',
    weaponId: 'darkmatter',
    button: 'rmb',
    holdSec: CHARGE_HOLD_SEC,
    manaCost: 50,
    nameRu: 'Бездна Смеха',
    descRu: 'Расширенная Супертьма с двойным поглощением и тяжелым уроном по боссам.',
    kind: 'super_darkness',
    color: 0x581c87,
    easterEggs: ['hell_laugh', 'rare_cough_joke'],
  },
];

export function getArchmageSuper(
  weaponId: WeaponId,
  button: ChargeSuperButton
): ChargeSuperSpec | undefined {
  return ARCHMAGE_SUPERS.find((s) => s.weaponId === weaponId && s.button === button);
}
