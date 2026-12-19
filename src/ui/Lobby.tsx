import { useEffect, useState, type CSSProperties } from 'react';
import { useGameStore, type Mode } from '../store/gameStore';
import type { Profile } from '../game/profile';
import {
  dailyMissions,
  ECHO_SKIN,
  freshMissions,
  isUnlocked,
  rank,
  recommendLevel,
  SKINS,
  tierStars,
  xpForLevel,
  xpLevel,
  hintDelay,
} from '../game/profile';
import { echoSkillFor, DUEL_STEPS, DUEL_TURN_LIMIT } from '../puzzle/duel';
import { DUELS, WORLDS, worldOf } from '../puzzle/levels';
import { PACKS, TIERS, tierInfo, type Tier } from '../puzzle/tiers';
import { TierMeter, TierPicker, packMax } from './TierPicker';
import { sfx, unlockAudio } from '../game/audio';
import {
  Back,
  Bulb,
  Check,
  Door,
  Footsteps,
  Gear,
  Help,
  Lock,
  MapIcon,
  Plate,
  PlayTri,
  Plus,
  Shard,
  Shirt,
  Sparkle,
  Star,
} from './icons';
import { DreamerFigure, EchoArt, FriendArt, Portrait, StoryArt, WorldEmblem } from './art';
import { Dialog } from './dialog';
import { SettingsPanel } from './Play';

const tap = () => {
  unlockAudio();
  sfx.tap();
};

/** CSS custom properties typed loosely enough for inline styles. */
const vars = (v: Record<string, string | number>) => v as CSSProperties;


/* ------------------------------------------------------------------ top bar */

export function TopBar({ back }: { back?: () => void }) {
  const p = useGameStore((s) => s.profile);
  const screen = useGameStore((s) => s.screen);
  const setScreen = useGameStore((s) => s.setScreen);
  const [settings, setSettings] = useState(false);
  const lv = xpLevel(p.xp);
  const cur = xpForLevel(lv);
  const next = xpForLevel(lv + 1);
  const into = Math.max(0, p.xp - cur);
  const need = next - cur;
  const pct = Math.round((into / need) * 100);
  const skin = SKINS[p.skin] ?? SKINS.lilac;
  const stars = tierStars(p, p.tier);
  const maxStars = packMax(p.tier);
  return (
    <>
      <header className="topbar rise" style={vars({ '--i': 0 })}>
        {back ? (
          <button
            className="icon-btn glass-solid framed no-brk"
            aria-label="Back"
            onClick={() => {
              tap();
              back();
            }}
          >
            <Back />
          </button>
        ) : null}
        <div className="badge glass-solid framed no-brk">
          <div className="avatar" style={vars({ '--glow': skin.glow, '--cloak': skin.cloak })}>
            <DreamerFigure skin={skin} />
          </div>
          <span className="lv-badge" aria-hidden="true">
            {lv}
          </span>
          <div className="badge-text">
            <b>{p.name}</b>
            <small>{rank(p.rating)}</small>
            <div className="xp">
              <div
                className="xpbar"
                role="progressbar"
                aria-label={`Level ${lv} experience`}
                aria-valuemin={0}
                aria-valuemax={need}
                aria-valuenow={into}
              >
                <i style={{ width: `${pct}%` }} />
              </div>
              <span className="xp-num">
                {into}/{need} XP
              </span>
            </div>
          </div>
        </div>
        <div className="wallet">
          <span
            className="pill glass-solid framed no-brk"
            aria-label={`${stars} of ${maxStars} ${tierInfo(p.tier).name} stars`}
          >
            <Star size={20} />
            <b>{stars}</b>
            <small>/{maxStars}</small>
          </span>
          {screen === 'wardrobe' ? (
            <span className="pill glass-solid framed no-brk" aria-label={`${p.shards} dream shards`}>
              <Shard size={20} />
              <b>{p.shards}</b>
            </span>
          ) : (
            <button
              className="pill pill-btn glass-solid framed no-brk"
              aria-label={`${p.shards} dream shards. Open the Wardrobe`}
              onClick={() => {
                tap();
                setScreen('wardrobe');
              }}
            >
              <Shard size={20} />
              <b>{p.shards}</b>
              <span className="pill-plus" aria-hidden="true">
                <Plus />
              </span>
            </button>
          )}
          <button
            className="icon-btn glass-solid framed no-brk"
            aria-label="Settings"
            onClick={() => {
              tap();
              setSettings(true);
            }}
          >
            <Gear />
          </button>
        </div>
      </header>
      {settings && <SettingsPanel onClose={() => setSettings(false)} />}
    </>
  );
}

/* ------------------------------------------------------------------ lobby cards */

const MODES: { id: Mode; title: string; sub: (p: Profile, next: number) => string; tag: string }[] = [
  {
    id: 'story',
    title: 'Dream Story',
    sub: (p, n) => `Dream ${n + 1} of ${PACKS[p.tier].length} · 3 worlds`,
    tag: 'Solo',
  },
  {
    id: 'echo',
    title: 'Duel vs Echo',
    sub: (p) => `AI rival · ${Math.round(echoSkillFor(p.rating, p.settings.echo, p.tier) * 100)}% strength`,
    tag: 'Vs AI',
  },
  { id: 'local', title: 'Friend Duel', sub: () => 'Two players, one device', tag: '2 players' },
];

const MODE_ART: Record<Mode, () => React.ReactNode> = {
  story: () => <StoryArt />,
  echo: () => <EchoArt />,
  local: () => <FriendArt />,
};

function useMissions() {
  const p = useGameStore((s) => s.profile);
  const update = useGameStore((s) => s.updateProfile);
  useEffect(() => {
    if (p.missions.day === '') update((d) => freshMissions(d));
  }, [p.missions.day, update]);
  const list = dailyMissions().map((m) => {
    const got = Math.min(m.goal, p.missions.progress[m.id] ?? 0);
    return { m, got, done: got >= m.goal, claimed: p.missions.claimed.includes(m.id) };
  });
  return { list, update };
}

function MissionList() {
  const { list, update } = useMissions();
  return (
    <ul className="mission-list">
      {list.map(({ m, got, done, claimed }) => (
        <li key={m.id} className={`mission ${done ? 'done' : ''} ${claimed ? 'claimed' : ''}`}>
          <div className="mission-text">
            <span>{m.text}</span>
            <div className="mission-meter">
              <div className="bar">
                <i style={{ width: `${(got / m.goal) * 100}%` }} />
              </div>
              <small>
                {got}/{m.goal}
              </small>
            </div>
          </div>
          {claimed ? (
            <span className="claimed-mark" aria-label="Claimed">
              <Check />
            </span>
          ) : (
            <button
              className={`claim framed no-brk ${done ? 'ready' : ''}`}
              disabled={!done}
              aria-label={done ? `Claim ${m.reward} shards` : `${m.reward} shards when done`}
              onClick={() => {
                sfx.coin();
                update((d) => {
                  freshMissions(d);
                  d.shards += m.reward;
                  d.missions.claimed.push(m.id);
                });
              }}
            >
              <Shard size={15} /> {m.reward}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

function MissionsCard() {
  const { list } = useMissions();
  const claimed = list.filter((x) => x.claimed).length;
  return (
    <section className="glass framed missions rise" style={vars({ '--i': 3 })}>
      <header className="card-head">
        <h3>Daily dreams</h3>
        <span className="count-chip">
          {claimed}/{list.length}
        </span>
      </header>
      <MissionList />
    </section>
  );
}

/** Phone: a compact summary that opens the full list in a sheet. */
function MissionsButton({ onOpen }: { onOpen: () => void }) {
  const { list } = useMissions();
  const claimed = list.filter((x) => x.claimed).length;
  const ready = list.filter((x) => x.done && !x.claimed).length;
  return (
    <button
      className="missions-mini glass framed no-brk rise"
      style={vars({ '--i': 3 })}
      aria-label={`Daily dreams: ${claimed} of ${list.length} claimed${ready ? `, ${ready} ready to claim` : ''}`}
      onClick={() => {
        tap();
        onOpen();
      }}
    >
      {ready > 0 && (
        <span className="mm-badge" aria-hidden="true">
          {ready}
        </span>
      )}
      <span className="mm-head">
        <b>Daily dreams</b>
        <small>
          {claimed}/{list.length}
        </small>
      </span>
      <span className="mm-bars" aria-hidden="true">
        {list.map(({ m, got, done }) => (
          <i key={m.id} className={done ? 'done' : ''}>
            <em style={{ width: `${(got / m.goal) * 100}%` }} />
          </i>
        ))}
      </span>
      <span className={`mm-foot ${ready ? 'ready' : ''}`}>{ready ? `${ready} ready to claim` : 'See goals'}</span>
    </button>
  );
}

function DreamSense() {
  const p = useGameStore((s) => s.profile);
  const r = Math.round(p.rating);
  const echo = Math.round(echoSkillFor(p.rating, p.settings.echo, p.tier) * 100);
  const noHints = tierInfo(p.tier).hints === 0;
  return (
    <section className="glass framed sense rise" style={vars({ '--i': 2 })}>
      <header className="card-head">
        <h3>Dream Sense</h3>
        <span className="ai-chip">AI</span>
      </header>
      <div className="sense-row">
        <div className="sense-ring" style={vars({ '--v': r })} role="img" aria-label={`Dream Sense ${r} of 100`}>
          <b>{r}</b>
        </div>
        <div className="sense-info">
          <b className="sense-rank">{rank(p.rating)}</b>
          <span className="stat">
            <Bulb size={16} /> {noHints ? 'No hints in Pro' : `Hints after ${hintDelay(p.rating)}s`}
          </span>
          <span className="stat">
            <Sparkle size={14} /> Echo plays at {echo}%
          </span>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ lobby */

export function Lobby() {
  const p = useGameStore((s) => s.profile);
  const mode = useGameStore((s) => s.mode);
  const setMode = useGameStore((s) => s.setMode);
  const setScreen = useGameStore((s) => s.setScreen);
  const startDuel = useGameStore((s) => s.startDuel);
  const duelLevel = useGameStore((s) => s.duelLevel);
  const [help, setHelp] = useState(!p.intro);
  const [goals, setGoals] = useState(false);
  const [picker, setPicker] = useState(false);
  const tier = tierInfo(p.tier);
  const pack = PACKS[p.tier];
  const next = recommendLevel(p);
  const nextLevel = pack[next];
  const nextWorld = worldOf(nextLevel.world);
  const nextStars = p.stars[nextLevel.id] ?? 0;
  const arena = DUELS.find((d) => d.id === duelLevel) ?? DUELS[0];
  // Story always asks for a difficulty first; duels start straight away.
  const play = () => {
    tap();
    if (mode === 'story') setPicker(true);
    else startDuel(mode, duelLevel);
  };
  return (
    <div className="screen lobby">
      <TopBar />
      <div className="lobby-hero rise" style={vars({ '--i': 1 })}>
        <h1 className="logo">
          <span className="logo-a">Dream</span>
          <span className="logo-b">Play</span>
        </h1>
        <p className="tagline glass-solid framed no-brk">Bend impossible paths. Wake Mira up.</p>
      </div>

      <div className="lobby-left">
        <DreamSense />
        <MissionsCard />
        <MissionsButton onOpen={() => setGoals(true)} />
      </div>

      <div className="lobby-right">
        {MODES.map((m, i) => (
          <button
            key={m.id}
            className={`mode-card glass framed rise mode-${m.id} ${mode === m.id ? 'on' : ''}`}
            style={vars({ '--i': 2 + i })}
            aria-pressed={mode === m.id}
            onClick={() => {
              tap();
              setMode(m.id);
              if (m.id === 'story') setPicker(true);
            }}
          >
            <span className="mode-text">
              <span className="tag">{m.tag}</span>
              <b>{m.title}</b>
              <small>{m.sub(p, next)}</small>
              {m.id === 'story' && (
                <span className={`mode-tier tier-${p.tier}`}>
                  <TierMeter tier={p.tier} size={0.7} />
                  {tier.name}
                  <span className="mt-stars">
                    · {tierStars(p, p.tier)}/{packMax(p.tier)}
                    <Star size={12} />
                  </span>
                </span>
              )}
            </span>
            <span className="mode-art">{MODE_ART[m.id]()}</span>
          </button>
        ))}
      </div>

      {mode === 'story' ? (
        <div className="lobby-context up-next glass framed no-brk rise" style={vars({ '--i': 5 })}>
          <span className="ctx-emblem">
            <WorldEmblem world={nextLevel.world} />
          </span>
          <span className="ctx-text">
            <small>
              Up next · {tier.name} {next + 1}/{pack.length}
            </small>
            <b>{nextLevel.name}</b>
            <span className="ctx-stars" aria-label={`${nextStars} of 3 stars`}>
              {[0, 1, 2].map((k) => (
                <Star key={k} size={14} on={k < nextStars} />
              ))}
              <em>{nextWorld.name}</em>
            </span>
          </span>
        </div>
      ) : (
        <button
          className="lobby-context arena-pick glass framed no-brk rise"
          style={vars({ '--i': 5 })}
          onClick={() => {
            tap();
            setScreen('duelSetup');
          }}
        >
          <span className="ctx-emblem">
            <WorldEmblem world={arena.world} />
          </span>
          <span className="ctx-text">
            <small>Arena</small>
            <b>{arena.name}</b>
          </span>
          <span className="ctx-change">Change</span>
        </button>
      )}

      <nav className="lobby-nav rise" style={vars({ '--i': 6 })}>
        <button
          className="nav-btn glass-solid framed no-brk"
          onClick={() => {
            tap();
            setScreen('map');
          }}
        >
          <MapIcon size={24} />
          <span>Dream map</span>
        </button>
        <button
          className="nav-btn glass-solid framed no-brk"
          onClick={() => {
            tap();
            setScreen('wardrobe');
          }}
        >
          <Shirt size={24} />
          <span>Wardrobe</span>
        </button>
        <button
          className="nav-btn glass-solid framed no-brk"
          onClick={() => {
            tap();
            setHelp(true);
          }}
        >
          <Help size={24} />
          <span>How to play</span>
        </button>
      </nav>

      <div className="play-wrap rise" style={vars({ '--i': 7 })}>
        <button className="play-btn" onClick={play}>
          <span className="play-text">
            <b>Play</b>
            <small>
              {mode === 'story' ? (
                `${tier.name} · ${nextLevel.name}`
              ) : mode === 'echo' ? (
                `vs Echo · ${arena.name}`
              ) : (
                `Mira vs Kai · ${arena.name}`
              )}
            </small>
          </span>
          <span className="play-icon" aria-hidden="true">
            <PlayTri size={30} />
          </span>
        </button>
      </div>

      {help && <HowTo onClose={() => setHelp(false)} />}
      {picker && <TierPicker onClose={() => setPicker(false)} />}
      {goals && (
        <Dialog label="Daily dreams" className="goals" onEscape={() => setGoals(false)} onBackdrop={() => setGoals(false)}>
          <h2>Daily dreams</h2>
          <p className="sheet-sub">New goals every day. Claim shards for the Wardrobe.</p>
          <MissionList />
          <button className="btn primary framed" onClick={() => setGoals(false)}>
            Done
          </button>
        </Dialog>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ how to play */

const STEPS: { icon: React.ReactNode; tone: string; title: string; text: string }[] = [
  { icon: <Footsteps size={20} />, tone: 'cream', title: 'Tap a tile', text: 'and Mira walks there. Soft dots show where she can reach.' },
  {
    icon: <Gear size={20} />,
    tone: 'gold',
    title: 'Tap golden wheels, levers and stars',
    text: 'to turn bridges, slide blocks and grow toys.',
  },
  {
    icon: <Sparkle size={18} />,
    tone: 'cream',
    title: 'Trust your eyes.',
    text: 'In this dream, paths that look joined are joined, even if one is far above the other.',
  },
  { icon: <Plate size={20} />, tone: 'pink', title: 'Pink plates', text: 'move things when Mira stops on them.' },
  {
    icon: <Bulb size={20} />,
    tone: 'cyan',
    title: 'The AI is with you every step:',
    text: 'Lumi solves the dream alongside you for hints, Dream Sense adapts to how you play, and Echo is a rival who learns your level.',
  },
];

export function HowTo({ onClose }: { onClose: () => void }) {
  const update = useGameStore((s) => s.updateProfile);
  const close = () => {
    tap();
    update((d) => (d.intro = true));
    onClose();
  };
  return (
    <Dialog label="How to play" className="howto" onEscape={close}>
      <header className="sheet-hero">
        <span className="sheet-portrait">
          <Portrait who="lumi" />
        </span>
        <div>
          <h2>How to play</h2>
          <p className="sheet-sub">Guide Mira to the glowing door.</p>
        </div>
      </header>
      <ol className="steps">
        {STEPS.map((s, i) => (
          <li key={i} className="rise" style={vars({ '--i': i + 1 })}>
            <span className={`step-icon tone-${s.tone}`}>{s.icon}</span>
            <span>
              <b>{s.title}</b> {s.text}
            </span>
          </li>
        ))}
      </ol>
      <button className="btn primary framed" data-autofocus onClick={close}>
        Let’s dream
      </button>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ dream map */

export function MapScreen() {
  const p = useGameStore((s) => s.profile);
  const setScreen = useGameStore((s) => s.setScreen);
  const startStory = useGameStore((s) => s.startStory);
  const [tier, setTier] = useState<Tier>(p.tier);
  const pack = PACKS[tier];
  const rec = recommendLevel(p, tier);
  const total = tierStars(p, tier);
  const maxStars = packMax(tier);
  return (
    <div className={`screen map map-${tier}`}>
      <TopBar back={() => setScreen('lobby')} />
      <div className="map-scroll">
        <header className="screen-head rise" style={vars({ '--i': 1 })}>
          <h2>Dream map</h2>
          <span className="head-meter" aria-label={`${total} of ${maxStars} stars`}>
            <Star size={18} />
            <b>{total}</b>/{maxStars}
            <span className="bar">
              <i style={{ width: `${(total / maxStars) * 100}%` }} />
            </span>
          </span>
        </header>
        <div className="tier-tabs rise" role="tablist" aria-label="Difficulty" style={vars({ '--i': 1 })}>
          {TIERS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tier === t.id}
              className={`tier-tab tier-${t.id} framed no-brk ${tier === t.id ? 'on' : ''}`}
              onClick={() => {
                tap();
                setTier(t.id);
              }}
            >
              <TierMeter tier={t.id} size={0.8} />
              <span>{t.name}</span>
              <small>
                {tierStars(p, t.id)}/{packMax(t.id)}
              </small>
            </button>
          ))}
        </div>
        {WORLDS.map((w, wi) => {
          const levels = pack.map((l, i) => ({ l, i })).filter((x) => x.l.world === w.id);
          if (!levels.length) return null;
          const got = levels.reduce((a, x) => a + (p.stars[x.l.id] ?? 0), 0);
          const max = levels.length * 3;
          const worldOpen = isUnlocked(p, levels[0].i, tier);
          return (
            <section
              key={`${tier}-${w.id}`}
              className={`world-card glass framed rise world-${w.id} ${worldOpen ? '' : 'sealed'}`}
              style={vars({ '--a': w.sky[0], '--b': w.sky[1], '--accent': w.accent, '--i': 2 + wi })}
            >
              <header className="world-head">
                <span className="world-emblem">
                  <WorldEmblem world={w.id} />
                </span>
                <div className="world-title">
                  <small>
                    World {wi + 1} · Dreams {levels[0].i + 1}–{levels[levels.length - 1].i + 1}
                  </small>
                  <h2>{w.name}</h2>
                  <p>{w.blurb}</p>
                </div>
                <div className="world-progress" aria-label={`${got} of ${max} stars`}>
                  <span>
                    <Star size={18} on={got > 0} /> {got}/{max}
                  </span>
                  <div className="bar">
                    <i style={{ width: `${(got / max) * 100}%` }} />
                  </div>
                </div>
              </header>
              <div className="path" style={vars({ '--n': levels.length })}>
                <svg className="path-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  {levels.slice(1).map(({ i }, k) => {
                    const x0 = ((k + 0.5) / levels.length) * 100;
                    const x1 = ((k + 1.5) / levels.length) * 100;
                    const y0 = k % 2 === 0 ? 0 : 100;
                    return (
                      <line
                        key={i}
                        x1={x0}
                        y1={y0}
                        x2={x1}
                        y2={100 - y0}
                        className={isUnlocked(p, i, tier) ? 'lit' : ''}
                        vectorEffect="non-scaling-stroke"
                      />
                    );
                  })}
                </svg>
                {levels.map(({ l, i }, k) => {
                  const open = isUnlocked(p, i, tier);
                  const stars = p.stars[l.id] ?? 0;
                  const isNext = i === rec;
                  return (
                    <button
                      key={l.id}
                      className={`hex-node ${open ? '' : 'locked'} ${isNext ? 'next' : ''} ${stars > 0 ? 'solved' : ''} ${k % 2 ? 'low' : ''}`}
                      disabled={!open}
                      aria-label={
                        open
                          ? `Dream ${i + 1}, ${l.name}, ${stars} of 3 stars${isNext ? ', recommended' : ''}`
                          : `Dream ${i + 1}, ${l.name}, locked: clear ${pack[i - 1]?.name ?? 'the dream before'} first`
                      }
                      onClick={() => {
                        tap();
                        startStory(i, tier);
                      }}
                    >
                      {isNext && <span className="next-tag">Next</span>}
                      <span className="hex">
                        <span className="hex-in">{open ? i + 1 : <Lock size={20} />}</span>
                      </span>
                      <span className="node-stars">
                        {[0, 1, 2].map((s) => (
                          <Star key={s} size={14} on={s < stars} />
                        ))}
                      </span>
                      <span className="node-name">{l.name}</span>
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

/* ------------------------------------------------------------------ duel setup */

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
        <header className="screen-head rise" style={vars({ '--i': 1 })}>
          <h2>Duel setup</h2>
        </header>
        <section className="glass framed setup-card rise" style={vars({ '--i': 2 })}>
          <h3>Opponent</h3>
          <div className="opp-row">
            {(['echo', 'local'] as const).map((m) => (
              <button
                key={m}
                className={`opp-card glass-solid framed no-brk ${opp === m ? 'on' : ''}`}
                aria-pressed={opp === m}
                onClick={() => {
                  tap();
                  setMode(m);
                }}
              >
                <span className="opp-portrait">
                  <Portrait who={m === 'echo' ? 'echo' : 'kai'} />
                </span>
                <span className="opp-text">
                  <b>{m === 'echo' ? 'Echo (AI)' : 'Friend'}</b>
                  <small>{m === 'echo' ? 'Learns your level' : 'Same device, take turns'}</small>
                </span>
              </button>
            ))}
          </div>
          {opp === 'echo' && (
            <>
              <h3>Echo’s strength</h3>
              <div className="seg" role="group" aria-label="Echo’s strength">
                {(['easy', 'adaptive', 'hard'] as const).map((e) => (
                  <button
                    key={e}
                    className={`framed no-brk ${p.settings.echo === e ? 'on' : ''}`}
                    aria-pressed={p.settings.echo === e}
                    onClick={() => {
                      tap();
                      update((d) => (d.settings.echo = e));
                    }}
                  >
                    {e === 'adaptive'
                      ? `Adaptive (${Math.round(echoSkillFor(p.rating, 'adaptive', p.tier) * 100)}%)`
                      : e === 'easy'
                        ? 'Sleepy'
                        : 'Lucid'}
                  </button>
                ))}
              </div>
              <p className="note">Adaptive Echo reads your Dream Sense and plays just a little sharper than you.</p>
              <div className="record" aria-label="Your record against Echo">
                <span className="rec win">
                  <b>{p.duels.won}</b> won
                </span>
                <span className="rec loss">
                  <b>{p.duels.lost}</b> lost
                </span>
                <span className="rec draw">
                  <b>{p.duels.drawn}</b> drawn
                </span>
              </div>
            </>
          )}
        </section>
        <section className="glass framed setup-card rise" style={vars({ '--i': 3 })}>
          <h3>Arena</h3>
          <div className="arenas">
            {DUELS.map((d) => (
              <button
                key={d.id}
                className={`arena glass-solid framed no-brk ${duelLevel === d.id ? 'on' : ''}`}
                aria-pressed={duelLevel === d.id}
                style={vars({ '--a': worldOf(d.world).sky[0], '--b': worldOf(d.world).sky[1] })}
                onClick={() => {
                  tap();
                  setDuelLevel(d.id);
                }}
              >
                <span className="arena-swatch" aria-hidden="true" />
                <span className="arena-emblem">
                  <WorldEmblem world={d.world} />
                </span>
                <span className="arena-text">
                  <b>{d.name}</b>
                  <small>{d.guide?.[1]}</small>
                </span>
              </button>
            ))}
          </div>
          <ul className="rules">
            <li>
              <Footsteps size={16} /> Walk up to {DUEL_STEPS} tiles, or move one mechanism
            </li>
            <li>
              <Lock size={16} /> A mechanism that just moved rests for one turn
            </li>
            <li>
              <Door size={16} /> First through the door wins. After {DUEL_TURN_LIMIT} turns, the closer dreamer wins
            </li>
          </ul>
        </section>
      </div>
      <div className="play-wrap rise" style={vars({ '--i': 4 })}>
        <button
          className="play-btn"
          onClick={() => {
            tap();
            startDuel(opp, duelLevel);
          }}
        >
          <span className="play-text">
            <b>Duel</b>
            <small>{opp === 'echo' ? `vs ${ECHO_SKIN.name}` : 'Mira vs Kai'}</small>
          </span>
          <span className="play-icon" aria-hidden="true">
            <PlayTri size={30} />
          </span>
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ wardrobe */

export function Wardrobe() {
  const p = useGameStore((s) => s.profile);
  const update = useGameStore((s) => s.updateProfile);
  const setScreen = useGameStore((s) => s.setScreen);
  return (
    <div className="screen wardrobe">
      <TopBar back={() => setScreen('lobby')} />
      <div className="wardrobe-body">
        <header className="screen-head rise" style={vars({ '--i': 1 })}>
          <h2>Wardrobe</h2>
          <p>Pick Mira’s cloak. Earn shards from dreams, duels and daily goals.</p>
        </header>
        <div className="wardrobe-grid">
          {Object.entries(SKINS).map(([id, s], i) => {
            const owned = p.skins.includes(id);
            const on = p.skin === id;
            const afford = p.shards >= s.price;
            return (
              <button
                key={id}
                className={`skin-card glass framed rise ${on ? 'on' : ''} ${owned ? 'owned' : afford ? 'buy' : 'short'}`}
                style={vars({ '--i': 2 + i, '--glow': s.glow, '--cloak': s.cloak })}
                disabled={!owned && !afford}
                aria-pressed={on}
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
                <span className="skin-stage">
                  <DreamerFigure skin={s} />
                </span>
                <b>{s.name}</b>
                <span className="skin-state">
                  {on ? (
                    <>
                      <Check size={14} /> Wearing
                    </>
                  ) : owned ? (
                    'Tap to wear'
                  ) : (
                    <>
                      <Shard size={14} /> {s.price}
                    </>
                  )}
                </span>
                {!owned && !afford && <small className="skin-need">Need {s.price - p.shards} more</small>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
