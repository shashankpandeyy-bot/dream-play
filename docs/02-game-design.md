# 02 · Game design document

## Pitch

**Wake Mira up.** Fly through her dreams, shatter the glass that traps her, and bend impossible streets back into shape. Each dream hides a deeper one. Every layer is stranger, faster and more personal, and an AI that learns how you play is trying to keep her asleep.

Influences: Smash Hit (shatter flow), Inception (layers, folding cities, the kick), Monument Valley (impossible geometry), Subway Surfers and Candy Crush (short sessions, map, stars, daily reasons to return).

## Core loop (one level, 60–90 s)

1. The camera flies forward on rails.
2. Tap to throw a marble where you tap. Marbles are your life: a pane you hit with your face costs 10.
3. Crystals give +3 marbles. Run out of marbles → the dream collapses.
4. Some stretches contain an illusion beat (see below) that opens the way forward.
5. Reach the door; earn 1–3 stars from marbles left and accuracy.

## Meta loop

- **Dream map:** 20 levels in 4 worlds, star gates (0, 6, 16, 28 stars) before each world.
- **Shards** (soft currency) from runs → **skins** for the marble (Marble, Moonstone, Ember, Prism, Void).
- **Daily chest** with a streak.
- **Endless "deeper dream"** for high scores after level 5.

## Worlds and bosses

| World | Levels | Mood | Boss (hp) | Boss trick |
|---|---|---|---|---|
| City (dusk) | 1–5 | Paris street folding over itself | The Architect (5) | Builds walls you can't break; weak gems appear in sequence |
| Hotel of Hours | 6–10 | Rotating corridor, clocks | The Warden (6) | Locks doors; keys hidden in mirrors |
| Snow fortress | 11–15 | White silence, ice lattices | The Mirror (7) | Reads your aim and hides gems on your weak side |
| Limbo | 16–20 | Shoreline and ruins, unconstructed | The Shade (8) | Pulls you back into earlier layers |

## New mechanics in the rebuild

1. **Perspective bridges** – two halves of a path line up only from one viewpoint; shatter the pane hiding the missing piece while aligned.
2. **Mirror panes** – the way out is only visible in a reflection; break the right mirror.
3. **World bends** – the street rolls up into a wall or ceiling, Inception-style. Throwing still works; the corridor rotates.
4. **Dream layers inside a level** – breaking a gold pane drops you a layer deeper for a short bonus stretch with slowed time ("the kick" returns you).

## Modes

| Mode | Who | Notes |
|---|---|---|
| Story | Single player | The 20-level map |
| Echo rival | Player vs AI | A ghost that plays the same level at about your skill; beat its score |
| Duel | Human vs human (same device, split turns) or vs AI bot | Same seed for both; best score wins |
| Endless | Single | Layers get faster; leaderboard on device |

Online multiplayer is out of scope until after launch (see 06 backlog).

## Difficulty and adaptive AI

- **Chosen difficulty** (Nap / Dream / Nightmare) sets speed ×0.82 / ×1 / ×1.17, starting marbles 45 / 32 / 25 and aim help.
- **Player model** (kept in the save): skill, accuracy, early/late throw tendency, crash rate, aim bias left/right.
- **Director** adjusts within a level: after two crashes in 20 s, speed −6% and one extra crystal row; after a clean streak, +4% and one fewer crystal. Never more than ±12% from the level's design.
- **Boss AI** places weak-spot gems opposite the player's aim bias and reveals one at a time.
- **Echo** targets a score gap that shrinks as the player improves (lerp from 1.5 s ahead to 0.45 s).
- All AI is deterministic for a given seed and player model, so duels are fair and tests are possible.

## Characters

- **Mira** – the dreamer; seen in cut-in cards and at each door.
- **Echo** – the rival; a translucent copy of the player's marble trail.
- **The four bosses** – each with an intro line and a defeat line (from v3).

## Success measures for the first polished slice

- A new player finishes level 1 in under 2 tries.
- 60 fps on a 2021 mid-range phone (low tier) and a 2020 MacBook Air (high tier).
- Players replay level 1 for 3 stars without being asked.
