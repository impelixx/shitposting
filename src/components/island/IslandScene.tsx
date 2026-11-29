"use client";
// 3D island cover for the blog. Soft daylight, stylized crab.
// Scroll (tRef 0..1): camera gently rises above the island while the page's cream fades over it (CSS).
// startRef: -1 = loader still up, -2 = loader gone → Rig records the intro start time on its next frame.
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Bloom, EffectComposer, N8AO, Noise, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { Crab } from "./crab";
import { BeachDetails } from "./details";
import { Clouds, Lights, Ocean, Sky, Stars, Terrain } from "./env";
import { Bottles, Grass, Gulls, Palm, SandDrift } from "./props";
import { PALMS, rise, updateWind } from "./world";

type NumRef = RefObject<number>;

const INTRO = 5.5; // seconds
const PATH = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-9, 0.45, 24),   // skimming the waves, far out
  new THREE.Vector3(-5.5, 0.8, 16),
  new THREE.Vector3(-2, 2.0, 13.5),  // crane up
  new THREE.Vector3(0, 4.3, 17.5),   // hero framing
]);
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Cinematic camera: fly-in over the water after the loader, then a slow crane/push-in driven by scroll. */
function Rig({ tRef, startRef }: { tRef: NumRef; startRef: NumRef }) {
  const k = useMemo(() => ({ base: new THREE.Vector3(), high: new THREE.Vector3(), look: new THREE.Vector3(), lookIntro: new THREE.Vector3(0, 1.0, 0), lookHero: new THREE.Vector3(0, 1.1, 0) }), []);
  useFrame(({ camera, pointer, clock, size }) => {
    const t = clock.elapsedTime;
    if (startRef.current === -2) startRef.current = t;
    const start = startRef.current;
    const raw = start < 0 ? 0 : Math.min(1, (t - start) / INTRO), e = easeInOut(raw);
    const r = rise(tRef.current), free = (1 - r) * raw;
    // portrait screens: pull back a little and widen the lens instead of flying far into the haze
    const aspect = size.width / size.height;
    const fit = THREE.MathUtils.clamp(1 + (1.1 - aspect) * 0.9, 1, 1.8);
    const lens = THREE.MathUtils.clamp(1.1 / aspect, 1, 1.75);
    PATH.getPoint(e, k.base).multiplyScalar(fit);
    // after the intro: gentle drift + mouse parallax
    const drift = Math.sin(t * 0.06) * 0.08 * raw + pointer.x * 0.08 * free;
    k.base.applyAxisAngle(new THREE.Vector3(0, 1, 0), drift);
    k.base.y += pointer.y * 0.35 * free;
    // scroll: crane up and push in
    const ang = 0.35 * r + drift;
    k.high.set(Math.sin(ang) * 10 * fit, 10 * fit, Math.cos(ang) * 10 * fit);
    camera.position.copy(k.base).lerp(k.high, r * r * (3 - 2 * r));
    // handheld micro-shake
    camera.position.x += Math.sin(t * 0.7) * 0.035 + Math.sin(t * 1.9) * 0.012;
    camera.position.y += Math.sin(t * 1.1) * 0.025;
    k.look.copy(k.lookIntro).lerp(k.lookHero, e);
    k.look.y = THREE.MathUtils.lerp(k.look.y, -0.6, r);
    camera.lookAt(k.look);
    const cam = camera as THREE.PerspectiveCamera, fov = (THREE.MathUtils.lerp(28, 38, e) + r * 4) * lens;
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  });
  return null;
}

function WindClock() {
  useFrame(({ clock }, dt) => updateWind(clock.elapsedTime, Math.min(dt, 0.05)), -20);
  return null;
}

/** Reports "ready" after a few frames (shaders compiled, first image on screen). */
function ReadySignal({ onReady }: { onReady: () => void }) {
  const n = useRef(0);
  useFrame(() => { if (++n.current === 4) onReady(); });
  return null;
}

export default function IslandScene({ tRef, startRef, running, onReady, onDecline }: {
  tRef: NumRef; startRef: NumRef; running: boolean; onReady: () => void; onDecline: () => void;
}) {
  const [low, setLow] = useState(false);
  const target = useRef<THREE.Vector3 | null>(null);
  const declines = useRef(0);
  useEffect(() => { if (window.innerWidth < 700) setLow(true); }, []);
  return (
    <Canvas shadows={{ type: THREE.VSMShadowMap }} dpr={low ? 1.25 : 1.5} frameloop={running ? "always" : "never"}
      camera={{ fov: 28, near: 0.1, far: 400, position: [-9, 0.45, 24] }}
      gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}>
      <PerformanceMonitor onDecline={() => { setLow(true); if (++declines.current >= 2) onDecline(); }} />
      <ReadySignal onReady={onReady} />
      <WindClock />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2} color="#fff1d8" position={[8, 8, 6]} scale={[10, 10, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#bfe0ff" position={[0, 12, 0]} rotation-x={Math.PI / 2} scale={[24, 24, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#ffe6c4" position={[-8, 2, 4]} scale={[8, 4, 1]} />
      </Environment>
      <Lights />
      <Sky />
      <Stars />
      <Clouds />
      <Ocean />
      <Terrain onGround={(p) => (target.current = p)} />
      <Grass count={low ? 2500 : 5500} />
      {PALMS.map((p, i) => <Palm key={i} {...p} />)}
      <Gulls />
      <Bottles />
      <SandDrift />
      <BeachDetails />
      <Crab targetRef={target} />
      <Rig tRef={tRef} startRef={startRef} />
      <EffectComposer multisampling={low ? 0 : 4}>
        <N8AO aoRadius={0.6} distanceFalloff={0.5} intensity={low ? 0 : 2.2} quality={low ? "performance" : "medium"} halfRes />
        <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.3} intensity={0.25} />
        <Noise opacity={0.025} premultiply />
        <Vignette offset={0.3} darkness={0.45} />
        <ToneMapping mode={ToneMappingMode.AGX} />
      </EffectComposer>
    </Canvas>
  );
}
