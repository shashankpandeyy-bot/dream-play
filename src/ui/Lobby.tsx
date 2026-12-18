import { useEffect, useState } from 'react';
import { useGameStore, type Mode } from '../store/gameStore';
import {
  dailyMissions,
  ECHO_SKIN,
  freshMissions,
  isUnlocked,
  rank,
  recommendLevel,
  SKINS,
  totalStars,
  xpForLevel,
  xpLevel,
  hintDelay,
} from '../game/profile';
import { echoSkillFor } from '../puzzle/duel';
import { DUELS, STORY, WORLDS, worldOf } from '../puzzle/levels';
import { sfx, unlockAudio } from '../game/audio';
import { Back, Check, Gear, Help, Lock, MapIcon, Shard, Shirt, Star } from './icons';
import { SettingsPanel } from './Play';

const tap = () => {
  unlockAudio();
  sfx.tap();
};

export function TopBar({ back }: { back?: () => void }) {
  const p = useGameStore((s) => s.profile);
  const [settings, setSettings] = useState(false);
  const lv = xpLevel(p.xp);
  const cur = xpForLevel(lv);
  const next = xpForLevel(lv + 1);
  const pct = Math.round(((p.xp - cur) / (next - cur)) * 100);
  const skin = SKINS[p.skin] ?? SKINS.lilac;
  return (
    <header className="topbar">
      {back ? (
        <button
          className="chip icon-btn"
          aria-label="Back"
          onClick={() => {
            tap();
            back();
          }}
        >
          <Back />
        </button>
      ) : null}
      <div className="badge">
        <div
          className="avatar"
          style={{ background: `radial-gradient(circle at 50% 40%, ${skin.glow}, ${skin.cloak} 70%)` }}
        >
          <span>{lv}</span>
        </div>
        <div className="badge-text">
          <b>{p.name}</b>
          <small>{rank(p.rating)}</small>
          <div className="xpbar" aria-label={`Level ${lv}, ${pct}% to next`}>
            <i style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>
      <div className="wallet">
        <span className="chip">
          <Star /> {totalStars(p)}
        </span>
        <span className="chip">
          <Shard /> {p.shards}
        </span>
        <button
          className="chip icon-btn"
          aria-label="Settings"
          onClick={() => {
            tap();
            setSettings(true);
          }}
        >
          <Gear />
        </button>
      </div>
      {settings && <SettingsPanel onClose={() => setSettings(false)} />}
    </header>
  );
}

const MODES: { id: Mode; title: string; sub: (r: number) => string; tag: string }[] = [
  { id: 'story', title: 'Dream Story', sub: () => '12 dreams · 3 worlds', tag: 'Single player' },
  {
    id: 'echo',
    title: 'Duel vs Echo',
    sub: (r) => `AI rival · ${Math.round(echoSkillFor(r, 'adaptive') * 100)}% strength`,
    tag: 'Human vs AI',
  },
  { id: 'local', title: 'Friend Duel', sub: () => 'Two players, one device', tag: 'Multiplayer' },
];

function Missions() {
  const p = useGameStore((s) => s.profile);
  const update = useGameStore((s) => s.updateProfile);
  useEffect(() => {
    if (p.missions.day === '') update((d) => freshMissions(d));
  }, [p.missions.day, update]);
  const list = dailyMissions();
  return (
    <section className="panel missions">
      <h3>Daily dreams</h3>
      {list.map((m) => {
        const got = Math.min(m.goal, p.missions.progress[m.id] ?? 0);
        const done = got >= m.goal;
        const claimed = p.missions.claimed.includes(m.id);
        return (
          <div key={m.id} className={`mission ${done ? 'done' : ''}`}>
            <div className="mission-text">
              <span>{m.text}</span>
              <div className="bar">
                <i style={{ width: `${(got / m.goal) * 100}%` }} />
              </div>
            </div>
            {claimed ? (
              <span className="claimed">
                <Check />
              </span>
            ) : (
              <button
                className="claim"
                disabled={!done}
                onClick={() => {
                  sfx.coin();
                  update((d) => {
                    freshMissions(d);
                    d.shards += m.reward;
                    d.missions.claimed.push(m.id);
                  });
                }}
              >
                <Shard size={14} /> {m.reward}
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
}

function DreamSense() {
  const p = useGameStore((s) => s.profile);
  const r = Math.round(p.rating);
  const echo = Math.round(echoSkillFor(p.rating, p.settings.echo) * 100);
  return (
    <section className="panel sense">
      <h3>Dream Sense</h3>
      <div className="sense-row">
        <div className="sense-ring" style={{ ['--v' as string]: `${r}` }}>
          <b>{r}</b>
        </div>
        <div>
          <b className="sense-rank">{rank(p.rating)}</b>
          <small>
            The AI reads how you solve. Lumi offers hints after {hintDelay(p.rating)}s; Echo plays at {echo}%.
          </small>
        </div>
      </div>
    </section>
  );
}

export function Lobby() {
  const p = useGameStore((s) => s.profile);
  const mode = useGameStore((s) => s.mode);
  const setMode = useGameStore((s) => s.setMode);
  const setScreen = useGameStore((s) => s.setScreen);
  const startStory = useGameStore((s) => s.startStory);
  const startDuel = useGameStore((s) => s.startDuel);
  const duelLevel = useGameStore((s) => s.duelLevel);
  const [help, setHelp] = useState(!p.intro);
  const next = recommendLevel(p);
  const nextLevel = STORY[next];
  const play = () => {
    tap();
    if (mode === 'story') startStory(next);
    else startDuel(mode, duelLevel);
  };
  return (
    <div className="screen lobby">
      <TopBar />
      <div className="lobby-left">
        <DreamSense />
        <Missions />
      </div>
      <div className="lobby-hero">
        <h1 className="logo">
          Dream<span>Play</span>
        </h1>
        <p className="tagline">Mira is lost in a dream inside a dream. Bend the impossible paths and wake her up.</p>
      </div>
      <div className="lobby-right">
        {MODES.map((m) => (
          <button
            key={m.id}
            className={`mode-card ${mode === m.id ? 'on' : ''}`}
            aria-pressed={mode === m.id}
            onClick={() => {
              tap();
              setMode(m.id);
            }}
          >
            <small>{m.tag}</small>
            <b>{m.title}</b>
            <span>{m.sub(p.rating)}</span>
          </button>
        ))}
        {mode !== 'story' && (
          <button
            className="arena-pick"
            onClick={() => {
              tap();
              setScreen('duelSetup');
            }}
          >
            Arena: {DUELS.find((d) => d.id === duelLevel)?.name} · change
          </button>
        )}
      </div>
      <nav className="lobby-nav">
        <button
          onClick={() => {
            tap();
            setScreen('map');
          }}
        >
          <MapIcon />
          <span>Dream map</span>
        </button>
        <button
          onClick={() => {
            tap();
            setScreen('wardrobe');
          }}
        >
          <Shirt />
          <span>Wardrobe</span>
        </button>
        <button
          onClick={() => {
            tap();
            setHelp(true);
          }}
        >
          <Help />
          <span>How to play</span>
        </button>
      </nav>
      <button className="play-btn" onClick={play}>
        <b>Play</b>
        <small>
          {mode === 'story'
            ? `${worldOf(nextLevel.world).name} · ${nextLevel.name}`
            : mode === 'echo'
              ? 'Duel the AI rival'
              : 'Pass and play'}
        </small>
      </button>
      {help && <HowTo onClose={() => setHelp(false)} />}
    </div>
  );
}

export function HowTo({ onClose }: { onClose: () => void }) {
  const update = useGameStore((s) => s.updateProfile);
  const close = () => {
    tap();
    update((d) => (d.intro = true));
    onClose();
  };
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="How to play">
      <div className="panel howto">
        <h2>How to play</h2>
        <ol>
          <li>
            <b>Tap a tile</b> and Mira walks there. Soft dots show where she can reach.
          </li>
          <li>
            <b>Tap golden wheels, levers and stars</b> to turn bridges, slide blocks and grow toys.
          </li>
          <li>
            <b>Trust your eyes.</b> In this dream, paths that look joined are joined, even if one is far above the
            other.
          </li>
          <li>
            <b>Pink plates</b> move things when Mira stops on them.
          </li>
          <li>
            <b>The AI is with you every step:</b> Lumi solves the dream alongside you for hints, Dream Sense adapts to
            how you play, and Echo is a rival who learns your level.
          </li>
        </ol>
        <button className="btn primary" onClick={close}>
          Let’s dream
        </button>
      </div>
    </div>
  );
}

export function MapScreen() {
  const p = useGameStore((s) => s.profile);
  const setScreen = useGameStore((s) => s.setScreen);
  const startStory = useGameStore((s) => s.startStory);
  const rec = recommendLevel(p);
  return (
    <div className="screen map">
      <TopBar back={() => setScreen('lobby')} />
      <div className="map-scroll">
        {WORLDS.map((w) => {
          const levels = STORY.map((l, i) => ({ l, i })).filter((x) => x.l.world === w.id);
          const got = levels.reduce((a, x) => a + (p.stars[x.l.id] ?? 0), 0);
          return (
            <section
              key={w.id}
              className="world-card"
              style={{ ['--a' as string]: w.sky[0], ['--b' as string]: w.sky[1] }}
            >
              <header>
                <div>
                  <h2>{w.name}</h2>
                  <p>{w.blurb}</p>
                </div>
                <span className="chip">
                  <Star /> {got}/{levels.length * 3}
                </span>
              </header>
              <div className="nodes">
                {levels.map(({ l, i }) => {
                  const open = isUnlocked(p, i);
                  const stars = p.stars[l.id] ?? 0;
                  return (
                    <button
                      key={l.id}
                      className={`node ${open ? '' : 'locked'} ${i === rec ? 'next' : ''}`}
                      disabled={!open}
                      onClick={() => {
                        tap();
                        startStory(i);
                      }}
                    >
                      <span className="node-num">{open ? i + 1 : <Lock />}</span>
                      <span className="node-name">{l.name}</span>
                      <span className="node-stars">
                        {[0, 1, 2].map((k) => (
                          <Star key={k} size={14} on={k < stars} />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export function DuelSetup() {
  const p = useGameStore((s) => s.profile);
  const mode = useGameStore((s) => s.mode);
  const setMode = useGameStore((s) => s.setMode);
  const duelLevel = useGameStore((s) => s.duelLevel);
  const setDuelLevel = useGameStore((s) => s.setDuelLevel);
  const setScreen = useGameStore((s) => s.setScreen);
  const startDuel = useGameStore((s) => s.startDuel);
  const update = useGameStore((s) => s.updateProfile);
  const opp = mode === 'story' ? 'echo' : mode;
  return (
    <div className="screen setup">
      <TopBar back={() => setScreen('lobby')} />
      <div className="setup-body">
        <section className="panel">
          <h3>Opponent</h3>
          <div className="seg">
            {(['echo', 'local'] as const).map((m) => (
              <button
                key={m}
                className={opp === m ? 'on' : ''}
                onClick={() => {
                  tap();
                  setMode(m);
                }}
              >
                {m === 'echo' ? 'Echo (AI)' : 'Friend, same device'}
              </button>
            ))}
          </div>
          {opp === 'echo' && (
            <>
              <h3>Echo’s strength</h3>
              <div className="seg">
                {(['adaptive', 'easy', 'hard'] as const).map((e) => (
                  <button
                    key={e}
                    className={p.settings.echo === e ? 'on' : ''}
                    onClick={() => {
                      tap();
                      update((d) => (d.settings.echo = e));
                    }}
                  >
                    {e === 'adaptive'
                      ? `Adaptive (${Math.round(echoSkillFor(p.rating, 'adaptive') * 100)}%)`
                      : e === 'easy'
                        ? 'Sleepy'
                        : 'Lucid'}
                  </button>
                ))}
              </div>
              <p className="note">
                Adaptive Echo reads your Dream Sense and plays just a little sharper than you. Record: {p.duels.won} won
                · {p.duels.lost} lost · {p.duels.drawn} drawn.
              </p>
            </>
          )}
        </section>
        <section className="panel">
          <h3>Arena</h3>
          <div className="arenas">
            {DUELS.map((d) => (
              <button
                key={d.id}
                className={`arena ${duelLevel === d.id ? 'on' : ''}`}
                style={{ ['--a' as string]: worldOf(d.world).sky[0], ['--b' as string]: worldOf(d.world).sky[1] }}
                onClick={() => {
                  tap();
                  setDuelLevel(d.id);
                }}
              >
                <b>{d.name}</b>
                <small>{d.guide?.[1]}</small>
              </button>
            ))}
          </div>
          <p className="note">
            Rules: take turns. Walk up to 3 tiles or move one mechanism. A mechanism that just moved is locked for one
            turn.
          </p>
        </section>
      </div>
      <button
        className="play-btn"
        onClick={() => {
          tap();
          startDuel(opp, duelLevel);
        }}
      >
        <b>Duel</b>
        <small>{opp === 'echo' ? `vs ${ECHO_SKIN.name}` : 'Mira vs Kai'}</small>
      </button>
    </div>
  );
}

export function Wardrobe() {
  const p = useGameStore((s) => s.profile);
  const update = useGameStore((s) => s.updateProfile);
  const setScreen = useGameStore((s) => s.setScreen);
  return (
    <div className="screen wardrobe">
      <TopBar back={() => setScreen('lobby')} />
      <div className="wardrobe-grid">
        {Object.entries(SKINS).map(([id, s]) => {
          const owned = p.skins.includes(id);
          const on = p.skin === id;
          const afford = p.shards >= s.price;
          return (
            <button
              key={id}
              className={`skin ${on ? 'on' : ''}`}
              disabled={!owned && !afford}
              onClick={() => {
                if (owned) {
                  tap();
                  update((d) => (d.skin = id));
                } else if (afford) {
                  sfx.coin();
                  update((d) => {
                    d.shards -= s.price;
                    d.skins.push(id);
                    d.skin = id;
                  });
                }
              }}
            >
              <span
                className="swatch"
                style={{ background: `radial-gradient(circle at 50% 35%, ${s.glow}, ${s.cloak} 65%)` }}
              />
              <b>{s.name}</b>
              <small>
                {on ? (
                  'Wearing'
                ) : owned ? (
                  'Tap to wear'
                ) : (
                  <>
                    <Shard size={12} /> {s.price}
                  </>
                )}
              </small>
            </button>
          );
        })}
      </div>
    </div>
  );
}
