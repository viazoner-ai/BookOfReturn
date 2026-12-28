import React, { useState } from 'react';
import { BookOpen, FileDown, FolderOpen, Home, Play, RotateCcw, Save, Volume2, VolumeX } from 'lucide-react';
import type { GameSettings, HudSnapshot } from '../game/types';
import { BONUS_LEVEL_META, JURASSIC_LEVEL_META, LEVELS_META, YETI_LEVEL_META } from '../i18n/ru';
import { DIFFICULTY_CONFIG } from '../game/difficulty';

interface PauseMenuProps {
  hud: HudSnapshot;
  onResume: () => void;
  onSave: () => void;
  onExportOffline: () => boolean;
  onLoad: () => void;
  onRestart: () => void;
  onOpenBook: () => void;
  onSelectLevel: (idx: number) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onMenu: () => void;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  hud,
  onResume,
  onSave,
  onExportOffline,
  onLoad,
  onRestart,
  onOpenBook,
  onSelectLevel,
  onUpdateSettings,
  onMenu,
}) => {
  const [savedMsg, setSavedMsg] = useState(false);
  const [offlineSavedMsg, setOfflineSavedMsg] = useState(false);
  const s = hud.settings;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="stone-panel custom-scroll max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg p-6">
        <div className="border-b border-[#c79a52]/35 pb-3 text-center">
          <div className="text-[10px] uppercase tracking-[0.22em] text-[#c79a52]">
            {hud.isBonusLevel ? 'Бонус' : `Уровень ${hud.levelIndex}`} · {hud.levelName} ·{' '}
            <span className="font-bold" style={{ color: DIFFICULTY_CONFIG[hud.difficulty].accent }}>
              {DIFFICULTY_CONFIG[hud.difficulty].name}
            </span>
          </div>
          <h2 className="font-display text-3xl text-[#fff2d4]">ПАУЗА</h2>
        </div>

        {hud.runtimeError && (
          <div className="mt-3 rounded border border-red-400/50 bg-red-950/55 p-2.5 text-xs text-red-100">
            <div className="font-bold">Игровой кадр аварийно остановлен</div>
            <code className="mt-1 block break-words text-[10px] text-red-200">{hud.runtimeError}</code>
            <div className="mt-1 text-[10px] text-red-200/80">Сообщите эту ошибку разработчику.</div>
          </div>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button onClick={onResume} className="bronze-btn bronze-btn-primary col-span-2 flex items-center justify-center gap-2 rounded-md py-2.5 font-display text-lg uppercase">
            <Play className="h-4 w-4 fill-current" /> Продолжить
          </button>
          <button
            onClick={() => {
              onSave();
              setSavedMsg(true);
              setTimeout(() => setSavedMsg(false), 1800);
            }}
            className="bronze-btn flex items-center justify-center gap-2 rounded-md py-2 text-xs font-bold uppercase"
          >
            <Save className="h-3.5 w-3.5 text-[#f0c878]" />
            {savedMsg ? 'Сохранено!' : 'Сохранить'}
          </button>
          <button
            onClick={onLoad}
            disabled={!hud.hasSave}
            className="bronze-btn flex items-center justify-center gap-2 rounded-md py-2 text-xs font-bold uppercase"
          >
            <FolderOpen className="h-3.5 w-3.5 text-[#f0c878]" /> Загрузить
          </button>
          <button onClick={onOpenBook} className="bronze-btn flex items-center justify-center gap-2 rounded-md py-2 text-xs font-bold uppercase">
            <BookOpen className="h-3.5 w-3.5 text-[#f0c878]" /> Книга [B]
          </button>
          <button onClick={onRestart} className="bronze-btn flex items-center justify-center gap-2 rounded-md py-2 text-xs font-bold uppercase">
            <RotateCcw className="h-3.5 w-3.5 text-[#f0c878]" /> Заново уровень
          </button>
        </div>

        <div className="mt-2.5">
          <button
            onClick={() => {
              const ok = onExportOffline();
              setOfflineSavedMsg(ok);
              setTimeout(() => setOfflineSavedMsg(false), 3500);
            }}
            className="bronze-btn flex w-full items-center justify-center gap-2 rounded-md border-cyan-400/50 bg-cyan-950/35 py-2.5 text-xs font-bold uppercase tracking-wide text-cyan-100 hover:border-cyan-200"
          >
            <FileDown className="h-4 w-4 text-cyan-300" />
            {offlineSavedMsg ? 'Оффлайн HTML скачан!' : 'Скачать игру + сохранение (.html)'}
          </button>
          <p className="mt-1.5 text-center text-[10px] leading-relaxed text-stone-400">
            Один HTML-файл с игрой и текущим прогрессом. Перенесите его на другой компьютер и откройте в браузере оффлайн.
          </p>
        </div>

        {/* Settings */}
        <div className="mt-5 space-y-3 border-t border-[#c79a52]/25 pt-4 text-xs">
          <div className="text-[10px] font-bold uppercase tracking-widest text-[#c79a52]">Настройки</div>

          <label className="flex items-center justify-between gap-4">
            <span className="text-[#e5d6b8]">Чувствительность мыши</span>
            <input
              type="range"
              min={0.3}
              max={2.4}
              step={0.1}
              value={s.sensitivity}
              onChange={(e) => onUpdateSettings({ sensitivity: Number(e.target.value) })}
              className="w-36 accent-[#c79a52]"
            />
          </label>

          <div className="flex items-center justify-between gap-4">
            <span className="text-[#e5d6b8]">Громкость звука</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onUpdateSettings({ muted: !s.muted })}
                className="bronze-btn rounded p-1"
                title="Вкл/выкл звук"
              >
                {s.muted ? <VolumeX className="h-3.5 w-3.5 text-red-300" /> : <Volume2 className="h-3.5 w-3.5 text-[#f0c878]" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={s.volume}
                onChange={(e) => onUpdateSettings({ volume: Number(e.target.value), muted: false })}
                className="w-28 accent-[#c79a52]"
              />
            </div>
          </div>

          <label className="flex items-center justify-between gap-4">
            <span className="text-[#e5d6b8]">Громкость музыки</span>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={s.musicVolume}
                onChange={(e) => onUpdateSettings({ musicVolume: Number(e.target.value) })}
                className="w-28 accent-[#c79a52]"
              />
              <span className="w-9 text-right text-xs tabular-nums text-stone-300">{Math.round(s.musicVolume * 100)}%</span>
            </div>
          </label>

          <div className="flex items-center justify-between gap-3">
            <button
              onClick={() => onUpdateSettings({ bloom: !s.bloom })}
              className={`bronze-btn flex-1 rounded py-1.5 text-[11px] ${s.bloom ? 'border-[#f0c878] text-[#fff1cf]' : 'opacity-65'}`}
            >
              Свечение (Bloom): {s.bloom ? 'ВКЛ' : 'ВЫКЛ'}
            </button>
            <button
              onClick={() => onUpdateSettings({ showMinimap: !s.showMinimap })}
              className={`bronze-btn flex-1 rounded py-1.5 text-[11px] ${s.showMinimap ? 'border-[#f0c878] text-[#fff1cf]' : 'opacity-65'}`}
            >
              Мини-карта [M]: {s.showMinimap ? 'ВКЛ' : 'ВЫКЛ'}
            </button>
          </div>
        </div>

        {/* Quick level jump */}
        <div className="mt-4 border-t border-[#c79a52]/25 pt-3">
          <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-[#c79a52]">Переход к уровню</div>
          <div className="grid grid-cols-4 gap-1.5">
            {LEVELS_META.map((l) => (
              <button
                key={l.index}
                onClick={() => onSelectLevel(l.index)}
                title={l.name}
                className={`bronze-btn rounded py-1 text-[11px] font-bold ${l.index === hud.levelIndex ? 'border-[#f0c878] text-amber-200' : ''}`}
              >
                {l.index}. {l.runeSymbol}
              </button>
            ))}
            {hud.jurassicUnlocked && (
              <button
                onClick={() => onSelectLevel(JURASSIC_LEVEL_META.index)}
                title={JURASSIC_LEVEL_META.name}
                className="bronze-btn col-span-4 rounded py-1 text-[11px] font-bold !border-emerald-400/60 text-emerald-200"
              >
                {JURASSIC_LEVEL_META.runeSymbol} Бонус: {JURASSIC_LEVEL_META.name}
              </button>
            )}
            {hud.yetiUnlocked && (
              <button
                onClick={() => onSelectLevel(YETI_LEVEL_META.index)}
                title={YETI_LEVEL_META.name}
                className="bronze-btn col-span-4 rounded py-1 text-[11px] font-bold !border-cyan-400/60 text-cyan-200"
              >
                {YETI_LEVEL_META.runeSymbol} Бонус: {YETI_LEVEL_META.name}
              </button>
            )}
            {hud.bonusLevelUnlocked && (
              <button
                onClick={() => onSelectLevel(BONUS_LEVEL_META.index)}
                title={BONUS_LEVEL_META.name}
                className={`bronze-btn col-span-4 rounded py-1 text-[11px] font-bold !border-purple-400/60 text-purple-200 ${
                  hud.isBonusLevel ? '!border-fuchsia-300 text-fuchsia-100' : ''
                }`}
              >
                {BONUS_LEVEL_META.runeSymbol} Бонус: {BONUS_LEVEL_META.name}
              </button>
            )}
          </div>
        </div>

        <button
          onClick={onMenu}
          className="bronze-btn mt-4 flex w-full items-center justify-center gap-2 rounded-md py-2 text-xs font-bold uppercase text-stone-300"
        >
          <Home className="h-3.5 w-3.5" /> В главное меню
        </button>
      </div>
    </div>
  );
};

export const DeathOverlay: React.FC<{ hud: HudSnapshot; onRestart: () => void; onMenu: () => void }> = ({
  hud,
  onRestart,
  onMenu,
}) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-red-950/70 p-4 backdrop-blur-sm">
    <div className="stone-panel w-full max-w-md rounded-lg border-red-500/60 p-8 text-center">
      <h2 className="font-display text-5xl font-bold text-red-300 drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)]">
        ВЫ ПАЛИ
      </h2>
      <p className="font-lore mt-2 text-lg italic text-[#e7d4be]">
        Разлом поглотил путника на уровне «{hud.levelName}». Амулет готов вернуть вас к началу хаба.
      </p>
      <div className="mt-6 flex flex-col gap-2.5">
        <button onClick={onRestart} className="bronze-btn bronze-btn-primary font-display rounded-md py-3 text-lg uppercase">
          Возродиться на уровне
        </button>
        <button onClick={onMenu} className="bronze-btn rounded-md py-2 text-xs font-bold uppercase">
          В главное меню
        </button>
      </div>
    </div>
  </div>
);
