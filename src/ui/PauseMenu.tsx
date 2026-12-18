import { useGameStore } from '../store/gameStore';

export function PauseMenu() {
  const setScreen = useGameStore((s) => s.setScreen);
  return (
    <div className="overlay dim" role="dialog" aria-modal="true" aria-label="Paused">
      <div className="sheet">
        <h2>Paused</h2>
        <p className="muted">The dream waits for you.</p>
        <div className="stack">
          <button className="btn green" onClick={() => setScreen('playing')} autoFocus>
            Resume
          </button>
          <button className="btn dark" onClick={() => setScreen('menu')}>
            Main menu
          </button>
        </div>
      </div>
    </div>
  );
}
