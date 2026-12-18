---
name: premium-3d-art-direction
description: Keep Dream Play's look consistent and premium – world palettes, lighting, materials, glass, bloom, UI type and colour. Use when adding a world, a prop, a character, a screen, or when something "looks cheap", washed out or too dark.
---

# Premium 3D art direction (Dream Play)

Read `docs/04-art-direction.md` first. This skill is the short checklist.

## Look

- **Dream city at dusk, then stranger layers.** City → Hotel → Snow fortress → Limbo, each with its palette in `src/data/worlds.ts`. A new world gets a full `WorldPalette` entry; never hard-code colours in components.
- **Gameplay colour language is fixed across worlds:** crystals are cyan and emissive, glass is cool and pale with bright edges, hazards are warm (orange/red), interactive illusion parts get the gold accent. Backgrounds never use these hues at full saturation.
- **Silhouette first.** Buildings and props must read in a flat-colour screenshot. Detail comes from window textures and light, not polygons.

## Lighting and materials

- Palette light values are in old three.js units; `LevelScene` multiplies them by `LIGHT_UNITS`. Tune the palette, not the multiplier.
- Reflections come from drei `<Environment frames={1}>` with Lightformers. No network HDR files.
- Glass: `MeshPhysicalMaterial`, clearcoat, `transmission: 0` (transmission costs a full extra render pass on phones), `depthWrite: false`.
- Emissive values above 1 are for things meant to bloom (crystals, lamps). Bloom only runs on the `high` tier, so the scene must look finished without it.
- All materials and geometries come from `src/components/sharedAssets.ts`.

## UI

- Fonts: Baloo 2 for display, Nunito for body. Tokens live in `src/styles/global.css` (`--gold`, `--pink`, `--cyan`, `--night`…).
- Buttons are big, rounded and tactile (bottom shadow), at least 48 px tall.
- Text on top of the 3D view sits on a dim layer or has a text shadow; check contrast on the brightest world (Snow).

## Done means

Screenshots of the change at desktop and the `mobile` preset, on the `low` and `high` tiers, each compared with the previous build.
