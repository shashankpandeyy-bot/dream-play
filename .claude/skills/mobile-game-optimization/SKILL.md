---
name: mobile-game-optimization
description: Keep Dream Play fast and cool on phones – frame budget, draw calls, DPR, memory, battery, quality tiers. Use before merging anything that renders, and whenever the game stutters, heats a phone, or the FPS chip drops.
---

# Mobile game optimisation (Dream Play)

## Budgets

| | low | medium | high |
|---|---|---|---|
| max DPR | 1.0 | 1.25 | 1.6 |
| draw calls per frame | ≤ 80 | ≤ 120 | ≤ 160 |
| triangles | ≤ 150 k | ≤ 300 k | ≤ 600 k |
| post-processing | none | none | bloom |

Foundation build 0.1 measured 53 draw calls per frame on `high`, including bloom.

## Rules

- **Per-frame values live in `src/game/core/runtime.ts`**, written in `useFrame`, read by the HUD's own rAF loop. Never `setState` or a Zustand `set` per frame.
- **No allocation in `useFrame`.** Hoist scratch vectors, colours and matrices to module or ref scope.
- **Share geometry and materials** (`sharedAssets.ts`); repeated scenery is one `InstancedMesh`.
- **The environment is a treadmill.** One 48 m period, repeated; never stream unique geometry for distance.
- **Pause means stop.** `frameloop='never'` when paused or the tab is hidden.
- **Tier changes are automatic.** drei `PerformanceMonitor` steps the tier; start phones on `low` or `medium` (`initialTier`).
- **Textures:** ≤ 1024 px, power of two, canvas-generated where possible; dispose on world change.
- **No real-time shadows on phones.** Fake contact shadows with a blob texture.

## How to measure

The dev build exposes `window.__dreamplay` (`gl`, `scene`, `runtime`, `store`). In the browser pane:

```js
const gl = __dreamplay.gl; gl.info.autoReset = false; gl.info.reset();
const f0 = gl.info.render.frame; await new Promise(r => setTimeout(r, 1000));
({ callsPerFrame: gl.info.render.calls / (gl.info.render.frame - f0), tris: gl.info.render.triangles });
```

Reset `autoReset` to `true` afterwards. A hidden browser pane throttles frames, so trust draw calls and memory there, not FPS.
