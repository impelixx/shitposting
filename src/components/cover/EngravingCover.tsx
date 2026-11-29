// Home cover: a living engraving. Canvas 2D, same visual language as the generative post covers.
//  • ~70 sea lines roll slowly; deeper lines are thicker and further apart, one in seven is rust.
//  • a small line-drawn island with a palm on the horizon, a little crab pacing on it, gulls drifting.
//  • intro: lines are "drawn in" left to right like a pen; scroll: the sun sets while the feed slides up.
//  • night theme: dark paper, light ink, crescent moon and stars. Reduced motion → one still frame.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { startSurf, stopSurf, surfWind } from "./surf";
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
  const [sound, setSound] = useState(false);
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
      surfWind.gust = g; surfWind.s = 0.2 + g * 0.6;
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
        // palm: curved trunk with ring ticks and swaying fronds
        const bx = ix - iw * 0.08, by = hz - ih * 0.85, th = M * 0.2, lean = M * 0.05, sway = (Math.sin(time * 0.8) * 0.005 + g * 0.014 + Math.sin(time * 2.1) * g * 0.003) * M; // crown leans downwind in gusts
        const tx = bx + lean + sway, ty = by - th;
        ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + lean * 0.1, by - th * 0.6, tx, ty); ctx.stroke();
        ctx.lineWidth = 1;
        for (let k = 1; k < 12; k++) { const u = k / 12, qx = (1 - u) * (1 - u) * bx + 2 * (1 - u) * u * (bx + lean * 0.1) + u * u * tx, qy = (1 - u) * (1 - u) * by + 2 * (1 - u) * u * (by - th * 0.6) + u * u * ty; ctx.beginPath(); ctx.moveTo(qx - 3, qy); ctx.lineTo(qx + 3, qy + 1); ctx.stroke(); }
        for (let f = 0; f < 9; f++) {
          const ang = -Math.PI + (f / 8) * Math.PI + Math.sin(time * (1.1 + g * 1.5) + f) * (0.035 + g * 0.05) + g * 0.18 * Math.cos(-Math.PI + (f / 8) * Math.PI - 0.6), len = M * (0.085 + (f % 3) * 0.012);
          const ex = tx + Math.cos(ang) * len, ey = ty + Math.sin(ang) * len * 0.55 + len * 0.45;
          const cx = tx + Math.cos(ang) * len * 0.5, cy = ty + Math.sin(ang) * len * 0.5 - len * 0.12;
          ctx.strokeStyle = f % 4 === 1 ? a : ink; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(cx, cy, ex, ey); ctx.stroke();
          ctx.lineWidth = 0.8; // leaflets
          for (let l = 2; l < 10; l++) {
            const u = l / 10, lx = (1 - u) * (1 - u) * tx + 2 * (1 - u) * u * cx + u * u * ex, ly = (1 - u) * (1 - u) * ty + 2 * (1 - u) * u * cy + u * u * ey;
            ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + Math.cos(ang + 1.9) * 7 * (1 - u * 0.5), ly + 8 * (1 - u * 0.4)); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + Math.cos(ang - 1.9) * 7 * (1 - u * 0.5), ly + 8 * (1 - u * 0.4)); ctx.stroke();
          }
        }
        ctx.strokeStyle = ink;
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
    return () => { stopSurf(); cancelAnimationFrame(raf); mo.disconnect(); io.disconnect(); removeEventListener("resize", resize); removeEventListener("scroll", onScroll); removeEventListener("pointermove", onMove); };
  }, []);

  return (
    <div ref={wrap} className="eg-wrap" style={{ "--rise": 0 } as CSSProperties}>
      <div className="eg-sticky">
        <canvas ref={canvas} className="eg-canvas" aria-hidden />
        <div className="eg-title">
          <h1>impelix blog</h1>
          <p>То, что не поместилось в канал знатока, но написать надо</p>
          <a className="eg-hint" href="#feed">листай ↓</a>
        </div>
        <button className="eg-sound" type="button" aria-pressed={sound} title={sound ? "Выключить прибой" : "Включить звук прибоя"}
          onClick={() => { if (sound) stopSurf(); else startSurf(); setSound(!sound); }}>
          {sound ? "🔊 прибой" : "🔈 звук"}
        </button>
      </div>
    </div>
  );
}
