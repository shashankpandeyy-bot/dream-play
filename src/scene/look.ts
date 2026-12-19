import { Vector3 } from 'three';
import type { WorldId } from '../puzzle/types';

/**
 * Per-world look for the 3D scene: light rig, atmosphere and particle colours.
 * Gameplay hues (gold handles, pink plates, cyan Echo/dots) are never used at full
 * saturation here, so the board always reads first.
 */

export type LookId = WorldId | 'lobby';

export interface Look {
  /** Scene-side override of the world's tile-top colour (levels.ts stays the source otherwise). */
  top?: string;
  /** Warm key light from the upper left of the screen. */
  key: string;
  keyI: number;
  /** Cool fill from the right. */
  fill: string;
  fillI: number;
  /** Gentle rim from behind and above (tints block tops and character outlines). */
  rim: string;
  rimI: number;
  /** Hemisphere ambient. */
  sky: string;
  ground: string;
  hemiI: number;
  /** Colour that support pillars fade into at their feet. */
  haze: string;
  /** Ambient particles. */
  motes: 'motes' | 'dust' | 'fireflies';
  moteA: string;
  moteB: string;
  /** Footstep dust. */
  dust: string;
  /** Soft rim colour on characters. */
  charRim: string;
  exposure: number;
}

export const LOOKS: Record<LookId, Look> = {
  palace: {
    key: '#ffeed4',
    keyI: 2.2,
    fill: '#bfe2ff',
    fillI: 0.9,
    rim: '#ffd7e6',
    rimI: 0.4,
    sky: '#fff3e6',
    ground: '#8f9cc8',
    hemiI: 0.85,
    haze: '#f6dcc8',
    motes: 'motes',
    moteA: '#fff4d6',
    moteB: '#ffd9e6',
    dust: '#fff3e2',
    charRim: '#fff1dc',
    exposure: 0.96,
  },
  toys: {
    // The brief's butter-yellow tops matched the gold "tap me" colour (1.02:1), so tops are cream.
    top: '#fff1d6',
    key: '#ffe2b2',
    keyI: 2.7,
    fill: '#8fe0e6',
    fillI: 0.95,
    rim: '#ffcf96',
    rimI: 0.5,
    sky: '#fff1d6',
    ground: '#3f7d86',
    hemiI: 1.0,
    haze: '#155e68',
    motes: 'dust',
    moteA: '#ffe7a8',
    moteB: '#fff6dc',
    dust: '#fff0c8',
    charRim: '#ffe2a8',
    exposure: 1.0,
  },
  ruins: {
    key: '#ffe9c8',
    keyI: 2.2,
    fill: '#7fe6f0',
    fillI: 1.1,
    rim: '#9ff6ff',
    rimI: 0.6,
    sky: '#d6fff4',
    ground: '#1d4a4e',
    hemiI: 0.95,
    haze: '#0d2f34',
    motes: 'fireflies',
    moteA: '#e9ff9a',
    moteB: '#7ff2ff',
    dust: '#cfe8d8',
    charRim: '#a8f6ff',
    exposure: 1.0,
  },
  lobby: {
    key: '#fff0d8',
    keyI: 2.6,
    fill: '#9fe6ff',
    fillI: 1.0,
    rim: '#ffd0f0',
    rimI: 0.7,
    sky: '#fff4ea',
    ground: '#4f6a9a',
    hemiI: 1.0,
    haze: '#2a5c6c',
    motes: 'motes',
    moteA: '#fff0c4',
    moteB: '#9feaff',
    dust: '#fff3e2',
    charRim: '#ffe6c4',
    exposure: 1.02,
  },
};

/** Screen axes of the fixed isometric camera (it always looks along -(1,1,1)). */
export const SCREEN_U = new Vector3(1, 0, -1).normalize();
export const SCREEN_V = new Vector3(-1, 2, -1).normalize();
export const VIEW_D = new Vector3(1, 1, 1).normalize();

/** Light directions, chosen in screen terms: key from the upper left, fill from the right, rim from behind. */
export const KEY_DIR = new Vector3(-0.3, 1, 0.62).normalize().multiplyScalar(30);
export const FILL_DIR = new Vector3(1, 0.4, -0.25).normalize().multiplyScalar(30);
export const RIM_DIR = new Vector3(-0.7, 0.75, -0.7).normalize().multiplyScalar(30);
