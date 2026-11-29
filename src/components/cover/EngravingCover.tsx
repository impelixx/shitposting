// Home cover: a living engraving. Canvas 2D, same visual language as the generative post covers.
//  • ~70 sea lines roll slowly; deeper lines are thicker and further apart, one in seven is rust.
//  • a small line-drawn island with a palm on the horizon, a little crab pacing on it, gulls drifting.
//  • intro: lines are "drawn in" left to right like a pen; scroll: the sun sets while the feed slides up.
//  • night theme: dark paper, light ink, crescent moon and stars. Reduced motion → one still frame.
import { useEffect, useRef, type CSSProperties } from "react";
import "./engraving.css";

type Pal = { paper: string; ink: string; a: string; b: string; night: boolean };
const INTRO = 1.8;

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
    const t0 = performance.now();
    const stars = Array.from({ length: 140 }, () => [Math.random(), Math.random() * 0.5, Math.random()]);
    const crab = { x: 0, dir: 1, pause: 0, phase: 0 };
    // wind: calm breeze with occasional gusts that swell in and die away (frame-rate independent)
    const wind = { gust: 0, until: 0, next: 4 };
    let last = performance.now();
    const debug = new URLSearchParams(location.search).has("debug");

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
      // sun / moon sinks with scroll
      const sx = W * (0.68 + px * 0.01), sr = M * 0.085, sy = hz - sr * 0.55 + rise * sr * 1.6;
      if (reveal > 0.3) {
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, hz); ctx.clip();
        ctx.fillStyle = night ? ink : a; ctx.globalAlpha = ease((reveal - 0.3) / 0.7);
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 7);
        if (night) { ctx.clip(); ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 7); ctx.arc(sx + sr * 0.42, sy - sr * 0.12, sr, 0, 7, true); } // crescent: disc minus offset disc, sky untouched
        ctx.fill(night ? "evenodd" : "nonzero");
        ctx.restore(); ctx.globalAlpha = 1;
      }

      // island on the horizon (line drawing) with a palm and the crab
      const ix = W * ((W > H ? 0.2 : 0.27) + px * 0.02), iw = M * 0.34, ih = M * 0.05; // wide screens: island further left, clear of the title
      if (ix - iw / 2 < revealX) {
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, revealX, H); ctx.clip();
        ctx.fillStyle = paper; ctx.strokeStyle = ink; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(ix - iw / 2, hz + 2); ctx.bezierCurveTo(ix - iw * 0.3, hz - ih, ix + iw * 0.25, hz - ih * 1.1, ix + iw / 2, hz + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.lineWidth = 0.7; ctx.globalAlpha = 0.5; // hatching on the sand
        for (let k = 1; k < 6; k++) { const yy = hz - ih * 0.15 * k; ctx.beginPath(); ctx.moveTo(ix - iw * (0.42 - k * 0.05), yy + 3); ctx.lineTo(ix + iw * (0.4 - k * 0.05), yy + 3); ctx.stroke(); }
        ctx.globalAlpha = 1;
        // palm: a clean ink silhouette, same weight as the sun; leans and streams with the wind
        const bx = ix - iw * 0.08, by = hz - ih * 0.8, th = M * 0.2, lean = M * 0.05;
        const sway = (Math.sin(time * 0.8) * 0.004 + g * 0.012 + Math.sin(time * 2.1) * g * 0.003) * M;
        const tx = bx + lean + sway, ty = by - th, qcx = bx + lean * 0.1, qcy = by - th * 0.55;
        const trunk = (u: number) => ({ x: (1 - u) ** 2 * bx + 2 * (1 - u) * u * qcx + u * u * tx, y: (1 - u) ** 2 * by + 2 * (1 - u) * u * qcy + u * u * ty });
        const blob = (P: (t: number) => { x: number; y: number }, w: (t: number) => number, steps = 28) => {
          const A: number[][] = [], B: number[][] = [];
          for (let k = 0; k <= steps; k++) {
            const t = k / steps, p = P(t), q = P(Math.min(1, t + 0.01)), o = P(Math.max(0, t - 0.01));
            const dx = q.x - o.x, dy = q.y - o.y, n = Math.hypot(dx, dy) || 1, ww = w(t);
            A.push([p.x - (dy / n) * ww, p.y + (dx / n) * ww]); B.push([p.x + (dy / n) * ww, p.y - (dx / n) * ww]);
          }
          ctx.beginPath(); A.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); B.reverse().forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath(); ctx.fill();
        };
        ctx.fillStyle = ink;
        blob(trunk, (u) => M * (0.0062 * (1 - 0.4 * u) + 0.004 * Math.max(0, 1 - u * 5) ** 2));
        const R = M * 0.12;
        const fronds = [ // angle (deg, screen: -90 = up), relative length, droop
          [-100, 0.62, 0.2], [-62, 0.7, 0.25], [-145, 0.92, 0.45], [-28, 0.95, 0.48], [-185, 0.85, 0.8], [8, 0.88, 0.82], [-215, 0.6, 1.0],
        ];
        fronds.forEach(([deg, rl, droop], i) => {
          const an = (deg * Math.PI) / 180, len = R * rl, flt = Math.sin(time * (0.9 + g * 1.6) + i * 1.3) * (0.02 + g * 0.05);
          const dx = Math.cos(an + flt), dy = Math.sin(an + flt);
          const ex = tx + dx * len + g * R * 0.22 * (0.4 + Math.abs(dx)), ey = ty + dy * len + droop * len - g * R * 0.04;
          const cx = tx + dx * len * 0.55 + g * R * 0.06, cy = ty + dy * len * 0.55 - len * 0.16;
          const P = (t: number) => ({ x: (1 - t) ** 2 * tx + 2 * (1 - t) * t * cx + t * t * ex, y: (1 - t) ** 2 * ty + 2 * (1 - t) * t * cy + t * t * ey });
          blob(P, (t) => len * 0.085 * Math.sin(Math.PI * Math.min(1, t * 1.08)) ** 0.75 * (1 - 0.3 * t) + 0.4);
        });
        ctx.beginPath(); ctx.arc(tx, ty + M * 0.004, M * 0.007, 0, 7); ctx.fill(); // crown knot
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
        for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cxp + sd * cs * 0.7, cyp - cs * 0.3); ctx.lineTo(cxp + sd * cs * 1.5, cyp - cs * 1.2); ctx.stroke(); ctx.fillStyle = a; ctx.beginPath(); ctx.arc(cxp + sd * cs * 1.6, cyp - cs * 1.35, cs * 0.4, 0, 7); ctx.fill(); ctx.stroke(); }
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
      if (reveal > 0.6) { // sun/moon path on the water
        ctx.fillStyle = night ? ink : b;
        for (let r = 0; r < 9; r++) {
          const ry = hz + 10 + r * r * 4.5, rw = sr * (1.4 - r * 0.1) * (0.6 + 0.4 * Math.abs(Math.sin(time * 1.3 + r * 1.7)));
          ctx.globalAlpha = (night ? 0.5 : 0.85) * (1 - r / 10) * ease((reveal - 0.6) / 0.4) * (1 - rise * 0.7);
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
    else { setShot("flying"); raf = requestAnimationFrame(loop); setTimeout(() => setShot("done"), INTRO * 1000 - 300); }
    return () => { cancelAnimationFrame(raf); mo.disconnect(); io.disconnect(); removeEventListener("resize", resize); removeEventListener("scroll", onScroll); removeEventListener("pointermove", onMove); };
  }, []);

  return (
    <div ref={wrap} className="eg-wrap" style={{ "--rise": 0 } as CSSProperties}>
      <div className="eg-sticky">
        <canvas ref={canvas} className="eg-canvas" aria-hidden />
        <div className="eg-title">
          <h1>impelix blog</h1>
          <a className="eg-hint" href="#feed">листай ↓</a>
        </div>
      </div>
    </div>
  );
}
