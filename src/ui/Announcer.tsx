import { useEffect, useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { duelSpeech, resultSummary } from './format';

/*
 * One persistent, visually hidden live region for the whole app. It never unmounts, so screen
 * readers hear every change: duel turn changes and the result summary.
 * Coach lines are announced by the coach dock, which is itself a persistent live region for the
 * whole play screen. Repeating them here would read every line twice.
 * Wording here deliberately differs from the visible banner ("Your move" rather than "Your turn")
 * so text locators in tests still find exactly one element.
 */

type Store = ReturnType<typeof useGameStore.getState>;

/** The store mutates the duel run in place, so compare a small key instead of object identity. */
function duelKey(s: Store) {
  const d = s.screen === 'play' ? s.play?.duel : undefined;
  return d ? `${d.state.turn}|${d.thinking}|${d.state.winner}` : '';
}

export function Announcer() {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let t = 0;
    let lastDuel = duelKey(useGameStore.getState());
    const unsub = useGameStore.subscribe((s, prev) => {
      let next: string | null = null;
      if (s.screen === 'result' && s.result && s.result !== prev.result) next = resultSummary(s.result);
      const key = duelKey(s);
      if (key && key !== lastDuel && s.play) next = duelSpeech(s.play);
      lastDuel = key;
      if (!next) return;
      // Clear first so the same sentence twice in a row is still announced.
      setMsg('');
      window.clearTimeout(t);
      t = window.setTimeout(() => setMsg(next), 60);
    });
    return () => {
      unsub();
      window.clearTimeout(t);
    };
  }, []);
  return (
    <div className="sr-only" aria-live="polite" aria-atomic="true" data-keep-live>
      {msg}
    </div>
  );
}
