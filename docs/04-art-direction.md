# 04 · Art direction

> **Superseded (Dec 18 2026):** this doc describes the earlier runner direction. The game is now an isometric puzzle and illusion game; see `02-game-design.md` and `CLAUDE.md`.

## One line

**A warm, glowing dream that turns strange** – soft dusk light, crisp glass, cyan crystals, and architecture that misbehaves.

## Pillars

1. **Readable at speed.** Gameplay objects pop; scenery recedes into fog.
2. **Stylised, not realistic.** Flat-shaded buildings with lit windows, smooth gradients, no photographic textures.
3. **Light is the material.** Emissive crystals, lamp glows, rim light on glass; bloom is a bonus on capable devices.
4. **Each world has one emotional colour.** City = dusk violet and peach; Hotel = deep teal and brass; Snow = ice blue and white; Limbo = sea grey and gold.

## Colour language (all worlds)

| Meaning | Colour | Treatment |
|---|---|---|
| Collect (crystals) | Cyan `#4fe3ff` range | Emissive, glow sprite, spins |
| Breakable glass | Pale cool tint, bright edges | Physical material, clearcoat, frame bars, diagonal glint |
| Danger | Warm orange/red | Pulses before it moves |
| Interactive illusion part | Gold accent (`palette.accent`) | Rim light only on the active piece |
| UI primary | Gold `--gold` | Big rounded buttons with a bottom shadow |

Palettes live in `src/data/worlds.ts`. Light values there use pre-r155 units and are multiplied by `LIGHT_UNITS` (2.4) in `LevelScene`.

## Scene recipe

- Sky: gradient dome shader following the camera.
- Fog: matches the sky horizon; near 30–40 m, far 140–180 m.
- Buildings: one instanced box mesh with a canvas window texture and per-instance tints; three inverted buildings overhead to sell "the city folds".
- Road: canvas texture with a dashed centre line; walkways in the accent colour.
- Lamps every 24 m with glow sprites.
- Reflections: drei `Environment` rendered once from Lightformers.

## Materials

- Glass: `MeshPhysicalMaterial`, opacity 0.26, clearcoat 1, env intensity 1.6, **no transmission**, no depth write.
- Crystals: standard material, emissive intensity 1.4.
- Everything shared via `sharedAssets.ts`; one material set per world, cached.

## Characters and UI

- Mira and the bosses appear as illustrated cut-in cards (2D) in the first release; 3D characters come later if performance allows.
- Fonts: Baloo 2 (display, logo, numbers) and Nunito (body).
- HUD: top bar only (pause, level name, progress, marbles); nothing in the lower half where thumbs are.
- Motion: menus ease in 200–300 ms; `prefers-reduced-motion` turns off parallax and camera roll.

## Reference images to gather (not in repo yet)

Smash Hit corridor compositions, Monument Valley palette sheets, Inception Paris fold stills, night-city window patterns. Store in `docs/references/` with source links; only our own or licensed images go into `public/`.
