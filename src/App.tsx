import { useCallback, useEffect, useRef, useState } from 'react';
import { Game } from './game/Game';
import type { HudSnapshot } from './game/types';
import { HUD } from './ui/HUD';
import { MainMenu } from './ui/MainMenu';
import { DeathOverlay, PauseMenu } from './ui/PauseMenu';
import { BookUI } from './ui/BookUI';
import { EndingUI } from './ui/EndingUI';
import { IntroScreen } from './ui/IntroScreen';

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [showIntro, setShowIntro] = useState(() => {
    try { return localStorage.getItem('book_of_return_intro_seen_v1') !== '1'; } catch { return true; }
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const game = new Game(canvas, (snap) => setHud(snap));
    gameRef.current = game;

    // Register PWA service worker when served over http(s)
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    return () => {
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  const bindMinimap = useCallback((el: HTMLCanvasElement | null) => {
    gameRef.current?.setMinimapCanvas(el);
  }, []);

  const g = gameRef.current;

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#0c0a09]"
      onPointerDownCapture={() => { if (g && hud?.mode === 'menu') g.enableAudio(); }}
    >
      <canvas ref={canvasRef} className="block h-full w-full cursor-crosshair outline-none" />

      {hud && g && hud.mode === 'menu' && !showIntro && (
        <MainMenu
          hud={hud}
          onSelectDifficulty={(d) => g.setDifficulty(d)}
          onNewGame={(d) => g.startNewGame(d)}
          onContinue={() => g.continueGame('auto')}
          onSelectLevel={(idx, d) => g.startLevelSelect(idx, d)}
          onWatchIntro={() => setShowIntro(true)}
          onUpdateSettings={(patch) => g.updateSettings(patch)}
          onPlaySoundPreview={() => { g.audio.unlock(); g.audio.play('portal_open', 1.15); }}
        />
      )}

      {hud && g && hud.mode === 'menu' && showIntro && (
        <IntroScreen onFinish={() => setShowIntro(false)} />
      )}

      {hud && g && hud.mode === 'playing' && (
        <HUD
          hud={hud}
          onBindMinimap={bindMinimap}
          onSelectWeapon={(id) => g.selectWeapon(id)}
          onUsePotion={(idx) => g.usePotionSlot(idx)}
          onUseManaFlask={() => g.useManaFlask()}
          onOpenBook={() => g.setMode('book')}
          onPause={() => g.setMode('paused')}
        />
      )}

      {hud && g && hud.mode === 'paused' && (
        <PauseMenu
          hud={hud}
          onResume={() => g.resume()}
          onSave={() => g.manualSave()}
          onExportOffline={() => g.exportOfflineHtml()}
          onLoad={() => g.continueGame('manual')}
          onRestart={() => g.restartLevel()}
          onOpenBook={() => g.setMode('book')}
          onSelectLevel={(idx) => g.startLevelSelect(idx)}
          onUpdateSettings={(patch) => g.updateSettings(patch)}
          onMenu={() => g.returnToMenu()}
        />
      )}

      {hud && g && (hud.mode === 'book' || hud.mode === 'altar') && (
        <BookUI
          hud={hud}
          isAltar={hud.mode === 'altar'}
          onClose={() => g.resume()}
          onCompleteAltar={() => g.completeAltar()}
        />
      )}

      {hud && g && hud.mode === 'dead' && (
        <DeathOverlay hud={hud} onRestart={() => g.restartLevel()} onMenu={() => g.returnToMenu()} />
      )}

      {hud && g && hud.mode === 'ending' && (
        <EndingUI
          hud={hud}
          onChoose={(c) => g.chooseEnding(c)}
          onNewGame={(d) => g.startNewGame(d)}
          onMenu={() => g.returnToMenu()}
          onPlaySfx={(k, gain) => g.audio.play(k, gain)}
        />
      )}
    </div>
  );
}

export default App;
