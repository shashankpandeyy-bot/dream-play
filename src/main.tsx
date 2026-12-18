import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import App from './app/App';
import { saves } from './game/profile';
import { useGameStore } from './store/gameStore';

type Hot = { snapshot(fn: () => unknown): void; ready(fn: (data: unknown) => void): void; data?: unknown };
const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;

function start(data: unknown) {
  // When the page is republished while open, carry the player's progress across the reload.
  const restored = (data as { profile?: unknown } | undefined)?.profile;
  if (restored && !saves.persistent) {
    saves.replace(restored);
    useGameStore.setState({ profile: structuredClone(saves.data) });
  }
  hot?.snapshot(() => ({ profile: saves.data }));
  const root = document.getElementById('root');
  if (!root) throw new Error('Missing #root element');
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});
