"use client";
// stylized (Pixar-ish) crab: soft velvety shell, big glossy eyes that follow the viewer,
// blinking, smile + blush, chunky mitten claws, squash & stretch on every step and jump, waves hello.
import { Html } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { islandHeight, mood, OBSTACLES } from "./world";

const V3 = THREE.Vector3;
const UP = new V3(0, 1, 0);
const tilt = new V3(), qTilt = new THREE.Quaternion(), qYaw = new THREE.Quaternion();
/** flat-ish dry sand only */
function walkable(x: number, z: number) {
  const h = islandHeight(x, z), e = 0.25;
  const slope = Math.hypot(islandHeight(x + e, z) - islandHeight(x - e, z), islandHeight(x, z + e) - islandHeight(x, z - e)) / (2 * e);
  return h > 0.16 && slope < 0.45 && OBSTACLES.every((o) => Math.hypot(o.x - x, o.z - z) > o.r * 0.8);
}
const C = { shell: "#ff6a43", claw: "#ff5a36", leg: "#ff7a4e", dark: "#5e1d10" };

function bodyGeometry() {
  const g = new THREE.SphereGeometry(0.4, 64, 48);
  const p = g.attributes.position, cols = new Float32Array(p.count * 3);
  const top = new THREE.Color("#ff5f3a"), mid = new THREE.Color("#ff8a5e"), belly = new THREE.Color("#ffe2c4"), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ny = y / 0.4;
    x *= 1.28; y *= y > 0 ? 0.78 : 0.5; z *= z > 0 ? 1.0 : 0.9;
    p.setXYZ(i, x, y, z);
    c.copy(top).lerp(mid, THREE.MathUtils.smoothstep(-ny, -0.9, 0.1)).lerp(belly, THREE.MathUtils.smoothstep(-ny, 0.05, 0.4));
    cols.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
}

function blobShadow() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d")!, gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(60,40,20,.55)"); gr.addColorStop(1, "rgba(60,40,20,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** capsule between two points */
function Limb({ a, b, r, color }: { a: number[]; b: number[]; r: number; color: string }) {
  const { pos, quat, len } = useMemo(() => {
    const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A);
    return { pos: A.clone().add(B).multiplyScalar(0.5), quat: new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.clone().normalize()), len: d.length() };
  }, [a, b]);
  return <mesh position={pos} quaternion={quat} castShadow><capsuleGeometry args={[r, Math.max(0.001, len), 8, 16]} /><Soft color={color} /></mesh>;
}
function Soft({ color }: { color: string }) {
  return <meshPhysicalMaterial color={color} roughness={0.5} clearcoat={0.35} clearcoatRoughness={0.4} sheen={0.6} sheenColor="#ffc7a8" sheenRoughness={0.5} />;
}

const LINES = ["привет! 👋", "это мой остров", "щёлк-щёлк!", "хи-хи, щекотно", "почитай статьи ↓"];

export function Crab({ targetRef }: { targetRef: RefObject<THREE.Vector3 | null> }) {
  const body = useMemo(() => bodyGeometry(), []);
  const shadowTex = useMemo(() => blobShadow(), []);
  const root = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const legs = useRef<THREE.Group[]>([]);
  const pincers = useRef<THREE.Group[]>([]);
  const arms = useRef<THREE.Group[]>([]);
  const eyes = useRef<THREE.Group[]>([]);
  const pupils = useRef<THREE.Group[]>([]);
  const look = useMemo(() => new V3(), []);
  const s = useRef({ pos: new V3(0.3, 0, 1.7), target: new V3(0.3, 0, 1.7), yaw: 0, idle: 0, snap: 0, h: 0, vy: 0, land: 0, phase: 0, walk: 0, blink: 3, wave: 2.2, init: false });
  const [bubble, setBubble] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const say = (t: string) => { setBubble(t); clearTimeout(timer.current); timer.current = setTimeout(() => setBubble(null), 2400); };

  const pick = () => {
    for (let k = 0; k < 40; k++) {
      const a = Math.random() * Math.PI * 2, r = 0.4 + Math.random() * 2.0, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (walkable(x, z)) return new V3(x, 0, z);
    }
    return new V3(0.3, 0, 1.6);
  };

  useFrame(({ clock, camera, pointer }, dt) => {
    dt = Math.min(dt, 0.05);
    const st = s.current, t = clock.elapsedTime;
    if (!st.init) { if (!walkable(st.pos.x, st.pos.z)) st.pos.copy(pick()); st.target.copy(st.pos); st.init = true; }
    if (targetRef.current) { st.target.set(targetRef.current.x, 0, targetRef.current.z); targetRef.current = null; st.idle = 0; }
    const to = st.target.clone().sub(st.pos); to.y = 0;
    const dist = to.length(), moving = dist > 0.04 && st.h <= 0;
    if (moving) {
      const next = st.pos.clone().addScaledVector(to.normalize(), Math.min(dist, 1.0 * dt));
      if (walkable(next.x, next.z)) st.pos.copy(next); else st.target.copy(st.pos); // never walk off the beach
      let yaw = Math.atan2(-to.z, to.x);
      if (Math.cos(yaw) < 0) yaw += Math.PI;
      let d = yaw - st.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); st.yaw += d * Math.min(1, dt * 5);
      st.walk = Math.min(1, st.walk + dt * 4);
    } else {
      st.walk = Math.max(0, st.walk - dt * 4);
      st.yaw *= 1 - Math.min(1, dt * 1.5); // settle facing the viewer
      st.idle += dt;
      if (mood.night < 0.6 && st.idle > 3 + Math.random() * 3) {
        st.idle = 0;
        const r = Math.random();
        if (r < 0.2) st.wave = 1.6; else if (r < 0.4) st.snap = 0.8; else st.target.copy(pick());
      }
    }
    // jump / landing squash
    if (st.h > 0 || st.vy > 0) { st.vy -= 11 * dt; st.h = Math.max(0, st.h + st.vy * dt); if (st.h === 0) { st.vy = 0; st.land = 1; } }
    st.land = Math.max(0, st.land - dt * 4);
    st.snap = Math.max(0, st.snap - dt);
    st.wave = Math.max(0, st.wave - dt);
    st.blink -= dt; if (st.blink < -0.14) st.blink = 2 + Math.random() * 3.5;
    st.phase += dt * 12 * st.walk;

    // stand on the terrain: average height under the body, tilt to the slope normal
    const { x, z } = st.pos, e = 0.3;
    const hx0 = islandHeight(x - e, z), hx1 = islandHeight(x + e, z), hz0 = islandHeight(x, z - e), hz1 = islandHeight(x, z + e);
    const ground = (islandHeight(x, z) * 2 + hx0 + hx1 + hz0 + hz1) / 6;
    tilt.set(-(hx1 - hx0) / (2 * e), 1, -(hz1 - hz0) / (2 * e)).normalize();
    if (root.current) {
      root.current.position.set(x, ground, z);
      qTilt.setFromUnitVectors(UP, tilt); qYaw.setFromAxisAngle(UP, st.yaw);
      root.current.quaternion.copy(qTilt).multiply(qYaw);
    }
    if (torso.current) {
      const step = Math.pow(Math.abs(Math.sin(st.phase)), 2) * st.walk;
      const breathe = Math.sin(t * 2.2) * 0.015;
      const stretch = st.h > 0 ? Math.min(0.18, st.vy * 0.05 + 0.08) : -st.land * 0.22;
      const sy = 1 + breathe - step * 0.05 + stretch;
      torso.current.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
      torso.current.position.y = 0.29 + st.h + step * 0.03;
      torso.current.rotation.z = Math.sin(st.phase) * 0.06 * st.walk;
    }
    legs.current.forEach((l, i) => {
      if (!l) return;
      const side = i < 3 ? -1 : 1, k = i % 3, ph = st.phase + ((k + (side > 0 ? 1 : 0)) % 2) * Math.PI;
      l.rotation.y = Math.sin(ph) * 0.35 * st.walk;
      l.rotation.z = side * (Math.max(0, Math.cos(ph)) * 0.35 * st.walk + (st.h > 0 ? 0.4 : 0));
    });
    const snapAmt = st.snap > 0 ? Math.abs(Math.sin(st.snap * 18)) : 0;
    pincers.current.forEach((p) => { if (p) p.rotation.x = -0.1 - snapAmt * 0.55; });
    arms.current.forEach((a, i) => {
      if (!a) return;
      const side = i === 0 ? -1 : 1;
      const w = side > 0 ? THREE.MathUtils.smoothstep(st.wave, 0, 0.3) * (st.wave > 0 ? 1 : 0) : 0;
      a.rotation.z = side * (w * (1.1 + Math.sin(t * 12) * 0.3)) + Math.sin(st.phase + side) * 0.08 * st.walk;
      a.rotation.x = -w * 0.4 + (st.h > 0 ? -0.5 : 0);
    });
    const blink = st.blink < 0 || mood.night > 0.6 ? 0.12 : 1; // eyes closed while sleeping at night
    eyes.current.forEach((e) => { if (e) e.scale.y = THREE.MathUtils.lerp(e.scale.y, blink, Math.min(1, dt * 30)); });
    look.copy(camera.position).add(new V3(pointer.x * 3, pointer.y * 2, 0));
    pupils.current.forEach((p) => { if (p) p.lookAt(look); });
  });

  return (
    <group ref={root}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.015} scale={[1.6, 1.25, 1]}>
        <planeGeometry /><meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>
      <group ref={torso}
        onPointerDown={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          const st = s.current; if (st.h <= 0) { st.vy = 3.4; st.h = 0.001; } st.snap = 1;
          say(LINES[Math.floor(Math.random() * LINES.length)]);
        }}
        onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
        <mesh geometry={body} castShadow>
          <meshPhysicalMaterial vertexColors roughness={0.5} clearcoat={0.35} clearcoatRoughness={0.4} sheen={0.6} sheenColor="#ffc7a8" sheenRoughness={0.5} />
        </mesh>
        {/* face */}
        <mesh position={[0, 0.06, 0.385]} rotation={[0.15, 0, Math.PI]}><torusGeometry args={[0.055, 0.013, 10, 24, Math.PI]} /><meshStandardMaterial color={C.dark} roughness={0.6} /></mesh>
        {[-1, 1].map((x) => (
          <mesh key={x} position={[x * 0.17, 0.1, 0.34]} scale={[1, 0.6, 0.4]}><sphereGeometry args={[0.05, 16, 12]} /><meshStandardMaterial color="#ff97a0" transparent opacity={0.6} roughness={0.8} /></mesh>
        ))}
        {/* eyes on short stalks */}
        {[-1, 1].map((x, i) => (
          <group key={x}>
            <Limb a={[x * 0.1, 0.22, 0.2]} b={[x * 0.13, 0.36, 0.22]} r={0.04} color={C.shell} />
            <group position={[x * 0.135, 0.44, 0.23]}>
              <group ref={(g) => { if (g) eyes.current[i] = g; }}>
                <mesh castShadow><sphereGeometry args={[0.115, 32, 24]} /><meshPhysicalMaterial color="#ffffff" roughness={0.15} clearcoat={1} /></mesh>
                <group ref={(g) => { if (g) pupils.current[i] = g; }}>
                  <mesh position-z={0.072}><sphereGeometry args={[0.062, 24, 18]} /><meshPhysicalMaterial color="#1c120e" roughness={0.1} clearcoat={1} /></mesh>
                  <mesh position={[0.022, 0.026, 0.125]}><sphereGeometry args={[0.016, 12, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
                </group>
              </group>
            </group>
          </group>
        ))}
        {/* arms + mitten claws */}
        {[-1, 1].map((x, i) => (
          <group key={x} ref={(g) => { if (g) arms.current[i] = g; }} position={[x * 0.36, 0.02, 0.14]}>
            <Limb a={[0, 0, 0]} b={[x * 0.16, 0.1, 0.22]} r={0.055} color={C.shell} />
            <group position={[x * 0.21, 0.15, 0.33]} rotation-y={-x * 0.25}>
              <mesh scale={[0.95, 0.85, 1.1]} castShadow><sphereGeometry args={[0.16, 32, 24]} /><Soft color={C.claw} /></mesh>
              <mesh position={[0, -0.045, 0.16]} rotation-x={Math.PI / 2 - 0.1} castShadow><capsuleGeometry args={[0.055, 0.1, 8, 16]} /><Soft color={C.claw} /></mesh>
              <group ref={(g) => { if (g) pincers.current[i] = g; }} position={[0, 0.05, 0.06]}>
                <mesh position={[0, 0.01, 0.12]} rotation-x={Math.PI / 2 + 0.1} castShadow><capsuleGeometry args={[0.05, 0.11, 8, 16]} /><Soft color={C.claw} /></mesh>
              </group>
            </group>
          </group>
        ))}
        {/* legs */}
        {[-1, 1].flatMap((side) => [0.1, -0.06, -0.21].map((z, k) => (
          <group key={`${side}${k}`} ref={(g) => { if (g) legs.current[(side < 0 ? 0 : 3) + k] = g; }} position={[side * 0.4, -0.04, z]}>
            <Limb a={[0, 0, 0]} b={[side * 0.2, 0.08, z * 0.2]} r={0.045} color={C.leg} />
            <Limb a={[side * 0.2, 0.08, z * 0.2]} b={[side * 0.32, -0.26, z * 0.35]} r={0.036} color={C.leg} />
          </group>
        )))}
        {bubble && (
          <Html position={[0, 0.95, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
            <div className="crab3d-bubble">{bubble}</div>
          </Html>
        )}
      </group>
    </group>
  );
}
