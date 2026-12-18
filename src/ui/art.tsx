import { useId } from 'react';
import type { Skin } from '../game/profile';

/*
 * Small inline-SVG illustrations for the 2D UI: mode cards, coach portraits, world emblems and the
 * wardrobe figure. Original shapes only, no images to load. Each gradient gets a unique id so the
 * same picture can appear twice on one screen.
 */

const useUid = () => useId().replace(/[^a-zA-Z0-9_-]/g, '');

const hidden = { 'aria-hidden': true, focusable: false } as const;

/* ------------------------------------------------------------------ mode cards */

export function StoryArt() {
  const u = useUid();
  return (
    <svg viewBox="0 0 80 64" className="art" {...hidden}>
      <defs>
        <radialGradient id={`${u}g`} cx="50%" cy="55%" r="55%">
          <stop offset="0" stopColor="#ffe9a8" stopOpacity=".55" />
          <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${u}d`} cx="50%" cy="70%" r="60%">
          <stop offset="0" stopColor="#fffbe8" />
          <stop offset="1" stopColor="#ffd36b" />
        </radialGradient>
      </defs>
      <circle cx="40" cy="34" r="30" fill={`url(#${u}g)`} />
      <path d="M8 26c2-4 8-4 9 0 3-1 6 1 5 4H7c-2 0-2-3 1-4z" fill="#fff" opacity=".55" />
      <path d="M16 42l24-12 24 12-24 12z" fill="#fbe8cf" />
      <path d="M16 42l24 12v7L16 49z" fill="#e48b7b" />
      <path d="M40 54l24-12v7L40 61z" fill="#c26a5d" />
      <path d="M31 16h14v24a7 3 0 01-14 0z" fill="#fbe8cf" />
      <path d="M38 16h7v24a7 3 0 01-7 3z" fill="#e9cfb3" />
      <path d="M29 17L38 2l9 15c-4 2-14 2-18 0z" fill="#ff7a59" />
      <path d="M38 2l9 15c-2 1-5 1.5-9 1.5z" fill="#e0603f" />
      <circle cx="38" cy="2.6" r="2" fill="#ffcf3a" />
      <circle cx="38" cy="36" r="9" fill={`url(#${u}g)`} />
      <path d="M34.5 42v-6a3.5 3.5 0 017 0v6z" fill={`url(#${u}d)`} />
      <path d="M52 30l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" fill="#fff4c2" />
    </svg>
  );
}

export function EchoArt() {
  const u = useUid();
  return (
    <svg viewBox="0 0 80 64" className="art" {...hidden}>
      <defs>
        <radialGradient id={`${u}g`} cx="50%" cy="45%" r="55%">
          <stop offset="0" stopColor="#5cf2ff" stopOpacity=".5" />
          <stop offset="1" stopColor="#5cf2ff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${u}c`} x1="0" x2="1">
          <stop offset="0" stopColor="#3a2a6e" />
          <stop offset="1" stopColor="#1c1238" />
        </linearGradient>
      </defs>
      <circle cx="40" cy="30" r="30" fill={`url(#${u}g)`} />
      <path d="M40 4c9 10 15 26 18 52-10 5-26 5-36 0 3-26 9-42 18-52z" fill={`url(#${u}c)`} />
      <path d="M22 56c10 5 26 5 36 0" fill="none" stroke="#5cf2ff" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="40" cy="28" rx="9" ry="10" fill="#0d0820" />
      <path d="M30.5 25c3-3 6-3 9.5-1 3.5-2 6.5-2 9.5 1-.6 5-3 8-9.5 9-6.5-1-8.9-4-9.5-9z" fill="#eef4ff" />
      <path d="M33.5 26.5l4 1.6M46.5 26.5l-4 1.6" stroke="#5cf2ff" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="40" cy="4.6" r="2" fill="#5cf2ff" />
      <path d="M60 14l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" fill="#bff8ff" />
      <path d="M18 40l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="#bff8ff" opacity=".8" />
    </svg>
  );
}

function MiniDreamer({ x, cloak, trim, flip }: { x: number; cloak: string; trim: string; flip?: boolean }) {
  return (
    <g transform={`translate(${x} 0)${flip ? ' scale(-1 1)' : ''}`}>
      <path d="M0 26L-12 56c8 4 16 4 24 0z" fill={cloak} />
      <path d="M0 26L12 56c-4 2-8 2.6-12 2.6z" fill="#000" opacity=".16" />
      <path d="M-12 56c8 4 16 4 24 0" fill="none" stroke={trim} strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="0" cy="25" r="7" fill="#ffe6d2" />
      <path d="M-7 25c0-5 3-8 7-8s7 3 7 8c-2-2-4-3-7-3s-5 1-7 3z" fill="#ffd36b" />
      <circle cx="-2.4" cy="26" r="1" fill="#2a1d4f" />
      <circle cx="2.4" cy="26" r="1" fill="#2a1d4f" />
      <path d="M-8 20L1 3l8 17c-5 2-12 2-17 0z" fill={cloak} />
      <circle cx="1" cy="3.4" r="2.2" fill={trim} />
    </g>
  );
}

export function FriendArt() {
  const u = useUid();
  return (
    <svg viewBox="0 0 80 64" className="art" {...hidden}>
      <defs>
        <radialGradient id={`${u}g`} cx="50%" cy="55%" r="55%">
          <stop offset="0" stopColor="#ffb36b" stopOpacity=".45" />
          <stop offset="1" stopColor="#ffb36b" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="40" cy="34" r="30" fill={`url(#${u}g)`} />
      <ellipse cx="40" cy="59" rx="30" ry="3.4" fill="#000" opacity=".2" />
      <MiniDreamer x={24} cloak="#8f7bff" trim="#ffd25a" />
      <MiniDreamer x={56} cloak="#ff8a3d" trim="#5a3fa8" flip />
      <path d="M40 30l1.4 3.6 3.6 1.4-3.6 1.4L40 40l-1.4-3.6-3.6-1.4 3.6-1.4z" fill="#ffe08a" />
    </svg>
  );
}

/* ------------------------------------------------------------------ coach portraits */

export function Portrait({ who }: { who: 'lumi' | 'echo' | 'kai' }) {
  const u = useUid();
  if (who === 'echo')
    return (
      <svg viewBox="0 0 48 48" className="portrait-art" {...hidden}>
        <defs>
          <radialGradient id={`${u}b`} cx="50%" cy="40%" r="65%">
            <stop offset="0" stopColor="#3b2b74" />
            <stop offset="1" stopColor="#140c2c" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="24" fill={`url(#${u}b)`} />
        <path d="M24 6c7 7 11 18 13 36-8 4-18 4-26 0 2-18 6-29 13-36z" fill="#241848" />
        <path d="M15 22c3-3 6-3 9-1 3-2 6-2 9 1-.6 5-3 8-9 9-6-1-8.4-4-9-9z" fill="#eef4ff" />
        <path d="M17.6 23.6l3.6 1.4M30.4 23.6l-3.6 1.4" stroke="#5cf2ff" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M11 42c8 4 18 4 26 0" fill="none" stroke="#5cf2ff" strokeWidth="2" />
      </svg>
    );
  if (who === 'kai')
    return (
      <svg viewBox="0 0 48 48" className="portrait-art" {...hidden}>
        <defs>
          <radialGradient id={`${u}b`} cx="50%" cy="40%" r="65%">
            <stop offset="0" stopColor="#ffd08a" />
            <stop offset="1" stopColor="#e2672c" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="24" fill={`url(#${u}b)`} />
        <path d="M10 48c2-10 7-14 14-14s12 4 14 14z" fill="#ff8a3d" />
        <circle cx="24" cy="26" r="10" fill="#ffe6d2" />
        <path d="M14 26c0-7 4-11 10-11s10 4 10 11c-3-3-6-4-10-4s-7 1-10 4z" fill="#6b3a1f" />
        <circle cx="20.5" cy="27.5" r="1.4" fill="#2a1d4f" />
        <circle cx="27.5" cy="27.5" r="1.4" fill="#2a1d4f" />
        <path d="M21 31.5c2 1.4 4 1.4 6 0" fill="none" stroke="#c0563a" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M12 19L25 2l11 17c-7 3-17 3-24 0z" fill="#ff8a3d" />
        <path d="M12 19c7 3 17 3 24 0" fill="none" stroke="#2a1d4f" strokeWidth="2" />
      </svg>
    );
  return (
    <svg viewBox="0 0 48 48" className="portrait-art" {...hidden}>
      <defs>
        <radialGradient id={`${u}b`} cx="50%" cy="45%" r="60%">
          <stop offset="0" stopColor="#2e7c86" />
          <stop offset="1" stopColor="#0c3540" />
        </radialGradient>
        <radialGradient id={`${u}o`} cx="45%" cy="40%" r="55%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".45" stopColor="#fff3b0" />
          <stop offset="1" stopColor="#ffcf3a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="24" cy="24" r="24" fill={`url(#${u}b)`} />
      <circle cx="24" cy="24" r="17" fill={`url(#${u}o)`} />
      <circle cx="24" cy="24" r="8.5" fill="#fffdf3" />
      <circle cx="21.2" cy="23.4" r="1.3" fill="#3b2a12" />
      <circle cx="26.8" cy="23.4" r="1.3" fill="#3b2a12" />
      <path d="M38 9l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" fill="#fff4c2" />
      <path d="M10 33l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" fill="#fff4c2" />
    </svg>
  );
}

/* ------------------------------------------------------------------ world emblems */

export function WorldEmblem({ world }: { world: string }) {
  if (world === 'toys')
    return (
      <svg viewBox="0 0 40 40" className="emblem" {...hidden}>
        <path d="M8 14l12-6 12 6-12 6z" fill="#ffe28a" />
        <path d="M8 14l12 6v14L8 28z" fill="#f08a24" />
        <path d="M20 20l12-6v14l-12 6z" fill="#d06d12" />
        <path d="M11 27.5l3-9 3 9M12 24.5h4" fill="none" stroke="#fff4d6" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M23 26l6-3" stroke="#ffd25a" strokeWidth="1.6" opacity=".7" />
      </svg>
    );
  if (world === 'ruins')
    return (
      <svg viewBox="0 0 40 40" className="emblem" {...hidden}>
        <circle cx="20" cy="17" r="9" fill="#ffcf6b" opacity=".28" />
        <path d="M7 35V16a13 13 0 0126 0v19h-6V17a7 7 0 00-14 0v18z" fill="#6f837e" />
        <path d="M7 16a13 13 0 0126 0h-6a7 7 0 00-14 0z" fill="#7fae7a" />
        <path d="M20 11v4" stroke="#3e4f4b" strokeWidth="1.4" />
        <rect x="17.5" y="15" width="5" height="6" rx="1.4" fill="#ffcf6b" />
        <path d="M4 35h32" stroke="#4b5d59" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  return (
    <svg viewBox="0 0 40 40" className="emblem" {...hidden}>
      <path d="M5 30c1-3 5-3 6-1 2-1 5 0 4 3H5z" fill="#fff" opacity=".8" />
      <path d="M14 15h12v18H14z" fill="#fbe8cf" />
      <path d="M20 15h6v18h-6z" fill="#e9cfb3" />
      <path d="M12 16L20 3l8 13c-4 1.4-12 1.4-16 0z" fill="#ff7a59" />
      <circle cx="20" cy="3.4" r="1.8" fill="#ffcf3a" />
      <path d="M18 33v-5a2 2 0 014 0v5z" fill="#fff3c4" />
      <path d="M10 33h20" stroke="#e48b7b" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/* ------------------------------------------------------------------ wardrobe figure */

export function DreamerFigure({ skin }: { skin: Skin }) {
  const u = useUid();
  return (
    <svg viewBox="0 0 100 120" className="figure" {...hidden}>
      <defs>
        <radialGradient id={`${u}h`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={skin.glow} stopOpacity=".75" />
          <stop offset="1" stopColor={skin.glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="58" r="46" fill={`url(#${u}h)`} />
      <ellipse cx="50" cy="111" rx="26" ry="4.5" fill="#000" opacity=".28" />
      <path d="M50 50L24 104c9 6 43 6 52 0z" fill={skin.cloak} />
      <path d="M50 50l26 54c-7 4-17 5-26 5z" fill="#000" opacity=".18" />
      <path d="M24 104c9 6 43 6 52 0" fill="none" stroke={skin.trim} strokeWidth="4" strokeLinecap="round" />
      <path d="M38 76c8 3 16 3 24 0" fill="none" stroke={skin.trim} strokeWidth="2" opacity=".6" />
      <circle cx="50" cy="46" r="13" fill="#ffe6d2" />
      <path d="M37 47c0-9 5-14 13-14s13 5 13 14c-1 4-3 7-4 9 0-6-2-10-9-11-7 1-9 5-9 11-1-2-3-5-4-9z" fill="#ffd36b" />
      <circle cx="45.4" cy="48" r="1.8" fill="#2a1d4f" />
      <circle cx="54.6" cy="48" r="1.8" fill="#2a1d4f" />
      <ellipse cx="42.6" cy="52" rx="2.2" ry="1.3" fill="#ff9fb0" opacity=".6" />
      <ellipse cx="57.4" cy="52" rx="2.2" ry="1.3" fill="#ff9fb0" opacity=".6" />
      <path d="M33 39L52 6l15 33c-10 4-24 4-34 0z" fill={skin.cloak} />
      <path d="M52 6l15 33c-5 2-10 2.6-15 2.6z" fill="#000" opacity=".14" />
      <path d="M33 39c10 4 24 4 34 0" fill="none" stroke={skin.trim} strokeWidth="3" strokeLinecap="round" />
      <circle cx="52" cy="6.6" r="4.6" fill={skin.trim} />
      <path d="M80 30l1.4 3.6 3.6 1.4-3.6 1.4L80 40l-1.4-3.6-3.6-1.4 3.6-1.4z" fill={skin.glow} />
    </svg>
  );
}

/* ------------------------------------------------------------------ dream sense */

export function DuelArt() {
  return (
    <svg viewBox="0 0 40 40" className="emblem" {...hidden}>
      <circle cx="13" cy="20" r="9" fill="#8f7bff" />
      <circle cx="27" cy="20" r="9" fill="#2a1d4f" stroke="#5cf2ff" strokeWidth="1.6" />
      <path d="M20 12l1.6 5 5 1.6-5 1.6-1.6 5-1.6-5-5-1.6 5-1.6z" fill="#ffd84a" />
    </svg>
  );
}
