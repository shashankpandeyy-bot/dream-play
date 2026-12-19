import type { LookId } from './look';

/**
 * Paints each world's far backdrop into a transparent canvas: silhouettes, glows, cloud banks
 * and mist. The CSS sky gradient shows through everywhere the canvas is clear, so this only adds
 * depth layers. Painted once per world and size; it costs one textured quad per frame.
 */

type G = CanvasRenderingContext2D;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function glow(g: G, x: number, y: number, r: number, inner: string, outer: string) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

function blur(g: G, px: number) {
  g.filter = px > 0.2 ? `blur(${px.toFixed(1)}px)` : 'none';
}

/** A row of overlapping puffs along `y`, filled down to the bottom edge. */
function cloudBank(g: G, rnd: () => number, w: number, h: number, y: number, r: number, fill: string, shade?: string) {
  g.fillStyle = fill;
  g.beginPath();
  for (let x = -r; x < w + r; x += r * (0.7 + rnd() * 0.5)) {
    const rr = r * (0.65 + rnd() * 0.7);
    const yy = y - rnd() * r * 0.45;
    g.moveTo(x + rr, yy);
    g.arc(x, yy, rr, 0, Math.PI * 2);
  }
  g.rect(-r, y, w + 2 * r, h - y + r);
  g.fill();
  if (shade) {
    const grad = g.createLinearGradient(0, y - r, 0, h);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, shade);
    g.fillStyle = grad;
    g.globalCompositeOperation = 'source-atop';
    g.fillRect(0, y - r * 1.5, w, h);
    g.globalCompositeOperation = 'source-over';
  }
}

/** A storybook tower: body, band, conical (or domed) roof, a dark slit window. */
function tower(g: G, x: number, base: number, tw: number, th: number, color: string, dome = false, window?: string) {
  g.fillStyle = color;
  g.fillRect(x - tw / 2, base - th, tw, th + 2);
  g.fillRect(x - tw * 0.62, base - th - tw * 0.12, tw * 1.24, tw * 0.16);
  g.beginPath();
  if (dome) {
    g.arc(x, base - th - tw * 0.12, tw * 0.55, Math.PI, 0);
    g.moveTo(x, base - th - tw * 0.67);
    g.lineTo(x, base - th - tw * 1.05);
  } else {
    g.moveTo(x - tw * 0.66, base - th - tw * 0.1);
    g.lineTo(x, base - th - tw * 1.5);
    g.lineTo(x + tw * 0.66, base - th - tw * 0.1);
  }
  g.closePath();
  g.fill();
  if (dome) {
    g.fillRect(x - 1, base - th - tw * 1.05, 2, tw * 0.4);
  }
  if (window) {
    g.fillStyle = window;
    const ww = tw * 0.18;
    g.beginPath();
    g.roundRect(x - ww / 2, base - th * 0.82, ww, tw * 0.42, ww / 2);
    g.fill();
  }
}

function citadel(g: G, rnd: () => number, x0: number, x1: number, base: number, unit: number, color: string, win?: string) {
  const n = 3 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + 0.5 + (rnd() - 0.5) * 0.6) / n) * (x1 - x0);
    const tw = unit * (0.55 + rnd() * 0.5);
    const th = unit * (1.6 + rnd() * 2.8);
    tower(g, x, base, tw, th, color, rnd() < 0.3, win);
  }
  // A wall joining them.
  g.fillStyle = color;
  g.fillRect(x0, base - unit * 0.8, x1 - x0, unit * 0.8 + 2);
  for (let x = x0; x < x1; x += unit * 0.36) g.fillRect(x, base - unit * 0.98, unit * 0.2, unit * 0.2);
}

/* ---------------------------------------------------------------- worlds */

function palace(g: G, w: number, h: number) {
  const rnd = rng(11);
  const m = Math.min(w, h);
  const M = Math.max(w, h);
  const portrait = h > w;
  // Low sun, upper left: the key light's source.
  glow(g, w * 0.14, h * 0.1, M * 0.55, 'rgba(255,246,222,0.6)', 'rgba(255,240,214,0)');
  // Warm haze band toward the horizon.
  const band = g.createLinearGradient(0, h * 0.45, 0, h);
  band.addColorStop(0, 'rgba(255,226,204,0)');
  band.addColorStop(0.55, 'rgba(255,222,200,0.38)');
  band.addColorStop(1, 'rgba(255,214,196,0.1)');
  g.fillStyle = band;
  g.fillRect(0, h * 0.45, w, h * 0.55);

  const u = m * (portrait ? 0.05 : 0.045);
  const base = h * (portrait ? 0.84 : 0.8);
  // Far citadels, hazy.
  blur(g, m * 0.005);
  citadel(g, rnd, -w * 0.02, w * (portrait ? 0.34 : 0.28), base, u, 'rgba(232,170,166,0.36)');
  citadel(g, rnd, w * (portrait ? 0.66 : 0.72), w * 1.02, base - u * 0.4, u, 'rgba(226,164,172,0.34)');
  // Far cloud bank swallowing their feet.
  blur(g, m * 0.012);
  cloudBank(g, rnd, w, h, base + u * 0.2, u * 1.5, 'rgba(255,247,238,0.72)');
  // Nearer, taller towers at the edges.
  blur(g, m * 0.002);
  tower(g, w * 0.06, base + u * 1.2, u * 1.2, u * 5.6, 'rgba(224,146,134,0.5)', false, 'rgba(150,80,90,0.35)');
  tower(g, w * 0.95, base + u * 1.4, u * 1.05, u * 4.4, 'rgba(222,140,140,0.48)', true, 'rgba(150,80,90,0.35)');
  // Front cloud bank, bright tops, peachy undersides.
  blur(g, m * 0.004);
  cloudBank(g, rnd, w, h, h * (portrait ? 0.93 : 0.92), u * 2.1, 'rgba(255,251,245,0.95)', 'rgba(246,196,178,0.7)');
  // Two tiny floating islands far away.
  blur(g, m * 0.003);
  for (const [fx, fy, s] of [
    [0.82, 0.3, 1],
    [0.2, 0.42, 0.7],
  ] as const) {
    const x = w * fx;
    const y = h * fy;
    const r = u * 1.3 * s;
    g.fillStyle = 'rgba(214,150,150,0.3)';
    g.beginPath();
    g.moveTo(x - r, y);
    g.lineTo(x + r, y);
    g.lineTo(x + r * 0.2, y + r * 1.2);
    g.closePath();
    g.fill();
    tower(g, x - r * 0.2, y, r * 0.42, r * 1.2, 'rgba(240,190,180,0.32)');
  }
}

function toys(g: G, w: number, h: number) {
  const rnd = rng(23);
  const m = Math.min(w, h);
  const M = Math.max(w, h);
  const portrait = h > w;
  // The lamp, upper left, and its warm pool.
  glow(g, w * 0.04, -h * 0.02, M * 0.6, 'rgba(255,214,140,0.5)', 'rgba(255,200,120,0)');
  // Light beam slanting down to the right.
  blur(g, m * 0.025);
  const beam = g.createLinearGradient(w * 0.05, 0, w * 0.6, h);
  beam.addColorStop(0, 'rgba(255,226,160,0.3)');
  beam.addColorStop(0.6, 'rgba(255,226,160,0.1)');
  beam.addColorStop(1, 'rgba(255,226,160,0)');
  g.fillStyle = beam;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(w * 0.14, -h * 0.02);
  g.lineTo(w * (portrait ? 1.05 : 0.88), h * 1.02);
  g.lineTo(w * (portrait ? 0.3 : 0.32), h * 1.02);
  g.closePath();
  g.fill();

  const ink = 'rgba(6,44,52,0.62)';
  const edge = 'rgba(70,170,170,0.22)';
  const u = m * 0.11;
  // Giant alphabet blocks stacked at the left edge.
  blur(g, m * 0.004);
  const blocks: [number, number, number, number][] = portrait
    ? [
        [0.02, 1.0, 1.3, -0.05],
        [0.12, 1.0, 1.0, 0.04],
        [0.05, 1.0 - 0.16, 1.0, 0.12],
      ]
    : [
        [0.03, 1.0, 1.6, -0.05],
        [0.15, 1.0, 1.25, 0.04],
        [0.07, 1.0 - 0.23, 1.25, 0.1],
      ];
  for (const [bx, by, bs, rot] of blocks) {
    const s = u * bs;
    g.save();
    g.translate(w * bx + s / 2, h * by - s / 2);
    g.rotate(rot);
    g.fillStyle = ink;
    g.beginPath();
    g.roundRect(-s / 2, -s / 2, s, s, s * 0.1);
    g.fill();
    g.strokeStyle = edge;
    g.lineWidth = s * 0.04;
    g.beginPath();
    g.roundRect(-s * 0.4, -s * 0.4, s * 0.8, s * 0.8, s * 0.08);
    g.stroke();
    g.fillStyle = edge;
    g.font = `900 ${Math.round(s * 0.6)}px "Barlow Condensed", system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('ABC'[Math.floor(rnd() * 3)], 0, s * 0.04);
    g.restore();
  }
  // A giant pawn and a ball at the right edge.
  const px = w * (portrait ? 0.9 : 0.92);
  const pb = h * 1.01;
  const ps = u * (portrait ? 1.2 : 1.5);
  g.fillStyle = ink;
  g.beginPath();
  g.ellipse(px, pb - ps * 0.1, ps * 0.75, ps * 0.2, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(px - ps * 0.55, pb - ps * 0.15);
  g.quadraticCurveTo(px - ps * 0.2, pb - ps * 0.6, px - ps * 0.22, pb - ps * 1.5);
  g.lineTo(px + ps * 0.22, pb - ps * 1.5);
  g.quadraticCurveTo(px + ps * 0.2, pb - ps * 0.6, px + ps * 0.55, pb - ps * 0.15);
  g.fill();
  g.beginPath();
  g.ellipse(px, pb - ps * 1.5, ps * 0.42, ps * 0.1, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(px, pb - ps * 1.86, ps * 0.36, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(w * (portrait ? 0.68 : 0.78), h * 1.04, u * 1.1, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = edge;
  g.lineWidth = u * 0.12;
  g.beginPath();
  g.arc(w * (portrait ? 0.68 : 0.78), h * 1.04, u * 0.75, Math.PI * 1.1, Math.PI * 1.6);
  g.stroke();

  // A star mobile hanging from the ceiling.
  blur(g, m * 0.002);
  const mx = w * (portrait ? 0.72 : 0.78);
  const my = h * 0.17;
  const line = 'rgba(255,230,180,0.2)';
  g.strokeStyle = line;
  g.lineWidth = Math.max(1, m * 0.002);
  g.beginPath();
  g.moveTo(mx, 0);
  g.lineTo(mx, my);
  g.moveTo(mx - u * 0.9, my);
  g.lineTo(mx + u * 0.9, my);
  g.stroke();
  const star = (x: number, y: number, r: number) => {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
  };
  for (const [dx, dy] of [
    [-0.9, 0.5],
    [0.9, 0.75],
  ]) {
    g.beginPath();
    g.moveTo(mx + u * dx, my);
    g.lineTo(mx + u * dx, my + u * dy);
    g.stroke();
    g.fillStyle = 'rgba(255,226,160,0.26)';
    star(mx + u * dx, my + u * dy + u * 0.2, u * 0.22);
  }
  // Crescent moon in the middle of the mobile.
  g.fillStyle = 'rgba(255,226,160,0.24)';
  g.beginPath();
  g.arc(mx, my + u * 0.55, u * 0.3, 0, Math.PI * 2);
  g.fill();
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  g.arc(mx + u * 0.14, my + u * 0.48, u * 0.26, 0, Math.PI * 2);
  g.fill();
  g.globalCompositeOperation = 'source-over';
  g.beginPath();
  g.moveTo(mx, my);
  g.lineTo(mx, my + u * 0.25);
  g.stroke();

  // Floor shadow.
  blur(g, 0);
  const floor = g.createLinearGradient(0, h * 0.7, 0, h);
  floor.addColorStop(0, 'rgba(3,26,32,0)');
  floor.addColorStop(1, 'rgba(3,26,32,0.32)');
  g.fillStyle = floor;
  g.fillRect(0, h * 0.7, w, h * 0.3);
}

function ruins(g: G, w: number, h: number) {
  const rnd = rng(37);
  const m = Math.min(w, h);
  const M = Math.max(w, h);
  const portrait = h > w;
  // Stars.
  for (let i = 0; i < 90; i++) {
    const x = rnd() * w;
    const y = rnd() * h * 0.7;
    const r = m * (0.0012 + rnd() * 0.0022);
    g.fillStyle = `rgba(220,255,250,${(0.15 + rnd() * 0.5).toFixed(2)})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  // Moon and its glow, upper right (behind the board).
  const mx = w * (portrait ? 0.74 : 0.8);
  const my = h * (portrait ? 0.2 : 0.17);
  glow(g, mx, my, M * 0.45, 'rgba(150,240,230,0.3)', 'rgba(120,220,210,0)');
  glow(g, mx, my, m * 0.14, 'rgba(230,255,250,0.45)', 'rgba(200,255,245,0)');
  blur(g, m * 0.003);
  g.fillStyle = 'rgba(226,252,246,0.72)';
  g.beginPath();
  g.arc(mx, my, m * 0.04, 0, Math.PI * 2);
  g.fill();
  // A soft crater shadow so the moon isn't a flat disc.
  g.fillStyle = 'rgba(120,190,185,0.18)';
  g.beginPath();
  g.arc(mx + m * 0.012, my + m * 0.008, m * 0.034, 0, Math.PI * 2);
  g.fill();
  blur(g, 0);

  const u = m * (portrait ? 0.05 : 0.045);
  const base = h * (portrait ? 0.84 : 0.8);
  // Far ruins: a stepped temple and broken colonnades.
  blur(g, m * 0.004);
  const far = 'rgba(14,58,62,0.75)';
  g.fillStyle = far;
  const tx = w * (portrait ? 0.82 : 0.84);
  for (let i = 0; i < 5; i++) {
    const tw = u * (6 - i) * 1.1;
    g.fillRect(tx - tw / 2, base - u * (i + 1) * 0.9, tw, u * 0.9 + 1);
  }
  g.fillRect(tx - u * 0.6, base - u * 6.1, u * 1.2, u * 1.6);
  const colonnade = (x0: number, n: number, gap: number, hmax: number) => {
    for (let i = 0; i < n; i++) {
      const cx = x0 + i * gap;
      const ch = u * hmax * (0.45 + rnd() * 0.55);
      g.fillRect(cx - u * 0.28, base - ch, u * 0.56, ch);
      g.fillRect(cx - u * 0.4, base - ch - u * 0.18, u * 0.8, u * 0.2);
    }
    g.fillRect(x0 - u, base - u * 0.4, gap * n + u, u * 0.4 + 1);
  };
  colonnade(w * 0.02, portrait ? 3 : 5, u * 1.5, 5);
  // Mist over the far layer.
  blur(g, m * 0.04);
  for (const [y, a] of [
    [0.78, 0.16],
    [0.88, 0.2],
  ]) {
    g.fillStyle = `rgba(150,226,214,${a})`;
    g.beginPath();
    g.ellipse(w * 0.5, h * y, w * 0.75, h * 0.06, 0, 0, Math.PI * 2);
    g.fill();
  }
  // Near ruins: a broken arch on the left edge, a tall broken column on the right.
  blur(g, m * 0.0015);
  const near = 'rgba(4,24,28,0.88)';
  g.fillStyle = near;
  const ax = w * (portrait ? -0.02 : 0.02);
  const aw = u * 4.2;
  const ab = h * 1.01;
  g.fillRect(ax, ab - u * 6, u * 1, u * 6);
  g.fillRect(ax + aw - u, ab - u * 4.6, u * 1, u * 4.6);
  g.beginPath();
  g.arc(ax + aw / 2, ab - u * 6, aw / 2, Math.PI, Math.PI * 1.55);
  g.lineTo(ax + aw / 2 + u * 0.3, ab - u * 6 - aw / 2 + u * 0.6);
  g.arc(ax + aw / 2, ab - u * 6, aw / 2 - u, Math.PI * 1.5, Math.PI, true);
  g.closePath();
  g.fill();
  const cx = w * (portrait ? 0.95 : 0.965);
  g.beginPath();
  g.moveTo(cx - u * 0.7, h * 1.01);
  g.lineTo(cx - u * 0.7, h * 0.52);
  g.lineTo(cx - u * 0.2, h * 0.5);
  g.lineTo(cx + u * 0.1, h * 0.535);
  g.lineTo(cx + u * 0.7, h * 0.505);
  g.lineTo(cx + u * 0.7, h * 1.01);
  g.closePath();
  g.fill();
  // Moss on the near ruins.
  g.fillStyle = 'rgba(60,120,80,0.45)';
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.ellipse(cx - u * 0.6 + i * u * 0.24, h * 0.515 + (i % 2) * u * 0.08, u * 0.22, u * 0.08, 0, 0, Math.PI * 2);
    g.fill();
  }
  // Vines hanging from the top corners.
  g.strokeStyle = 'rgba(16,58,42,0.85)';
  g.lineCap = 'round';
  for (const [x0, dir] of [
    [0, 1],
    [w, -1],
  ] as const) {
    for (let i = 0; i < 4; i++) {
      const x = x0 + dir * (u * 0.4 + i * u * 0.9);
      const len = h * (0.1 + rnd() * 0.18);
      g.lineWidth = Math.max(1.5, u * 0.09);
      g.beginPath();
      g.moveTo(x, -2);
      g.bezierCurveTo(x + dir * u * 0.4, len * 0.4, x - dir * u * 0.3, len * 0.7, x + dir * u * 0.15, len);
      g.stroke();
      g.fillStyle = 'rgba(30,86,56,0.85)';
      for (let k = 1; k < 6; k++) {
        const t = k / 6;
        const lx = x + dir * Math.sin(t * 5) * u * 0.18;
        const ly = len * t;
        g.beginPath();
        g.ellipse(lx + (k % 2 ? u * 0.1 : -u * 0.1), ly, u * 0.13, u * 0.07, k % 2 ? 0.6 : -0.6, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  // Low mist in front.
  blur(g, m * 0.05);
  g.fillStyle = 'rgba(160,232,220,0.16)';
  g.beginPath();
  g.ellipse(w * 0.5, h * 1.0, w * 0.9, h * 0.09, 0, 0, Math.PI * 2);
  g.fill();
}

function lobby(g: G, w: number, h: number) {
  const rnd = rng(5);
  const m = Math.min(w, h);
  const portrait = h > w;
  for (let i = 0; i < 70; i++) {
    const x = rnd() * w;
    const y = rnd() * h * 0.75;
    g.fillStyle = `rgba(210,250,255,${(0.1 + rnd() * 0.35).toFixed(2)})`;
    g.beginPath();
    g.arc(x, y, m * (0.001 + rnd() * 0.002), 0, Math.PI * 2);
    g.fill();
  }
  const u = m * (portrait ? 0.045 : 0.04);
  // Distant floating islands with little towers.
  blur(g, m * 0.004);
  const isl = (fx: number, fy: number, s: number, a: number) => {
    const x = w * fx;
    const y = h * fy;
    const r = u * 2 * s;
    g.fillStyle = `rgba(120,200,206,${a})`;
    g.beginPath();
    g.moveTo(x - r, y);
    g.lineTo(x + r, y);
    g.lineTo(x + r * 0.55, y + r * 0.45);
    g.lineTo(x + r * 0.1, y + r * 1.25);
    g.lineTo(x - r * 0.4, y + r * 0.5);
    g.closePath();
    g.fill();
    tower(g, x - r * 0.35, y, r * 0.3, r * 0.9, `rgba(150,220,224,${a})`);
    tower(g, x + r * 0.3, y, r * 0.24, r * 0.55, `rgba(150,220,224,${a})`, true);
  };
  if (portrait) {
    isl(0.14, 0.33, 0.8, 0.16);
    isl(0.86, 0.43, 0.65, 0.13);
  } else {
    isl(0.36, 0.24, 0.7, 0.14);
    isl(0.66, 0.34, 0.85, 0.16);
    isl(0.5, 0.15, 0.45, 0.1);
  }
  // A soft cloud sea far below the island.
  blur(g, m * 0.02);
  cloudBank(g, rnd, w, h, h * (portrait ? 0.6 : 0.82), u * 2.4, 'rgba(150,214,222,0.16)');
  blur(g, m * 0.008);
  cloudBank(g, rnd, w, h, h * (portrait ? 0.68 : 0.9), u * 2, 'rgba(190,236,240,0.14)');
}

const PAINTERS: Record<LookId, (g: G, w: number, h: number) => void> = { palace, toys, ruins, lobby };

/** Paint a backdrop into `canvas` at its current size. */
export function paintBackdrop(canvas: HTMLCanvasElement, look: LookId) {
  const g = canvas.getContext('2d')!;
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.save();
  PAINTERS[look](g, canvas.width, canvas.height);
  g.restore();
}
