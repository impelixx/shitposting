// Generative post covers in a risograph / paper-print style.
// Deterministic: the same slug always gives the same picture. Colors come from a palette that is either
// CSS variables (inline on the site, so covers follow the light/dark theme) or fixed hex (for OG images).

export const MOTIFS = ["horizon", "layers", "halftone", "contours", "engraving", "starmap"] as const;
export type Motif = (typeof MOTIFS)[number];
export type Palette = { paper: string; ink: string; a: string; b: string; c: string; d: string; e: string };

/** On-site palette: resolved by CSS (see --cov-* in global.css). */
export const CSS_PALETTE: Palette = {
  paper: "var(--cov-paper)", ink: "var(--cov-ink)", a: "var(--cov-a)", b: "var(--cov-b)", c: "var(--cov-c)", d: "var(--cov-d)", e: "var(--cov-e)",
};
/** Fixed palette for raster output (OG images). */
export const HEX_PALETTE: Palette = { paper: "#f4ecdc", ink: "#2a2520", a: "#d0582f", b: "#f0a73a", c: "#1f8fb0", d: "#9fd0f2", e: "#e9cf9a" };

function rng(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const f = (n: number) => n.toFixed(1);

let W = 800, H = 450, M = 450; // current canvas size; M = min side, motifs are laid out in fractions of these

function horizon(r: () => number, p: Palette) {
  const hy = H * (0.51 + r() * 0.16), sx = W * (0.18 + r() * 0.64), sr = M * (0.12 + r() * 0.12);
  let s = `<rect width="${W}" height="${H}" fill="${p.d}"/>`;
  s += `<circle cx="${f(sx)}" cy="${f(hy - sr * 0.35)}" r="${f(sr)}" fill="${p.b}"/>`;
  s += `<rect y="${f(hy)}" width="${W}" height="${f(H - hy)}" fill="${p.c}"/>`;
  // riso stripes on the water, thicker towards the viewer
  for (let y = hy + 8, k = 0; y < H; k++) { const t = 1.5 + k * 0.9; s += `<rect y="${f(y)}" width="${W}" height="${f(t)}" fill="${p.paper}" opacity=".28"/>`; y += t + 9 + k * 2.2; }
  // sun path on the water
  for (let i = 0; i < 7; i++) { const y = hy + 14 + i * 22, w = sr * (1.3 - i * 0.12) * (0.7 + r() * 0.6); s += `<rect x="${f(sx - w / 2)}" y="${f(y)}" width="${f(w)}" height="5" rx="2.5" fill="${p.b}" opacity=".85"/>`; }
  // tiny island with a palm
  if (r() > 0.35) {
    const ix = sx < W / 2 ? W * (0.68 + r() * 0.16) : W * (0.14 + r() * 0.16);
    const u = M / 450;
    s += `<ellipse cx="${f(ix)}" cy="${f(hy + 4)}" rx="${f(62 * u)}" ry="${f(14 * u)}" fill="${p.e}"/>`;
    s += `<path d="M${f(ix)} ${f(hy - 4)} q ${f(6 * u)} ${f(-40 * u)} ${f(22 * u)} ${f(-70 * u)}" stroke="${p.ink}" stroke-width="${f(6 * u)}" fill="none" stroke-linecap="round"/>`;
    for (let k = 0; k < 5; k++) { const a = -2.6 + k * 0.55; s += `<path d="M${f(ix + 22 * u)} ${f(hy - 74 * u)} q ${f(Math.cos(a) * 30 * u)} ${f((Math.sin(a) * 30 - 10) * u)} ${f(Math.cos(a) * 52 * u)} ${f((Math.sin(a) * 52 + 14) * u)}" stroke="${p.a}" stroke-width="${f(7 * u)}" fill="none" stroke-linecap="round"/>`; }
  }
  return s;
}

function layers(r: () => number, p: Palette) {
  const fills = [p.d, p.c, p.e, p.b, p.a];
  let s = `<rect width="${W}" height="${H}" fill="${p.paper}"/>`;
  const n = 5, ph = r() * 6, fr = 1.2 + r() * 1.6;
  for (let i = 0; i < n; i++) {
    const base = H * (0.15 + i * 0.17 + r() * 0.04), amp = M * (0.03 + r() * 0.06);
    let d = `M0 ${f(base)}`;
    for (let x = 0; x <= W; x += 20) d += ` L${x} ${f(base + Math.sin((x / W) * Math.PI * fr * 2 + ph + i * 0.9) * amp + Math.sin(x / 37 + i) * 4)}`;
    d += ` L${W} ${H} L0 ${H} Z`;
    s += `<path d="${d}" fill="${p.ink}" opacity=".16" transform="translate(0 7)"/><path d="${d}" fill="${fills[(i + Math.floor(r() * 5)) % fills.length]}"/>`;
  }
  return s;
}

function halftone(r: () => number, p: Palette) {
  const cx = W * (0.25 + r() * 0.5), cy = H * (0.27 + r() * 0.46), step = 17, wav = 0.02 + r() * 0.02, R1 = M * 0.67, R2 = M * 0.58;
  let s = `<rect width="${W}" height="${H}" fill="${p.paper}"/>`;
  for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) {
    const d = Math.hypot(x - cx, y - cy), k = Math.max(0, 1 - d / R1) * (0.65 + 0.35 * Math.sin(d * wav * 6));
    if (k > 0.05) s += `<circle cx="${x}" cy="${f(y)}" r="${f(k * step * 0.48)}" fill="${p.a}"/>`;
  }
  const ox = W - cx, oy = H - cy;
  for (let y = step; y < H; y += step) for (let x = step; x < W; x += step) {
    const k = Math.max(0, 1 - Math.hypot(x - ox, y - oy) / R2);
    if (k > 0.08) s += `<circle cx="${x}" cy="${y}" r="${f(k * step * 0.42)}" fill="${p.c}" opacity=".85"/>`;
  }
  return s;
}

function contours(r: () => number, p: Palette) {
  let s = `<rect width="${W}" height="${H}" fill="${p.paper}"/>`;
  const centers = [[W * (0.19 + r() * 0.27), H * (0.27 + r() * 0.44)], [W * (0.56 + r() * 0.31), H * (0.31 + r() * 0.44)]];
  const phases = Array.from({ length: 4 }, () => r() * 6.28);
  centers.forEach(([cx, cy], ci) => {
    for (let k = 1; k <= 13; k++) {
      const R = k * M * 0.042;
      let d = "";
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        const w = 1 + 0.14 * Math.sin(a * 3 + phases[0] + k * 0.25) + 0.08 * Math.sin(a * 5 + phases[1 + ci]) + 0.05 * Math.sin(a * 9 + k);
        d += `${i ? "L" : "M"}${f(cx + Math.cos(a) * R * w)} ${f(cy + Math.sin(a) * R * w * 0.82)}`;
      }
      s += `<path d="${d}Z" fill="none" stroke="${k % 4 === 0 ? p.a : p.ink}" stroke-width="${k % 4 === 0 ? 3 : 1.4}" opacity="${k % 4 === 0 ? 1 : 0.55}"/>`;
    }
    s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="12" fill="${ci ? p.c : p.b}"/>`;
  });
  return s;
}

/** Woodcut-style sea: dense parallel wave lines, thicker in the troughs, with one big swell. */
function engraving(r: () => number, p: Palette) {
  let s = `<rect width="${W}" height="${H}" fill="${p.paper}"/>`;
  const sx = W * (0.25 + r() * 0.5), sw = W * (0.35 + r() * 0.2), amp = M * (0.18 + r() * 0.1), ph = r() * 6;
  for (let y = H * 0.12, k = 0; y < H + 20; y += 9, k++) {
    let d = "";
    for (let x = -10; x <= W + 10; x += 10) {
      const swell = Math.exp(-(((x - sx) / sw) ** 2)) * amp * Math.max(0, 1 - Math.abs(y - H * 0.55) / (H * 0.6));
      d += `${x === -10 ? "M" : "L"}${x} ${f(y - swell + Math.sin(x / 34 + k * 0.6 + ph) * 3.5)}`;
    }
    s += `<path d="${d}" fill="none" stroke="${k % 7 === 3 ? p.a : p.ink}" stroke-width="${f(0.8 + (k % 3) * 0.55)}" opacity="${k % 7 === 3 ? 0.9 : 0.75}"/>`;
  }
  s += `<circle cx="${f(W * (0.12 + r() * 0.76))}" cy="${f(H * 0.13)}" r="${f(M * 0.07)}" fill="${p.a}"/>`;
  return s;
}

/** Star chart: ink-dark sky, star field, a couple of constellations and a crescent moon. */
function starmap(r: () => number, p: Palette) {
  let s = `<rect width="${W}" height="${H}" fill="${p.ink}"/>`;
  for (let i = 0; i < 160; i++) s += `<circle cx="${f(r() * W)}" cy="${f(r() * H)}" r="${f(0.6 + r() ** 3 * 2.4)}" fill="${p.paper}" opacity="${f(0.4 + r() * 0.6)}"/>`;
  for (let c = 0; c < 2; c++) {
    const cx = W * (0.2 + c * 0.45 + r() * 0.15), cy = H * (0.3 + r() * 0.4), pts: [number, number][] = [];
    for (let i = 0; i < 5 + Math.floor(r() * 3); i++) pts.push([cx + (r() - 0.5) * M * 0.6, cy + (r() - 0.5) * M * 0.45]);
    s += `<path d="${pts.map((q, i) => `${i ? "L" : "M"}${f(q[0])} ${f(q[1])}`).join("")}" fill="none" stroke="${p.b}" stroke-width="1.4" opacity=".7"/>`;
    pts.forEach((q) => { s += `<circle cx="${f(q[0])}" cy="${f(q[1])}" r="3.6" fill="${p.b}"/>`; });
  }
  const mx = W * (0.7 + r() * 0.2), my = H * 0.22, mr = M * 0.08;
  s += `<circle cx="${f(mx)}" cy="${f(my)}" r="${f(mr)}" fill="${p.paper}"/><circle cx="${f(mx + mr * 0.45)}" cy="${f(my - mr * 0.15)}" r="${f(mr)}" fill="${p.ink}"/>`;
  return s;
}

const DRAW: Record<Motif, (r: () => number, p: Palette) => string> = { horizon, layers, halftone, contours, engraving, starmap };

/** Returns a self-contained SVG string (default 800×450 viewBox, scales to any box via `slice`). */
export function coverSvg(seed: string, motif: Motif | "auto" = "auto", palette: Palette = CSS_PALETTE, grainId = "g", size: [number, number] = [800, 450]) {
  [W, H] = size; M = Math.min(W, H);
  const r = rng(seed);
  const m: Motif = motif === "auto" ? MOTIFS[Math.floor(r() * MOTIFS.length)] : motif;
  const id = `${grainId}-${seed.replace(/[^a-z0-9]/gi, "")}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true">`
    + `<defs><filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/>`
    + `<feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="table" tableValues="0 .22"/></feComponentTransfer></filter></defs>`
    + DRAW[m](r, palette)
    + `<rect width="${W}" height="${H}" filter="url(#${id})"/>`
    + `</svg>`;
}
