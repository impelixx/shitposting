// Home cover: a living engraving. Canvas 2D, same visual language as the generative post covers.
//  • ~70 sea lines roll slowly; deeper lines are thicker and further apart, one in seven is rust.
//  • a small line-drawn island with a palm on the horizon, a little crab pacing on it, gulls drifting.
//  • intro: lines are "drawn in" left to right like a pen; scroll: the sun sets while the feed slides up.
//  • night theme: dark paper, light ink, crescent moon and stars. Reduced motion → one still frame.
import { useEffect, useRef, type CSSProperties } from "react";
import "./engraving.css";

type Pal = { paper: string; ink: string; a: string; b: string; night: boolean };
const INTRO = 1.8;
export const SUNRISE = 6, SUNSET = 20; // local hours; the theme defaults to night between them too

function palette(): Pal {
  const cs = getComputedStyle(document.documentElement);
  const v = (n: string) => cs.getPropertyValue(n).trim();
  const night = document.documentElement.dataset.theme === "dark";
  return { paper: v("--bg"), ink: v("--fg"), a: v("--cov-a"), b: v("--cov-b"), night };
}
const setShot = (s: "flying" | "done") => { document.documentElement.dataset.shot = s; };
const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

export default function EngravingCover() {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvas.current!, ctx = cv.getContext("2d")!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, dpr = 1, raf = 0, pal = palette(), rise = 0, px = 0, py = 0, visible = true;
    let t0 = performance.now();
    const cleanup: (() => void)[] = [];
    const stars = Array.from({ length: 140 }, () => [Math.random(), Math.random() * 0.5, Math.random()]);
    const crab = { x: 0, dir: 1, pause: 0, phase: 0 };
    // wind: calm breeze with occasional gusts that swell in and die away (frame-rate independent)
    const wind = { gust: 0, until: 0, next: 4 };
    let last = performance.now();
    const params = new URLSearchParams(location.search), debug = params.has("debug");
    const forcedHour = params.has("hour") ? Number(params.get("hour")) : null; // ?hour=14.5 to preview any time of day

    const resize = () => {
      dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    };
    const onScroll = () => {
      const el = wrap.current!; const t = Math.min(1, Math.max(0, scrollY / (el.offsetHeight - innerHeight)));
      rise = t; el.style.setProperty("--rise", t.toFixed(3));
    };
    const onMove = (e: PointerEvent) => { px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5; };
    const mo = new MutationObserver(() => { pal = palette(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(cv);

    const draw = (now: number) => {
      const time = reduced ? 3 : (now - t0) / 1000, reveal = reduced ? 1 : ease(time / INTRO);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
      if (!reduced) {
        if (time > wind.next) { wind.until = time + 2 + Math.random() * 2.5; wind.next = wind.until + 5 + Math.random() * 8; }
        const target = time < wind.until ? 1 : 0;
        wind.gust += (target - wind.gust) * Math.min(1, dt * (target ? 0.8 : 0.45));
      }
      const g = wind.gust;
      if (debug) (window as unknown as { __eg?: object }).__eg = { crab, gust: g, t: time };
      const { paper, ink, a, b, night } = pal;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);
      const hz = H * (0.5 + py * 0.015), revealX = W * reveal, M = Math.min(W, H);

      // sky: faint engraved hatching, denser at the top
      ctx.strokeStyle = ink; ctx.lineWidth = 0.6;
      for (let y = 6, k = 0; y < hz - 4; k++) {
        ctx.globalAlpha = 0.07 + 0.08 * (1 - y / hz);
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(revealX, y); ctx.stroke();
        y += 5 + (y / hz) * 9;
      }
      ctx.globalAlpha = 1;

      if (night) { // stars + crescent moon
        ctx.fillStyle = ink;
        for (const [sx, sy, ss] of stars) { if (sx * W > revealX) continue; ctx.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(time * (0.5 + ss) + ss * 9)); ctx.beginPath(); ctx.arc(sx * W, sy * H, 0.6 + ss * 1.3, 0, 7); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
      // sun by day, moon by night, placed by the visitor's local time: rises on the left of its arc at
      // sunrise, peaks at noon / midnight (right of the title), sets on the right. Scrolling still sinks it.
      const d = new Date(), hr = forcedHour ?? d.getHours() + d.getMinutes() / 60;
      const moon = hr < SUNRISE || hr >= SUNSET;
      const f = moon ? ((hr - SUNSET + 24) % 24) / (24 - SUNSET + SUNRISE) : (hr - SUNRISE) / (SUNSET - SUNRISE);
      const sr = M * 0.085, peak = W > H ? H * 0.3 : H * 0.36;
      const sx = W * (0.46 + f * 0.5 + px * 0.01), sy = hz - sr * 0.55 - Math.sin(Math.PI * f) * (hz - sr * 0.55 - peak) + rise * (hz - peak + sr * 1.6) * 0.6;
      const sunIn = Math.min(1, Math.max(0, (revealX - (sx - sr)) / (sr * 3))); // appears only once the pen reaches it
      if (sunIn > 0) {
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, revealX, hz); ctx.clip();
        ctx.fillStyle = moon ? ink : a; ctx.globalAlpha = ease(sunIn);
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 7);
        if (moon) { ctx.clip(); ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 7); ctx.arc(sx + sr * 0.42, sy - sr * 0.12, sr, 0, 7, true); } // crescent: disc minus offset disc, sky untouched
        ctx.fill(moon ? "evenodd" : "nonzero");
        ctx.restore(); ctx.globalAlpha = 1;
      }

      // island on the horizon (line drawing) with a palm and the crab
      const ix = W * ((W > H ? 0.2 : 0.27) + px * 0.02), iw = M * 0.34, ih = M * 0.05; // wide screens: island further left, clear of the title
      if (ix - iw / 2 < revealX) {
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, revealX, H); ctx.clip();
        ctx.fillStyle = paper; ctx.strokeStyle = ink; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(ix - iw / 2, hz + 2); ctx.bezierCurveTo(ix - iw * 0.3, hz - ih, ix + iw * 0.25, hz - ih * 1.1, ix + iw / 2, hz + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.save(); ctx.clip(); // hatching on the sand, kept strictly inside the island outline
        ctx.lineWidth = 0.7; ctx.globalAlpha = 0.5;
        for (let k = 1; k < 6; k++) { const yy = hz - ih * 0.15 * k; ctx.beginPath(); ctx.moveTo(ix - iw * (0.42 - k * 0.05), yy + 3); ctx.lineTo(ix + iw * (0.4 - k * 0.05), yy + 3); ctx.stroke(); }
        ctx.restore(); ctx.globalAlpha = 1; ctx.lineWidth = 1.4;
        // palm, pen-drawn and kept simple: outlined trunk with a few rings, seven fronds of short even
        // leaflets. Wind bends each frond as a whole (no per-leaflet jitter), so the shape never warps.
        const bx = ix - iw * 0.08, by = hz - ih * 0.62, th = M * 0.2 + ih * 0.18, lean = M * 0.05;
        const sway = (Math.sin(time * 0.7) * 0.003 + g * 0.01) * M;
        const tx = bx + lean + sway, ty = by - th, qcx = bx + lean * 0.1, qcy = by - th * 0.55;
        const trunk = (u: number) => ({ x: (1 - u) ** 2 * bx + 2 * (1 - u) * u * qcx + u * u * tx, y: (1 - u) ** 2 * by + 2 * (1 - u) * u * qcy + u * u * ty });
        const tw = (u: number) => M * (0.0072 * (1 - 0.4 * u) + 0.006 * Math.max(0, 1 - u * 5) ** 2);
        const L: { x: number; y: number }[] = [], Rr: { x: number; y: number }[] = [];
        for (let k = 0; k <= 30; k++) {
          const u = k / 30, p = trunk(u), q = trunk(Math.min(1, u + 0.01)), dx = q.x - p.x, dy = q.y - p.y, n = Math.hypot(dx, dy) || 1, w = tw(u);
          L.push({ x: p.x + (dy / n) * w, y: p.y - (dx / n) * w }); Rr.push({ x: p.x - (dy / n) * w, y: p.y + (dx / n) * w });
        }
        ctx.fillStyle = paper; ctx.beginPath(); L.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); [...Rr].reverse().forEach((p) => ctx.lineTo(p.x, p.y)); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = ink; ctx.lineWidth = 1.3;
        for (const side of [L, Rr]) { ctx.beginPath(); side.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke(); }
        ctx.lineWidth = 0.8; ctx.globalAlpha = 0.7;
        for (let k = 3; k < 29; k += 3) { ctx.beginPath(); ctx.moveTo(L[k].x, L[k].y); ctx.lineTo(Rr[k].x, Rr[k].y); ctx.stroke(); }
        ctx.globalAlpha = 1;
        const R = M * 0.12;
        const fronds = [ // angle (deg, screen: -90 = up), relative length, droop
          [-100, 0.62, 0.2], [-62, 0.7, 0.25], [-145, 0.92, 0.45], [-28, 0.95, 0.48], [-185, 0.85, 0.8], [8, 0.88, 0.82], [-215, 0.6, 1.0],
        ];
        fronds.forEach(([deg, rl, droop], i) => {
          const an = (deg * Math.PI) / 180 + Math.sin(time * 0.9 + i * 1.3) * (0.015 + g * 0.025), len = R * rl;
          const dx = Math.cos(an), dy = Math.sin(an), push = g * R * 0.2 * (0.4 + Math.abs(dx));
          const ex = tx + dx * len + push, ey = ty + dy * len + droop * len;
          const cx = tx + dx * len * 0.55 + push * 0.4, cy = ty + dy * len * 0.55 - len * 0.16;
          const P = (t: number) => ({ x: (1 - t) ** 2 * tx + 2 * (1 - t) * t * cx + t * t * ex, y: (1 - t) ** 2 * ty + 2 * (1 - t) * t * cy + t * t * ey });
          ctx.lineWidth = 0.9; ctx.globalAlpha = 0.9;
          const n = Math.round(9 + rl * 6);
          for (let s = 1; s <= n; s++) { // even leaflets, both sides, angled out and slightly down
            const t = 0.12 + (s / n) * 0.84, p = P(t), q = P(Math.min(1, t + 0.01)), Tx = q.x - p.x, Ty = q.y - p.y, Tn = Math.hypot(Tx, Ty) || 1;
            const ll = R * 0.2 * rl * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.6 + 1.5;
            for (const side of [-1, 1]) {
              let ux = (-Ty / Tn) * side + (Tx / Tn) * 0.7, uy = (Tx / Tn) * side + (Ty / Tn) * 0.7 + 0.45;
              const un = Math.hypot(ux, uy) || 1; ux /= un; uy /= un;
              ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + ux * ll, p.y + uy * ll); ctx.stroke();
            }
          }
          ctx.globalAlpha = 1; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(cx, cy, ex, ey); ctx.stroke();
        });
        for (let k = 0; k < 3; k++) { // coconuts
          const cx0 = tx + (k - 1) * M * 0.007, cy0 = ty + M * (0.009 + (k % 2) * 0.004), cr = M * 0.005;
          ctx.fillStyle = k === 1 ? b : paper; ctx.beginPath(); ctx.arc(cx0, cy0, cr, 0, 7); ctx.fill(); ctx.lineWidth = 1; ctx.stroke();
        }
        // crab: paces left and right along the island, pauses now and then
        const range = iw * 0.2; // stay on the flat top of the island
        if (!reduced) { // real time step: same speed at 60 and 120 Hz; legs advance with distance walked, not with frames
          if (crab.pause > 0) crab.pause -= dt;
          else {
            const step = crab.dir * dt * 0.12;
            crab.x += step; crab.phase += Math.abs(step) * 95;
            if (Math.abs(crab.x) >= 1) { crab.x = Math.sign(crab.x); crab.dir *= -1; crab.pause = 1 + Math.random() * 2; }
            else if (Math.random() < dt * 0.25) crab.pause = 0.6 + Math.random() * 1.2; // ~one stop every 4 s
          }
        }
        // stand on the island outline: sample the same bezier the mound is drawn with at the crab's x
        const cxp = ix + iw * 0.12 + crab.x * range, cs = M * 0.012, walking = crab.pause <= 0;
        const bez = (t: number, p0: number, p1: number, p2: number, p3: number) => (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3;
        const groundAt = (gx: number) => {
          let lo = 0, hi = 1;
          for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (bez(m, ix - iw / 2, ix - iw * 0.3, ix + iw * 0.25, ix + iw / 2) < gx) lo = m; else hi = m; }
          return bez((lo + hi) / 2, hz + 2, hz - ih, hz - ih * 1.1, hz + 2) - 0.7; // sit on the drawn line, not inside it
        };
        const groundY = groundAt(cxp);
        const cyp = groundY - cs * 0.9; // body sits one leg-height above the sand
        ctx.lineWidth = 1.2; ctx.strokeStyle = ink;
        for (let l = 0; l < 4; l++) for (const sd of [-1, 1]) {
          const kick = walking ? Math.sin(crab.phase + l * 1.4 + (sd > 0 ? Math.PI : 0)) * cs * 0.35 : 0;
          ctx.beginPath(); ctx.moveTo(cxp + sd * cs * 0.6, cyp); ctx.lineTo(cxp + sd * cs * (1.3 + l * 0.18), cyp - cs * 0.5 + kick * 0.3); const fx = cxp + sd * cs * (1.6 + l * 0.22) + kick; ctx.lineTo(fx, groundAt(fx) - (walking ? Math.max(0, kick) * 0.4 : 0)); ctx.stroke(); // each foot on the sand under it
        }
        ctx.fillStyle = a; ctx.beginPath(); ctx.ellipse(cxp, cyp, cs * 1.1, cs * 0.7, 0, 0, 7); ctx.fill(); ctx.stroke();
        for (const sd of [-1, 1]) {
          // arm: body → elbow → pincer; the pincer is a fat claw with an open notch, held up and out
          const ex = cxp + sd * cs * 1.35, ey = cyp - cs * 0.55, px = cxp + sd * cs * 1.55, py = cyp - cs * 1.15;
          ctx.beginPath(); ctx.moveTo(cxp + sd * cs * 0.8, cyp - cs * 0.2); ctx.lineTo(ex, ey); ctx.lineTo(px, py + cs * 0.2); ctx.stroke();
          const rot = sd * -0.5;
          ctx.fillStyle = a; ctx.beginPath(); ctx.ellipse(px, py, cs * 0.5, cs * 0.3, rot - sd * 1.2, 0, 7); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = paper; ctx.lineWidth = 1.3; ctx.beginPath(); // the gap between the two jaws
          ctx.moveTo(px + sd * cs * 0.05, py - cs * 0.05); ctx.lineTo(px + sd * cs * 0.32, py - cs * 0.42); ctx.stroke();
          ctx.strokeStyle = ink; ctx.lineWidth = 1.2;
          // eyes on short stalks
          const eyx = cxp + sd * cs * 0.32, eyy = cyp - cs * 0.95;
          ctx.beginPath(); ctx.moveTo(cxp + sd * cs * 0.25, cyp - cs * 0.6); ctx.lineTo(eyx, eyy); ctx.stroke();
          ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(eyx, eyy, cs * 0.13, 0, 7); ctx.fill();
        }
        ctx.restore();
      }

      // gulls
      ctx.strokeStyle = ink; ctx.lineWidth = 1.1;
      for (let gi = 0; gi < 3; gi++) {
        const gx = ((time * (12 + gi * 5) + gi * 300) % (W + 200)) - 100, gy = H * (0.16 + gi * 0.07) + Math.sin(time + gi) * (6 + g * 6), flap = Math.sin(time * 5 + gi) * 3, gs = 7 + gi * 2;
        if (gx > revealX) continue;
        ctx.beginPath(); ctx.moveTo(gx - gs, gy - flap); ctx.quadraticCurveTo(gx - gs * 0.4, gy - gs * 0.5, gx, gy); ctx.quadraticCurveTo(gx + gs * 0.4, gy - gs * 0.5, gx + gs, gy - flap); ctx.stroke();
      }

      // sea: engraved wave lines with perspective; sun path shimmers on the water
      const swellX = W * (0.5 + 0.35 * Math.sin(time * 0.07)), sw = W * 0.4;
      for (let k = 0, y = hz + 3; y < H + 30; k++) {
        const depth = (y - hz) / (H - hz), amp = (1.5 + depth * 9) * (1 + g * 0.25), freq = 0.012 + (1 - depth) * 0.02, spd = 0.5 + depth * 0.6;
        const rust = k % 7 === 3;
        ctx.strokeStyle = rust ? a : ink; ctx.globalAlpha = rust ? 0.85 : 0.55 + depth * 0.35; ctx.lineWidth = 0.6 + depth * 1.9;
        ctx.beginPath();
        for (let x = 0; x <= revealX + 8; x += 8) {
          const swell = Math.exp(-(((x - swellX) / sw) ** 2)) * depth * 7;
          const yy = y + Math.sin(x * freq + time * spd + k * 0.7) * amp - swell + Math.sin(x * 0.004 - time * 0.3 + k) * depth * 3;
          if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
        }
        ctx.stroke();
        y += 4 + depth * depth * 22;
      }
      ctx.globalAlpha = 1;
      if (sunIn > 0) { // sun/moon path on the water, drawn in with the disc
        ctx.fillStyle = moon ? ink : b;
        for (let r = 0; r < 9; r++) {
          const ry = hz + 10 + r * r * 4.5, rw = sr * (1.4 - r * 0.1) * (0.6 + 0.4 * Math.abs(Math.sin(time * 1.3 + r * 1.7)));
          ctx.globalAlpha = (moon ? 0.5 : 0.85) * (1 - r / 10) * ease(sunIn) * (1 - rise * 0.7);
          ctx.fillRect(sx - rw / 2 + Math.sin(time + r) * 4, ry, rw, 2 + r * 0.4);
        }
        ctx.globalAlpha = 1;
      }
      // paper grain
      if (!reduced || time > 2.9) {
        ctx.globalAlpha = night ? 0.05 : 0.04; ctx.fillStyle = ink;
        for (let i = 0; i < 260; i++) ctx.fillRect(Math.random() * W, Math.random() * H, 1, 1);
        ctx.globalAlpha = 1;
      }
    };

    const loop = (now: number) => { if (visible && rise < 0.999) draw(now); raf = requestAnimationFrame(loop); };
    resize(); onScroll();
    addEventListener("resize", resize); addEventListener("scroll", onScroll, { passive: true }); addEventListener("pointermove", onMove, { passive: true });
    if (reduced) { draw(performance.now()); setShot("done"); }
    else { // the crab loader runs until fonts are in and at least ~1s has passed, then the drawing starts
      let gone = false;
      const begin = () => { if (gone) return; t0 = performance.now(); setShot("flying"); raf = requestAnimationFrame(loop); setTimeout(() => setShot("done"), INTRO * 1000 - 300); };
      const minWait = Math.max(0, 1000 - performance.now());
      Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]).then(() => setTimeout(begin, minWait));
      cleanup.push(() => { gone = true; });
    }
    return () => { cleanup.forEach((fn) => fn()); cancelAnimationFrame(raf); mo.disconnect(); io.disconnect(); removeEventListener("resize", resize); removeEventListener("scroll", onScroll); removeEventListener("pointermove", onMove); };
  }, []);

  return (
    <div ref={wrap} className="eg-wrap" style={{ "--rise": 0 } as CSSProperties}>
      <div className="eg-sticky">
        <canvas ref={canvas} className="eg-canvas" aria-hidden />
        <div className="eg-loader" aria-hidden>
          <svg viewBox="0 0 120 120">
            <circle className="eg-orbit" cx="60" cy="60" r="38" />
            <g className="eg-runner">
              <g transform="translate(60 22)">
                <path className="eg-legs" d="M-6 1l-5 4M-6 3l-4 6M6 1l5 4M6 3l4 6M-4-3l-3-5M4-3l3-5" />
                <ellipse cx="0" cy="0" rx="7.5" ry="5" />
              </g>
            </g>
          </svg>
          <span>плывём к острову</span>
        </div>
        <div className="eg-title">
          <h1>impelix blog</h1>
          <a className="eg-hint" href="#feed">листай ↓</a>
        </div>
      </div>
    </div>
  );
}
