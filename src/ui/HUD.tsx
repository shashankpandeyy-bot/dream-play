import { useEffect, useRef } from 'react';
import { runtime } from '../game/core/runtime';
import { useGameStore } from '../store/gameStore';

/**
 * In-run HUD. Live values (progress, FPS) are written straight to the DOM from a
 * requestAnimationFrame loop that reads `runtime`, so React never re-renders per frame.
 */
export function HUD({ levelName }: { levelName: string }) {
  const bar = useRef<HTMLDivElement>(null);
  const fps = useRef<HTMLSpanElement>(null);
  const quality = useGameStore((s) => s.quality);
  const setScreen = useGameStore((s) => s.setScreen);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (bar.current) bar.current.style.transform = `scaleX(${runtime.progress.toFixed(4)})`;
      if (fps.current) fps.current.textContent = String(Math.round(runtime.fps));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="hud">
      <div className="hud-top">
        <button className="icon-btn" aria-label="Pause" onClick={() => setScreen('paused')}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="5" y="4" width="5" height="16" rx="1.5" />
            <rect x="14" y="4" width="5" height="16" rx="1.5" />
          </svg>
        </button>
        <div className="hud-level">
          <b>{levelName}</b>
          <div className="hud-progress" aria-hidden="true">
            <div ref={bar} className="hud-progress-fill" data-testid="progress" />
          </div>
        </div>
        <div className="hud-chip" title="Render quality picked by the performance monitor">
          {quality} · <span ref={fps}>60</span> fps
        </div>
      </div>
    </div>
  );
}
