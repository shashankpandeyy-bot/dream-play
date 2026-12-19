import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Coach as CoachLine } from '../store/gameStore';
import { useGameStore } from '../store/gameStore';
import { hintDelay, KAI_SKIN, ECHO_SKIN, SKINS, rank, recommendLevel, type Skin } from '../game/profile';
import { setMusic, setSound, sfx, unlockAudio } from '../game/audio';
import { duelDistance, DUEL_TURN_LIMIT } from '../puzzle/duel';
import { worldOf } from '../puzzle/levels';
import { PACKS, TIERS, tierInfo } from '../puzzle/tiers';
import { useShallow } from 'zustand/react/shallow';
import {
  Back,
  Bolt,
  Bulb,
  Close,
  Dots,
  Door,
  Gear,
  Monitor,
  Music,
  Pause,
  Restart,
  Shard,
  Sound,
  Sparkle,
  Star,
  Undo,
} from './icons';
import { DreamerFigure, Portrait, WorldEmblem } from './art';
import { Dialog, reducedMotion, useCountUp, useDialog } from './dialog';
import { duelBanner, hintCap, liveTarget, missedReasons, resultTitle } from './format';

const tap = () => {
  unlockAudio();
  sfx.tap();
};

const vars = (v: Record<string, string | number>) => v as CSSProperties;

/* ------------------------------------------------------------------ coach */

const COACH_NAME = { lumi: 'Lumi', echo: 'Echo', kai: 'Kai' } as const;

/**
 * The coach dock. It stays mounted for the whole level, so it doubles as the live region for coach
 * lines. The card never takes taps (the board stays playable under it); only the 48 px portrait
 * (replays the last line, free) and the close button do. A hint stays pinned until the next move.
 */
export function Coach() {
  const coach = useGameStore((s) => s.coach);
  const hint = useGameStore((s) => s.play?.hint ?? null);
  const [open, setOpen] = useState<number | null>(null);
  const [replays, setReplays] = useState(0);
  const [hintLine, setHintLine] = useState<CoachLine | null>(null);
  const [dismissed, setDismissed] = useState<unknown>(null);
  const life = coach ? Math.max(4200, coach.text.length * 75) : 0;

  useEffect(() => {
    if (!coach) return;
    setOpen(coach.id);
    const t = window.setTimeout(() => setOpen((v) => (v === coach.id ? null : v)), life);
    return () => window.clearTimeout(t);
  }, [coach, life, replays]);

  // The hint line is the coach line that arrived with the hint. Keep it until the hint clears.
  useEffect(() => {
    setHintLine(hint ? useGameStore.getState().coach : null);
  }, [hint]);

  const pinned = !!hint && !!hintLine && dismissed !== hint;
  const live = coach && open === coach.id ? coach : null;
  const line = live ?? (pinned ? hintLine : null);
  const last = coach ?? hintLine;
  if (!last) return null;
  const who = (line ?? last).who;
  return (
    <div className={`coach coach-${who} ${line ? 'open' : 'docked'} ${!live && pinned ? 'pinned' : ''}`}>
      <button
        className="coach-portrait"
        aria-label={`Replay ${COACH_NAME[last.who]}’s last line`}
        onClick={() => {
          tap();
          setDismissed(null);
          setReplays((n) => n + 1);
        }}
      >
        <Portrait who={(line ?? last).who} />
      </button>
      <div className="coach-live" aria-live="polite">
        {line && (
          <div
            key={`${line.id}-${replays}`}
            className="coach-card glass framed no-brk"
            style={vars({ '--life': `${life}ms` })}
          >
            <b className="coach-name">
              {COACH_NAME[line.who]}
              {!live && pinned && <span className="coach-pin"> · hint</span>}
            </b>
            <p>{line.text}</p>
            {live && <span className="coach-timer" aria-hidden="true" />}
          </div>
        )}
      </div>
      {line && (
        <button
          className="coach-close"
          aria-label="Dismiss"
          onClick={() => {
            setOpen(null);
            if (hint) setDismissed(hint);
          }}
        >
          <Close size={18} />
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ story HUD */

function PauseButton() {
  const setPaused = useGameStore((s) => s.setPaused);
  return (
    <button
      className="hud-btn icon-btn glass framed no-brk"
      aria-label="Pause"
      onClick={() => {
        tap();
        setPaused(true);
      }}
    >
      <Pause size={24} />
    </button>
  );
}

function StoryHUD() {
  // Narrow selectors: the store copies `play` on every walk step and view change, and the HUD only
  // needs these few values (audit P3-8).
  const h = useGameStore(
    useShallow((s) => {
      const p = s.play!;
      const r = p.story!;
      return {
        run: r,
        moves: r.moves,
        par: r.par,
        hints: r.hints,
        canUndo: r.history.length > 0,
        walking: !!p.walk,
        over: p.over,
        level: p.level,
        index: p.index,
        tier: p.tier,
      };
    }),
  );
  const rating = useGameStore((s) => s.profile.rating);
  const undo = useGameStore((s) => s.undo);
  const restart = useGameStore((s) => s.restart);
  const askHint = useGameStore((s) => s.askHint);
  const say = useGameStore((s) => s.say);
  const { run: r, moves, par, hints, tier } = h;
  const [offer, setOffer] = useState(false);
  const world = worldOf(h.level.world);
  const info = tierInfo(tier);
  const allowed = info.hints;
  const left = allowed === Infinity ? Infinity : Math.max(0, allowed - hints);
  const noHints = left === 0;
  // Red only once the moves pass the 3-star limit.
  const over = moves - liveTarget(par, 0, 0, tier).limit;
  const target = liveTarget(par, hints, moves, tier);
  const cap = hintCap(par, tier);
  const [capNote, setCapNote] = useState(false);

  // The first hint of a run costs the third star: say so, briefly, where the score is.
  useEffect(() => {
    if (hints !== 1) {
      setCapNote(false);
      return;
    }
    setCapNote(true);
    const t = window.setTimeout(() => setCapNote(false), 4500);
    return () => window.clearTimeout(t);
  }, [hints, r]);

  // Dream Sense decides how long Lumi waits before offering help. Never in Pro or with no hints left.
  useEffect(() => {
    setOffer(false);
    if (noHints) return;
    const delay = hintDelay(rating) * 1000;
    const t = window.setTimeout(() => {
      const cur = useGameStore.getState().play;
      if (cur?.story === r && !cur.over && !useGameStore.getState().paused) {
        setOffer(true);
        say('Stuck? I have been thinking about this dream. Tap Hint and I will show you the next step.');
      }
    }, delay);
    return () => window.clearTimeout(t);
  }, [moves, r, rating, say, noHints]);

  const hintLabel = allowed === 0 ? 'No hints in Pro' : noHints ? 'No hints left' : left === Infinity ? 'Hint' : `${left} left`;
  const hintDesc =
    allowed === 0
      ? 'Pro dreams have no hints.'
      : noHints
        ? 'No hints left in this dream.'
        : `${left === Infinity ? '' : `${left} left. `}Using a hint caps this dream at ${cap} stars.`;
  return (
    <>
      <div className="hud-top">
        <PauseButton />
        <div className={`hud-title glass framed no-brk tier-${tier}`}>
          <small>
            <span className="hud-emblem">
              <WorldEmblem world={h.level.world} />
            </span>
            <span className="ht-tier">{info.name}</span>
            <span className="ht-world"> · {world.name}</span> · Dream {h.index + 1}/{PACKS[tier].length}
          </small>
          <b>{h.level.name}</b>
        </div>
        <div
          className="split-pill glass framed no-brk"
          role="group"
          aria-label={`Moves ${moves}, par ${par}. ${target.limit >= 0 ? `${target.stars} stars at ${target.limit} moves or fewer.` : 'One star.'}`}
        >
          <div className="sp-row">
            <span className={`sp-half sp-moves ${over > 0 ? 'over' : ''}`}>
              <small>Moves</small>
              <b key={moves} className="bump">
                {moves}
              </b>
            </span>
            <span className="sp-half sp-par">
              <small>Par</small>
              <b>{par}</b>
            </span>
          </div>
          <span className={`sp-goal goal-${target.stars}`} aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <Star key={i} size={12} on={i < target.stars} />
            ))}
            {target.limit >= 0 ? <em>≤ {target.limit}</em> : <em>cleared</em>}
          </span>
        </div>
      </div>
      {capNote && (
        <div className="cap-note glass-solid framed no-brk" aria-hidden="true">
          <Bulb size={16} /> A hint caps this dream at {cap}★
        </div>
      )}
      <div className="hud-bottom">
        <button
          className="act-btn"
          aria-label="Undo"
          disabled={!h.canUndo || h.walking}
          onClick={() => {
            tap();
            undo();
          }}
        >
          <span className="act-disc">
            <Undo size={26} />
          </span>
          <small>Undo</small>
        </button>
        <button
          className="act-btn"
          aria-label="Restart"
          onClick={() => {
            tap();
            restart();
          }}
        >
          <span className="act-disc">
            <Restart size={26} />
          </span>
          <small>Restart</small>
        </button>
        <button
          className={`act-btn hint ${offer ? 'pulse' : ''} ${noHints ? 'none' : ''}`}
          aria-label={hintLabel === 'Hint' ? 'Hint' : `Hint, ${hintLabel}`}
          aria-describedby="hint-cost"
          aria-disabled={noHints || undefined}
          disabled={h.walking || h.over}
          onClick={() => {
            setOffer(false);
            unlockAudio();
            askHint();
          }}
        >
          <span className="act-disc">
            <Bulb size={30} />
            {left !== Infinity && !noHints && <em className="act-count">{left}</em>}
          </span>
          <small>{hintLabel}</small>
        </button>
        <span id="hint-cost" className="sr-only">
          {hintDesc}
        </span>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ duel HUD */

function DuelHUD() {
  // The duel state object is replaced on every move, so these selectors only change on real turns.
  const { mode, level, st, thinking } = useGameStore(
    useShallow((s) => ({
      mode: s.play!.mode,
      level: s.play!.level,
      st: s.play!.duel!.state,
      thinking: s.play!.duel!.thinking,
    })),
  );
  const skinId = useGameStore((s) => s.profile.skin);
  const names = mode === 'echo' ? ['You', 'Echo'] : ['Mira', 'Kai'];
  const skins: Skin[] = [SKINS[skinId] ?? SKINS.lilac, mode === 'echo' ? ECHO_SKIN : KAI_SKIN];
  const d = [duelDistance(level, st.pos[0], st.mechs), duelDistance(level, st.pos[1], st.mechs)];
  const left = Math.max(0, DUEL_TURN_LIMIT - st.moves);
  const live = st.winner === -1;
  const banner = duelBanner(mode, st, thinking);
  const play = { mode };
  return (
    <>
      <div className="hud-top duel">
        <PauseButton />
        <div className={`versus glass framed no-brk turn-${live ? st.turn : 'none'}`}>
          {[0, 1].map((i) => (
            <div key={i} className={`fighter f${i} ${st.turn === i && live ? 'active' : ''}`}>
              <span className="avatar" style={vars({ '--glow': skins[i].glow, '--cloak': skins[i].cloak })}>
                {play.mode === 'echo' && i === 1 ? <Portrait who="echo" /> : <DreamerFigure skin={skins[i]} />}
              </span>
              <div className="fighter-text">
                <b>{names[i]}</b>
                <small>
                  <Door size={13} />
                  {d[i] === Infinity ? 'blocked' : `${d[i]} to door`}
                </small>
              </div>
            </div>
          ))}
          <div className="turns" role="img" aria-label={`${left} turns left`}>
            <b>{left}</b>
            <small>left</small>
          </div>
          <span className="turn-marker" aria-hidden="true" />
        </div>
        <span className="hud-spacer" aria-hidden="true" />
      </div>
      <div
        key={`${st.turn}-${thinking}-${live}`}
        className={`turn-banner glass framed no-brk ${thinking ? 'thinking' : ''} who-${live ? st.turn : 'over'}`}
      >
        <i className="turn-dot" aria-hidden="true" />
        <span>
          <b>{banner.head}</b>
          {banner.rule && <span className="turn-rule">{banner.rule}</span>}
        </span>
      </div>
    </>
  );
}

export function PlayHUD() {
  const world = useGameStore((s) => s.play?.level.world);
  const isStory = useGameStore((s) => !!s.play?.story);
  const paused = useGameStore((s) => s.paused);
  if (!world) return null;
  return (
    <div className={`screen play-screen world-${world}`}>
      {isStory ? <StoryHUD /> : <DuelHUD />}
      <Coach />
      {paused && <PauseMenu />}
    </div>
  );
}

/* ------------------------------------------------------------------ settings, pause */

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const p = useGameStore((s) => s.profile);
  const update = useGameStore((s) => s.updateProfile);
  const quality = useGameStore((s) => s.quality);
  const setQuality = useGameStore((s) => s.setQuality);
  const toggle = (k: 'sound' | 'music' | 'dots') => {
    tap();
    update((d) => {
      d.settings[k] = !d.settings[k];
      if (k === 'sound') setSound(d.settings.sound);
      if (k === 'music') setMusic(d.settings.music);
    });
  };
  const ROWS = [
    ['sound', 'Sound effects', <Sound key="s" />],
    ['music', 'Dream music', <Music key="m" />],
    ['dots', 'Show where Mira can walk', <Dots key="d" />],
  ] as const;
  return (
    <Dialog label="Settings" className="settings" onEscape={onClose} onBackdrop={onClose}>
      <header className="sheet-head">
        <span className="sheet-icon">
          <Gear size={22} />
        </span>
        <h2>Settings</h2>
        <button className="icon-btn close-btn framed no-brk" aria-label="Close" onClick={onClose}>
          <Close />
        </button>
      </header>
      <div className="settings-list">
        {ROWS.map(([k, label, icon]) => (
          <label key={k} className="toggle">
            <span className="row-icon">{icon}</span>
            <span className="row-label">{label}</span>
            <input type="checkbox" checked={p.settings[k]} onChange={() => toggle(k)} />
            <i aria-hidden="true" />
          </label>
        ))}
        <div className="row">
          <span className="row-icon">
            <Monitor />
          </span>
          <span className="row-label">Graphics</span>
          <div className="seg small" role="group" aria-label="Graphics quality">
            {(['low', 'medium', 'high'] as const).map((q) => (
              <button
                key={q}
                className={`framed no-brk ${quality === q ? 'on' : ''}`}
                aria-pressed={quality === q}
                onClick={() => setQuality(q)}
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </div>
      <p className="note">
        Dream Sense: {Math.round(p.rating)} ({rank(p.rating)}). Progress is saved in this browser when it allows it.
      </p>
      <button className="btn primary framed" onClick={onClose}>
        Done
      </button>
    </Dialog>
  );
}

function PauseMenu() {
  const play = useGameStore((s) => s.play);
  const setPaused = useGameStore((s) => s.setPaused);
  const restart = useGameStore((s) => s.restart);
  const leave = useGameStore((s) => s.leave);
  const [settings, setSettings] = useState(false);
  return (
    <>
      {/* No onEscape: GameShell's Escape shortcut already toggles pause. */}
      <Dialog label="Paused" className="pause">
        <header className="pause-head">
          <h2>Paused</h2>
          {play && <p className="sheet-sub">{play.level.name}</p>}
        </header>
        <button
          className="btn primary framed"
          data-autofocus
          onClick={() => {
            tap();
            setPaused(false);
          }}
        >
          Resume
        </button>
        <button
          className="btn framed no-brk"
          onClick={() => {
            tap();
            restart();
          }}
        >
          <Restart size={20} />
          Restart
        </button>
        <button
          className="btn framed no-brk"
          onClick={() => {
            tap();
            setSettings(true);
          }}
        >
          <Gear size={20} />
          Settings
        </button>
        <button
          className="btn ghost framed no-brk"
          onClick={() => {
            tap();
            leave();
          }}
        >
          <Back size={20} />
          Back to lobby
        </button>
      </Dialog>
      {settings && <SettingsPanel onClose={() => setSettings(false)} />}
    </>
  );
}

/* ------------------------------------------------------------------ results */

const CONFETTI = ['#ffd84a', '#ff5c9a', '#5ce1ff', '#fff7e8', '#7dffa8', '#ff8a1f'];

function Confetti() {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 36 }, (_, i) => {
        // Deterministic scatter: same pattern every time, no Math.random in render.
        const x = (i * 37 + 11) % 100;
        const delay = ((i * 53) % 900) + 200;
        const dur = 2200 + ((i * 71) % 1400);
        const rot = (i * 47) % 360;
        const drift = ((i * 29) % 60) - 30;
        return (
          <i
            key={i}
            className={i % 3 === 0 ? 'ribbon' : ''}
            style={vars({
              '--x': `${x}%`,
              '--d': `${delay}ms`,
              '--t': `${dur}ms`,
              '--r': `${rot}deg`,
              '--dx': `${drift}vw`,
              '--c': CONFETTI[i % CONFETTI.length],
            })}
          />
        );
      })}
    </div>
  );
}

function Stat({
  label,
  value,
  delay,
  suffix = '',
  from = 0,
  className = '',
  children,
}: {
  label: string;
  value: number;
  delay: number;
  suffix?: string;
  from?: number;
  className?: string;
  children?: React.ReactNode;
}) {
  const v = useCountUp(value, delay, from);
  return (
    <div className={`stat-tile ${className}`}>
      <small>{label}</small>
      <b>
        {v}
        {suffix}
        {children}
      </b>
    </div>
  );
}

function RewardChip({
  icon,
  value,
  label,
  delay,
}: {
  icon: React.ReactNode;
  value: number;
  label: string;
  delay: number;
}) {
  const v = useCountUp(value, delay);
  return (
    <span className="reward glass-solid framed no-brk" style={vars({ '--d': `${delay}ms` })}>
      {icon} +{v}
      {label}
    </span>
  );
}

export function Results() {
  const r = useGameStore((s) => s.result);
  const profile = useGameStore((s) => s.profile);
  const startStory = useGameStore((s) => s.startStory);
  const startDuel = useGameStore((s) => s.startDuel);
  const leave = useGameStore((s) => s.leave);
  const [shown, setShown] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref);
  useEffect(() => {
    if (!r) return;
    setShown(0);
    const timers = [0, 1, 2].map((i) =>
      window.setTimeout(
        () => {
          if (i < r.stars) sfx.star(i);
          setShown(i + 1);
        },
        reducedMotion() ? 0 : 450 + i * 380,
      ),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [r]);
  if (!r) return null;
  const story = r.mode === 'story';
  const hasStars = story || r.mode === 'echo';
  // "Next dream" stays inside the pack; after its last dream, offer the next tier up.
  const pack = PACKS[r.tier];
  const nextIndex = story && r.index + 1 < pack.length ? r.index + 1 : null;
  const tierIdx = TIERS.findIndex((t) => t.id === r.tier);
  const nextTier = story && nextIndex === null ? (TIERS[tierIdx + 1] ?? null) : null;
  const title = resultTitle(r);
  const delta = Math.round(r.ratingAfter - r.ratingBefore);
  // A local duel always has a winner to cheer for unless it is a draw.
  const won = story || (r.winner !== 2 && (r.mode === 'local' || r.winner === 0));
  const celebrate = story ? r.stars === 3 : won;
  const lost = r.mode === 'echo' && r.winner === 1;
  const why = missedReasons(r);
  // The title waits for the last star so it never spoils the reveal.
  const titleReady = !hasStars || shown >= 3;
  const t0 = 1500;
  const replay = () => {
    tap();
    if (story) startStory(r.index, r.tier);
    else startDuel(r.mode, r.level.id);
  };
  return (
    <div
      ref={ref}
      className={`screen results ${lost ? 'lost' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="result-title"
    >
      {celebrate && <Confetti />}
      <div className="result-card glass framed">
        <div className={`rays ${won ? '' : 'dim'}`} aria-hidden="true" />
        <small className="result-kicker">
          {story && `${tierInfo(r.tier).name} · `}
          {worldOf(r.level.world).name} · {r.level.name}
        </small>
        {hasStars && (
          <div className="result-stars" role="img" aria-label={`${r.stars} of 3 stars`}>
            {[0, 1, 2].map((i) => (
              <span key={i} className={`big-star s${i} ${shown > i && i < r.stars ? 'on' : ''}`}>
                <Star size={i === 1 ? 68 : 54} on={shown > i && i < r.stars} />
                <i className="star-burst" />
              </span>
            ))}
          </div>
        )}
        <h1 id="result-title" className={titleReady ? 'in' : 'wait'}>
          {title}
        </h1>
        {why.length > 0 && (
          <p className="result-why">
            <span>Missed a star:</span> {why.join(' · ')}
          </p>
        )}
        <div className={`result-stats ${story ? 'four' : 'two'}`}>
          {story ? (
            <>
              <Stat label="Moves" value={r.moves} delay={t0} className={r.moves <= r.par ? 'good' : ''} />
              <Stat label="Par" value={r.par} delay={t0 + 80} />
              <Stat label="Time" value={r.seconds} suffix="s" delay={t0 + 160} />
            </>
          ) : (
            <Stat label="Turns played" value={r.moves} delay={t0} />
          )}
          <Stat
            label="Dream Sense"
            value={Math.round(r.ratingAfter)}
            from={Math.round(r.ratingBefore)}
            delay={t0 + 240}
            className={delta > 0 ? 'up' : delta < 0 ? 'down' : ''}
          >
            {delta !== 0 && <em>{delta > 0 ? ` +${delta}` : ` ${delta}`}</em>}
          </Stat>
        </div>
        <div className="rewards">
          <RewardChip icon={<Bolt />} value={r.xp} label=" XP" delay={t0 + 350} />
          {r.shards > 0 && <RewardChip icon={<Shard />} value={r.shards} label=" shards" delay={t0 + 450} />}
          {r.levelUp && (
            <span className="reward level-up framed no-brk" style={vars({ '--d': `${t0 + 550}ms` })}>
              <Sparkle size={14} /> Level up!
            </span>
          )}
        </div>
        {r.analysis.length > 0 && (
          <div className="analysis glass-solid framed no-brk">
            <span className="analysis-portrait">
              <Portrait who="lumi" />
            </span>
            <div>
              <b>Lumi’s dream report</b>
              <ul>
                {r.analysis.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
        <div className="result-actions">
          {nextIndex !== null ? (
            <button
              className="btn primary framed wide"
              data-autofocus
              onClick={() => {
                tap();
                startStory(nextIndex, r.tier);
              }}
            >
              Next dream
            </button>
          ) : nextTier ? (
            <button
              className="btn primary framed wide"
              data-autofocus
              onClick={() => {
                tap();
                startStory(recommendLevel(profile, nextTier.id), nextTier.id);
              }}
            >
              Try {nextTier.name}
            </button>
          ) : (
            <button className="btn primary framed wide" data-autofocus onClick={replay}>
              <Restart size={18} />
              {story ? 'Replay' : 'Rematch'}
            </button>
          )}
          {(nextIndex !== null || nextTier) && (
            <button className="btn framed no-brk" onClick={replay}>
              <Restart size={18} />
              Replay
            </button>
          )}
          <button
            className="btn ghost framed no-brk"
            onClick={() => {
              tap();
              leave();
            }}
          >
            Lobby
          </button>
        </div>
      </div>
    </div>
  );
}
