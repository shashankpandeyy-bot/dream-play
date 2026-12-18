/** Small inline icons (no icon font, nothing to load). */
type P = { size?: number };
const svg = (size: number, children: React.ReactNode, vb = '0 0 24 24') => (
  <svg width={size} height={size} viewBox={vb} aria-hidden="true" focusable="false">
    {children}
  </svg>
);

export const Star = ({ size = 18, on = true }: P & { on?: boolean }) =>
  svg(
    size,
    <path
      d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z"
      fill={on ? '#ffd23f' : 'rgba(255,255,255,.18)'}
      stroke={on ? '#c98a00' : 'rgba(255,255,255,.25)'}
      strokeWidth="1.2"
      strokeLinejoin="round"
    />,
  );

export const Shard = ({ size = 18 }: P) =>
  svg(
    size,
    <>
      <path d="M12 2l7 7-7 13-7-13z" fill="#5ce1ff" stroke="#1b8fb5" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M5 9h14M12 2l-3 7 3 13 3-13z" fill="none" stroke="#1b8fb5" strokeWidth="1" opacity=".7" />
    </>,
  );

const stroke = (d: string) => (
  <path d={d} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
);

export const Back = ({ size = 22 }: P) => svg(size, stroke('M15 5l-7 7 7 7'));
export const Pause = ({ size = 22 }: P) => svg(size, stroke('M9 5v14M15 5v14'));
export const Undo = ({ size = 22 }: P) => svg(size, stroke('M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3'));
export const Restart = ({ size = 22 }: P) => svg(size, stroke('M4 12a8 8 0 108-8 8.5 8.5 0 00-6 2.5L4 8M4 3v5h5'));
export const Bulb = ({ size = 22 }: P) =>
  svg(size, stroke('M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z'));
export const Gear = ({ size = 22 }: P) =>
  svg(
    size,
    stroke(
      'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
    ),
  );
export const MapIcon = ({ size = 22 }: P) => svg(size, stroke('M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14'));
export const Shirt = ({ size = 22 }: P) => svg(size, stroke('M8 3l-5 3 2 5 3-1v11h8V10l3 1 2-5-5-3a4 4 0 01-8 0z'));
export const Help = ({ size = 22 }: P) =>
  svg(size, stroke('M9.1 9a3 3 0 015.8 1c0 2-3 3-3 3M12 17h.01M12 22a10 10 0 100-20 10 10 0 000 20z'));
export const Lock = ({ size = 18 }: P) => svg(size, stroke('M6 11h12v10H6zM8 11V7a4 4 0 018 0v4'));
export const Check = ({ size = 18 }: P) => svg(size, stroke('M5 12l5 5L20 7'));
export const Bolt = ({ size = 18 }: P) => svg(size, <path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="currentColor" />);
