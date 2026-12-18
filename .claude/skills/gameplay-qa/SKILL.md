---
name: gameplay-qa
description: Verify a Dream Play change actually works – type-check, tests, lint, build, then play it in the browser pane on desktop and phone sizes and read the console. Use before saying any gameplay, UI or rendering change is done.
---

# Gameplay QA (Dream Play)

Run every step; report what failed with its output.

## 1. Static checks

```bash
npm run typecheck && npm test && npm run lint && npm run build
```

## 2. Play it

- Start the preview with `preview_start` name `dream-play-dev` (Vite on 127.0.0.1:5173).
- Desktop: menu loads, "Enter the dream" starts the run, progress bar moves, pause button and Escape/P pause, Resume continues, Main menu returns.
- `resize_window` preset `mobile` (375×812), reload, repeat. Then a landscape check (812×375).
- `read_console_messages` with `onlyErrors: true` after each pass: must be empty.
- Pause check: `runtime.distance` must not change while paused (read it twice through `window.__dreamplay`).
- Measure draw calls (see the mobile-game-optimization skill) when the change renders anything new.
- Reset the viewport to `desktop` when finished.

## 3. Edge cases

- Storage blocked: in the console, `Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('x', 'SecurityError') } })` before the app loads (use a page that injects it) – the game must still start and say progress will not be saved.
- WebGL context lost: the error card appears instead of a blank screen.
- Tab hidden mid-run: the game pauses itself.

## 4. Proof

Share screenshots (desktop and mobile) and the numbers you measured. Say plainly which steps you could not run.
