# Dream Play – art direction v2 (shared brief for every agent)

Goal: make Dream Play look like a finished premium mobile game. Picture a polished App Store puzzle game, with a lobby as confident as a top mobile action game.

The current build ("before" screenshots in `docs/ai/screens/before-*.png`) is clean but flat and empty:
- unshaded blocks and no shadows;
- a plain gradient backdrop;
- boxy panels;
- the logo overlapping the lobby tower;
- a lot of dead space.

Keep the gameplay and every rule exactly as they are. Change only how it looks, moves and feels.

## Mood, per world (from the owner's reference images)

| World | Sky / backdrop | Blocks (top / side) | Accent | Atmosphere |
|---|---|---|---|---|
| Cloud Citadel | Warm dawn: mint-teal top `#8fdccc` → peach haze `#f6dcc0` at the horizon | cream `#fbe8cf` / terracotta `#e48b7b` | gold `#ffcf3a`, coral roofs | Soft cloud banks below the island, distant pastel tower silhouettes, drifting light motes |
| Toy Attic | Deep teal room `#1f7f86` → `#0c3f4a`, warm lamp glow from upper left | butter yellow `#ffd25a` / orange `#f08a24` | red, blue letter blocks, chess pieces | Dust motes in a light beam, giant toy silhouettes at the edges |
| Sunken Ruins | Night teal `#123b40` → `#05161a`, a moon glow behind | moss `#7fae7a` / stone `#5b6f6b` | cyan wisps `#5cf2ff`, gold | Fireflies, low mist, hanging vines and grass tufts on block tops |

## 3D look rules (src/scene)

- **Light like a diorama.** Use a warm key light from upper left, a cool fill, and a gentle rim, with ACES tone mapping and sRGB output.
  - Add soft real shadows on the medium and high quality tiers. On the low tier, use a blob shadow.
  - Lighting must not change positions or the camera direction (the illusions depend on the orthographic view along (1,1,1)).
- **Fake ambient occlusion with vertex colour.** Side faces darken toward the bottom and top faces stay brightest. This one change gives the biggest jump in quality.
- **Crisp edges.** Add a subtle lighter bevel or edge line on the top edges of walkable tiles, so paths read clearly.
- **Gameplay colour language:**
  - gold = things you can tap (handles);
  - pink = pressure plates;
  - warm white glow = the door;
  - cyan = Echo and the reach dots.
  - Backgrounds never use these hues at full saturation.
- **Depth and life.**
  - A per-world backdrop inside the canvas: silhouettes far behind the board, plus a soft horizon glow.
  - Floating particles (motes or fireflies), at most about 150 points, using one draw call.
  - Idle bob on characters, a gently pulsing door, slowly orbiting handles.
- **Feedback:**
  - a tap ripple on the tile tapped;
  - footstep dust puffs;
  - a squash and stretch hop when Mira lands;
  - a light burst at the door on a win;
  - a clear "nope" shake when a move is blocked.
- **Budget:** under about 150 draw calls and 60 fps on a mid-range phone. Use shared geometry and materials, instancing for repeats, and no network assets. Everything must look finished without bloom.
- **Respect `prefers-reduced-motion`:** no camera shake, and fewer particles.

## UI look rules (src/ui, src/styles)

- **Structure stays** (Guns of Boom-style lobby): top bar with player badge, XP and currencies; info cards on the left; mode cards on the right; a nav row bottom-left; a huge PLAY button bottom-right; the hero character centre stage.
- **Panel language: "gold-line dream glass"** (reference image 3):
  - deep teal translucent panels (`rgba(6,28,38,.72)` with backdrop blur);
  - a 1 px inner highlight on top;
  - thin gold hairline frames (`#e8c46a` at about 55% opacity) with small corner brackets;
  - cut corners (chamfers) kept from v1;
  - a soft drop shadow.
- **Type:** Barlow Condensed (italic 800–900) for display, numbers and buttons; Nunito for body. Big, confident numbers. Letter-spacing on small labels.
- **Colour:**
  - gold to orange `#ffd84a → #ff8a1f` for the primary action only;
  - cyan `#5ce1ff` for info and AI;
  - pink `#ff5c9a` for alerts;
  - cream text `#fff7e8`.
- **Motion:**
  - screens fade and slide in (about 220 ms, ease-out);
  - cards stagger in;
  - the PLAY button has a periodic shine sweep;
  - press states scale to 0.96;
  - results: stars pop with overshoot, rays rotate behind the title, confetti;
  - all of it off under `prefers-reduced-motion`.
- **Lobby:**
  - the logo sits above the island, never overlapping it;
  - a radial spotlight behind the hero;
  - mode cards carry a small inline-SVG illustration and a tag chip;
  - currency pills have a "+" affordance;
  - the Dream Sense ring glows.
  - Fill the empty space with useful information only. No fake features, no fake numbers.
- **HUD:**
  - compact glass chips;
  - the moves vs par counter as one split pill;
  - round, chunky action buttons with icon and label;
  - the coach bubble as a speech card with Lumi's or Echo's portrait.
- **Accessibility:**
  - touch targets ≥ 48 px;
  - text contrast ≥ 4.5:1 on panels;
  - visible focus rings;
  - text over the 3D view sits on a panel or has a shadow;
  - layout works at 375×812 and 1280×800 with safe areas.

## Don'ts

- Don't copy Monument Valley or Guns of Boom art, logos, characters or names. Everything stays original.
- Don't change puzzle rules, level data, the store's behaviour, or the accessible names that tests use:
  - buttons "Let’s dream", "Play…", "Hint", "Undo", "Restart", "Pause", "Resume", "Back to lobby", "Settings";
  - mode buttons containing "Duel vs Echo";
  - texts "Wake Up, Mira" and "Your turn…".
