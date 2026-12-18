import { useEffect } from 'react';
import { GameCanvas } from './GameCanvas';
import { MainMenu } from '../scenes/MainMenu';
import { HUD } from '../ui/HUD';
import { PauseMenu } from '../ui/PauseMenu';
import { ErrorBoundary, GlobalErrorListener } from '../ui/ErrorOverlay';
import { useGameStore } from '../store/gameStore';
import { level01 } from '../data/levels/level01';

/** Screen routing and app-wide behaviour (auto-pause, keyboard). The 3D canvas stays mounted throughout. */
export function GameShell() {
  const screen = useGameStore((s) => s.screen);

  useEffect(() => {
    const onHide = () => {
      if (document.hidden && useGameStore.getState().screen === 'playing') useGameStore.getState().setScreen('paused');
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.key !== 'p') return;
      const { screen: s, setScreen } = useGameStore.getState();
      if (s === 'playing') setScreen('paused');
      else if (s === 'paused') setScreen('playing');
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <ErrorBoundary>
      <GameCanvas />
      {screen === 'menu' && <MainMenu />}
      {screen !== 'menu' && <HUD levelName={level01.name} />}
      {screen === 'paused' && <PauseMenu />}
      <GlobalErrorListener />
    </ErrorBoundary>
  );
}
