# Dream Play

Mira is trapped in a dream inside a dream. Fly through her dreams, shatter the glass, bend impossible streets back into shape and wake her up.

A mobile-first 3D game built with React, TypeScript, three.js and React Three Fiber.

**Status: foundation build 0.1.** The scene, camera, city environment, quality tiers, saves, menu, HUD, pause and error handling work. Gameplay systems come next, in the order set out in [`docs/06-backlog.md`](docs/06-backlog.md).

## Run it

```bash
npm install
npm run dev
```

Open the printed local address. Click **Enter the dream**; press Esc or P (or the pause button) to pause.

## Check it

```bash
npm run typecheck
npm test
npm run lint
npm run build
```

`npm run test:e2e` runs the Playwright smoke test (run `npx playwright install chromium` once first).

## Docs

| | |
|---|---|
| [01 Architecture assessment](docs/01-architecture-assessment.md) | What the hackathon build did well and why it was rebuilt |
| [02 Game design](docs/02-game-design.md) | Story, loop, worlds, modes, adaptive AI |
| [03 Technical plan](docs/03-technical-plan.md) | Systems, physics, deployment, risks |
| [04 Art direction](docs/04-art-direction.md) | Look, colour language, materials |
| [05 Level 1 spec](docs/05-level-01-spec.md) | The first polished 60–90 s level |
| [06 Backlog](docs/06-backlog.md) | Prioritised work list |

Working with Claude Code in this folder: see [`CLAUDE.md`](CLAUDE.md) and the skills in `.claude/skills`.

## Stack

React 19 · TypeScript · three r187 · @react-three/fiber 9 · drei 10 · @react-three/rapier · @react-three/postprocessing · Zustand · Vite · Vitest · Playwright · oxlint · Prettier
