---
name: crystal-destruction
description: Build or tune glass shattering, crystal pickups, shard particles, impact sound and haptics in Dream Play. Use for anything that breaks, explodes, sparkles or gets collected.
---

# Crystal and glass destruction (Dream Play)

Shattering glass is the core feel of the game. It has to look rich on a desktop and still hold 60 fps on a mid-range phone.

## Model

- **Panes are pre-fractured.** On first use of a pane size, generate a Voronoi fracture (12–24 cells) once and cache the cell geometries by `w×h`. Never fracture at impact time.
- **Shards are pooled.** One `InstancedMesh` for all shard instances in the scene, sized to `QUALITY[tier].shards`. A shattered pane claims instances from the pool; the oldest are recycled when it runs out.
- **Shard motion is simple ballistic math** in one `useFrame` (velocity, gravity `-9.8`, spin, floor bounce once, fade out over 1.2 s). Do not give shards Rapier bodies; Rapier is for the ball and solid obstacles only.
- **Sparkle particles** use a second pooled `Points` or instanced sprite set sized to `QUALITY[tier].particles`, additive blending, the shared glow texture.

## Flow

1. Ball hits pane → `bus.emit('glass:shatter', { id, point, impulse })`.
2. `ShatterSystem` hides the pane, spawns its cached cells at the pane's transform, sets velocities away from the impact point scaled by impulse.
3. Audio and haptics listen on the bus. Haptics only after a user gesture (`navigator.userActivation.hasBeenActive`), and never in a loop.
4. Crystals: on hit or fly-through → `bus.emit('crystal:collect', { id, value })`; burst of 8–16 sparkles, +3 balls.

## Budgets (per tier)

| tier | shard instances | particles | max panes breaking at once |
|---|---|---|---|
| low | 90 | 80 | 3 |
| medium | 180 | 160 | 6 |
| high | 320 | 260 | 10 |

These come from `src/game/systems/PerformanceManager.ts`; change them there, not in the system.

## Checks before done

- No `new` of any three.js object inside `useFrame` (search the diff for `new THREE.` and `new Vector3`).
- Draw calls do not rise with the number of shattered panes (measure with the dev `window.__dreamplay.gl.info`).
- Shattering 10 panes in a second on the `low` tier keeps the frame time under 16.7 ms on desktop with 4× CPU throttle.
