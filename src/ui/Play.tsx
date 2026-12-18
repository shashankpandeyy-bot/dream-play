import { useEffect, useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { hintDelay, KAI_SKIN, ECHO_SKIN, SKINS, rank } from '../game/profile';
import { setMusic, setSound, sfx, unlockAudio } from '../game/audio';
import { duelDistance, DUEL_TURN_LIMIT } from '../puzzle/duel';
import { STORY, worldOf } from '../puzzle/levels';
import { Bulb, Pause, Restart, Shard, Star, Undo, Bolt } from './icons';

const tap = () => {
  unlockAudio();
  sfx.tap();
};

export function Coach() {
  const coach = useGameStore((s) => s.coach);
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (!coach) return;
    setShown(coach.id);
    const t = window.setTimeout(
      () => setShown((v) => (v === coach.id ? null : v)),
      Math.max(3800, coach.text.length * 70),
    );
    return () => window.clearTimeout(t);
  }, [coach]);
  if (!coach || shown !== coach.id) return null;
  const name = coach.who === 'echo' ? 'Echo' : coach.who === 'kai' ? 'Kai' : 'Lumi';
  return (
    <div className={`coach coach-${coach.who}`} role="status" aria-live="polite" onClick={() => setShown(null)}>
      <span className="coach-face" />
      <div>
        <b>{name}</b>
        <p>{coach.text}</p>
      </div>
    </div>
  );
}

function StoryHUD() {
  const play = useGameStore((s) => s.play)!;
  const profile = useGameStore((s) => s.profile);
  const undo = useGameStore((s) => s.undo);
  const restart = useGameStore((s) => s.restart);
  const askHint = useGameStore((s) => s.askHint);
  const say = useGameStore((s) => s.say);
  const setPaused = useGameStore((s) => s.setPaused);
  const r = play.story!;
  const [offer, setOffer] = useState(false);
  const world = worldOf(play.level.world);

  // Dream Sense decides how long Lumi waits before offering help.
  useEffect(() => {
    setOffer(false);
    const delay = hintDelay(profile.rating) * 1000;
    const t = window.setTimeout(() => {
      const cur = useGameStore.getState().play;
      if (cur?.story === r && !cur.over) {
        setOffer(true);
        say('Stuck? I have been thinking about this dream. Tap Hint and I will show you the next step.');
      }
    }, delay);
    return () => window.clearTimeout(t);
  }, [r.moves, r, profile.rating, say]);

  return (
    <>
      <div className="hud-top">
        <button
          className="chip icon-btn"
          aria-label="Pause"
          onClick={() => {
            tap();
            setPaused(true);
          }}
        >
          <Pause />
        </button>
        <div className="hud-title">
          <small>
            {world.name} · Dream {play.index + 1}/{STORY.length}
          </small>
          <b>{play.level.name}</b>
        </div>
        <div className="hud-score">
          <span>
            <small>Moves</small>
            <b>{r.moves}</b>
          </span>
          <span className="vs">
            <small>Echo’s par</small>
            <b>{r.par}</b>
          </span>
        </div>
      </div>
      <div className="hud-bottom">
        <button
          className="round-btn"
          aria-label="Undo"
          disabled={!r.history.length || !!play.walk}
          onClick={() => {
            tap();
            undo();
          }}
        >
          <Undo />
          <small>Undo</small>
        </button>
        <button
          className="round-btn"
          aria-label="Restart"
          onClick={() => {
            tap();
            restart();
          }}
        >
          <Restart />
          <small>Restart</small>
        </button>
        <button
          className={`round-btn hint ${offer ? 'pulse' : ''}`}
          aria-label="Hint"
          disabled={!!play.walk || play.over}
          onClick={() => {
            setOffer(false);
            unlockAudio();
            askHint();
          }}
        >
          <Bulb />
          <small>Hint{r.hints ? ` · ${r.hints}` : ''}</small>
        </button>
      </div>
    </>
  );
}

function DuelHUD() {
  const play = useGameStore((s) => s.play)!;
  const profile = useGameStore((s) => s.profile);
  const setPaused = useGameStore((s) => s.setPaused);
  const run = play.duel!;
  const st = run.state;
  const names = play.mode === 'echo' ? ['You', 'Echo'] : ['Mira', 'Kai'];
  const skins = [SKINS[profile.skin] ?? SKINS.lilac, play.mode === 'echo' ? ECHO_SKIN : KAI_SKIN];
  const d = [duelDistance(play.level, st.pos[0], st.mechs), duelDistance(play.level, st.pos[1], st.mechs)];
  const left = Math.max(0, DUEL_TURN_LIMIT - st.moves);
  return (
    <>
      <div className="hud-top duel">
        <button
          className="chip icon-btn"
          aria-label="Pause"
          onClick={() => {
            tap();
            setPaused(true);
          }}
        >
          <Pause />
        </button>
        <div className="versus">
          {[0, 1].map((i) => (
            <div key={i} className={`fighter f${i} ${st.turn === i && st.winner === -1 ? 'active' : ''}`}>
              <span
                className="avatar"
                style={{ background: `radial-gradient(circle at 50% 40%, ${skins[i].glow}, ${skins[i].cloak} 70%)` }}
              />
              <div>
                <b>{names[i]}</b>
                <small>{d[i] === Infinity ? 'blocked' : `${d[i]} to door`}</small>
              </div>
            </div>
          ))}
          <div className="turns">
            <small>Turns</small>
            <b>{left}</b>
          </div>
        </div>
      </div>
      <div className="turn-banner">
        {st.winner !== -1
          ? 'Duel over'
          : run.thinking
            ? 'Echo is thinking…'
            : play.mode === 'echo'
              ? st.turn === 0
                ? 'Your turn: walk up to 3 tiles or move one mechanism'
                : 'Echo’s turn'
              : `${names[st.turn]}’s turn`}
      </div>
    </>
  );
}

export function PlayHUD() {
  const play = useGameStore((s) => s.play);
  const paused = useGameStore((s) => s.paused);
  if (!play) return null;
  return (
    <div className={`screen play-screen world-${play.level.world}`}>
      {play.story ? <StoryHUD /> : <DuelHUD />}
      <Coach />
      {paused && <PauseMenu />}
    </div>
  );
}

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
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Settings" onClick={onClose}>
      <div className="panel settings" onClick={(e) => e.stopPropagation()}>
        <h2>Settings</h2>
        {(
          [
            ['sound', 'Sound effects'],
            ['music', 'Dream music'],
            ['dots', 'Show where Mira can walk'],
          ] as const
        ).map(([k, label]) => (
          <label key={k} className="toggle">
            <span>{label}</span>
            <input type="checkbox" checked={p.settings[k]} onChange={() => toggle(k)} />
            <i />
          </label>
        ))}
        <div className="row">
          <span>Graphics</span>
          <div className="seg small">
            {(['low', 'medium', 'high'] as const).map((q) => (
              <button key={q} className={quality === q ? 'on' : ''} onClick={() => setQuality(q)}>
                {q}
              </button>
            ))}
          </div>
        </div>
        <p className="note">
          Dream Sense: {Math.round(p.rating)} ({rank(p.rating)}). Progress is saved in this browser when it allows it.
        </p>
        <button className="btn primary" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}

function PauseMenu() {
  const setPaused = useGameStore((s) => s.setPaused);
  const restart = useGameStore((s) => s.restart);
  const leave = useGameStore((s) => s.leave);
  const [settings, setSettings] = useState(false);
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Paused">
      <div className="panel pause">
        <h2>Paused</h2>
        <button
          className="btn primary"
          onClick={() => {
            tap();
            setPaused(false);
          }}
        >
          Resume
        </button>
        <button
          className="btn"
          onClick={() => {
            tap();
            restart();
          }}
        >
          Restart
        </button>
        <button
          className="btn"
          onClick={() => {
            tap();
            setSettings(true);
          }}
        >
          Settings
        </button>
        <button
          className="btn ghost"
          onClick={() => {
            tap();
            leave();
          }}
        >
          Back to lobby
        </button>
      </div>
      {settings && <SettingsPanel onClose={() => setSettings(false)} />}
    </div>
  );
}

export function Results() {
  const r = useGameStore((s) => s.result);
  const startStory = useGameStore((s) => s.startStory);
  const startDuel = useGameStore((s) => s.startDuel);
  const leave = useGameStore((s) => s.leave);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!r) return;
    setShown(0);
    const timers = [0, 1, 2].map((i) =>
      window.setTimeout(
        () => {
          if (i < r.stars) sfx.star(i);
          setShown(i + 1);
        },
        450 + i * 380,
      ),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [r]);
  if (!r) return null;
  const story = r.mode === 'story';
  const nextIndex = r.index + 1 < STORY.length ? r.index + 1 : null;
  const title = story
    ? r.stars === 3
      ? 'Perfect dream!'
      : 'Dream cleared'
    : r.winner === 2
      ? 'A draw'
      : r.mode === 'echo'
        ? r.winner === 0
          ? 'You beat Echo!'
          : 'Echo wins this time'
        : r.winner === 0
          ? 'Mira wins!'
          : 'Kai wins!';
  const delta = Math.round(r.ratingAfter - r.ratingBefore);
  return (
    <div className="screen results">
      <div className="panel result-card">
        <small className="result-kicker">{r.level.name}</small>
        <h1>{title}</h1>
        {(story || r.mode === 'echo') && (
          <div className="result-stars">
            {[0, 1, 2].map((i) => (
              <span key={i} className={`big-star ${shown > i && i < r.stars ? 'on' : ''}`}>
                <Star size={54} on={shown > i && i < r.stars} />
              </span>
            ))}
          </div>
        )}
        <div className="result-stats">
          {story ? (
            <>
              <div>
                <small>Your moves</small>
                <b>{r.moves}</b>
              </div>
              <div>
                <small>Echo’s par</small>
                <b>{r.par}</b>
              </div>
              <div>
                <small>Time</small>
                <b>{r.seconds}s</b>
              </div>
            </>
          ) : (
            <div>
              <small>Turns played</small>
              <b>{r.moves}</b>
            </div>
          )}
          <div>
            <small>Dream Sense</small>
            <b className={delta > 0 ? 'up' : delta < 0 ? 'down' : ''}>
              {Math.round(r.ratingAfter)}
              {delta !== 0 && <em>{delta > 0 ? ` +${delta}` : ` ${delta}`}</em>}
            </b>
          </div>
        </div>
        <div className="rewards">
          <span className="chip">
            <Bolt /> +{r.xp} XP
          </span>
          {r.shards > 0 && (
            <span className="chip">
              <Shard /> +{r.shards}
            </span>
          )}
          {r.levelUp && <span className="chip gold">Level up!</span>}
        </div>
        <div className="analysis">
          <b>Lumi’s dream report</b>
          <ul>
            {r.analysis.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
        <div className="result-actions">
          <button
            className="btn ghost"
            onClick={() => {
              tap();
              leave();
            }}
          >
            Lobby
          </button>
          <button
            className="btn"
            onClick={() => {
              tap();
              if (story) startStory(r.index);
              else startDuel(r.mode, r.level.id);
            }}
          >
            {story ? 'Replay' : 'Rematch'}
          </button>
          {story && nextIndex !== null && (
            <button
              className="btn primary"
              onClick={() => {
                tap();
                startStory(nextIndex);
              }}
            >
              Next dream
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
