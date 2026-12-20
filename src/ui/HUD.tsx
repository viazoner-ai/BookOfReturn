import React, { useEffect, useRef } from 'react';
import { BookOpen, Droplet, Lock, Pause, Shield, Sparkles } from 'lucide-react';
import type { HudSnapshot, WeaponId } from '../game/types';
import { ELEMENT_LABELS, POTION_KEYS, POTION_TEXT, WEAPON_TEXT } from '../i18n/ru';
import { DIFFICULTY_CONFIG } from '../game/difficulty';
import { WEAPON_ORDER } from '../weapons';

interface HUDProps {
  hud: HudSnapshot;
  onBindMinimap: (el: HTMLCanvasElement | null) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onUsePotion: (idx: number) => void;
  onUseManaFlask: () => void;
  onOpenBook: () => void;
  onPause: () => void;
}

const ROMAN = ['', 'I', 'II', 'III', 'IV'];

export const HUD: React.FC<HUDProps> = ({
  hud,
  onBindMinimap,
  onSelectWeapon,
  onUsePotion,
  onUseManaFlask,
  onOpenBook,
  onPause,
}) => {
  const mapRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    onBindMinimap(mapRef.current);
    return () => onBindMinimap(null);
  }, [onBindMinimap, hud.settings.showMinimap]);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (hud.mana / Math.max(1, hud.maxMana)) * 100));
  const hpRatio = hpPct / 100;
  const lowHealth = hpRatio <= 0.35;
  const criticalHealth = hpRatio <= 0.2;
  const activeProg = hud.weapons[hud.activeWeapon];
  const activeStageInfo = WEAPON_TEXT[hud.activeWeapon].stages[activeProg.stage];

  const bannerStyle =
    hud.banner?.tone === 'danger'
      ? 'border-red-500/80 bg-red-950/85 text-red-100'
      : hud.banner?.tone === 'warn'
      ? 'border-amber-400/85 bg-amber-950/88 text-amber-100'
      : hud.banner?.tone === 'gold'
      ? 'border-[#f0c878] bg-[#2a1d0d]/90 text-[#fff3d1]'
      : hud.banner?.tone === 'success'
      ? 'border-emerald-400/80 bg-emerald-950/85 text-emerald-100'
      : 'border-[#c79a52]/60 bg-[#18130f]/85 text-[#f2e6cf]';

  const statusPills: { label: string; cls: string }[] = [];
  if (hud.statuses.poison > 0) statusPills.push({ label: `Яд ${Math.ceil(hud.statuses.poison)}с`, cls: 'bg-lime-900/85 border-lime-400 text-lime-200' });
  if (hud.statuses.burn > 0) statusPills.push({ label: `Ожог ${Math.ceil(hud.statuses.burn)}с`, cls: 'bg-orange-900/85 border-orange-400 text-orange-200' });
  if (hud.statuses.slow > 0) statusPills.push({ label: `Холод ${Math.ceil(hud.statuses.slow)}с`, cls: 'bg-sky-900/85 border-sky-300 text-sky-100' });
  if (hud.statuses.stun > 0) statusPills.push({ label: `Оглушение ${hud.statuses.stun.toFixed(1)}с`, cls: 'bg-yellow-900/85 border-yellow-300 text-yellow-100' });
  if (hud.statuses.speed > 0) statusPills.push({ label: `Скорость ${Math.ceil(hud.statuses.speed)}с`, cls: 'bg-amber-900/85 border-amber-300 text-amber-100' });
  if (hud.statuses.invisibility > 0) statusPills.push({ label: `Тень ${Math.ceil(hud.statuses.invisibility)}с`, cls: 'bg-purple-900/85 border-purple-300 text-purple-100' });
  if (hud.statuses.fireImbue > 0) statusPills.push({ label: `Огонь ${Math.ceil(hud.statuses.fireImbue)}с`, cls: 'bg-orange-800/85 border-amber-300 text-amber-100' });
  if (hud.statuses.sandstorm > 0) statusPills.push({ label: `Буря ${Math.ceil(hud.statuses.sandstorm)}с`, cls: 'bg-yellow-950/85 border-amber-500 text-amber-200' });
    if (hud.statuses.blocking) {
      const pct = hud.weapons.fists.stage === 4 ? 70 : hud.weapons.fists.stage === 3 ? 65 : 60;
      statusPills.push({ label: `ОГН. БЛОК −${pct}%`, cls: 'bg-orange-950/90 border-amber-400 text-amber-200' });
    }
  if (hud.surface === 'poison') statusPills.push({ label: 'Ядовитая вода!', cls: 'bg-lime-950/90 border-lime-400 text-lime-200' });
  if (hud.surface === 'lava') statusPills.push({ label: 'Лава!', cls: 'bg-red-950/90 border-orange-400 text-orange-200' });
  if (hud.surface === 'heal') statusPills.push({ label: 'Оазис +5 HP/с', cls: 'bg-cyan-950/85 border-cyan-300 text-cyan-100' });
  if (hud.surface === 'quicksand') statusPills.push({ label: 'Зыбучий песок', cls: 'bg-amber-950/85 border-amber-500 text-amber-200' });

  const portalBadge =
    hud.levelIndex === 8
      ? { text: 'Финал', cls: 'text-rose-300' }
      : hud.portalState === 'active'
      ? { text: 'Портал открыт', cls: 'text-cyan-300' }
      : hud.portalState === 'lit'
      ? { text: 'Нестабилен', cls: 'text-amber-300' }
      : { text: 'Портал спит', cls: 'text-stone-400' };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* Screen-edge feedback vignettes */}
      {hud.damageFlash > 0.01 && (
        <div
          className="fixed inset-0"
          style={{
            background: `radial-gradient(ellipse at center, transparent 32%, rgba(190, 18, 28, ${Math.min(0.88, hud.damageFlash * 1.05)}) 100%), linear-gradient(90deg, rgba(255,20,35,${hud.damageFlash * 0.18}), transparent 18%, transparent 82%, rgba(255,20,35,${hud.damageFlash * 0.18}))`,
          }}
        />
      )}
      {lowHealth && (
        <div
          className="pointer-events-none fixed inset-0 animate-low-health-vignette"
          style={{ background: `radial-gradient(ellipse at center, transparent 38%, rgba(210, 0, 22, ${criticalHealth ? 0.72 : 0.48}) 100%)` }}
        />
      )}
      {lowHealth && (
        <div className={`fixed left-1/2 top-20 -translate-x-1/2 rounded-full border px-4 py-1.5 text-center text-[10px] font-black uppercase tracking-[0.18em] shadow-[0_0_22px_rgba(220,20,35,.55)] ${criticalHealth ? 'animate-critical-health border-red-200/90 bg-red-950/90 text-red-100' : 'border-red-400/65 bg-red-950/65 text-red-100/90'}`}>
          {criticalHealth ? 'Критическое здоровье · выпей колбу [Q]' : 'Здоровье низкое · пора лечиться'}
        </div>
      )}
      {hud.healFlash > 0.01 && (
        <div
          className="fixed inset-0"
          style={{
            background: `radial-gradient(circle, transparent 55%, rgba(45, 212, 191, ${hud.healFlash * 0.45}) 100%)`,
          }}
        />
      )}
      {(hud.statuses.poison > 0 || hud.surface === 'poison') && (
        <div className="fixed inset-0" style={{ background: 'radial-gradient(circle, transparent 58%, rgba(101, 163, 13, 0.28) 100%)' }} />
      )}
      {hud.statuses.sandstorm > 0 && (
        <div className="fixed inset-0 bg-amber-700/20" />
      )}
      {hud.statuses.invisibility > 0 && (
        <div className="fixed inset-0" style={{ background: 'radial-gradient(circle, transparent 55%, rgba(139, 92, 246, 0.28) 100%)' }} />
      )}

      {/* Floating damage numbers */}
      {hud.floatingTexts.map((ft) => (
        <div
          key={ft.id}
          className="fixed -translate-x-1/2 -translate-y-1/2 text-sm font-bold drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
          style={{ left: `${ft.x * 100}%`, top: `${ft.y * 100}%`, color: ft.color }}
        >
          {ft.text}
        </div>
      ))}

      {/* TOP-LEFT: Level & Objective tracker */}
      <div className="pointer-events-auto fixed left-4 top-4 max-w-xs space-y-1.5">
        <div className="stone-panel-soft rounded-md px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-[#c79a52]">
                <span>{hud.isBonusLevel ? 'Бонус' : `Ур. ${hud.levelIndex}/8`} · {hud.zoneName}</span>
                <span
                  className="rounded border border-white/15 bg-black/45 px-1.5 py-[1px] text-[9px] font-bold tracking-wider"
                  style={{ color: DIFFICULTY_CONFIG[hud.difficulty].accent }}
                >
                  {DIFFICULTY_CONFIG[hud.difficulty].name}
                </span>
              </div>
              <div className="font-display text-lg leading-tight text-[#f7ebd2]">{hud.levelName}</div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={onOpenBook}
                title="Книга Возвращения [B]"
                className="bronze-btn flex h-7 w-7 items-center justify-center rounded"
              >
                <BookOpen className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={onPause}
                title="Пауза [Esc]"
                className="bronze-btn flex h-7 w-7 items-center justify-center rounded"
              >
                <Pause className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#c79a52]/25 pt-1.5 text-xs">
            {hud.isBonusLevel ? (
              <span className={hud.leversDone >= hud.leversTotal ? 'text-purple-300 font-bold' : 'text-fuchsia-200'}>
                Реликвия: {hud.leversDone >= hud.leversTotal ? '✓ получена' : '○ в святилище'}
              </span>
            ) : (
              <>
                {hud.leversTotal > 0 && (
                  <span className={hud.leversDone >= hud.leversTotal ? 'text-emerald-300 font-bold' : 'text-amber-200'}>
                    Рычаги: {hud.leversDone}/{hud.leversTotal}
                  </span>
                )}
                <span className={hud.hasLevelPage || hud.levelIndex === 8 ? 'text-yellow-300 font-bold' : 'text-stone-300'}>
                  Страница: {hud.levelIndex === 8 ? 'в алтаре' : hud.hasLevelPage ? '✓ есть' : '○ нет'}
                </span>
              </>
            )}
            <span className={`text-[11px] font-bold ${portalBadge.cls}`}>{portalBadge.text}</span>
          </div>

          <p className="mt-1 text-[11px] leading-snug text-[#e2d4b7]/90">{hud.objectiveText}</p>
          {hud.subObjective && <p className="mt-0.5 text-[11px] text-cyan-300">{hud.subObjective}</p>}
        </div>
      </div>

      {/* TOP-CENTER: Boss Health Bars */}
      {hud.bosses.length > 0 && (
        <div className="fixed left-1/2 top-4 flex w-[min(520px,62vw)] -translate-x-1/2 flex-col gap-1.5">
          {hud.bosses.map((b) => {
            const pct = Math.max(0, Math.min(100, (b.hp / Math.max(1, b.maxHp)) * 100));
            const compact = hud.bosses.length > 1;
            return (
              <div key={b.id} className="stone-panel-soft rounded-md px-3.5 py-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className={`font-display ${compact ? 'text-sm' : 'text-lg'} font-bold text-[#ffe6b8]`}>
                      {b.name}
                    </span>
                    {!compact && <span className="text-[11px] text-[#c79a52]">{b.subtitle}</span>}
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5 text-[11px]">
                    {b.immunities && b.immunities.length > 0 && (
                      <span
                        title={`Иммунитет: ${b.immunities.map((el) => ELEMENT_LABELS[el].name).join(', ')}`}
                        className="flex items-center gap-0.5 rounded border border-slate-400/50 bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-bold text-slate-200"
                      >
                        <Shield className="h-2.5 w-2.5 text-slate-300" />
                        {!compact && <span className="mr-0.5 text-[9px] text-slate-400">Иммун:</span>}
                        {b.immunities.map((el) => (
                          <span key={el} style={{ color: ELEMENT_LABELS[el].color }}>
                            {ELEMENT_LABELS[el].symbol}
                          </span>
                        ))}
                      </span>
                    )}
                    {b.maxShieldPips ? (
                      <span className="flex items-center gap-1 text-fuchsia-300">
                        <Shield className="h-3 w-3" />
                        {Array.from({ length: b.maxShieldPips }).map((_, i) => (
                          <span
                            key={i}
                            className={`inline-block h-2 w-2 rounded-full ${
                              i < (b.shieldPips ?? 0) ? 'bg-fuchsia-400 shadow-[0_0_6px_#e879f9]' : 'bg-stone-700'
                            }`}
                          />
                        ))}
                      </span>
                    ) : null}
                    {b.shieldedPct ? (
                      <span className="rounded bg-cyan-950/90 px-1.5 py-0.5 text-[10px] font-bold text-cyan-300 border border-cyan-400/50">
                        ЩИТ −{b.shieldedPct}%
                      </span>
                    ) : null}
                    {b.stateLabel && <span className="text-amber-200">{b.stateLabel}</span>}
                    <span className="font-bold text-red-200 tabular-nums">
                      {Math.ceil(b.hp)}/{b.maxHp}
                    </span>
                  </div>
                </div>
                <div className={`mt-1 w-full overflow-hidden rounded-sm bg-black/75 border border-[#c79a52]/40 ${compact ? 'h-2' : 'h-3'}`}>
                  <div
                    className={`h-full transition-[width] duration-150 ${
                      b.hidden
                        ? 'bg-gradient-to-r from-purple-800 to-fuchsia-500 opacity-60'
                        : 'bg-gradient-to-r from-red-900 via-red-600 to-amber-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TOP-RIGHT: Brass Minimap */}
      {hud.settings.showMinimap && (
        <div className="fixed right-4 top-4 flex flex-col items-center">
          <div className="relative h-[144px] w-[144px] rounded-full border-2 border-[#c79a52]/75 bg-[#0f0c0a]/85 p-0.5 shadow-[0_8px_24px_rgba(0,0,0,0.75)]">
            <canvas ref={mapRef} width={140} height={140} className="h-full w-full rounded-full" />
            <span className="font-display absolute -top-2 left-1/2 -translate-x-1/2 rounded bg-[#1b140e] px-1 text-[10px] font-bold text-[#f0c878] border border-[#c79a52]/60">
              С
            </span>
          </div>
          <div className="mt-1 flex items-center gap-2 rounded bg-black/55 px-2 py-0.5 text-[9px] text-stone-300">
            <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-cyan-300" />портал</span>
            <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-emerald-400" />акт.</span>
            <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-red-500" />враг</span>
          </div>
        </div>
      )}

      {/* Event Banner */}
      {hud.banner && (
        <div
          key={hud.banner.id}
          className={`animate-banner fixed left-1/2 ${hud.bosses.length > 0 ? 'top-28' : 'top-16'} -translate-x-1/2 max-w-xl rounded-md border px-5 py-2 text-center text-sm font-bold shadow-[0_10px_28px_rgba(0,0,0,0.75)] ${bannerStyle}`}
        >
          {hud.banner.text}
        </div>
      )}

      {/* Pointer-lock fallback hint */}
      {!hud.pointerLocked && (
        <div className="fixed left-1/2 bottom-28 -translate-x-1/2 rounded-full border border-[#c79a52]/45 bg-black/70 px-3.5 py-1 text-[11px] text-[#f0dfc0]">
          Кликните по экрану для захвата мыши · или ←/→ поворот, F — атака
        </div>
      )}

      {/* CENTER: Crosshair & Hitmarker */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="relative h-5 w-5">
          <span className="absolute left-1/2 top-0 h-1.5 w-[1.5px] -translate-x-1/2 bg-[#f7ebd2]/85" />
          <span className="absolute bottom-0 left-1/2 h-1.5 w-[1.5px] -translate-x-1/2 bg-[#f7ebd2]/85" />
          <span className="absolute left-0 top-1/2 h-[1.5px] w-1.5 -translate-y-1/2 bg-[#f7ebd2]/85" />
          <span className="absolute right-0 top-1/2 h-[1.5px] w-1.5 -translate-y-1/2 bg-[#f7ebd2]/85" />
          <span className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#f0c878]" />
          {hud.hitMarker !== 'none' && (
            <div
              className={`absolute inset-[-4px] rotate-45 border-2 ${
                hud.hitMarker === 'crit'
                  ? 'border-yellow-300'
                  : hud.hitMarker === 'weak'
                  ? 'border-cyan-300'
                  : hud.hitMarker === 'blocked'
                  ? 'border-fuchsia-400'
                  : 'border-white/90'
              }`}
            />
          )}
        </div>
      </div>

      {/* Interact Prompt */}
      {hud.interactPrompt && (
        <div className="fixed left-1/2 top-[59%] -translate-x-1/2 rounded-md border border-[#f0c878]/80 bg-[#1a130c]/90 px-4 py-1.5 text-xs font-bold tracking-wide text-[#fff1cf] shadow-lg">
          {hud.interactPrompt}
        </div>
      )}

      {/* BOTTOM HUD BAR */}
      <div className="fixed inset-x-4 bottom-3 flex items-end justify-between gap-3">
        {/* Ruby HP Orb + Statuses */}
        <div className="flex items-end gap-3">
          <div className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 bg-[#1a0808] shadow-[0_6px_22px_rgba(0,0,0,0.85),inset_0_0_16px_rgba(0,0,0,0.9)] ${lowHealth ? 'animate-health-orb border-red-300' : 'border-[#c79a52]'}`}>
            <div
              className={`absolute inset-x-0 bottom-0 transition-[height] duration-150 ${lowHealth ? 'bg-gradient-to-t from-red-950 via-red-700 to-red-400' : 'bg-gradient-to-t from-red-950 via-red-600 to-rose-400'}`}
              style={{ height: `${hpPct}%` }}
            />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_32%_26%,rgba(255,255,255,0.32),transparent_48%)]" />
            <div className="relative flex h-full flex-col items-center justify-center drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)]">
              <span className="font-display text-2xl font-bold leading-none text-white tabular-nums">{hud.hp}</span>
              <span className="text-[9px] uppercase tracking-widest text-rose-200/90">ОЗ</span>
            </div>
          </div>

          {statusPills.length > 0 && (
            <div className="mb-1 flex max-w-[200px] flex-wrap gap-1">
              {statusPills.map((sp) => (
                <span key={sp.label} className={`rounded border px-2 py-0.5 text-[10px] font-bold ${sp.cls}`}>
                  {sp.label}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Center: Potion Belt + Weapon Bar */}
        <div className="pointer-events-auto flex flex-col items-center gap-1.5">
          {/* Potion Belt (4 slots, 5th unlocked by Page 7) + Stone */}
          <div className="flex items-center gap-1">
            {hud.potions.map((slot, idx) => {
              const locked = idx >= hud.potionSlotsUnlocked;
              const info = slot.type ? POTION_TEXT[slot.type] : null;
              return (
                <button
                  key={idx}
                  onClick={() => !locked && onUsePotion(idx)}
                  disabled={locked || !info}
                  title={locked ? 'Откроется со Страницей VII' : info ? `${info.name}: ${info.desc}` : 'Пустой слот зелья'}
                  className={`relative flex h-9 w-12 flex-col items-center justify-center rounded border text-[10px] transition ${
                    locked
                      ? 'border-stone-700/60 bg-black/50 text-stone-600'
                      : info
                      ? 'border-[#c79a52]/65 bg-[#1b140e]/85 text-[#f7ebd2] hover:border-[#f0c878] cursor-pointer'
                      : 'border-stone-700/60 bg-[#120e0b]/65 text-stone-500'
                  }`}
                >
                  <span className="absolute left-1 top-0.5 text-[8px] text-[#c79a52]/90">{POTION_KEYS[idx]}</span>
                  {locked ? (
                    <Lock className="h-3 w-3" />
                  ) : info ? (
                    <>
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: info.color, boxShadow: `0 0 8px ${info.color}` }} />
                      <span className="mt-0.5 text-[9px] leading-none">{info.short}</span>
                      <span className="absolute right-1 top-0.5 text-[9px] font-bold text-white">{slot.count}</span>
                    </>
                  ) : (
                    <span className="text-[9px] opacity-40">—</span>
                  )}
                </button>
              );
            })}
            <button
              onClick={onUseManaFlask}
              disabled={hud.manaFlasks <= 0 || hud.mana >= hud.maxMana}
              title={`Колбы маны: ${hud.manaFlasks}/9. Нажмите N, чтобы восстановить до 50% максимальной маны.`}
              className={`relative flex h-9 w-12 flex-col items-center justify-center rounded border text-[10px] transition ${hud.manaFlasks > 0 ? 'border-cyan-400/75 bg-cyan-950/75 text-cyan-100 hover:border-cyan-200 cursor-pointer' : 'border-stone-700/60 bg-[#120e0b]/65 text-stone-500'}`}
            >
              <span className="absolute left-1 top-0.5 text-[8px] font-bold text-cyan-300">N</span>
              <Droplet className="h-3 w-3 fill-cyan-400/40" />
              <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 text-[7px] leading-none text-cyan-200/80">/9</span>
              <span className="absolute right-1 top-0.5 text-[9px] font-bold text-white">{hud.manaFlasks}</span>
            </button>
            <div
              title="Бросить камень [G]"
              className="ml-1 flex h-9 items-center gap-1 rounded border border-stone-600/60 bg-[#14110e]/80 px-2 text-[10px] text-stone-300"
            >
              <span className="text-[#c79a52] font-bold">G</span>
              <span>●{hud.stones}</span>
            </div>
          </div>

          {/* Weapon Bar (8 main + secret 9th Dark Matter slot revealed once unlocked) */}
          <div className="stone-panel-soft flex items-center gap-1 rounded-md p-1">
            {WEAPON_ORDER.filter((id) => id !== 'darkmatter' || hud.weapons.darkmatter.unlocked).map((id) => {
              const prog = hud.weapons[id];
              const txt = WEAPON_TEXT[id];
              const active = hud.activeWeapon === id;
              const isDark = id === 'darkmatter';
              return (
                <button
                  key={id}
                  disabled={!prog.unlocked}
                  onClick={() => onSelectWeapon(id)}
                  className={`relative flex h-11 w-13 sm:w-14 flex-col items-center justify-center rounded border px-1 text-[10px] transition ${
                    active
                      ? isDark
                        ? 'border-fuchsia-300 bg-purple-900/90 text-fuchsia-50 shadow-[0_0_14px_rgba(217,70,239,0.55)]'
                        : 'border-[#f0c878] bg-[#5c3d19]/90 text-[#fff6e0] shadow-[0_0_12px_rgba(240,200,120,0.4)]'
                      : prog.unlocked
                      ? isDark
                        ? 'border-purple-400/55 bg-purple-950/75 text-purple-200 hover:border-fuchsia-300 cursor-pointer'
                        : 'border-[#c79a52]/35 bg-[#19130f]/80 text-[#d8c9ae] hover:border-[#c79a52]/80 cursor-pointer'
                      : 'border-stone-800/60 bg-black/45 text-stone-600'
                  }`}
                >
                  <span className="absolute left-1 top-0.5 text-[8px] text-[#c79a52]">{txt.key}</span>
                  {prog.unlocked && (
                    <span className="absolute right-1 top-0.5 text-[8px] font-bold text-amber-300">
                      {ROMAN[prog.stage]}
                    </span>
                  )}
                  <span className="mt-1.5 truncate max-w-full font-bold leading-none">{txt.short}</span>
                  {id === 'crossbow' && prog.unlocked && (
                    <span
                      className={`text-[8px] leading-none tabular-nums mt-0.5 ${
                        (prog.stage >= 2 ? hud.crossbowAmmo + hud.crossbowReserve : hud.crossbowReserve) === 0
                          ? 'text-red-400 font-bold'
                          : 'text-lime-200/90'
                      }`}
                    >
                      {prog.stage >= 2 ? `${hud.crossbowAmmo}/${hud.crossbowReserve}` : `${hud.crossbowReserve}`}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Active Weapon Info + Sapphire Mana Orb */}
        <div className="flex items-end gap-3">
          <div className="mb-1 hidden text-right sm:block">
            <div className="flex items-center justify-end gap-1 text-xs font-bold text-[#f7e7c4]">
              <Sparkles className="h-3 w-3 text-[#f0c878]" />
              <span>{activeStageInfo?.title ?? WEAPON_TEXT[hud.activeWeapon].name}</span>
              {hud.activeWeapon === 'crossbow' && activeProg.flurry && (
                <span className="text-[10px] text-amber-300">· Шквал</span>
              )}
            </div>
            {activeStageInfo?.hint && (
              <div className="text-[10px] text-amber-200/90">{activeStageInfo.hint}</div>
            )}
            {hud.activeWeapon === 'staff' && activeProg.stage === 4 && (
              <div className="text-[10px] font-bold text-cyan-200">
                ПКМ: {hud.staffAltMode === 'tornado' ? 'Воздушный смерч' : 'Эфирная волна'} [R]
              </div>
            )}
            {hud.activeWeapon === 'crossbow' && (
              <div
                className={`text-[11px] font-bold tabular-nums ${
                  (activeProg.stage >= 2 ? hud.crossbowAmmo + hud.crossbowReserve : hud.crossbowReserve) === 0
                    ? 'text-red-400'
                    : 'text-lime-200'
                }`}
              >
                {hud.reloading
                  ? 'Перезарядка...'
                  : activeProg.stage >= 2
                  ? `Стрелы: ${hud.crossbowAmmo}/${hud.crossbowMaxAmmo} · запас ${hud.crossbowReserve} [R]`
                  : `Стрелы: ${hud.crossbowReserve}/${hud.crossbowMaxReserve}`}
              </div>
            )}
            <div className="text-[10px] text-stone-300/80">Страниц: {hud.pages.length}/8 · [B] Книга</div>
          </div>

          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-[#c79a52] bg-[#071320] shadow-[0_6px_22px_rgba(0,0,0,0.85),inset_0_0_16px_rgba(0,0,0,0.9)]">
            <div
              className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-blue-950 via-sky-600 to-cyan-300 transition-[height] duration-150"
              style={{ height: `${mpPct}%` }}
            />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_32%_26%,rgba(255,255,255,0.32),transparent_48%)]" />
            <div className="relative flex h-full flex-col items-center justify-center drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)]">
              <span className="font-display text-2xl font-bold leading-none text-white tabular-nums">{hud.mana}</span>
              <span className="text-[9px] uppercase tracking-widest text-sky-200/90">МАНА</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
