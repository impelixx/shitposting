// Home cover. Server-renders the loader (client:load), decides 3D vs. placeholder in the browser.
//  1. Loader: cartoon crab runs around a circle until the 3D scene has drawn its first frames.
//  2. Cinematic fly-in over the water inside letterbox bars; then the title fades in.
//  3. Scroll: the camera cranes up while the article feed slides over the cover like a sheet of paper.
//  4. No WebGL2 / reduced motion / weak device → static illustrated placeholder.
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from "react";
import { LoaderCrab } from "./LoaderCrab";
import { startSurf, stopSurf } from "./surf";
import { mood, rise } from "./world";
import "./island3d.css";

const IslandScene = lazy(() => import("./IslandScene"));
const INTRO_MS = 5200;

function canDo3D() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; }
}
const setShot = (s: "wait" | "flying" | "done") => { document.documentElement.dataset.shot = s; };

export default function IslandCover() {
  const tRef = useRef(0);
  const startRef = useRef(-1);
  const wrap = useRef<HTMLDivElement>(null);
  const mounted = useRef(0);
  const [mode, setMode] = useState<"pending" | "3d" | "fallback">("pending");
  const [loaded, setLoaded] = useState(false);
  const [running, setRunning] = useState(true);
  const [sound, setSound] = useState(false);

  useEffect(() => { mounted.current = performance.now(); setMode(canDo3D() ? "3d" : "fallback"); }, []);
  useEffect(() => { // night island follows the site theme
    const root = document.documentElement;
    const sync = (instant = false) => { mood.target = root.dataset.theme === "dark" ? 1 : 0; if (instant) mood.night = mood.target; };
    sync(true);
    const mo = new MutationObserver(() => sync());
    mo.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  useEffect(() => { if (mode === "fallback") setShot("done"); }, [mode]);
  useEffect(() => () => stopSurf(), []);

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = wrap.current; if (!el) return;
        const t = Math.min(1, Math.max(0, window.scrollY / (el.offsetHeight - window.innerHeight)));
        tRef.current = t;
        el.style.setProperty("--rise", rise(t).toFixed(3));
        setRunning(t < 0.999);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, []);

  const onReady = () => {
    const wait = Math.max(0, 1300 - (performance.now() - mounted.current));
    setTimeout(() => {
      setLoaded(true); setShot("flying"); startRef.current = -2; // the camera rig picks the start time on its next frame
      setTimeout(() => setShot("done"), INTRO_MS);
    }, wait);
  };

  return (
    <div ref={wrap} className="i3d-wrap" style={{ "--rise": 0 } as CSSProperties}>
      <div className="i3d-sticky">
        {mode === "3d" ? (
          <div className="i3d-canvas">
            <Suspense fallback={null}>
              <IslandScene tRef={tRef} startRef={startRef} running={running} onReady={onReady} onDecline={() => setMode("fallback")} />
            </Suspense>
          </div>
        ) : mode === "fallback" && (
          <div className="i3d-fallback"><div className="i3d-fallback-sea" /><div className="i3d-fallback-island"><LoaderCrab size={96} running={false} /></div></div>
        )}

        <div className="i3d-title">
          <h1>impelix blog</h1>
          <p>То, что не поместилось в канал знатока, но написать надо</p>
          <a className="i3d-hint" href="#feed">листай ↓ · кликни краба · кликни по песку</a>
        </div>

        {mode === "3d" && (
          <button className="i3d-sound" type="button" aria-pressed={sound} title={sound ? "Выключить прибой" : "Включить звук прибоя"}
            onClick={() => { if (sound) stopSurf(); else startSurf(); setSound(!sound); }}>
            {sound ? "🔊 прибой" : "🔈 звук"}
          </button>
        )}

        <div className="i3d-bars" aria-hidden><i /><i /></div>

        <div className={`i3d-loader ${mode === "fallback" || loaded ? "is-done" : ""}`} aria-hidden={loaded}>
          <div className="loader-ring"><div className="loader-spin"><div className="loader-crab"><LoaderCrab size={58} /></div></div></div>
          <div className="loader-text">краб бежит за островом…</div>
        </div>
      </div>
    </div>
  );
}
