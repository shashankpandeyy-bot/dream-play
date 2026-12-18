/**
 * Every sound is synthesised with WebAudio: no audio files to load, nothing to fetch.
 * The context starts on the first tap (browsers block audio before a user gesture).
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicGain: GainNode | null = null;
let musicTimer: number | null = null;
let soundOn = true;
let musicOn = true;

function ac(): AudioContext | null {
  if (ctx) return ctx;
  try {
    const AC =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0;
    musicGain.connect(master);
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Call from a tap handler. */
export function unlockAudio() {
  const c = ac();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
  if (musicOn) startMusic();
}

export function setSound(on: boolean) {
  soundOn = on;
}

export function setMusic(on: boolean) {
  musicOn = on;
  if (on) startMusic();
  else stopMusic();
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.2, delay = 0, slide = 0) {
  const c = ac();
  if (!c || !master || !soundOn) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sfx = {
  tap: () => tone(660, 0.07, 'triangle', 0.12),
  step: () => tone(420 + Math.random() * 80, 0.06, 'sine', 0.08),
  turn: () => {
    tone(140, 0.25, 'triangle', 0.22, 0, 60);
    tone(280, 0.18, 'sine', 0.1, 0.08, 40);
  },
  grow: () => tone(220, 0.4, 'sine', 0.2, 0, 330),
  blocked: () => {
    tone(160, 0.14, 'square', 0.08);
    tone(120, 0.18, 'square', 0.08, 0.1);
  },
  illusion: () => {
    tone(880, 0.25, 'sine', 0.1);
    tone(1320, 0.3, 'sine', 0.07, 0.06);
  },
  hint: () => {
    tone(988, 0.18, 'sine', 0.12);
    tone(1318, 0.25, 'sine', 0.1, 0.1);
  },
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.5, 'triangle', 0.16, i * 0.09)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.45, 'triangle', 0.14, i * 0.14)),
  coin: () => {
    tone(1200, 0.08, 'square', 0.06);
    tone(1800, 0.16, 'square', 0.05, 0.06);
  },
  star: (i: number) => tone(700 + i * 220, 0.35, 'triangle', 0.16),
};

/* A slow, soft four-chord pad. */
const CHORDS = [
  [220, 277.2, 329.6],
  [196, 246.9, 329.6],
  [174.6, 220, 261.6],
  [196, 246.9, 293.7],
];

function startMusic() {
  const c = ac();
  if (!c || !musicGain || musicTimer !== null) return;
  musicGain.gain.cancelScheduledValues(c.currentTime);
  musicGain.gain.linearRampToValueAtTime(0.09, c.currentTime + 2);
  let i = 0;
  const play = () => {
    if (!ctx || !musicGain) return;
    const t = ctx.currentTime;
    for (const f of CHORDS[i % CHORDS.length]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      o.type = 'triangle';
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 10;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 1.6);
      g.gain.linearRampToValueAtTime(0.0001, t + 5.8);
      o.connect(lp).connect(g).connect(musicGain);
      o.start(t);
      o.stop(t + 6);
    }
    i++;
  };
  play();
  musicTimer = window.setInterval(play, 5000);
}

function stopMusic() {
  if (musicTimer !== null) window.clearInterval(musicTimer);
  musicTimer = null;
  if (ctx && musicGain) musicGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
}
