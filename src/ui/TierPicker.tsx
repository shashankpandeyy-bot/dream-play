import { useGameStore } from '../store/gameStore';
import { recommendLevel, tierStars } from '../game/profile';
import { PACKS, TIERS, type Tier } from '../puzzle/tiers';
import { sfx, unlockAudio } from '../game/audio';
import { Bulb, Close, Star } from './icons';
import { Dialog } from './dialog';

const STEP: Record<Tier, number> = { beginner: 1, intermediate: 2, pro: 3 };

/** What changes with the tier, in three words or fewer. */
export const hintsLine = (hints: number) =>
  hints === Infinity ? 'Hints any time' : hints === 0 ? 'No hints' : `${hints} hints per dream`;

export const packMax = (t: Tier) => PACKS[t].length * 3;

/** Difficulty meter: three rising spires, lit up to the tier's step. */
export function TierMeter({ tier, size = 1 }: { tier: Tier; size?: number }) {
  const n = STEP[tier];
  return (
    <svg
      className={`tier-meter meter-${tier}`}
      width={40 * size}
      height={20 * size}
      viewBox="0 0 40 20"
      aria-hidden="true"
      focusable="false"
    >
      {[0, 1, 2].map((i) => {
        const h = 9 + i * 5;
        const x = 2 + i * 13;
        return (
          <path
            key={i}
            d={`M${x} 19 L${x + 5} ${19 - h} L${x + 10} 19 Z`}
            className={i < n ? 'on' : 'off'}
            strokeLinejoin="round"
          />
        );
      })}
    </svg>
  );
}

/** "Choose your difficulty": one tap on a card starts the recommended dream of that pack. */
export function TierPicker({ onClose }: { onClose: () => void }) {
  const p = useGameStore((s) => s.profile);
  const startStory = useGameStore((s) => s.startStory);
  return (
    <Dialog label="Choose your difficulty" className="tier-sheet" onEscape={onClose} onBackdrop={onClose}>
      <header className="sheet-head">
        <div className="tier-head-text">
          <h2>Choose your difficulty</h2>
          <p className="sheet-sub">Each one is its own set of 12 dreams.</p>
        </div>
        <button className="icon-btn close-btn framed no-brk" aria-label="Close" onClick={onClose}>
          <Close />
        </button>
      </header>
      <div className="tier-cards">
        {TIERS.map((t, i) => {
          const pack = PACKS[t.id];
          const next = pack[recommendLevel(p, t.id)];
          const stars = tierStars(p, t.id);
          const max = packMax(t.id);
          const current = p.tier === t.id;
          const hints = hintsLine(t.hints);
          return (
            <button
              key={t.id}
              className={`tier-card tier-${t.id} framed rise ${current ? 'current' : ''}`}
              style={{ '--i': i } as React.CSSProperties}
              data-autofocus={current ? '' : undefined}
              aria-label={`${t.name}. ${t.tagline} ${hints}. ${stars} of ${max} stars. Next: ${next?.name ?? 'none'}${current ? '. Last played' : ''}`}
              onClick={() => {
                unlockAudio();
                sfx.tap();
                onClose();
                startStory(recommendLevel(p, t.id), t.id);
              }}
            >
              <span className="tier-main">
                <span className="tier-top">
                  <TierMeter tier={t.id} />
                  {current && <span className="tier-last">Last played</span>}
                </span>
                <b className="tier-name">{t.name}</b>
                <span className="tier-tag">{t.tagline}</span>
              </span>
              <span className="tier-facts">
                <span className="tier-fact">
                  <Bulb size={16} /> {hints}
                </span>
                <span className="tier-fact">
                  <Star size={16} /> {stars}/{max}
                </span>
                {next && (
                  <span className="tier-next">
                    Next: <b>{next.name}</b>
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </Dialog>
  );
}
