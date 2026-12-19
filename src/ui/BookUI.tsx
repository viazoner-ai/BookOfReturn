import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Skull, Sparkles, Swords, X } from 'lucide-react';
import type { EnemyKind, HudSnapshot } from '../game/types';
import { BESTIARY_TEXT, BOSS_TEXT, ELEMENT_LABELS, LEVELS_META, PART_TEXT, WEAPON_TEXT } from '../i18n/ru';
import { WEAPON_ORDER } from '../weapons';

interface BookUIProps {
  hud: HudSnapshot;
  isAltar: boolean;
  onClose: () => void;
  onCompleteAltar: () => void;
}

const ROMAN = ['', 'I', 'II', 'III', 'IV'];

// Shuffled order of the 7 rune slots on the altar for a rewarding puzzle
const ALTAR_SLOT_ORDER = [4, 1, 6, 3, 7, 2, 5];

export const BookUI: React.FC<BookUIProps> = ({ hud, isAltar, onClose, onCompleteAltar }) => {
  const [tab, setTab] = useState<'pages' | 'weapons' | 'bestiary'>('pages');

  // Altar drag-and-drop state: slotRealmIndex (1..7) -> placedPageIndex (1..7)
  const [placed, setPlaced] = useState<Record<number, number>>({});
  const [selectedPage, setSelectedPage] = useState<number | null>(null);
  const [dragPage, setDragPage] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string>('Перетащите страницы I–VII в подходящие рунные слоты по подсказкам фресок (или нажмите на страницу, затем на слот).');
  const [wrongSlot, setWrongSlot] = useState<number | null>(null);

  const trayPages = useMemo(() => {
    const used = new Set(Object.values(placed));
    return [1, 2, 3, 4, 5, 6, 7].filter((n) => !used.has(n));
  }, [placed]);

  const allPlaced = Object.keys(placed).length === 7;

  const tryPlace = (slotIdx: number, pageIdx: number | null) => {
    if (!pageIdx || placed[slotIdx]) return;
    if (slotIdx === pageIdx) {
      setPlaced((prev) => ({ ...prev, [slotIdx]: pageIdx }));
      setSelectedPage(null);
      setDragPage(null);
      setFeedback(`Руна «${LEVELS_META[slotIdx - 1].realmRune}» приняла ${LEVELS_META[pageIdx - 1].pageTitle}!`);
    } else {
      setWrongSlot(slotIdx);
      setTimeout(() => setWrongSlot(null), 500);
      setFeedback(`Эта страница не подходит к руне ${LEVELS_META[slotIdx - 1].runeSymbol}. Прочтите фреску слота!`);
    }
  };

  if (isAltar) {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
        <div className="stone-panel custom-scroll max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-xl p-6">
          <div className="flex items-start justify-between border-b border-[#c79a52]/40 pb-3">
            <div>
              <div className="text-[10px] uppercase tracking-[0.25em] text-[#f0c878]">
                Финальная головоломка · Алтарь Разлома
              </div>
              <h2 className="font-display text-3xl text-[#fff3d6]">Сборка Книги Возвращения</h2>
              <p className="mt-1 text-xs text-[#e2d2b5]">{feedback}</p>
            </div>
            <button onClick={onClose} className="bronze-btn rounded p-1.5" title="Закрыть [Esc]">
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Center Page 8 + 7 Rune Slots */}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {/* Page VIII already embedded in the altar */}
            <div className="flex flex-col items-center justify-center rounded-lg border-2 border-[#f0c878] bg-gradient-to-b from-[#3c2a12] to-[#1a1208] p-3 text-center shadow-[0_0_24px_rgba(240,200,120,0.3)]">
              <span className="font-display text-3xl text-[#ffe082]">ᛟ</span>
              <div className="font-display mt-1 text-sm font-bold text-[#fff3d1]">Страница VIII</div>
              <div className="text-[11px] text-amber-200/85">Ключ Возвращения</div>
              <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                <Check className="h-3 w-3" /> Уже в алтаре
              </span>
            </div>

            {ALTAR_SLOT_ORDER.map((slotIdx) => {
              const meta = LEVELS_META[slotIdx - 1];
              const isDone = Boolean(placed[slotIdx]);
              const isWrong = wrongSlot === slotIdx;
              return (
                <div
                  key={slotIdx}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const raw = Number(e.dataTransfer.getData('text/plain')) || dragPage;
                    tryPlace(slotIdx, raw);
                  }}
                  onClick={() => tryPlace(slotIdx, selectedPage)}
                  className={`flex min-h-[138px] flex-col justify-between rounded-lg border-2 p-3 transition cursor-pointer ${
                    isDone
                      ? 'border-emerald-400 bg-emerald-950/45 shadow-[0_0_16px_rgba(52,211,153,0.3)]'
                      : isWrong
                      ? 'border-red-500 bg-red-950/50'
                      : selectedPage || dragPage
                      ? 'border-dashed border-[#f0c878] bg-[#241b12]/80 hover:bg-[#332518]'
                      : 'border-dashed border-[#c79a52]/45 bg-[#15100c]/85'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-2xl" style={{ color: meta.accentColor }}>
                      {meta.runeSymbol}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                      {isDone ? `✓ ${meta.realmRune}` : 'Рунный слот'}
                    </span>
                  </div>
                  <p className="font-lore my-1.5 text-xs italic leading-snug text-[#e5d5b7]">
                    {meta.frescoHint}
                  </p>
                  <div className="text-[11px] font-bold text-[#f0c878]">
                    {isDone ? meta.pageTitle : 'Поместите страницу сюда'}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Draggable Pages Tray */}
          <div className="mt-5 border-t border-[#c79a52]/30 pt-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#c79a52]">
                Страницы ({7 - trayPages.length}/7 установлено)
              </span>
              {selectedPage && (
                <span className="text-xs text-amber-300">
                  Выбрана: {LEVELS_META[selectedPage - 1].pageTitle} — нажмите на слот
                </span>
              )}
            </div>

            {trayPages.length > 0 ? (
              <div className="flex flex-wrap gap-2.5">
                {trayPages.map((num) => {
                  const meta = LEVELS_META[num - 1];
                  const active = selectedPage === num;
                  const owned = hud.pages.includes(num);
                  return (
                    <div
                      key={num}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', String(num));
                        setDragPage(num);
                        setSelectedPage(num);
                      }}
                      onDragEnd={() => setDragPage(null)}
                      onClick={() => setSelectedPage(active ? null : num)}
                      className={`parchment-card w-[165px] rounded-md p-2.5 transition cursor-grab active:cursor-grabbing ${
                        active ? 'ring-2 ring-[#ffe082] -translate-y-1' : 'hover:-translate-y-0.5'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase text-[#5c3d18]">
                        <span>Мир: {meta.realmRune}</span>
                        {!owned && <span className="opacity-70">эхо</span>}
                      </div>
                      <div className="font-display mt-0.5 text-sm font-bold leading-tight text-[#23160a]">
                        {meta.pageTitle}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 py-3 text-center">
                <p className="font-lore text-xl italic text-[#ffe6a3]">
                  Все семь печатей воссоединились с восьмой страницей! Книга Возвращения пробуждается!
                </p>
                <button
                  onClick={onCompleteAltar}
                  disabled={!allPlaced}
                  className="bronze-btn bronze-btn-primary font-display flex items-center gap-2 rounded-md px-8 py-3.5 text-xl font-bold uppercase"
                >
                  <Sparkles className="h-5 w-5" />
                  Открыть Книгу Возвращения
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Standard Book of Return codex
  const st = hud.stats;
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="stone-panel flex max-h-[88vh] w-full max-w-4xl flex-col rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#c79a52]/35 pb-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-6 w-6 text-[#f0c878]" />
            <h2 className="font-display text-2xl text-[#fff2d4]">Книга Возвращения</h2>
          </div>
          <div className="flex items-center gap-1.5">
            {(
              [
                ['pages', `Страницы (${hud.pages.length}/8)`, BookOpen],
                ['weapons', 'Оружие и подвиги', Swords],
                ['bestiary', 'Бестиарий', Skull],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`bronze-btn flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold ${
                  tab === id ? 'border-[#f0c878] bg-[#6e4a20] text-white' : 'opacity-80'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
            <button onClick={onClose} className="bronze-btn ml-1 rounded p-1.5">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="custom-scroll mt-4 flex-1 overflow-y-auto pr-1">
          {tab === 'pages' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {LEVELS_META.map((m) => {
                const has = hud.pages.includes(m.index);
                return (
                  <div
                    key={m.index}
                    className={
                      has
                        ? 'parchment-card rounded-lg p-4'
                        : 'rounded-lg border border-stone-700/60 bg-black/40 p-4 text-stone-500'
                    }
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-widest">
                        Уровень {m.index} · {m.realmRune}
                      </span>
                      <span className="font-display text-2xl">{m.runeSymbol}</span>
                    </div>
                    <div className="font-display mt-1 text-lg font-bold">{m.pageTitle}</div>
                    <p className="font-lore mt-1.5 text-sm italic leading-snug">
                      {has ? m.pageLore : 'Страница ещё не найдена. Исследуйте этот мир, чтобы отыскать её.'}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'weapons' && (
            <div className="space-y-4">
              {/* Achievement counters */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {[
                  ['Ближний бой', `${st.meleeKills}/20`, 'Перчатки III'],
                  ['Посох / жезл', `${st.staffKills}/30`, 'Посох III'],
                  ['Слабые точки', `${st.weakpointHits}/10`, 'Рогатка IV'],
                  ['Арбалет', `${st.crossbowKills}/15`, 'Арбалет IV'],
                  ['Босс руками', st.fistsOnlyBossKilled ? '✓ Да' : 'Нет', 'Перчатки IV'],
                ].map(([title, val, reward]) => (
                  <div key={title} className="rounded-md border border-[#c79a52]/35 bg-black/45 p-2.5 text-center">
                    <div className="text-[10px] text-stone-400">{title}</div>
                    <div className="font-display text-xl font-bold text-[#f0c878]">{val}</div>
                    <div className="text-[10px] text-amber-200/75">{reward}</div>
                  </div>
                ))}
              </div>

              {hud.parts.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-[#c79a52] font-bold">Находки:</span>
                  {hud.parts.map((pt) => (
                    <span key={pt} className="rounded bg-purple-950/70 border border-purple-400/40 px-2 py-0.5 text-purple-200">
                      {PART_TEXT[pt]}
                    </span>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                {WEAPON_ORDER.map((id) => {
                  const txt = WEAPON_TEXT[id];
                  const prog = hud.weapons[id];
                  return (
                    <div key={id} className="rounded-md border border-[#c79a52]/30 bg-[#17120e]/85 p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="font-display text-base font-bold text-[#fff1d4]">
                          [{txt.key}] {txt.name}{' '}
                          <span className="text-xs font-normal text-[#c79a52]">· {txt.elementTag}</span>
                        </span>
                        <span className={`text-xs font-bold ${prog.unlocked ? 'text-emerald-300' : 'text-stone-500'}`}>
                          {prog.unlocked ? `Стадия ${ROMAN[prog.stage]}` : 'Не найдено'}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                        {([1, 2, 3, 4] as const).map((s) => {
                          const info = txt.stages[s];
                          if (!info) return <div key={s} className="rounded border border-stone-800/40 bg-black/20 p-2 text-[10px] text-stone-700">—</div>;
                          const unlocked = prog.unlocked && prog.stage >= s;
                          return (
                            <div
                              key={s}
                              className={`rounded border p-2 text-[11px] ${
                                unlocked ? 'border-[#f0c878]/70 bg-[#362412]/70 text-[#f7ebd2]' : 'border-stone-800 bg-black/35 text-stone-400'
                              }`}
                            >
                              <div className="font-bold text-[#f0c878]">{ROMAN[s]}. {info.title}</div>
                              <div className="mt-0.5 text-[10px] leading-snug">{info.desc}</div>
                              {!unlocked && <div className="mt-1 text-[9px] italic text-stone-500">{info.unlockHint}</div>}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'bestiary' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {(Object.keys(BESTIARY_TEXT) as EnemyKind[]).map((k) => {
                  const e = BESTIARY_TEXT[k];
                  const wk = ELEMENT_LABELS[e.weakness];
                  return (
                    <div key={k} className="rounded-md border border-[#c79a52]/30 bg-[#17120e]/85 p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-display text-base font-bold text-[#fff1d4]">{e.name}</span>
                        <span className="text-[10px] text-stone-400">Ур. {e.levels}</span>
                      </div>
                      <div className="mt-1 flex items-center gap-3 text-[11px]">
                        <span className="text-red-300">HP: {e.hp}</span>
                        <span className="text-amber-200">{e.dmg}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-stone-300">{e.behavior}</p>
                      <div className="mt-1.5 text-[10px] font-bold" style={{ color: wk.color }}>
                        Слабость: {wk.symbol} {wk.name}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-[#c79a52]/30 pt-3">
                <h3 className="font-display mb-2 text-lg text-[#f0c878]">Боссы Разлома</h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {Object.values(BOSS_TEXT).map((b) => (
                    <div key={b.name} className="rounded-md border border-red-500/35 bg-red-950/25 p-2.5 text-xs">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="font-display text-base font-bold text-red-200">
                          {b.name} <span className="text-[11px] font-normal text-[#c79a52]">· {b.subtitle}</span>
                        </div>
                        <span className="text-[10px] font-bold text-red-300 tabular-nums">HP: {b.hp}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-stone-300">{b.hint}</div>
                      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px]">
                        <span className="font-bold text-slate-200">Иммунитет: {b.immune}</span>
                        <span className="text-stone-400">Стойкость (−55%): {b.resist}</span>
                        <span className="font-bold text-cyan-300">Слабость: {b.weak}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
