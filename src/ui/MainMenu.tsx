import React, { useState } from 'react';
import { BookOpen, Check, Compass, Crown, Gamepad2, Lock, Play, RotateCcw, Skull, Volume2, VolumeX, X } from 'lucide-react';
import type { DifficultyId, GameSettings, HudSnapshot } from '../game/types';
import { DIFFICULTY_CONFIG, DIFFICULTY_ORDER } from '../game/difficulty';
import { BONUS_LEVEL_META, JURASSIC_LEVEL_META, LEVELS_META, YETI_LEVEL_META } from '../i18n/ru';

interface MainMenuProps {
  hud: HudSnapshot;
  onSelectDifficulty: (id: DifficultyId) => void;
  onNewGame: (id: DifficultyId) => void;
  onContinue: () => void;
  onSelectLevel: (idx: number, id: DifficultyId) => void;
  onWatchIntro: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onPlaySoundPreview: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({ hud, onSelectDifficulty, onNewGame, onContinue, onSelectLevel, onWatchIntro, onUpdateSettings, onPlaySoundPreview }) => {
  const [panel, setPanel] = useState<'none' | 'levels' | 'controls' | 'sound'>('none');
  const activeDiff = DIFFICULTY_CONFIG[hud.difficulty] ?? DIFFICULTY_CONFIG.normal;
  const savedDiff = hud.savedDifficulty ? DIFFICULTY_CONFIG[hud.savedDifficulty] : undefined;

  return (
    <div className="custom-scroll fixed inset-0 z-20 flex flex-col justify-between gap-4 overflow-y-auto p-5 sm:p-8 lg:p-10">
      {/* Subtle atmospheric left/bottom scrim keeping the live 3D forest portal brightly visible */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(95deg, rgba(10,8,7,0.82) 0%, rgba(10,8,7,0.42) 44%, rgba(10,8,7,0.12) 100%), linear-gradient(0deg, rgba(10,8,7,0.65) 0%, transparent 32%)',
        }}
      />

      <div className="flex items-center justify-between">
        <div className="text-[11px] uppercase tracking-[0.28em] text-[#e0b86c]/90">
          Хроники Семи Миров · 3D Хаб-Экшен
        </div>
        <div className="rounded border border-[#c79a52]/35 bg-black/45 px-2.5 py-1 text-[10px] tracking-wider text-[#d9c7a3]">
          Three.js · {hud.rapierActive ? 'Rapier3D' : 'Физика'} · 8 уровней
        </div>
      </div>

      <div className="my-auto flex flex-col items-start gap-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-lg">
          <div className="mb-2 flex items-center gap-2 text-[#f0c878]">
            <span className="h-[1px] w-10 bg-[#c79a52]" />
            <span className="font-display text-sm tracking-[0.3em]">ᛉ ᛚ ᚺ ᛊ ᛏ ᛈ ᛁ ᛟ</span>
          </div>
          <h1 className="font-display text-5xl font-bold leading-[0.96] text-[#fff4dc] drop-shadow-[0_6px_22px_rgba(0,0,0,0.9)] sm:text-6xl">
            КНИГА
            <br />
            <span className="text-[#f0c878]">ВОЗВРАЩЕНИЯ</span>
          </h1>
          <p className="font-lore mt-4 max-w-md text-lg italic leading-relaxed text-[#eadbc0]/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
            Восемь миров-хабов, древние механизмы, шесть владык Разлома. Соберите страницы Книги и решите судьбу врат.
          </p>

          {/* Difficulty Selector */}
          <div className="mt-5 w-full max-w-md rounded-lg border border-[#c79a52]/40 bg-[#120d0a]/80 p-3 backdrop-blur-sm">
            <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-[#c79a52]">
              <span>Сложность</span>
              {!hud.archmageUnlocked && (
                <span className="text-[9px] font-normal normal-case tracking-normal text-stone-400">
                  «Архимаг» откроется после прохождения
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {DIFFICULTY_ORDER.map((id) => {
                const cfg = DIFFICULTY_CONFIG[id];
                const locked = id === 'archmage' && !hud.archmageUnlocked;
                const selected = hud.difficulty === id && !locked;
                const cleared = hud.completedDifficulties.includes(id);
                return (
                  <button
                    key={id}
                    disabled={locked}
                    onClick={() => !locked && onSelectDifficulty(id)}
                    title={locked ? 'Пройдите игру на любой сложности, чтобы открыть режим «Архимаг» (всё оружие макс., ×2 монстров)' : cfg.details}
                    className={`relative flex flex-col items-center justify-center rounded border px-2 py-2 text-center transition ${
                      locked
                        ? 'border-stone-700/60 bg-black/50 text-stone-500 cursor-not-allowed'
                        : selected
                        ? id === 'archmage'
                          ? 'border-purple-300 bg-purple-950/85 text-purple-100 shadow-[0_0_16px_rgba(192,132,252,0.45)] cursor-pointer'
                          : 'border-[#f0c878] bg-[#5c3d19]/90 text-[#fff6e0] shadow-[0_0_14px_rgba(240,200,120,0.35)] cursor-pointer'
                        : id === 'archmage'
                        ? 'border-purple-400/50 bg-purple-950/35 text-purple-200 hover:border-purple-300 cursor-pointer'
                        : 'border-[#c79a52]/30 bg-[#1b140f]/80 text-[#d8c9ae] hover:border-[#c79a52]/80 cursor-pointer'
                    }`}
                  >
                    <span className="flex items-center gap-1 text-xs font-bold leading-none">
                      {locked && <Lock className="h-3 w-3 shrink-0" />}
                      {!locked && id === 'archmage' && <Crown className="h-3 w-3 shrink-0 text-purple-300" />}
                      <span>{cfg.name}</span>
                    </span>
                    {cleared && (
                      <Check className="absolute right-1 top-1 h-2.5 w-2.5 text-emerald-400" />
                    )}
                    {id === 'archmage' && (
                      <span className="mt-1 text-[8px] uppercase tracking-wider opacity-80">
                        {locked ? 'Закрыто' : `Круги: ${hud.archmageClears} · Бонус ×2`}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 text-[11px] leading-snug text-[#e6d6b8]/90">
              <span className="font-bold" style={{ color: activeDiff.accent }}>{activeDiff.name}:</span>{' '}
              {activeDiff.details}
            </div>
          </div>

          <div className="mt-4 flex w-full max-w-xs flex-col gap-2.5">
            <button
              onClick={() => onNewGame(activeDiff.id)}
              className={`bronze-btn bronze-btn-primary font-display flex items-center justify-center gap-2.5 rounded-md px-6 py-3.5 text-lg font-bold uppercase ${
                activeDiff.id === 'archmage' ? '!border-purple-300 !bg-gradient-to-b !from-purple-700 !to-purple-950 shadow-[0_0_24px_rgba(168,85,247,0.45)]' : ''
              }`}
            >
              <Play className="h-4 w-4 fill-current" />
              Новая игра
            </button>

            {hud.hasSave && (
              <button
                onClick={onContinue}
                className="bronze-btn font-display flex items-center justify-center gap-2 rounded-md px-6 py-2.5 text-base uppercase"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Продолжить</span>
                {savedDiff && (
                  <span className="text-[10px] font-sans font-bold tracking-normal" style={{ color: savedDiff.accent }}>
                    ({savedDiff.name})
                  </span>
                )}
              </button>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => setPanel(panel === 'levels' ? 'none' : 'levels')}
                className="bronze-btn flex items-center justify-center gap-1.5 rounded-md px-3 py-2.5 text-xs font-bold uppercase tracking-wider"
              >
                <Compass className="h-4 w-4 text-[#f0c878]" />
                Уровни (8)
              </button>
              <button
                onClick={() => setPanel(panel === 'controls' ? 'none' : 'controls')}
                className="bronze-btn flex items-center justify-center gap-1.5 rounded-md px-3 py-2.5 text-xs font-bold uppercase tracking-wider"
              >
                <Gamepad2 className="h-4 w-4 text-[#f0c878]" />
                Управление
              </button>
              <button
                onClick={() => setPanel(panel === 'sound' ? 'none' : 'sound')}
                className="bronze-btn col-span-2 flex items-center justify-center gap-1.5 rounded-md px-3 py-2.5 text-xs font-bold uppercase tracking-wider"
              >
                {hud.settings.muted ? <VolumeX className="h-4 w-4 text-red-300" /> : <Volume2 className="h-4 w-4 text-[#f0c878]" />}
                Звук: {hud.settings.muted ? 'ВЫКЛ' : 'НАСТРОИТЬ'}
              </button>
              <button
                onClick={onWatchIntro}
                className="bronze-btn col-span-2 flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-bold uppercase tracking-wider"
              >
                <BookOpen className="h-4 w-4 text-[#f0c878]" />
                Посмотреть вступление
              </button>
            </div>
          </div>
        </div>

        {/* Level Select Drawer */}
        {panel === 'levels' && (
          <div className="stone-panel custom-scroll max-h-[72vh] w-full max-w-xl overflow-y-auto rounded-lg p-5">
            <div className="mb-3 flex items-center justify-between border-b border-[#c79a52]/30 pb-2.5">
              <div>
                <h2 className="font-display text-xl text-[#fff2d4]">Выбор уровня-хаба</h2>
                <p className="text-[11px] text-stone-400">
                  Сложность: <span className="font-bold" style={{ color: activeDiff.accent }}>{activeDiff.name}</span>
                  {activeDiff.maxWeapons ? ' · всё оружие на максимуме, ×2 монстров' : ' · снаряжение для выбранного этапа'}
                </p>
              </div>
              <button onClick={() => setPanel('none')} className="bronze-btn rounded p-1.5">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {LEVELS_META.map((lvl) => (
                <button
                  key={lvl.index}
                  onClick={() => onSelectLevel(lvl.index, activeDiff.id)}
                  className="group flex flex-col items-start rounded-md border border-[#c79a52]/35 bg-[#19130f]/90 p-3 text-left transition hover:border-[#f0c878] hover:bg-[#2c2015] cursor-pointer"
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[#c79a52]">
                      Уровень {lvl.index}
                    </span>
                    <span className="font-display text-lg" style={{ color: lvl.accentColor }}>
                      {lvl.runeSymbol}
                    </span>
                  </div>
                  <div className="font-display text-base font-bold text-[#fff1d6] group-hover:text-[#ffd98a]">
                    {lvl.name}
                  </div>
                  <div className="text-[11px] text-stone-400">{lvl.subtitle}</div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="rounded bg-black/50 px-1.5 py-0.5 text-amber-200/90 border border-[#c79a52]/25">
                      Загадки: {lvl.puzzles.join(', ')}
                    </span>
                    {lvl.bossName && (
                      <span className="flex items-center gap-1 rounded bg-red-950/75 px-1.5 py-0.5 text-red-200 border border-red-500/35">
                        <Skull className="h-2.5 w-2.5" />
                        {lvl.bossName}
                      </span>
                    )}
                  </div>
                </button>
              ))}

              {hud.jurassicUnlocked && (
                <button
                  onClick={() => onSelectLevel(JURASSIC_LEVEL_META.index, activeDiff.id)}
                  className="group col-span-1 flex items-center justify-between rounded-md border border-emerald-400/55 bg-emerald-950/35 p-3 text-left transition hover:border-lime-200 hover:bg-emerald-900/50 sm:col-span-2"
                >
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">Бонусный мир открыт</div>
                    <div className="font-display text-base font-bold text-emerald-100 group-hover:text-lime-100">{JURASSIC_LEVEL_META.name}</div>
                    <div className="text-[11px] text-stone-400">{JURASSIC_LEVEL_META.subtitle}</div>
                  </div>
                  <span className="font-display text-2xl text-emerald-300/80">{JURASSIC_LEVEL_META.runeSymbol}</span>
                </button>
              )}
              {hud.yetiUnlocked && (
                <button
                  onClick={() => onSelectLevel(YETI_LEVEL_META.index, activeDiff.id)}
                  className="group col-span-1 flex items-center justify-between rounded-md border border-cyan-400/55 bg-cyan-950/35 p-3 text-left transition hover:border-sky-200 hover:bg-cyan-900/50 sm:col-span-2"
                >
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-cyan-300">Открыт со второго круга</div>
                    <div className="font-display text-base font-bold text-cyan-100 group-hover:text-sky-100">{YETI_LEVEL_META.name}</div>
                    <div className="text-[11px] text-stone-400">{YETI_LEVEL_META.subtitle}</div>
                  </div>
                  <span className="font-display text-2xl text-cyan-300/80">{YETI_LEVEL_META.runeSymbol}</span>
                </button>
              )}

              {/* Secret Bonus Labyrinth card (unlocked once found via the hidden unmapped portal) */}
              <button
                disabled={!hud.bonusLevelUnlocked}
                onClick={() => hud.bonusLevelUnlocked && onSelectLevel(BONUS_LEVEL_META.index, activeDiff.id)}
                className={`group col-span-1 flex items-center justify-between rounded-md border p-3 text-left transition sm:col-span-2 ${
                  hud.bonusLevelUnlocked
                    ? 'border-purple-400/60 bg-purple-950/45 hover:border-fuchsia-300 hover:bg-purple-900/55 cursor-pointer'
                    : 'border-stone-700/60 bg-black/45 text-stone-500 cursor-not-allowed'
                }`}
              >
                <div>
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-purple-300/90">
                    {!hud.bonusLevelUnlocked && <Lock className="h-3 w-3" />}
                    <span>Бонусный уровень</span>
                  </div>
                  <div className={`font-display text-base font-bold ${hud.bonusLevelUnlocked ? 'text-purple-100 group-hover:text-fuchsia-200' : 'text-stone-400'}`}>
                    {hud.bonusLevelUnlocked ? BONUS_LEVEL_META.name : '??? · Тайный мир'}
                  </div>
                  <div className="text-[11px] text-stone-400">
                    {hud.bonusLevelUnlocked
                      ? `${BONUS_LEVEL_META.subtitle} · награда: Тёмная Материя [9]`
                      : 'Найдите скрытый проход к тайному порталу в одном из миров'}
                  </div>
                </div>
                <span className="font-display text-2xl text-purple-300/80">{BONUS_LEVEL_META.runeSymbol}</span>
              </button>
            </div>
          </div>
        )}

        {/* Controls Drawer */}
        {panel === 'controls' && (
          <div className="stone-panel w-full max-w-md rounded-lg p-5">
            <div className="mb-3 flex items-center justify-between border-b border-[#c79a52]/30 pb-2">
              <h2 className="font-display text-xl text-[#fff2d4]">Управление</h2>
              <button onClick={() => setPanel('none')} className="bronze-btn rounded p-1.5">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
              {[
                ['WASD / Shift / Пробел', 'Движение, бег, прыжок'],
                ['Мышь (или ←/→, I/J/K/L)', 'Обзор камеры'],
                ['ЛКМ или F', 'Основная атака / выстрел'],
                ['ПКМ', 'Стихийная атака: волна огня+блок (руки), волна/смерч (посох), лёд (рогатка), ×3 стрелы (арбалет)'],
                ['E', 'Рычаги, сундуки, пленники, алтарь'],
                ['G', 'Бросить камень'],
                ['1–9 / Колесо', 'Смена оружия (9 — бонусное)'],
                ['R', 'Перезарядка арбалета / режим ПКМ посоха IV'],
                ['Q, Z, X, N, V', 'Пояс зелий (4-й слот перенесён на N)'],
                ['C', 'Использовать колбу маны из запаса'],
                ['ЛКМ/ПКМ удерживать', 'В «Архимаге» — заряженная сверхатака'],
                ['B / Tab', 'Книга, оружие и бестиарий'],
                ['M / Esc', 'Мини-карта / Пауза'],
              ].map(([k, v]) => (
                <React.Fragment key={k}>
                  <span className="rounded bg-black/55 px-2 py-0.5 font-bold text-[#f0c878] border border-[#c79a52]/30">
                    {k}
                  </span>
                  <span className="self-center text-[#e5d6b8]">{v}</span>
                </React.Fragment>
              ))}
            </div>
          </div>
        )}

        {/* Sound settings Drawer */}
        {panel === 'sound' && (
          <div className="stone-panel w-full max-w-md rounded-lg p-5">
            <div className="mb-4 flex items-center justify-between border-b border-[#c79a52]/30 pb-2">
              <div>
                <h2 className="font-display text-xl text-[#fff2d4]">Звук</h2>
                <p className="text-[11px] text-stone-400">Настройки сохраняются автоматически</p>
              </div>
              <button onClick={() => setPanel('none')} className="bronze-btn rounded p-1.5" aria-label="Закрыть настройки звука">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm text-[#e5d6b8]">Громкость эффектов</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onUpdateSettings({ muted: !hud.settings.muted })}
                  className="bronze-btn rounded p-2"
                  title={hud.settings.muted ? 'Включить звук' : 'Отключить звук'}
                  aria-label={hud.settings.muted ? 'Включить звук' : 'Отключить звук'}
                >
                  {hud.settings.muted ? <VolumeX className="h-4 w-4 text-red-300" /> : <Volume2 className="h-4 w-4 text-[#f0c878]" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={hud.settings.volume}
                  onChange={(e) => onUpdateSettings({ volume: Number(e.target.value), muted: false })}
                  className="w-32 accent-[#c79a52]"
                  aria-label="Громкость звука"
                />
                <span className="w-9 text-right text-xs tabular-nums text-stone-300">{Math.round(hud.settings.volume * 100)}%</span>
              </div>
            </div>
            <label className="mt-3 flex items-center justify-between gap-4">
              <span className="text-sm text-[#e5d6b8]">Громкость музыки</span>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={hud.settings.musicVolume}
                  onChange={(e) => onUpdateSettings({ musicVolume: Number(e.target.value) })}
                  className="w-32 accent-[#c79a52]"
                  aria-label="Громкость музыки"
                />
                <span className="w-9 text-right text-xs tabular-nums text-stone-300">{Math.round(hud.settings.musicVolume * 100)}%</span>
              </div>
            </label>
            <button
              onClick={onPlaySoundPreview}
              className="bronze-btn mt-4 flex w-full items-center justify-center gap-2 rounded py-2 text-xs font-bold uppercase"
            >
              <Volume2 className="h-3.5 w-3.5 text-[#f0c878]" /> Проверить магический звук
            </button>
          </div>
        )}
      </div>

      <div className="text-[11px] text-[#d6c3a0]/70">
        Портал открывается после активации всех рычагов и получения страницы Книги Возвращения.
      </div>
    </div>
  );
};
