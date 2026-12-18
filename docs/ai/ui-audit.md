# Dream Play – UI, UX and accessibility audit (before the v2 redesign)

Auditor: independent read-only review, 18 Dec 2026.
Sources: `src/ui/Lobby.tsx`, `src/ui/Play.tsx`, `src/styles/global.css`, `src/app/GameShell.tsx`, plus `src/scene/{Stage,Board,assets}.tsx|ts`, `src/store/gameStore.ts`, `src/game/profile.ts`, `index.html`, and the 14 `docs/ai/screens/before-*.png` captures.
Standards: WCAG 2.1 AA, the project rules (touch targets of at least 48 px, `prefers-reduced-motion`), and `art-direction-v2.md`.
Contrast maths: `/private/tmp/claude-501/s/021104092629/scratchpad/agentC/contrast.mjs` and `fixes.mjs`. They use the WCAG relative-luminance formula, and translucent layers are composited onto the backdrop they sit on.

Limits:
- I did not run the app or test with a real screen reader.
- Duel setup, Wardrobe, How to play, Settings and Pause have no screenshots, so I reviewed them from code only.
- The phone captures are 1170×1992 at 3x, which is **390×664 CSS px**, not 844. That makes them a useful short-phone worst case.

## Summary

The build has a coherent dark-glass language, a confident PLAY button and decent basics:
- `aria-label` on the icon buttons;
- `aria-pressed` on the mode cards;
- native checkboxes behind the toggles;
- `role="alert"` on errors;
- auto-pause when the tab is hidden;
- ink on gold that passes at 7.5–13.6:1.

The problems a redesign must still get right are structural, not cosmetic:

1. **Focus is invisible.** Every chamfered control uses `clip-path`, which clips the global focus outline and every `box-shadow`.
2. **The modals don't manage focus.** HowTo, Settings, Pause and Results have no initial focus, no trap, no inert background and no focus restore. Esc is inconsistent.
3. **The worlds' own colours swallow the gameplay signals.** The hint ring on Toy Attic measures 1.04:1, the reach dots 1.30–1.56:1, a pink plate on moss 1.14:1 and Echo on the Ruins sky 1.24:1. Text placed straight on the 3D view or on light worlds fails too (logo 1.12:1, Twin Gates arena 1.40:1).
4. **Phone-specific losses:**
   - the coach bubble covers and blocks the board;
   - daily missions are hidden;
   - the results card overflows.
5. **Reduced motion and live announcements are only half wired.**

The v2 brief adds glass, hairlines, shadows, shine sweeps, rays, confetti and particles, which makes items 1, 3 and 5 more likely to get worse, not better.

## Prioritised issues

P1 = must fix before the redesign ships. P2 = should fix. P3 = polish.

### P1

| # | Issue | Where | Evidence | Fix |
|---|---|---|---|---|
| P1-1 | **Focus ring invisible on almost every control** (WCAG 2.4.7) | All screens. `global.css` l.58 `:focus-visible { outline-offset: 3px }`, combined with `clip-path` on `.btn`, `.chip`/`.icon-btn`, `.play-btn`, `.mode-card`, `.node`, `.arena`, `.skin`, `.round-btn`, `.lobby-nav button` and `.claim` | <ul><li>The outline is drawn outside the border box, and `clip-path` clips it away. The code already works around this for `.node.next`, `.arena.on` and `.skin.on` with `outline-offset:-3px`.</li><li>Even where it shows, cyan measures 1.03:1 on the Citadel sky `#9fe0d2` and 1.04:1 next to gold.</li><li>Cyan already means AI/info, Echo and the reach dots.</li></ul> | <ul><li>Draw a two-tone ring inside the clip, for example `outline: 3px solid #fff7e8; outline-offset: -3px; box-shadow: inset 0 0 0 6px #0b1a22`. That is ≥ 11:1 on gold and on the light sky.</li><li>Or put the ring on an unclipped wrapper with `:focus-within`.</li><li>Keep the ring a different colour from the gameplay cyan.</li></ul> |
| P1-2 | **Modals don't manage focus or Esc** (2.4.3, 2.1.1) | <ul><li>`HowTo` (Lobby.tsx 270–306)</li><li>`SettingsPanel` (Play.tsx 207–256)</li><li>`PauseMenu` (258–307)</li><li>`Results` (309–444)</li><li>`GameShell.tsx` 29–36</li></ul> | <ul><li>No initial focus, no focus trap and no `inert` background, so Tab walks into the lobby behind How to play.</li><li>Esc is handled only on the play screen, so HowTo and the lobby's Settings ignore it.</li><li>In Pause → Settings, Esc calls `setPaused(false)`: both layers close and the level resumes.</li><li>Unmounting drops focus to `<body>`.</li><li>Results is not a dialog, and focus stays behind it.</li></ul> | <ul><li>Build one `<Modal>`:<ul><li>focus the first action (Let’s dream / Done / Resume / Next dream);</li><li>trap Tab inside;</li><li>set `inert` on the siblings;</li><li>Esc pops only the top layer (Settings → Pause → resume);</li><li>restore focus to the opener.</li></ul></li><li>Results gets `role="dialog"` and `aria-labelledby` pointing at the h1, with focus on the primary button.</li><li>Keep the dialog names "How to play" and "Paused".</li></ul> |
| P1-3 | **Text on the 3D view or on light worlds fails contrast** (1.4.3) | <ul><li>Lobby logo and tagline (desktop)</li><li>Duel setup `.arena` Twin Gates (Citadel colours)</li><li>`.hud-title` on Toy Attic</li><li>Inactive `.fighter` in a Citadel duel</li><li>Map Toy Attic card</li></ul> | <ul><li>Logo cream over the cream tower: **1.12:1**. Tagline `--mute` over the tower: **1.44:1**.</li><li>`.arena.on` cream on `#9fe0d2`: **1.40:1**, falling to 1.13:1 at the `#f4e9cf` end. An unselected arena at opacity .7: **1.84:1**.</li><li>HUD subtitle (cream @ .85, 13/11 px) on `#1f7f86`: **3.67:1**. The title itself: 4.44:1.</li><li>Inactive fighter (opacity .65) over `#9fe0d2`: name **4.15:1**, "4 to door" **3.03:1**.</li><li>Map card body (14 px) on `#1f7f86`: 4.44:1.</li></ul> | <ul><li>The logo sits above the island: reserve its band in the Stage `pad`.</li><li>Every piece of text over the 3D view sits on a glass chip or a scrim; cream on a v2 panel over the Toy Attic sky measures 11.9:1.</li><li>Arena cards: a dark glass card with a world swatch strip, or ink text on light worlds (11.87:1).</li><li>Show the inactive fighter by size or desaturation, not by opacity on the text.</li></ul> |
| P1-4 | **Gameplay signals vanish into the world colours** (1.4.11; colour only, 1.4.1) | <ul><li>`scene/assets.ts`: `dot`, `hintRing`, `plate`, `MECH_COLORS`</li><li>`Board.tsx` `Handle`</li><li>`profile.ts` `ECHO_SKIN`</li><li>`art-direction-v2.md` Toy Attic palette</li></ul> | <ul><li>Hint ring `#ffd84a` on a Toy Attic top `#ffd25a`: **1.04:1**; on a Citadel top: 1.16:1; on Ruins moss: 1.84:1.</li><li>Gold handle on a Toy top: **1.02:1**.</li><li>Reach dots `#2fd3c8`: **1.30–1.56:1** on all three tile tops.</li><li>Pink plate on moss: **1.14:1**, and pink against green is the classic red–green confusion pair.</li><li>Echo cloak `#2a1d4f` on the Ruins sky: **1.24:1**; on the lobby sky: 1.90:1. Echo is near-invisible in before-desktop-duel and lobby.</li><li>`MECH_COLORS` gives handles 2 and 3 cyan and pink, the same colours as the reach dots and plates.</li><li>The v2 brief's own Toy Attic blocks (`#ffd25a`) are the same hue as the gold "tap me" colour (`#ffcf3a`).</li></ul> | <ul><li>Give every signal a luminance edge, not just a hue:<ul><li>a dark rim `#0b2230` measures 11.37:1 on yellow and 13.65:1 on cream;</li><li>the hint becomes a dark+white double ring with a bobbing chevron;</li><li>reach dots are white with a dark ring;</li><li>plates carry a ring glyph;</li><li>Echo gets a cyan rim and glow (`#5cf2ff`, 9.04:1 on the Ruins sky).</li></ul></li><li>Tell mechanisms apart by a glyph as well as a colour.</li><li>Move the Toy Attic tops off gold, or always outline the handles.</li><li>Check every world in grayscale.</li></ul> |
| P1-5 | **The coach blocks the board on phones, and a hint can't be re-read** | <ul><li>`Coach` (Play.tsx 14–37)</li><li>`.coach` (global.css 769–800 and 1192–1196)</li><li>`Stage.tsx` portrait `pad.bottom: 190`</li><li>`gameStore.ts` 596</li></ul> | <ul><li>before-phone-ruins: the bubble covers the door pillar. before-phone-toys: it cuts the gold sphere.</li><li>The bubble is a click-to-dismiss `<div>`, so it eats taps meant for the board.</li><li>It auto-hides after max(3.8 s, 70 ms per character).</li><li>Tapping Hint again to re-read it runs `askHint`, which adds another hint, and 2★ needs `hints <= 1` (profile.ts 141–143).</li></ul> | <ul><li>Reserve the coach band in the Stage `pad`, or dock the coach under the top HUD on portrait.</li><li>`pointer-events: none` on the bubble, except a 48 px close button.</li><li>Pin the active hint as a compact card ("Next: turn the gold wheel") until the next move.</li><li>Tap Lumi's portrait to replay the last line. This is a UI-only change; the store is untouched.</li></ul> |
| P1-6 | **Daily missions are unreachable on phones** | `global.css` 1097–1099 (≤ 760 px) and 1244–1246 (short landscape) | `.lobby-left .missions { display:none }`. before-phone-lobby shows no missions, so the claim buttons can't be reached on the main platform. | <ul><li>Add a Missions entry on phone: a nav tile or a chip with a claimable-count badge that opens a sheet.</li><li>Or use the empty ~100 px band between the island and the cards.</li></ul> |
| P1-7 | **Reduced motion is half done** (2.3.3, project rule) | <ul><li>`global.css` 1287–1292</li><li>No `matchMedia('(prefers-reduced-motion)')` anywhere in `src/`</li></ul> | <ul><li>The CSS sets the duration to 0.01 ms but keeps `infinite` on `.play-btn` breathe and `.round-btn.pulse`. Those animations never end, and they can flicker between their states.</li><li>three.js ignores the preference entirely: handle spin (0.8 rad/s), the hinted handle's spin at 3 rad/s with a scale pulse, Sparkles and the camera fit.</li><li>v2 adds a shine sweep, rays, confetti, particles and a "nope" shake.</li></ul> | <ul><li>Wrap the decorative CSS in `@media (prefers-reduced-motion: no-preference)`, and add `animation-iteration-count: 1 !important` to the fallback.</li><li>Put a `reducedMotion` flag in `runtime.ts` (from `matchMedia` with a change listener, plus a Settings toggle) and read it in `useFrame`:<ul><li>no spin, bob or shake;</li><li>20 or fewer static particles;</li><li>the hint shown as a static outline.</li></ul></li></ul> |
| P1-8 | **Screen-reader announcements don't fire** (4.1.3) | <ul><li>`Coach` `role="status"` (Play.tsx 29)</li><li>`.turn-banner` (179–189)</li><li>`Results`</li></ul> | <ul><li>The live region mounts together with its text and unmounts on a timer, so hints, Lumi's guide lines and Echo's thoughts are mostly not announced.</li><li>"Your turn…" and "Echo is thinking…" have no live region.</li><li>The result title and stars are never announced. The stars are `aria-hidden` SVGs.</li></ul> | <ul><li>Keep one permanent, visually hidden `aria-live="polite"` region in `GameShell`. It receives:<ul><li>coach lines;</li><li>turn changes;</li><li>a result summary, for example "Perfect dream. 3 of 3 stars. 1 move, par 1."</li></ul></li><li>Give the star row a text alternative.</li></ul> |
| P1-9 | **The results card overflows on short phones, and the main action comes last** | `Results`; `.results`, `.result-actions` (global.css 906–1007) | <ul><li>before-phone-results (390×664): the card's bottom is clipped.</li><li>`display:grid; place-items:center; overflow-y:auto` centres an overflowing child, which can put its top out of scroll reach.</li><li>"Next dream" is the third button, and on phone it wraps alone under Lobby and Replay.</li></ul> | <ul><li>`place-items: safe center`, or `margin: auto` on the card.</li><li>On phone, stats go in one compact row, with the action bar sticky at the bottom and padded by the bottom safe area.</li><li>Primary first and full width (Next dream), then Replay and Lobby as secondary.</li></ul> |

### P2

| # | Issue | Where | Evidence | Fix |
|---|---|---|---|---|
| P2-1 | **The board can't be played without a pointer** (2.1.1, Level A) | `Stage.tsx` 174 `aria-hidden`; tiles and handles exist only as 3D meshes | <ul><li>Keyboard and screen-reader users can't walk Mira or turn anything.</li><li>Only the shortcuts z/h/r/p exist.</li></ul> | <ul><li>Add a hidden roving-tabindex list:<ul><li>"Walk to tile, 2 steps";</li><li>"Turn the gold wheel".</li></ul></li><li>Mirror it with a 3D focus marker. Arrows cycle, Enter acts.</li><li>The live region states Mira's distance to the door.</li></ul> |
| P2-2 | **Single-key shortcuts and an instant Restart** (2.1.4) | `GameShell.tsx` 29–36; Restart in the HUD and Pause | <ul><li>z/u/h/r/p fire with no modifier and can't be turned off.</li><li>`r` or one tap on Restart wipes progress without asking.</li></ul> | <ul><li>A "Keyboard shortcuts" toggle in Settings, or shortcuts only while the board has focus.</li><li>Confirm Restart when moves > 0.</li></ul> |
| P2-3 | **The cost of a hint is hidden, and Hint is the loudest button** | `StoryHUD` (Play.tsx 119–131); `.round-btn.hint`; `profile.ts` 142 | <ul><li>3★ needs 0 hints, but nothing says so.</li><li>Hint uses the primary gold-orange (the brief reserves it for the one primary action), and gold also means "tap me" in 3D.</li><li>"Hint · 2" counts the hints used, which is ambiguous.</li></ul> | <ul><li>Hint becomes an AI-cyan glass button that glows only when Lumi offers.</li><li>The first use says "A hint caps this dream at 2★".</li><li>Turn moves vs par into a split pill with star ticks, for example "★★★ ≤ 3 moves".</li></ul> |
| P2-4 | **Duel: the sides are mirrored and turn changes are weak** | `DuelHUD` (Play.tsx 137–192); `.fighter`, `.turns`, `.turn-banner` | <ul><li>The "You" chip sits left, but Mira stands on the right of the board; Echo is the reverse (before-desktop-duel).</li><li>The active turn is shown only by opacity .65 against 1 and a gold edge.</li><li>"Turns 30" doesn't say whether it counts turns left or played.</li><li>The banner text runs long, wrapping to 2 lines on phone.</li></ul> | <ul><li>Put each chip on the same side as its character, or use portrait pointers.</li><li>On a turn change, show a short "YOUR TURN" sweep and an edge tint, and haptic feedback where available.</li><li>Labels: "Turns left", and "Walk ≤ 3 or move 1" as a chip.</li><li>Show locked mechanisms with a lock badge.</li></ul> |
| P2-5 | **Touch targets under 48 px** | `global.css` | <ul><li>`.icon-btn` (Back, Settings, Pause): 46×46.</li><li>`.seg button`: 46. `.seg.small` (Graphics): **40**.</li><li>`.claim`: **40**.</li><li>`.arena-pick`: 40, and **32** on phone, styled as an underlined text link.</li><li>3D tile tops measure about 32–43 CSS px in the 390-wide captures.</li></ul> | <ul><li>48 px minimum everywhere.</li><li>Turn the arena picker into a real button row.</li><li>Snap board taps to the nearest reachable tile within about 24 px.</li><li>Keep the handle hit sphere (r 0.62) at 48 px or more at phone zoom.</li></ul> |
| P2-6 | **Missing names, values and states** (1.1.1, 4.1.2) | Lobby, Map, Wardrobe, Duel setup, Settings | <ul><li>The wallet reads "5" and "140" with no label.</li><li>The avatar reads "3".</li><li>The XP bar's `aria-label` is on a div with no role, so it is ignored.</li><li>The Dream Sense ring reads "46".</li><li>The claim button's name is "30".</li><li>Map nodes don't expose their stars, their lock reason or "next".</li><li>The wardrobe price reads "60" with no unit, and the worn skin is shown only by an outline.</li><li>`.seg`, `.arena` and the Graphics buttons have no `aria-pressed`.</li></ul> | <ul><li>Labelled chips: "5 stars", "140 dream shards", "Level 3".</li><li>The XP bar gets `role="progressbar"` with `aria-valuenow`.</li><li>"Claim 30 shards".</li><li>Nodes: "Sky Steps, 0 of 3 stars, next" and "Two Wheels, locked: clear Sky Steps".</li><li>`aria-pressed` (or a radiogroup) on every segmented choice.</li></ul> |
| P2-7 | **Safe areas and viewport units** | <ul><li>`.modal` (global.css 197–215)</li><li>`Stage.tsx` 160–166</li><li>Phone lobby (1090–1153)</li></ul> | <ul><li>The modal uses fixed 16 px padding with no `env()` insets, and `max-height: 90vh` (the large viewport on iOS).</li><li>The board-fit `pad` ignores the insets. On a notched phone the HUD moves down by `--st` (about 47–59 px) but the board doesn't.</li><li>The phone lobby is stacked from hard-coded bottoms (196 and 112 px), and PLAY's `left: 212px` overlaps the nav, which ends at 214 px.</li></ul> | <ul><li>Insets on every overlay, and `dvh`/`svh`.</li><li>Pad = measured HUD height + insets.</li><li>Build the phone lobby as a CSS grid or flex column, not with absolute offsets.</li><li>Test at 375×667, 390×664, 375×812 and landscape.</li></ul> |
| P2-8 | **Zoom is disabled** (1.4.4) | `index.html` viewport meta `user-scalable=no` | Android Chrome honours it. | Remove it; `.stage` already has `touch-action:none`. Add `touch-action: manipulation` on the UI. |
| P2-9 | **Chamfers break frames and shadows** | Every `clip-path` element | <ul><li>The 1 px border is cut away at each diagonal, so the corners look unfinished in every capture.</li><li>`clip-path` also clips `box-shadow`, so `.play-btn`'s 3 px glow ring never renders.</li><li>The v2 gold hairlines, corner brackets and "soft drop shadow" will hit the same wall.</li></ul> | <ul><li>Draw frames as an inset pseudo-element or SVG with the same polygon. Or stack two clipped layers: the gold layer 1 px larger, with the glass inside it.</li><li>Shadows come from `filter: drop-shadow()` on an unclipped wrapper.</li><li>Tokenise the cut sizes: the CSS uses 6, 8, 10, 12, 14, 18 and 26 px today.</li></ul> |
| P2-10 | **The results motivation loop is thin** | `Results` (Play.tsx 309–444) | <ul><li>The title says "Perfect dream!" before the third star lands; the stars arrive at 450, 830 and 1210 ms (before-desktop-results shows the title with 2 lit stars).</li><li>Below 3★, nothing says how to get the third.</li><li>No world progress, no tick on the mission, the XP bar doesn't fill, and "Dream Sense 57 +5" is never explained.</li><li>A lost duel offers no next step.</li></ul> | <ul><li>Reveal the title after the stars.</li><li>Say why a star was missed ("1 hint used", "2 over par") and give the 3★ target.</li><li>Show the world's star bar ("6/12, next world at …"), an XP bar fill, a mission-complete toast, and Dream Sense in plain words.</li><li>After a lost duel, make Rematch the primary action, plus a tip.</li></ul> |
| P2-11 | **The first-time flow is text first** | `HowTo` auto-opens (Lobby.tsx 177) | <ul><li>5 paragraphs over a busy lobby, and item 5 is marketing about the AI, not an instruction.</li><li>Then the player has to find PLAY.</li><li>Dream Sense and Echo's percentage mean nothing yet.</li></ul> | <ul><li>Show 3 illustrated steps: tap to walk; turn gold things; if it looks joined, it is.</li><li>Keep the "Let’s dream" button and the "How to play" dialog name (e2e depends on them).</li><li>Then spotlight PLAY, and teach on level 1 with a pointer on the first tile.</li><li>Defer Dream Sense and the missions until after the first clear.</li></ul> |
| P2-12 | **The map isn't a map** | `MapScreen`; `.world-card`, `.node` | <ul><li>A list of cards.</li><li>"Next" is marked only by a gold outline.</li><li>Locked nodes give no requirement, and at opacity .45 on the Citadel card they measure 1.07:1.</li><li>The lobby tower and Echo show through between the cards (desktop).</li><li>The light Citadel card mixes with dark nodes.</li></ul> | <ul><li>A path of nodes per world, with a pulsing NEXT node and a play glyph.</li><li>"Clear Sky Steps to open".</li><li>Hide or blur the 3D island on non-lobby screens.</li><li>A total-stars header.</li><li>One panel language.</li></ul> |
| P2-13 | **Small text carries game information** | `global.css` | <ul><li>`.hud-score small` 11 px ("Moves", "Echo’s par").</li><li>`.turns small` 11 px, 10 px on phone.</li><li>`.fighter small` 11–12 px ("4 to door").</li><li>`.hud-title small` 11 px on phone.</li><li>`.mode-card small` 12 px, `.result-stats small` 12 px, `.play-btn small` 12 px on phone.</li></ul> | <ul><li>A 12 px floor, and 13–14 px for gameplay labels.</li><li>Letter-spacing on small caps labels.</li><li>Check at 200 % text zoom.</li></ul> |
| P2-14 | **No screen stack and no back button** | Modal flags spread across `Lobby`, `TopBar`, `PauseMenu` and the store | <ul><li>Esc works only in play.</li><li>Android or browser back leaves the app.</li><li>The opener doesn't get focus back.</li></ul> | <ul><li>A small push/pop stack in the store.</li><li>Back (via the history state) and Esc pop the top layer.</li><li>Only the top layer takes input; the layer below gets its focus back.</li></ul> |
| P2-15 | **Lobby: dead space and jargon** | `Lobby` (both sizes) | <ul><li>Desktop has an empty band about 300 px wide at the bottom centre. Phone has a gap of about 100 px between the island and the Dream Sense card.</li><li>"Lumi offers hints after 39s; Echo plays at 62%" is jargon.</li><li>The rank "Daydreamer" shows twice.</li><li>The three mode cards look identical.</li></ul> | <ul><li>Per v2: hero spotlight, a bigger island, mode-card illustrations and tag chips.</li><li>Plain copy: "Lumi steps in after about 40 s".</li><li>Fill the space only with real information: the next dream card, or missions on phone.</li></ul> |
| P2-16 | **Some v2 tokens fail on light worlds** | `art-direction-v2.md` panel, hairline and alert | <ul><li>`--mute` on a v2 panel (alpha .72): 4.47:1 over Citadel `#f4e9cf`, 4.06:1 over white.</li><li>The gold hairline @ .55: 2.34–2.49:1 on light worlds.</li><li>Cream on pink alert `#ff5c9a`: **2.72:1**.</li></ul> | <ul><li>Panel alpha ≥ .84 (mute then 6.2–6.6:1), or mute `#c2dde3` (4.9–5.4:1 at .72).</li><li>A hairline that is a button's only edge needs ≥ .8 (3.3–3.6:1).</li><li>Ink text on pink (6.12:1).</li></ul> |

### P3

| # | Issue | Where | Evidence | Fix |
|---|---|---|---|---|
| P3-1 | No type or spacing scale | `global.css` | About 17 font sizes (10–76 px) and gaps of 2, 3, 4, 6, 8, 10, 12 and 14. | Type scale 12/14/16/20/28/40/56; spacing 4/8/12/16/24. |
| P3-2 | Disabled controls look broken | `button:disabled { opacity:.45 }` | Undo on the light Citadel HUD and locked nodes look washed out. | Design a disabled state: desaturated, with a lock or why-text, and the label still at 3:1 or better. |
| P3-3 | "Echo’s par" mixes up the rival and the par | `StoryHUD` and `Results` | Echo is introduced as the duel rival. | "Par", with "fewest moves Lumi found" in How to play. |
| P3-4 | HUD strips swallow board taps | `.hud-top` and `.hud-bottom` span the full width with `pointer-events:auto` (via `.screen > *`) | The empty parts block taps on the board. | `pointer-events:none` on the strip, `auto` on its children. |
| P3-5 | Weak non-text edges | Toggle-off track, `--edge` borders, XP and mission bar tracks | 1.82:1, 1.80:1 and 1.54:1. | Raise the toggle track (which carries state) to 3:1 or better. |
| P3-6 | Heading order and landmarks | Lobby (h1, then h3) | No `main` and no h2. | Logical headings, and `main`/`nav` landmarks. |
| P3-7 | Pause has no "How to play" | `PauseMenu` | Players can't re-read the rules mid-level. | Add the entry; keep the existing button names. |
| P3-8 | HUD re-renders on every `play` copy | `PlayHUD` subscribes to the whole `play` | Fine today. Animated counters will re-trigger on unrelated sets. | Narrow selectors (moves, par, turn). Keep the HUD event-driven, and never `setState` from `useFrame`. |
| P3-9 | Currency chips don't respond and have no "+" | `TopBar` wallet | v2 asks for a "+" affordance. | If they become buttons, they need 48 px, a label and a real destination (Wardrobe). No fake store. |

## Screen notes (what looks cheap, and what a premium puzzle game does instead)

- **Lobby, desktop:**
  - The logo and tagline sit on the tower.
  - Echo is a dark smudge.
  - The panels are flat, with broken chamfer borders.
  - About 40 % of the screen is empty sky.
  - The mission claim buttons are grey boxes.
  - Premium version: a framed island on a spotlight, a logo above it, three illustrated mode cards with tags, a glowing PLAY with a shine, and one "Next dream" card showing real progress.
- **Lobby, phone:**
  - Good use of the bottom thumb zone.
  - But the missions are gone, there's a dead band above the Dream Sense card, the Dream Sense copy is technical, and PLAY and the nav touch.
  - Premium version: a compact hero, the missions as a badge, and mode chips in one row.
- **Map, both sizes:**
  - It reads like a settings list.
  - The world cards switch between a light and a dark language.
  - Locked rows are illegible.
  - The lobby scene shows through.
  - Premium version: a winding node path per world, the current node pulsing, locked worlds teasing their unlock rule.
- **Story HUD, all worlds:**
  - The title floats on the 3D view and collides with the tower on Citadel.
  - Two separate score chips.
  - An orange Hint is the loudest thing on screen.
  - On phone the coach covers the lower board.
  - Premium version: a small top glass bar (pause · title · moves/par pill with star ticks), a docked coach card with a portrait, and the board framed in the free space.
- **Toy Attic:**
  - Gold handles, the gold hint ring and the gold pawn props sit on butter-yellow blocks.
  - The interactive and decorative items share one hue.
- **Sunken Ruins:**
  - The reach dots and pink plates disappear on the moss.
  - Low luminance overall; the door pillar sits under the coach on phone.
- **Duel:**
  - Clear header.
  - But the sides are mirrored against the board, Echo is invisible on the dark skies, the banner is long, and nothing marks the moment the turn changes.
- **Results:**
  - A plain card on a muddy grey scrim (the Citadel scene darkened to about 3:1).
  - The title spoils the star reveal.
  - The primary action is last.
  - Overflows on short phones.
  - Premium version: a world-tinted backdrop, a title after the stars, a reason for any missed star, progress bars, one big Next button.
- **Code-only screens:**
  - Duel setup: the Twin Gates arena text is unreadable (1.40:1), and the segmented choices have no pressed state.
  - Wardrobe: unaffordable skins are silently disabled.
  - Settings: the Graphics buttons are 40 px.
  - How to play: text only.

## Contrast results (main pairs)

| Pair | Ratio | Need | Result |
|---|---|---|---|
| Cream `#fff7e8` on `--deep` | 15.34 | 4.5 | Pass |
| Cream on `.panel` over the lobby sky / Citadel sky / white | 10.77 / 7.85 / 7.47 | 4.5 | Pass |
| `--mute` on `.panel` over the lobby sky / Citadel / white | 6.65 / 4.84 / 4.61 | 4.5 | Pass (tight on light worlds) |
| `--cyan` small text on `.panel` (lobby / white) | 7.46 / 5.18 | 4.5 | Pass |
| Ink on gold / `#ffe066` / `#ffb21f` / orange | 12.01 / 13.59 / 9.82 / 7.52 | 4.5 | Pass |
| `.play-btn small` (ink @ .8 on orange) | 5.42 | 4.5 | Pass |
| Ink on cyan (`.seg .on`) | 11.53 | 4.5 | Pass |
| `.hud-score small` over the Citadel sky | 5.79 | 4.5 | Pass |
| Tagline on the lobby sky / over the tower | 4.62 / **1.44** | 4.5 | Pass / **Fail** |
| Logo over the cream tower | **1.12** | 3 | **Fail** |
| HUD title cream on Toy sky / small @ .85 | 4.44 / **3.67** | 3 (large) / 4.5 | Pass / **Fail** |
| World card body, cream on `#1f7f86` | **4.44** | 4.5 | **Fail** (marginal) |
| `.arena.on` cream on `#9fe0d2` / on `#f4e9cf` / unselected | **1.40 / 1.13 / 1.84** | 4.5 | **Fail** |
| Inactive fighter name / small over `#9fe0d2` | **4.15 / 3.03** | 4.5 | **Fail** |
| Focus ring cyan vs the lobby sky / Citadel sky / gold | 5.19 / **1.03** / **1.04** | 3 | Mixed |
| Toggle-off track / `--edge` / bar track | 1.82 / 1.80 / 1.54 | 3 | Fail (non-text) |
| Hint ring on Toy / Citadel / moss | **1.04 / 1.16 / 1.84** | 3 | **Fail** |
| Gold handle on a Toy top | **1.02** | 3 | **Fail** |
| Reach dot on the Citadel / Toy / moss tops | **1.56 / 1.30 / 1.37** | 3 | **Fail** |
| Pink plate on moss | **1.14** | 3 | **Fail** |
| Echo cloak on the Ruins sky / lobby sky | **1.24 / 1.90** | 3 | **Fail** |
| v2 panel (.72): cream / mute over white | 6.57 / **4.06** | 4.5 | Pass / **Fail** |
| v2 cream on pink alert | **2.72** | 4.5 | **Fail** (ink on pink: 6.12) |

## Checklist the redesign must pass

1. **Visible focus.** Tab through every screen at 375×812 and 1280×800, in all three worlds. A two-tone focus ring is visible on every control, isn't clipped by `clip-path`, and measures 3:1 or better against both the control and the backdrop.
2. **Modals.** Every modal (How to play, Settings, Pause, Results):
   - focuses its first action on open;
   - keeps Tab inside;
   - makes the background inert;
   - closes only the top layer on Esc or back;
   - returns focus to the opener.
3. **Contrast script.** Re-run `contrast.mjs` with the new tokens on the lightest backdrop (`#f4e9cf` or white). Text needs 4.5:1 or more (3:1 for large text), and state-carrying UI parts need 3:1 or more.
4. **No text sits straight on the 3D view.** Every label has a panel or a scrim. The logo never overlaps the island.
5. **Gameplay signals stay readable.** Handles, the hint marker, reach dots, plates, the door, Mira and Echo:
   - measure 3:1 or more against the tile tops and the sky in every world;
   - stay distinct in grayscale and under deuteranopia;
   - are told apart by shape or outline, not hue alone.
6. **The coach never covers or blocks the board.** The current hint stays visible until the next move, and replaying it costs nothing.
7. **Every target is at least 48×48 CSS px.** That includes the 3D handle hit areas at phone zoom; taps snap to the nearest reachable tile.
8. **`prefers-reduced-motion` works in CSS and in three.js.** Check it in emulation:
   - no infinite animations;
   - no shake, spin, bob, rays or confetti;
   - 20 or fewer static particles.
9. **Safe areas.** HUD, coach, modals, results and the board fit all honour the `env()` insets; use `dvh`/`svh`. Nothing is clipped at 375×667, 390×664, 375×812 or in landscape.
10. **Phone parity.** The phone shows everything the desktop does: missions can be claimed, and the arena can be picked with a real button.
11. **Screen readers hear the game.** One persistent live region carries coach lines, turn changes and the result summary. The wallet, level, XP, stars, locked state and selected state all have text.
12. **One primary per screen.** The gold-orange primary appears once per screen; gold in 3D means "tap me" and nothing else.
13. **Chamfered panels look finished.** Frames run unbroken around the cuts, and shadows come from `drop-shadow` on an unclipped wrapper.
14. **Tests stay green.** The accessible names the tests use are unchanged:
    - buttons "Let’s dream", "Play…", "Hint", "Undo", "Restart", "Pause", "Resume", "Back to lobby", "Settings";
    - mode buttons containing "Duel vs Echo";
    - texts "Wake Up, Mira" and "Your turn…";
    - dialogs "How to play" and "Paused".
