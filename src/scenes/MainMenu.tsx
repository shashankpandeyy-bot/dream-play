import { saves } from '../game/systems/SaveManager';
import { useGameStore } from '../store/gameStore';

export function MainMenu() {
  const setScreen = useGameStore((s) => s.setScreen);
  return (
    <div className="overlay menu">
      <div className="menu-hero">
        <h1 className="logo">
          Dream<b>Play</b>
        </h1>
        <p className="tagline">Mira is trapped in a dream inside a dream. Shatter the glass, wake her up.</p>
      </div>
      <div className="menu-actions">
        <button className="btn big" onClick={() => setScreen('playing')}>
          Enter the dream
        </button>
        <p className="foot">
          Foundation build 0.1 · scene, camera and performance systems
          {saves.persistent ? '' : ' · progress is not saved in this browser'}
        </p>
      </div>
    </div>
  );
}
