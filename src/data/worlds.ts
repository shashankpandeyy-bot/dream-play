export type WorldId = 'city' | 'hotel' | 'snow' | 'limbo';

export interface WorldPalette {
  id: WorldId;
  name: string;
  boss: string;
  /** Sky gradient: zenith, horizon, below-horizon. */
  sky: [string, string, string];
  fog: { color: string; near: number; far: number };
  hemi: { sky: string; ground: string; intensity: number };
  key: { color: string; intensity: number };
  glass: string;
  glassEdge: string;
  crystal: string;
  floor: string;
  accent: string;
}

/** The four dream layers. Values carried over from the v3 single-file build, which was tuned by eye. */
export const WORLDS: Record<WorldId, WorldPalette> = {
  city: {
    id: 'city', name: 'Folding City', boss: 'The Architect',
    sky: ['#2a1d6e', '#d06a86', '#ffc08a'],
    fog: { color: '#c97a92', near: 26, far: 150 },
    hemi: { sky: '#ffe0ea', ground: '#3a2a6c', intensity: 1.0 },
    key: { color: '#ffe0c0', intensity: 0.8 },
    glass: '#dff7ff', glassEdge: '#ffffff', crystal: '#4fe3ff', floor: '#2b2150', accent: '#ffd27a',
  },
  hotel: {
    id: 'hotel', name: 'Hotel of Hours', boss: 'The Warden',
    sky: ['#1a0a06', '#6a3018', '#d08a40'],
    fog: { color: '#2a120a', near: 12, far: 80 },
    hemi: { sky: '#ffd9a0', ground: '#2a0e06', intensity: 0.62 },
    key: { color: '#ffcf8a', intensity: 0.4 },
    glass: '#fff1d0', glassEdge: '#ffe9b0', crystal: '#3fe0d0', floor: '#5a1018', accent: '#ffcf7a',
  },
  snow: {
    id: 'snow', name: 'Frozen Fortress', boss: 'The Mirror',
    sky: ['#0b2340', '#3f78b8', '#bcdcf6'],
    fog: { color: '#9fc3e6', near: 20, far: 120 },
    hemi: { sky: '#dfefff', ground: '#3a5a88', intensity: 0.72 },
    key: { color: '#ffffff', intensity: 0.5 },
    glass: '#9fdcff', glassEdge: '#1f5fa8', crystal: '#ff3d7a', floor: '#a9c8e8', accent: '#ff7ab0',
  },
  limbo: {
    id: 'limbo', name: 'Limbo', boss: 'The Shade',
    sky: ['#05030c', '#3a1040', '#8a2a50'],
    fog: { color: '#2c0e30', near: 18, far: 125 },
    hemi: { sky: '#ffb3cc', ground: '#14061e', intensity: 0.9 },
    key: { color: '#ff9ab8', intensity: 0.7 },
    glass: '#ffd6e6', glassEdge: '#ffb3cc', crystal: '#ffc93c', floor: '#0c0818', accent: '#ff4e6a',
  },
};
