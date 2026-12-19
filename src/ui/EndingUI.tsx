import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight, Crown, Eye, EyeOff, Home, Play, RotateCcw, Sparkles } from 'lucide-react';
import type { DifficultyId, EndingChoice, HudSnapshot } from '../game/types';
import type { SfxKind } from '../game/Audio';
import { DIFFICULTY_CONFIG } from '../game/difficulty';

import endingAltarImg from '../assets/endings/ending_altar.jpg';
import endingHomePortalImg from '../assets/endings/ending_home_portal.jpg';
import endingHomeArriveImg from '../assets/endings/ending_home_arrive.jpg';
import endingStayPortalImg from '../assets/endings/ending_stay_portal.jpg';
import endingStayCitadelImg from '../assets/endings/ending_stay_citadel.jpg';

interface EndingUIProps {
  hud: HudSnapshot;
  onChoose: (choice: EndingChoice) => void;
  onNewGame: (difficulty?: DifficultyId) => void;
  onMenu: () => void;
  onPlaySfx?: (kind: SfxKind, gain?: number) => void;
}

type VfxScene = 'altar' | 'home_portal' | 'home_arrive' | 'stay_portal' | 'stay_citadel';
type Stage = 'intro' | 'choice' | 'portal' | 'arrive' | 'epilogue';

interface VfxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
  angle: number;
  dist: number;
  speed: number;
  color: string;
  kind: 'drift' | 'spiral' | 'star' | 'ember';
  cx: number;
  cy: number;
}

const EndingVfxCanvas: React.FC<{ scene: VfxScene; hoveredPortal: EndingChoice | null }> = ({
  scene,
  hoveredPortal,
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const hoverRef = useRef<EndingChoice | null>(hoveredPortal);
  hoverRef.current = hoveredPortal;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const particles: VfxParticle[] = [];
    const rand = (a: number, b: number) => a + Math.random() * (b - a);

    const addSpiral = (count: number, cx: number, cy: number, colors: string[], maxD = 0.24) => {
      for (let i = 0; i < count; i++) {
        particles.push({
          x: cx,
          y: cy,
          vx: 0,
          vy: 0,
          r: rand(1.1, 2.8),
          alpha: rand(0.35, 0.9),
          phase: rand(0, Math.PI * 2),
          angle: rand(0, Math.PI * 2),
          dist: rand(0.03, maxD),
          speed: rand(0.45, 1.35),
          color: colors[i % colors.length],
          kind: 'spiral',
          cx,
          cy,
        });
      }
    };

    const addDrift = (count: number, x0: number, x1: number, y0: number, y1: number, colors: string[], vy = -0.025, vx = 0.01) => {
      for (let i = 0; i < count; i++) {
        particles.push({
          x: rand(x0, x1),
          y: rand(y0, y1),
          vx: vx + rand(-0.012, 0.012),
          vy: vy + rand(-0.015, 0.01),
          r: rand(1.0, 2.6),
          alpha: rand(0.25, 0.8),
          phase: rand(0, Math.PI * 2),
          angle: 0,
          dist: 0,
          speed: rand(1.2, 2.8),
          color: colors[i % colors.length],
          kind: 'drift',
          cx: 0.5,
          cy: 0.5,
        });
      }
    };

    const addStars = (count: number, yMax: number, colors: string[]) => {
      for (let i = 0; i < count; i++) {
        particles.push({
          x: rand(0.02, 0.98),
          y: rand(0.02, yMax),
          vx: 0,
          vy: 0,
          r: rand(0.8, 1.9),
          alpha: rand(0.3, 0.85),
          phase: rand(0, Math.PI * 2),
          angle: 0,
          dist: 0,
          speed: rand(1.5, 3.8),
          color: colors[i % colors.length],
          kind: 'star',
          cx: 0,
          cy: 0,
        });
      }
    };

    if (scene === 'altar') {
      addSpiral(34, 0.28, 0.43, ['#fde68a', '#fbbf24', '#fffbeb'], 0.16);
      addSpiral(34, 0.72, 0.43, ['#e879f9', '#a855f7', '#67e8f9'], 0.16);
      addDrift(26, 0.42, 0.62, 0.32, 0.68, ['#fef08a', '#67e8f9', '#ffffff'], -0.028, 0);
      addStars(28, 0.32, ['#ffffff', '#fde68a', '#e9d5ff']);
    } else if (scene === 'home_portal') {
      addSpiral(72, 0.68, 0.46, ['#fffbeb', '#fde047', '#fb923c', '#fcd34d'], 0.34);
      addDrift(28, 0.05, 0.6, 0.25, 0.92, ['#fbbf24', '#fb923c', '#fef3c7'], -0.02, 0.045);
    } else if (scene === 'home_arrive') {
      addDrift(38, 0.0, 0.24, 0.1, 0.68, ['#fef08a', '#fbbf24', '#ffffff'], -0.022, 0.028);
      addDrift(36, 0.2, 0.98, 0.15, 0.9, ['#fff7ed', '#fde68a', '#fed7aa'], -0.012, 0.016);
    } else if (scene === 'stay_portal') {
      addSpiral(78, 0.64, 0.42, ['#f5d0fe', '#c026d3', '#67e8f9', '#a855f7'], 0.34);
      addDrift(26, 0.1, 0.55, 0.2, 0.92, ['#d8b4fe', '#67e8f9', '#f0abfc'], -0.025, 0.04);
    } else {
      addStars(46, 0.38, ['#ffffff', '#e9d5ff', '#a5f3fc']);
      addDrift(30, 0.0, 0.14, 0.28, 0.78, ['#e879f9', '#a855f7', '#f5d0fe'], -0.026, 0.02);
      addDrift(34, 0.45, 0.95, 0.45, 0.96, ['#fbbf24', '#c084fc', '#f0abfc'], -0.038, -0.006);
    }

    let raf = 0;
    let last = performance.now();
    let t = 0;

    const drawGlow = (x: number, y: number, r: number, inner: string, outer = 'rgba(0,0,0,0)') => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, inner);
      g.addColorStop(1, outer);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      const w = canvas.width;
      const h = canvas.height;
      const m = Math.min(w, h);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';

      // Soft breathing scene-matched light blooms
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
      if (scene === 'altar') {
        const hl = hoverRef.current === 'home' ? 0.28 : 0.1;
        const hr = hoverRef.current === 'stay' ? 0.3 : 0.12;
        drawGlow(w * 0.28, h * 0.43, m * (0.28 + pulse * 0.03), `rgba(255, 206, 102, ${hl + pulse * 0.05})`);
        drawGlow(w * 0.72, h * 0.43, m * (0.28 + pulse * 0.03), `rgba(180, 92, 255, ${hr + pulse * 0.05})`);
        drawGlow(w * 0.52, h * 0.48, m * 0.18, `rgba(140, 240, 255, ${0.09 + pulse * 0.06})`);
      } else if (scene === 'home_portal') {
        drawGlow(w * 0.68, h * 0.46, m * (0.44 + pulse * 0.05), `rgba(255, 214, 112, ${0.18 + pulse * 0.08})`);
      } else if (scene === 'home_arrive') {
        drawGlow(w * 0.81, h * 0.33, m * 0.42, `rgba(255, 224, 140, ${0.12 + pulse * 0.05})`);
        drawGlow(w * 0.1, h * 0.38, m * 0.22, `rgba(253, 224, 71, ${0.09 + pulse * 0.05})`);
      } else if (scene === 'stay_portal') {
        drawGlow(w * 0.64, h * 0.42, m * (0.42 + pulse * 0.05), `rgba(192, 86, 255, ${0.2 + pulse * 0.08})`);
        drawGlow(w * 0.64, h * 0.42, m * 0.2, `rgba(103, 232, 249, ${0.14 + pulse * 0.06})`);
      } else if (scene === 'stay_citadel') {
        drawGlow(w * 0.668, h * 0.08, m * 0.19, `rgba(216, 130, 255, ${0.18 + pulse * 0.1})`);
        drawGlow(w * 0.03, h * 0.52, m * 0.2, `rgba(168, 85, 247, ${0.14 + pulse * 0.06})`);
      }

      for (const p of particles) {
        let px = 0;
        let py = 0;
        let a = p.alpha;
        if (p.kind === 'spiral') {
          p.angle += dt * p.speed * (scene === 'altar' ? 0.8 : 1.45);
          p.dist -= dt * (scene === 'altar' ? 0.028 : 0.075);
          const maxD = scene === 'altar' ? 0.16 : 0.34;
          if (p.dist < 0.018) {
            p.dist = maxD;
            p.angle = Math.random() * Math.PI * 2;
          }
          px = p.cx * w + Math.cos(p.angle) * p.dist * m;
          py = p.cy * h + Math.sin(p.angle) * p.dist * m * 1.15;
          a *= Math.min(1, (maxD - p.dist) / 0.08) * Math.min(1, p.dist / 0.05);
        } else if (p.kind === 'drift') {
          p.x += (p.vx + Math.sin(t * 1.1 + p.phase) * 0.008) * dt;
          p.y += p.vy * dt;
          if (p.y < -0.02) p.y = 1.02;
          if (p.x > 1.02) p.x = -0.02;
          if (p.x < -0.02) p.x = 1.02;
          px = p.x * w;
          py = p.y * h;
          a *= 0.55 + 0.45 * Math.sin(t * p.speed + p.phase);
        } else {
          px = p.x * w;
          py = p.y * h;
          a *= 0.3 + 0.7 * Math.abs(Math.sin(t * p.speed + p.phase));
        }

        ctx.globalAlpha = Math.max(0, Math.min(1, a));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [scene]);

  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-10 h-full w-full" />;
};

export const EndingUI: React.FC<EndingUIProps> = ({ hud, onChoose, onNewGame, onMenu, onPlaySfx }) => {
  const [stage, setStage] = useState<Stage>(hud.endingChoice ? 'portal' : 'intro');
  const [activeChoice, setActiveChoice] = useState<EndingChoice | null>(hud.endingChoice);
  const [hovered, setHovered] = useState<EndingChoice | null>(null);
  const [warpTone, setWarpTone] = useState<EndingChoice | null>(null);
  const [warpKey, setWarpKey] = useState(0);
  const [shotKey, setShotKey] = useState(0);
  const [hideOverlay, setHideOverlay] = useState(false);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  // Auto-advance intro -> interactive portal choice
  useEffect(() => {
    if (stage !== 'intro') return;
    const id = window.setTimeout(() => setStage('choice'), 4200);
    return () => window.clearTimeout(id);
  }, [stage]);

  const triggerArrival = useCallback(
    (choice: EndingChoice) => {
      clearTimers();
      setWarpTone(choice);
      setWarpKey((k) => k + 1);
      onPlaySfx?.('portal_enter', 1.0);
      const t1 = window.setTimeout(() => {
        setStage('arrive');
        setShotKey((k) => k + 1);
        onPlaySfx?.('victory', 0.85);
      }, 420);
      const t2 = window.setTimeout(() => setWarpTone(null), 1020);
      const t3 = window.setTimeout(() => setStage('epilogue'), 4600);
      timersRef.current.push(t1, t2, t3);
    },
    [clearTimers, onPlaySfx]
  );

  const playEnding = useCallback(
    (choice: EndingChoice) => {
      clearTimers();
      setHideOverlay(false);
      setHovered(null);
      setActiveChoice(choice);
      onChoose(choice);
      setWarpTone(choice);
      setWarpKey((k) => k + 1);
      onPlaySfx?.('portal_open', 0.9);
      const tSwap = window.setTimeout(() => {
        setStage('portal');
        setShotKey((k) => k + 1);
      }, 260);
      const tClear = window.setTimeout(() => setWarpTone(null), 980);
      const tNext = window.setTimeout(() => triggerArrival(choice), 4900);
      timersRef.current.push(tSwap, tClear, tNext);
    },
    [clearTimers, onChoose, onPlaySfx, triggerArrival]
  );

  const choice = activeChoice ?? hud.endingChoice;
  const st = hud.stats;
  const mins = Math.floor(st.playTimeSec / 60);
  const secs = Math.floor(st.playTimeSec % 60);

  const vfxScene: VfxScene =
    stage === 'intro' || stage === 'choice' || !choice
      ? 'altar'
      : stage === 'portal'
      ? choice === 'home'
        ? 'home_portal'
        : 'stay_portal'
      : choice === 'home'
      ? 'home_arrive'
      : 'stay_citadel';

  const bgImg =
    vfxScene === 'altar'
      ? endingAltarImg
      : vfxScene === 'home_portal'
      ? endingHomePortalImg
      : vfxScene === 'home_arrive'
      ? endingHomeArriveImg
      : vfxScene === 'stay_portal'
      ? endingStayPortalImg
      : endingStayCitadelImg;

  const kbClass =
    stage === 'portal' ? 'animate-kb-dive' : stage === 'arrive' || stage === 'epilogue' ? 'animate-kb-arrive' : 'animate-kb-in';

  return (
    <div className="fixed inset-0 z-40 overflow-hidden bg-black select-none">
      {/* Full-bleed animated cinematic artwork */}
      <img
        key={`${vfxScene}_${shotKey}`}
        src={bgImg}
        alt="Финальная сцена"
        draggable={false}
        className={`fixed inset-0 h-full w-full object-cover object-center will-change-transform ${kbClass}`}
      />

      {/* Subtle cinematic edge vignette (keeps center artwork vivid and unobstructed) */}
      <div
        className="pointer-events-none fixed inset-0 z-[5]"
        style={{
          background:
            stage === 'epilogue' && !hideOverlay
              ? 'linear-gradient(180deg, rgba(0,0,0,0.52) 0%, transparent 24%, transparent 56%, rgba(6,4,8,0.88) 100%)'
              : 'linear-gradient(180deg, rgba(0,0,0,0.52) 0%, transparent 22%, transparent 72%, rgba(0,0,0,0.78) 100%)',
        }}
      />

      {/* Real-time animated particle & light-bloom canvas */}
      <EndingVfxCanvas scene={vfxScene} hoveredPortal={hovered} />

      {/* Portal-crossing radial warp flash */}
      {warpTone && (
        <div
          key={warpKey}
          className="animate-portal-warp pointer-events-none fixed inset-0 z-30"
          style={{
            background:
              warpTone === 'home'
                ? 'radial-gradient(circle at 60% 48%, #ffffff 0%, #fef08a 26%, #f59e0b 58%, rgba(255,200,90,0) 85%)'
                : 'radial-gradient(circle at 60% 46%, #ffffff 0%, #f0abfc 24%, #9333ea 56%, rgba(56,189,248,0.35) 74%, rgba(20,4,36,0) 90%)',
          }}
        />
      )}

      {/* Sleek cinema letterbox bars during cutscene shots */}
      <div
        className={`pointer-events-none fixed inset-x-0 top-0 z-20 bg-black transition-[height] duration-700 ${
          stage === 'intro' || stage === 'portal' || stage === 'arrive' ? 'h-[6vh]' : 'h-0'
        }`}
      />
      <div
        className={`pointer-events-none fixed inset-x-0 bottom-0 z-20 bg-black transition-[height] duration-700 ${
          stage === 'intro' || stage === 'portal' || stage === 'arrive' ? 'h-[6vh]' : 'h-0'
        }`}
      />

      {/* === STAGE 1: INTRO (Altar & Two Portals) === */}
      {stage === 'intro' && (
        <div className="fixed inset-0 z-20 flex flex-col items-center justify-between px-6 py-[9vh] text-center">
          <div className="animate-fade-slow">
            <div className="font-display text-lg tracking-[0.4em] text-[#f0c878] drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
              ᛉ ᛚ ᚺ ᛊ ᛏ ᛈ ᛁ ᛟ
            </div>
            <h2 className="font-display mt-1 text-4xl font-bold text-[#fff5df] drop-shadow-[0_4px_20px_rgba(0,0,0,0.95)] sm:text-5xl">
              КНИГА СОБРАНА
            </h2>
          </div>

          <div className="animate-fade-slow flex flex-col items-center gap-4">
            <p className="font-lore max-w-2xl text-xl italic text-[#fff3d6] drop-shadow-[0_2px_12px_rgba(0,0,0,0.98)] sm:text-2xl">
              Коракс пал, и семь печатей сомкнулись. Перед вами открылись два портала.
            </p>
            <button
              onClick={() => setStage('choice')}
              className="bronze-btn bronze-btn-primary font-display flex items-center gap-2 rounded-md px-6 py-2.5 text-base uppercase"
            >
              <Sparkles className="h-4 w-4" /> Выбрать портал
            </button>
          </div>
        </div>
      )}

      {/* === STAGE 2: INTERACTIVE VISUAL PORTAL CHOICE === */}
      {stage === 'choice' && (
        <div className="fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-8">
          <div className="animate-fade-slow text-center">
            <div className="text-[11px] font-bold uppercase tracking-[0.32em] text-[#f0c878] drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
              Финальный выбор
            </div>
            <h2 className="font-display mt-0.5 text-3xl font-bold text-[#fff5df] drop-shadow-[0_4px_18px_rgba(0,0,0,0.95)] sm:text-5xl">
              В КАКОЙ ПОРТАЛ ВЫ ШАГНЁТЕ?
            </h2>
          </div>

          {/* Clickable glowing portal arches directly over the two portals in the painting (desktop) */}
          <button
            type="button"
            aria-label="Войти в золотой портал — вернуться в своё время"
            onMouseEnter={() => setHovered('home')}
            onMouseLeave={() => setHovered(null)}
            onClick={() => playEnding('home')}
            className="group fixed left-[15%] top-[14%] hidden h-[57%] w-[24%] rounded-t-full border-2 border-amber-300/25 bg-amber-300/0 transition duration-300 hover:border-amber-200/85 hover:bg-amber-300/10 hover:shadow-[0_0_55px_rgba(251,191,36,0.55)] md:flex md:items-end md:justify-center md:pb-5 cursor-pointer"
          >
            <span className="font-display rounded-full border border-amber-200/70 bg-black/70 px-4 py-1 text-sm font-bold uppercase tracking-wider text-amber-100 opacity-0 transition group-hover:opacity-100">
              Войти →
            </span>
          </button>

          <button
            type="button"
            aria-label="Войти в фиолетовый портал — Цитадель Магии"
            onMouseEnter={() => setHovered('stay')}
            onMouseLeave={() => setHovered(null)}
            onClick={() => playEnding('stay')}
            className="group fixed right-[15%] top-[14%] hidden h-[57%] w-[24%] rounded-t-full border-2 border-purple-300/25 bg-purple-400/0 transition duration-300 hover:border-fuchsia-200/85 hover:bg-purple-400/10 hover:shadow-[0_0_55px_rgba(192,132,252,0.6)] md:flex md:items-end md:justify-center md:pb-5 cursor-pointer"
          >
            <span className="font-display rounded-full border border-purple-200/70 bg-black/70 px-4 py-1 text-sm font-bold uppercase tracking-wider text-purple-100 opacity-0 transition group-hover:opacity-100">
              Войти →
            </span>
          </button>

          {/* Bottom-docked crisp portal choice cards with miniature preview thumbnails */}
          <div className="animate-fade-slow mx-auto grid w-full max-w-4xl grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-8">
            <button
              onMouseEnter={() => setHovered('home')}
              onMouseLeave={() => setHovered(null)}
              onClick={() => playEnding('home')}
              className={`group flex items-center gap-3.5 overflow-hidden rounded-xl border-2 bg-[#161009]/82 p-2.5 text-left backdrop-blur-md transition duration-200 cursor-pointer ${
                hovered === 'home'
                  ? 'border-amber-200 shadow-[0_0_32px_rgba(251,191,36,0.5)] -translate-y-0.5'
                  : 'border-amber-400/60 hover:border-amber-200'
              }`}
            >
              <img
                src={endingHomePortalImg}
                alt="Золотой портал"
                className="h-16 w-24 shrink-0 rounded-lg border border-amber-300/50 object-cover transition duration-300 group-hover:scale-105"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-display text-xl font-bold text-[#fff3d1]">
                  <Home className="h-4 w-4 shrink-0 text-amber-300" />
                  <span>В своё время</span>
                </div>
                <div className="text-xs text-amber-100/80">Шагнуть в золотой портал и вернуться домой</div>
              </div>
            </button>

            <button
              onMouseEnter={() => setHovered('stay')}
              onMouseLeave={() => setHovered(null)}
              onClick={() => playEnding('stay')}
              className={`group flex items-center gap-3.5 overflow-hidden rounded-xl border-2 bg-[#130a1e]/82 p-2.5 text-left backdrop-blur-md transition duration-200 cursor-pointer ${
                hovered === 'stay'
                  ? 'border-fuchsia-200 shadow-[0_0_32px_rgba(192,132,252,0.55)] -translate-y-0.5'
                  : 'border-purple-400/60 hover:border-fuchsia-200'
              }`}
            >
              <img
                src={endingStayPortalImg}
                alt="Магический портал"
                className="h-16 w-24 shrink-0 rounded-lg border border-purple-300/50 object-cover transition duration-300 group-hover:scale-105"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-display text-xl font-bold text-[#f5e8ff]">
                  <Crown className="h-4 w-4 shrink-0 text-purple-300" />
                  <span>В Цитадель Магии</span>
                </div>
                <div className="text-xs text-purple-100/80">Войти в магический мир и стать владыкой башни</div>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* === STAGE 3: SHOT 1 — HERO STEPS INTO THE PORTAL === */}
      {stage === 'portal' && choice && (
        <div className="fixed inset-0 z-20 flex flex-col justify-end px-6 pb-[9vh]">
          <div className="animate-fade-slow mx-auto flex w-full max-w-4xl items-end justify-between gap-4">
            <p className="font-lore text-xl italic text-[#fff6e5] drop-shadow-[0_2px_12px_rgba(0,0,0,0.98)] sm:text-2xl">
              {choice === 'home'
                ? 'Вы шагаете в сияющий золотой поток времени, оставляя руины Разлома позади…'
                : 'С Книгой Возвращения и короной рун вы вступаете во врата магического мира…'}
            </p>
            <button
              onClick={() => triggerArrival(choice)}
              className="bronze-btn flex shrink-0 items-center gap-1 rounded-md px-3.5 py-2 text-xs font-bold uppercase"
            >
              Далее <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* === STAGE 4 & 5: SHOT 2 — ARRIVAL PANORAMA & NON-BLOCKING EPILOGUE === */}
      {(stage === 'arrive' || stage === 'epilogue') && choice && (
        <div className="fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-8">
          {/* Top title + hide/show overlay toggle */}
          <div className={`flex items-start justify-between gap-4 ${stage === 'arrive' ? 'pt-[4vh]' : ''}`}>
            {!hideOverlay ? (
              <div className="animate-fade-slow">
                <div
                  className={`text-[11px] font-bold uppercase tracking-[0.3em] drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] ${
                    choice === 'home' ? 'text-amber-300' : 'text-purple-300'
                  }`}
                >
                  {choice === 'home' ? 'Концовка I · Своё время' : 'Концовка II · Хранитель Разлома'}
                </div>
                <h2 className="font-display mt-0.5 text-4xl font-bold text-[#fff6e2] drop-shadow-[0_4px_20px_rgba(0,0,0,0.95)] sm:text-5xl">
                  {choice === 'home' ? 'ДОРОГА ДОМОЙ' : 'ЦИТАДЕЛЬ МАГИИ'}
                </h2>
              </div>
            ) : (
              <div />
            )}

            {stage === 'epilogue' && (
              <button
                onClick={() => setHideOverlay((v) => !v)}
                className="bronze-btn flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold uppercase opacity-85 hover:opacity-100"
              >
                {hideOverlay ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                {hideOverlay ? 'Итоги' : 'Скрыть'}
              </button>
            )}
          </div>

          {stage === 'arrive' ? (
            <div className="animate-fade-slow mx-auto flex w-full max-w-4xl items-end justify-between gap-4 pb-[5vh]">
              <p className="font-lore text-xl italic text-[#fff6e5] drop-shadow-[0_2px_12px_rgba(0,0,0,0.98)] sm:text-2xl">
                {choice === 'home'
                  ? 'Рассвет родного города встречает вас тишиной. Лишь тёплый амулет в ладони хранит память о семи мирах.'
                  : 'Перед вами возвышается ваша тёмная Цитадель Магии. Семь миров обрели вечного Архимага-Хранителя.'}
              </p>
              <button
                onClick={() => {
                  clearTimers();
                  setStage('epilogue');
                }}
                className="bronze-btn flex shrink-0 items-center gap-1 rounded-md px-3.5 py-2 text-xs font-bold uppercase"
              >
                Итоги <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : !hideOverlay ? (
            <div className="animate-fade-slow mx-auto w-full max-w-5xl rounded-xl border border-[#c79a52]/50 bg-[#0e0a0d]/82 px-5 py-4 shadow-[0_12px_36px_rgba(0,0,0,0.85)] backdrop-blur-md">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                {/* Compact stats */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {[
                    ['Враги', st.totalKills],
                    ['Боссы', st.bossesKilled],
                    ['Загадки', st.puzzlesSolved],
                    ['Тайники', st.secretsFound],
                    ['Пленники', st.prisonersFreed],
                    ['Время', `${mins}:${String(secs).padStart(2, '0')}`],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="rounded border border-[#c79a52]/30 bg-black/45 px-2.5 py-1 text-center">
                      <div className="text-[9px] uppercase text-stone-400">{k}</div>
                      <div className="font-display text-base font-bold leading-tight text-[#f0c878] tabular-nums">{v}</div>
                    </div>
                  ))}
                  <div className="rounded border border-white/15 bg-black/45 px-2.5 py-1 text-center">
                    <div className="text-[9px] uppercase text-stone-400">Сложность</div>
                    <div className="font-display text-base font-bold leading-tight" style={{ color: DIFFICULTY_CONFIG[hud.difficulty].accent }}>
                      {DIFFICULTY_CONFIG[hud.difficulty].name}
                    </div>
                  </div>
                </div>

                {/* Archmage unlock badge */}
                {hud.archmageUnlocked && (
                  <div className="flex items-center gap-2 rounded-lg border border-purple-400/65 bg-purple-950/65 px-3 py-1.5 text-left">
                    <Crown className="h-4 w-4 shrink-0 text-amber-300" />
                    <div className="text-[11px] leading-tight">
                      <div className="font-bold text-purple-100">
                        {hud.newlyUnlockedArchmage ? 'Открыт режим «Архимаг»!' : 'Режим «Архимаг» доступен'}
                      </div>
                      <div className="text-[10px] text-purple-200/80">Всё оружие макс. · ×2 монстров</div>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#c79a52]/25 pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => playEnding(choice)}
                    className="bronze-btn flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-bold uppercase"
                  >
                    <Play className="h-3.5 w-3.5" /> Повторить
                  </button>
                  <button
                    onClick={() => playEnding(choice === 'home' ? 'stay' : 'home')}
                    className="bronze-btn rounded-md px-3.5 py-2 text-xs font-bold uppercase"
                  >
                    Другая концовка
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {hud.archmageUnlocked && (
                    <button
                      onClick={() => onNewGame('archmage')}
                      className="bronze-btn flex items-center gap-1.5 rounded-md !border-purple-300 !bg-gradient-to-b !from-purple-700 !to-purple-950 px-4 py-2 text-xs font-bold uppercase text-purple-50 shadow-[0_0_18px_rgba(168,85,247,0.45)]"
                    >
                      <Crown className="h-3.5 w-3.5 text-amber-300" /> Играть: Архимаг
                    </button>
                  )}
                  <button
                    onClick={() => onNewGame()}
                    className="bronze-btn bronze-btn-primary flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-bold uppercase"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Новая игра
                  </button>
                  <button onClick={onMenu} className="bronze-btn rounded-md px-3.5 py-2 text-xs font-bold uppercase">
                    В меню
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};
