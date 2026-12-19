import { useEffect } from 'react';
import { Stage } from '../scene/Stage';
import { ErrorBoundary, GlobalErrorListener } from '../ui/ErrorOverlay';
import { DuelSetup, Lobby, MapScreen, Wardrobe } from '../ui/Lobby';
import { PlayHUD, Results } from '../ui/Play';
import { Announcer } from '../ui/Announcer';
import { useGameStore } from '../store/gameStore';
import { worldOf } from '../puzzle/levels';
import { setMusic, setSound, unlockAudio } from '../game/audio';

/** Screen routing and app-wide behaviour (auto-pause, keyboard, audio). The 3D stage stays mounted. */
export function GameShell() {
  const screen = useGameStore((s) => s.screen);
  const play = useGameStore((s) => s.play);

  useEffect(() => {
    const { settings } = useGameStore.getState().profile;
    setSound(settings.sound);
    setMusic(false);
    const firstTap = () => {
      unlockAudio();
      setMusic(useGameStore.getState().profile.settings.music);
      window.removeEventListener('pointerdown', firstTap);
    };
    window.addEventListener('pointerdown', firstTap);
    const onHide = () => {
      const s = useGameStore.getState();
      if (document.hidden && s.screen === 'play') s.setPaused(true);
    };
    const onKey = (e: KeyboardEvent) => {
      const s = useGameStore.getState();
      if (s.screen !== 'play') return;
      if (e.key === 'Escape') s.setPaused(!s.paused);
      else if (e.key === 'p') {
        // Pause only: toggling here would also close Settings stacked over Pause.
        if (!s.paused) s.setPaused(true);
      } else if (!s.paused && (e.key === 'z' || e.key === 'u')) s.undo();
      else if (!s.paused && e.key === 'h') s.askHint();
      else if (!s.paused && e.key === 'r') s.restart();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', firstTap);
    };
  }, []);

  const onBoard = (screen === 'play' || screen === 'result') && play;
  const sky = onBoard ? worldOf(play.level.world).sky : ['#1b5866', '#0b2230'];

  return (
    <ErrorBoundary>
      <div
        className={`sky sky-${onBoard ? 'board' : screen}`}
        style={{ background: `radial-gradient(120% 90% at 50% 30%, ${sky[0]}, ${sky[1]})` }}
      >
        {/* Lobby only: a warm spotlight behind the hero island and a soft halo behind the logo. */}
        <div className="sky-spot" />
        <div className="sky-halo" />
      </div>
      <Stage />
      {screen === 'lobby' && <Lobby />}
      {screen === 'map' && <MapScreen />}
      {screen === 'duelSetup' && <DuelSetup />}
      {screen === 'wardrobe' && <Wardrobe />}
      {screen === 'play' && <PlayHUD />}
      {screen === 'result' && <Results />}
      {/* Persistent live region: duel turns and the result summary. Never unmounts. */}
      <Announcer />
      <GlobalErrorListener />
    </ErrorBoundary>
  );
}
