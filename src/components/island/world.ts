// shared world math: noise, island heightfield, scroll timeline, sky palette.
import * as THREE from "three";

/* ── noise ───────────────────────────────────────── */
function hash(x: number, y: number) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
export function noise2(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
export function fbm(x: number, y: number, oct = 4) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * noise2(x * f, y * f); f *= 2.03; a *= 0.5; }
  return s;
}
export const ss = (e0: number, e1: number, x: number) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
export const lerp = THREE.MathUtils.lerp;

/* ── island ──────────────────────────────────────── */
export const HILL = { x: -1.4, z: -1.5 };
export function islandHeight(x: number, z: number) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  const wob = 1 + 0.1 * Math.sin(a * 2 + 0.5) + 0.06 * Math.sin(a * 5 + 1.3) + 0.06 * fbm(Math.cos(a) * 1.7 + 7, Math.sin(a) * 1.7 + 3, 3);
  const rr = r / (4.6 * wob);
  const shelf = 1 - ss(0.5, 1.2, rr);
  // plateau → long gentle beach → underwater slope
  const beach = 1 - ss(0.45, 0.98, rr), under = 1 - ss(0.9, 1.35, rr);
  let h = -1.5 + under * 1.55 + beach * 0.45;
  h += 0.95 * Math.exp(-((x - HILL.x) ** 2 + (z - HILL.z) ** 2) / 2.8) * shelf;
  h += 0.16 * fbm(x * 0.5 + 10, z * 0.5, 4) * shelf;
  h += 0.035 * fbm(x * 2.6, z * 2.6, 2) * shelf;
  return h;
}
export function grassMask(x: number, z: number, h = islandHeight(x, z)) {
  return ss(0.62, 0.85, h) * ss(-0.25, 0.15, fbm(x * 0.9 + 3, z * 0.9 - 4, 3));
}

/** Walk outwards from the centre along an angle until the ground drops to `targetH`. */
export function spotAt(angle: number, targetH: number) {
  const dx = Math.cos(angle), dz = Math.sin(angle);
  let r = 0;
  while (r < 7 && islandHeight(dx * r, dz * r) > targetH) r += 0.02;
  return { x: dx * r, z: dz * r };
}

export const PALMS = [
  { x: -0.9, z: -1.3, h: 4.6, lean: 1.1, rot: 0.35, seed: 0 },
];
/* ── daylight (single mood, no night) ─────────────── */
export const DAY = {
  horizon: new THREE.Color("#d9e7ef"), mid: new THREE.Color("#93bfe3"), zenith: new THREE.Color("#3f7cc8"),
  sun: new THREE.Color("#fff4e2"), haze: new THREE.Color("#dde8ee"),
};
export const NIGHT = {
  horizon: new THREE.Color("#2b3160"), mid: new THREE.Color("#1a1f45"), zenith: new THREE.Color("#0a0d24"),
  moon: new THREE.Color("#dfe6ff"), haze: new THREE.Color("#262d58"),
};
export const MOON_DIR = new THREE.Vector3(-0.45, 0.5, -0.74).normalize();
/** Shared scene mood: 0 = sunny day, 1 = night. `target` follows the site theme, `night` eases towards it. */
export const mood = { night: 0, target: 0 };
/** Wind with gusts: `s` = current strength 0..1, `dir` = direction on the XZ plane, `drift` = integrated travel for particles/clouds. */
export const wind = { s: 0.15, gust: 0, until: 0, next: 4, dir: new THREE.Vector2(0.85, 0.45).normalize(), drift: 0 };
// debug hook (?debug in the URL): lets tooling sample live wind/crab state
export const DEBUG = typeof window !== "undefined" && new URLSearchParams(location.search).has("debug");
if (DEBUG) (window as unknown as { __island?: object }).__island = { wind, mood };

export function updateWind(t: number, dt: number) {
  if (t > wind.next) { wind.until = t + 2 + Math.random() * 2.5; wind.next = wind.until + 5 + Math.random() * 8; }
  const target = t < wind.until ? 0.45 : 0;
  wind.gust += (target - wind.gust) * Math.min(1, dt * (target ? 0.8 : 0.45)); // gusts swell in and die away slowly
  wind.s = 0.14 + wind.gust + Math.sin(t * 0.9) * 0.025 + Math.sin(t * 2.3) * 0.012;
  wind.drift += dt * (0.25 + wind.s * 1.4);
}
export const SUN_DIR = new THREE.Vector3(0.6, 0.72, 0.42).normalize();

/* ── scroll timeline: 0 = cover, 1 = melted into the page ─ */
export const rise = (t: number) => ss(0, 1, t);
export const melt = (t: number) => ss(0.22, 0.6, t);

/* glsl value noise, shared by shaders */
export const GLSL_NOISE = /* glsl */ `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), f.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), f.x), f.y); }
float fbm2(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p *= 2.03; a *= .5; } return s; }
`;

/* ── beach props (positions shared with the crab so it walks around them) ── */
export const PROPS = {
  sign: spotAt(1.95, 0.3),
  driftwood: spotAt(0.55, 0.1),
  starfish: [spotAt(1.25, 0.05), spotAt(2.55, 0.04), spotAt(0.15, 0.05)],
  shells: [0.4, 0.95, 1.6, 2.2, 2.9, 3.6, 4.9, 5.6].map((a, i) => ({ ...spotAt(a, 0.08 + (i % 3) * 0.06), kind: i % 2 ? "conch" as const : "scallop" as const, rot: a * 3 })),
  rocks: [
    { ...spotAt(3.05, -0.05), s: 0.42 }, { ...spotAt(3.2, 0.02), s: 0.26 }, { ...spotAt(2.95, 0.05), s: 0.18 },
    { ...spotAt(5.95, -0.08), s: 0.5 }, { ...spotAt(6.1, 0.0), s: 0.3 }, { ...spotAt(4.3, -0.1), s: 0.36 },
  ],
};
export const OBSTACLES = [
  ...PALMS.map((p) => ({ x: p.x, z: p.z, r: 0.7 })),
  { ...PROPS.sign, r: 0.5 }, { ...PROPS.driftwood, r: 0.8 },
  ...PROPS.rocks.map((r) => ({ x: r.x, z: r.z, r: r.s + 0.35 })),
];
