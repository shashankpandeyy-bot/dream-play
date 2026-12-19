import { create } from 'zustand';
import { detectHints, initialTier, type QualityTier } from '../game/systems/PerformanceManager';
import { bus } from '../game/core/EventBus';
import {
  bumpMission,
  chatty,
  rateDuel,
  rateSolve,
  saves,
  starsFor,
  xpLevel,
  type LevelResult,
  type Profile,
} from '../game/profile';
import { sfx } from '../game/audio';
import { DUELS } from '../puzzle/levels';
import { PACKS, tierInfo, type Tier } from '../puzzle/tiers';
import { getConfig, isWon, pairKey, turn as turnMech, walk as walkTo, type Blocked } from '../puzzle/rules';
import { describe as sayAction, distance, par, solve, lastSolveStats } from '../puzzle/solver';
import {
  applyDuel,
  duelActions,
  duelDistance,
  echoChoose,
  echoSkillFor,
  initialDuel,
  DUEL_STEPS,
  type DuelAction,
  type DuelState,
} from '../puzzle/duel';
import { initialState, type Action, type GameState, type LevelDef } from '../puzzle/types';

export type Screen = 'lobby' | 'map' | 'play' | 'result' | 'duelSetup' | 'wardrobe';
export type Mode = 'story' | 'echo' | 'local';

export interface Coach {
  id: number;
  who: 'lumi' | 'echo' | 'kai';
  text: string;
}

export interface StoryRun {
  state: GameState;
  history: GameState[];
  moves: number;
  hints: number;
  undos: number;
  started: number;
  /** Last time the player made progress (seconds since start); drives hint timing. */
  progressAt: number;
  dist: number;
  wasted: number;
  illusions: number;
  par: number;
}

export interface DuelRun {
  state: DuelState;
  echoSkill: number;
  feed: string[];
  thinking: boolean;
}

export interface Play {
  mode: Mode;
  level: LevelDef;
  index: number;
  /** Story difficulty pack this dream comes from (duels: the player's current tier). */
  tier: Tier;
  story?: StoryRun;
  duel?: DuelRun;
  /** What the board shows right now. The scene animates toward it. */
  view: { pos: string[]; mechs: number[] };
  walk: { who: number; path: string[]; seq: number } | null;
  pendingMechs: number[] | null;
  hint: Action | null;
  seq: number;
  over: boolean;
}

export interface Result {
  mode: Mode;
  level: LevelDef;
  index: number;
  tier: Tier;
  stars: number;
  moves: number;
  par: number;
  hints: number;
  seconds: number;
  xp: number;
  shards: number;
  levelUp: boolean;
  ratingBefore: number;
  ratingAfter: number;
  analysis: string[];
  winner?: 0 | 1 | 2;
}

interface Store {
  screen: Screen;
  quality: QualityTier;
  paused: boolean;
  profile: Profile;
  play: Play | null;
  result: Result | null;
  coach: Coach | null;
  mode: Mode;
  duelLevel: string;
  setScreen: (s: Screen) => void;
  setQuality: (tier: QualityTier) => void;
  setPaused: (p: boolean) => void;
  setMode: (m: Mode) => void;
  setDuelLevel: (id: string) => void;
  updateProfile: (mutate: (p: Profile) => void) => void;
  say: (text: string, who?: Coach['who']) => void;
  /** Start dream `index` of a pack; the tier defaults to the player's current one and becomes it. */
  startStory: (index: number, tier?: Tier) => void;
  setTier: (tier: Tier) => void;
  startDuel: (mode: Mode, levelId: string) => void;
  tapTile: (tile: string) => void;
  tapHandle: (mech: number) => void;
  walkDone: (seq: number) => void;
  undo: () => void;
  restart: () => void;
  askHint: () => void;
  leave: () => void;
}

let coachId = 0;
let echoTimer: number | null = null;
const clearEcho = () => {
  if (echoTimer !== null) window.clearTimeout(echoTimer);
  echoTimer = null;
};

const BLOCKED: Record<Blocked, string> = {
  hold: 'Mira can’t pull a drawbridge she is standing on. Step off first.',
  crush: 'That would squash someone! Something is in the way.',
  gone: 'That would pull the floor out from under a dreamer.',
  fixed: 'That one only moves with a pressure plate.',
};

const elapsed = (r: StoryRun) => (performance.now() - r.started) / 1000;

export const useGameStore = create<Store>((set, get) => {
  const profile = () => structuredClone(saves.data) as Profile;

  const update = (mutate: (p: Profile) => void) => {
    saves.update(mutate);
    set({ profile: profile() });
  };

  const say = (text: string, who: Coach['who'] = 'lumi') => set({ coach: { id: ++coachId, who, text } });

  /* ---------------------------------------------------------------- story */

  function finishStory(p: Play, r: StoryRun) {
    const seconds = Math.round(elapsed(r));
    const lr: LevelResult = {
      levelId: p.level.id,
      moves: r.moves,
      par: r.par,
      hints: r.hints,
      seconds,
      undos: r.undos,
    };
    const stars = starsFor(lr);
    const before = get().profile;
    const prevStars = before.stars[p.level.id] ?? 0;
    const firstClear = prevStars === 0;
    // Harder tiers pay more: Intermediate 1.5x, Pro 2x.
    const pay = p.tier === 'pro' ? 2 : p.tier === 'intermediate' ? 1.5 : 1;
    const shards = Math.round((Math.max(0, stars - prevStars) * 10 + (firstClear ? 10 : 2)) * pay);
    const xp = Math.round((20 + stars * 10 + (r.moves <= r.par ? 15 : 0)) * pay);
    const ratingBefore = before.rating;
    const ratingAfter = rateSolve(ratingBefore, lr);
    update((d) => {
      d.stars[p.level.id] = Math.max(prevStars, stars);
      d.best[p.level.id] = Math.min(d.best[p.level.id] ?? Infinity, r.moves);
      d.shards += shards;
      d.xp += xp;
      d.rating = ratingAfter;
      d.solved += 1;
      bumpMission(d, 'clear2');
      bumpMission(d, 'stars5', Math.max(0, stars - prevStars));
      if (r.moves <= r.par) bumpMission(d, 'beatEcho');
      if (r.hints === 0) bumpMission(d, 'noHint');
    });
    const analysis: string[] = [];
    if (r.moves <= r.par) analysis.push(`You matched par: the shortest route is ${r.par} moves.`);
    else if (stars === 3) analysis.push(`Close to par: the shortest route is ${r.par} moves and you used ${r.moves}.`);
    else analysis.push(`The shortest route takes ${r.par} moves; you used ${r.moves}.`);
    if (r.wasted > 0) analysis.push(`${r.wasted} move${r.wasted > 1 ? 's' : ''} took you further from the door.`);
    if (r.illusions > 0) analysis.push(`You walked ${r.illusions} impossible path${r.illusions > 1 ? 's' : ''}.`);
    if (r.hints > 0) analysis.push(`Lumi’s hints used: ${r.hints}.`);
    const noHints = tierInfo(p.tier).hints === 0;
    analysis.push(
      ratingAfter > ratingBefore + 0.5
        ? noHints
          ? 'Dream Sense went up.'
          : 'Dream Sense went up: Lumi will give you more room to think.'
        : ratingAfter < ratingBefore - 0.5
          ? noHints
            ? 'Dream Sense went down a little.'
            : 'Dream Sense went down a little: Lumi will step in sooner.'
          : 'Dream Sense held steady.',
    );
    const levelUp = xpLevel(before.xp + xp) > xpLevel(before.xp);
    sfx.win();
    window.setTimeout(() => {
      if (get().play?.story !== r) return;
      set({
        paused: false,
        screen: 'result',
        result: {
          mode: 'story',
          level: p.level,
          index: p.index,
          tier: p.tier,
          stars,
          moves: r.moves,
          par: r.par,
          hints: r.hints,
          seconds,
          xp,
          shards,
          levelUp,
          ratingBefore,
          ratingAfter,
          analysis,
        },
      });
    }, 1100);
  }

  /** After each story move: track distance to the door, nudge the coach. */
  function afterStoryMove(p: Play, r: StoryRun, usedIllusion: boolean) {
    const d = distance(p.level, r.state);
    if (d < r.dist) r.progressAt = elapsed(r);
    else if (d > r.dist && r.dist !== Infinity) {
      r.wasted += 1;
      if (chatty(get().profile.rating) && r.wasted <= 2)
        say('Hmm, that took us a step away from the door. Undo is free.');
    }
    if (usedIllusion) {
      r.illusions += 1;
      update((x) => bumpMission(x, 'illusion'));
      sfx.illusion();
      if (r.illusions === 1) say('You walked an impossible path! If it looks joined, it is joined.');
    }
    if (d === Infinity) say('Mira is stuck here. Tap Undo or Restart.');
    r.dist = d;
  }

  /* ---------------------------------------------------------------- duels */

  const isHumanTurn = (p: Play) => !!p.duel && (p.mode === 'local' || p.duel.state.turn === 0);

  function duelOver(p: Play) {
    const run = p.duel!;
    const w = run.state.winner as 0 | 1 | 2;
    p.over = true;
    const before = get().profile;
    let shards = 0;
    let xp = 15;
    let ratingAfter = before.rating;
    if (p.mode === 'echo') {
      const outcome = w === 0 ? 'won' : w === 1 ? 'lost' : 'drawn';
      ratingAfter = rateDuel(before.rating, outcome, run.echoSkill);
      shards = w === 0 ? 30 : w === 2 ? 10 : 5;
      xp = w === 0 ? 45 : 20;
      update((d) => {
        d.duels[outcome] += 1;
        d.rating = ratingAfter;
        d.shards += shards;
        d.xp += xp;
        if (w === 0) bumpMission(d, 'duelWin');
        bumpMission(d, 'duelPlay');
      });
    } else {
      update((d) => {
        d.xp += xp;
        bumpMission(d, 'duelPlay');
      });
    }
    if (w === 0 || p.mode === 'local') sfx.win();
    else sfx.lose();
    const names = p.mode === 'echo' ? ['You', 'Echo'] : ['Mira', 'Kai'];
    const d0 = duelDistance(p.level, run.state.pos[0], run.state.mechs);
    const d1 = duelDistance(p.level, run.state.pos[1], run.state.mechs);
    const analysis = [
      w === 2
        ? 'Out of turns, and both dreamers were equally close. A draw.'
        : run.state.pos[w] === p.level.goal
          ? `${names[w]} reached the door first.`
          : `Out of turns: ${names[w]} was closer to the door (${Math.min(d0, d1)} turns vs ${Math.max(d0, d1)}).`,
    ];
    if (p.mode === 'echo')
      analysis.push(
        `Echo played at ${Math.round(run.echoSkill * 100)}% strength, tuned to your Dream Sense.`,
        ratingAfter > before.rating
          ? 'Echo will play a little sharper next time.'
          : 'Echo will ease off a little next time.',
      );
    window.setTimeout(() => {
      if (get().play?.duel !== run) return;
      set({
        paused: false,
        screen: 'result',
        result: {
          mode: p.mode,
          level: p.level,
          index: p.index,
          tier: p.tier,
          stars: w === 0 ? 3 : w === 2 ? 1 : 0,
          moves: run.state.moves,
          par: 0,
          hints: 0,
          seconds: 0,
          xp,
          shards,
          levelUp: xpLevel(before.xp + xp) > xpLevel(before.xp),
          ratingBefore: before.rating,
          ratingAfter,
          analysis,
          winner: w,
        },
      });
    }, 1300);
  }

  function applyDuelAction(a: DuelAction) {
    const p = get().play;
    if (!p?.duel) return;
    const run = p.duel;
    const who = run.state.turn;
    const res = applyDuel(p.level, run.state, a);
    run.state = res.state;
    if (a.t === 'walk') {
      sfx.step();
      p.pendingMechs = res.state.mechs;
      p.walk = { who, path: a.path, seq: ++p.seq };
    } else {
      sfx.turn();
      p.view = { pos: [...res.state.pos], mechs: [...res.state.mechs] };
      window.setTimeout(() => afterDuelStep(), 650);
    }
    p.hint = null;
    set({ play: { ...p } });
  }

  function afterDuelStep() {
    const p = get().play;
    if (!p?.duel || p.over) return;
    const run = p.duel;
    if (run.state.winner !== -1) return duelOver(p);
    if (p.mode === 'echo' && run.state.turn === 1) {
      run.thinking = true;
      set({ play: { ...p } });
      clearEcho();
      echoTimer = window.setTimeout(
        () => {
          // Every set() copies the play object, so match the duel run itself, not the wrapper.
          const cur = get().play;
          if (!cur || cur.duel !== run || cur.over) return;
          if (get().paused) {
            echoTimer = window.setTimeout(() => afterDuelStep(), 500);
            return;
          }
          const choice = echoChoose(cur.level, run.state, { skill: run.echoSkill, rng: Math.random });
          run.thinking = false;
          if (!choice) {
            run.state = { ...run.state, turn: 0, moves: run.state.moves + 1, lock: -1 };
            set({ play: { ...cur } });
            return;
          }
          run.feed = [choice.thought, ...run.feed].slice(0, 3);
          say(choice.thought, 'echo');
          applyDuelAction(choice.action);
        },
        700 + Math.random() * 600,
      );
    } else if (p.mode === 'local') {
      say(
        run.state.turn === 0 ? 'Mira’s turn.' : 'Kai’s turn. Pass the device!',
        run.state.turn === 0 ? 'lumi' : 'kai',
      );
    }
  }

  /* ---------------------------------------------------------------- store */

  return {
    screen: 'lobby',
    quality: initialTier(detectHints()),
    paused: false,
    profile: profile(),
    play: null,
    result: null,
    coach: null,
    mode: 'story',
    duelLevel: DUELS[0].id,
    setScreen: (screen) => set({ screen }),
    setQuality: (tier) => {
      if (get().quality === tier) return;
      set({ quality: tier });
      bus.emit('quality:change', { tier });
    },
    setPaused: (paused) => set({ paused }),
    setMode: (mode) => set({ mode }),
    setDuelLevel: (duelLevel) => set({ duelLevel }),
    updateProfile: update,
    say,

    setTier: (tier) => update((p) => void (p.tier = tier)),

    startStory: (index, tier) => {
      clearEcho();
      const t = tier ?? get().profile.tier;
      if (t !== get().profile.tier) update((p) => void (p.tier = t));
      const pack = PACKS[t];
      const level = pack[Math.max(0, Math.min(pack.length - 1, index))];
      const state = initialState(level);
      const d = distance(level, state);
      const run: StoryRun = {
        state,
        history: [],
        moves: 0,
        hints: 0,
        undos: 0,
        started: performance.now(),
        progressAt: 0,
        dist: d,
        wasted: 0,
        illusions: 0,
        par: par(level),
      };
      set({
        screen: 'play',
        paused: false,
        result: null,
        play: {
          mode: 'story',
          level,
          index: pack.indexOf(level),
          tier: t,
          story: run,
          view: { pos: [state.player], mechs: [...state.mechs] },
          walk: null,
          pendingMechs: null,
          hint: null,
          seq: 0,
          over: false,
        },
      });
      const lines = level.guide ?? [];
      if (lines[0]) say(lines[0]);
      if (lines[1]) window.setTimeout(() => get().play?.level === level && say(lines[1]), 3200);
    },

    startDuel: (mode, levelId) => {
      clearEcho();
      const level = DUELS.find((l) => l.id === levelId) ?? DUELS[0];
      const state = initialDuel(level);
      const prof = get().profile;
      set({
        screen: 'play',
        paused: false,
        result: null,
        play: {
          mode,
          level,
          index: DUELS.indexOf(level),
          tier: prof.tier,
          duel: {
            state,
            echoSkill: echoSkillFor(prof.rating, prof.settings.echo, prof.tier),
            feed: [],
            thinking: false,
          },
          view: { pos: [...state.pos], mechs: [...state.mechs] },
          walk: null,
          pendingMechs: null,
          hint: null,
          seq: 0,
          over: false,
        },
      });
      say(level.guide?.[0] ?? 'Your turn first.');
      if (level.guide?.[1])
        window.setTimeout(
          () => get().play?.level === level && get().play?.duel?.state.moves === 0 && say(level.guide![1]),
          3400,
        );
    },

    tapTile: (tile) => {
      const p = get().play;
      if (!p || p.over || p.walk || get().paused) return;
      if (p.story) {
        const r = p.story;
        if (tile === r.state.player) return;
        const res = walkTo(p.level, r.state, tile);
        if (!res) {
          sfx.blocked();
          say('Mira can’t reach that tile from here… yet.');
          return;
        }
        const cfg = getConfig(p.level, r.state.mechs);
        let usedIllusion = false;
        for (let i = 1; i < res.path.length; i++)
          if (cfg.illusions.has(pairKey(res.path[i - 1], res.path[i]))) usedIllusion = true;
        r.history.push(r.state);
        r.state = res.state;
        r.moves += 1;
        p.pendingMechs = res.state.mechs;
        p.walk = { who: 0, path: res.path, seq: ++p.seq };
        p.hint = null;
        if (res.plateBlocked) say(BLOCKED[res.plateBlocked]);
        sfx.step();
        afterStoryMove(p, r, usedIllusion);
        set({ play: { ...p } });
        return;
      }
      if (p.duel) {
        if (!isHumanTurn(p)) return;
        const action = duelActions(p.level, p.duel.state).find((a) => a.t === 'walk' && a.tile === tile);
        if (!action) {
          sfx.blocked();
          say(`Too far, or blocked. In a duel you walk up to ${DUEL_STEPS} tiles a turn.`);
          return;
        }
        applyDuelAction(action);
      }
    },

    tapHandle: (mech) => {
      const p = get().play;
      if (!p || p.over || p.walk || get().paused) return;
      if (p.story) {
        const r = p.story;
        const res = turnMech(p.level, r.state, mech);
        if ('blocked' in res) {
          sfx.blocked();
          say(BLOCKED[res.blocked]);
          return;
        }
        r.history.push(r.state);
        r.state = res.state;
        r.moves += 1;
        p.view = { pos: [r.state.player], mechs: [...r.state.mechs] };
        p.hint = null;
        if (p.level.mechs[mech].type === 'lens') sfx.grow();
        else sfx.turn();
        afterStoryMove(p, r, false);
        set({ play: { ...p } });
        return;
      }
      if (p.duel) {
        if (!isHumanTurn(p)) return;
        if (p.duel.state.lock === mech) {
          sfx.blocked();
          say('That one just moved. It needs a turn to settle.');
          return;
        }
        const action = duelActions(p.level, p.duel.state).find((a) => a.t === 'turn' && a.mech === mech);
        if (!action) {
          sfx.blocked();
          say('That would hurt a dreamer, so it won’t budge.');
          return;
        }
        applyDuelAction(action);
      }
    },

    walkDone: (seq) => {
      const p = get().play;
      if (!p?.walk || p.walk.seq !== seq) return;
      const { who, path } = p.walk;
      const pos = [...p.view.pos];
      pos[who] = path[path.length - 1];
      p.view = { pos, mechs: p.pendingMechs ? [...p.pendingMechs] : p.view.mechs };
      if (p.pendingMechs && p.pendingMechs.join() !== p.view.mechs.join()) sfx.turn();
      p.walk = null;
      p.pendingMechs = null;
      set({ play: { ...p } });
      if (p.story && isWon(p.level, p.story.state)) {
        p.over = true;
        finishStory(p, p.story);
      } else if (p.duel) afterDuelStep();
    },

    undo: () => {
      const p = get().play;
      if (!p?.story || p.walk || p.over) return;
      const r = p.story;
      const prev = r.history.pop();
      if (!prev) return;
      r.state = prev;
      r.undos += 1;
      r.dist = distance(p.level, prev);
      p.view = { pos: [prev.player], mechs: [...prev.mechs] };
      p.hint = null;
      sfx.tap();
      set({ play: { ...p } });
    },

    restart: () => {
      const p = get().play;
      if (!p) return;
      if (p.story) get().startStory(p.index, p.tier);
      else get().startDuel(p.mode, p.level.id);
    },

    askHint: () => {
      const p = get().play;
      if (!p?.story || p.walk || p.over) return;
      const r = p.story;
      // The current hint is still on the board (a double tap, say): repeat it for free.
      if (p.hint) {
        say(`Still the same step. Next: ${sayAction(p.level, p.hint)}.`);
        return;
      }
      const allowed = tierInfo(p.tier).hints;
      if (r.hints >= allowed) {
        sfx.blocked();
        say(allowed === 0 ? 'Pro dreams have no hints. Trust your eyes.' : 'No hints left in this dream. You can do it!');
        return;
      }
      const plan = solve(p.level, r.state);
      if (!plan || !plan.length) {
        say('Even I can’t find a way from here. Try Undo or Restart.');
        return;
      }
      const a = plan[0];
      r.hints += 1;
      p.hint = a;
      sfx.hint();
      const n = lastSolveStats.explored;
      say(
        `I explored ${n > 1 ? n.toLocaleString() : 'a few'} dream states. ${plan.length} move${plan.length > 1 ? 's' : ''} to go. Next: ${sayAction(p.level, a)}.`,
      );
      set({ play: { ...p } });
    },

    leave: () => {
      clearEcho();
      set({ play: null, screen: 'lobby', paused: false, coach: null });
    },
  };
});

