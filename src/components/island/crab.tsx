// Realistic ghost crab (Ocypode): squarish sand-coloured carapace with mottling, club-shaped dark eyes on
// tall stalks, four pairs of long jointed walking legs with pointed tips, unequal claws.
// Behaviour like the real thing: bursts of fast sideways scuttling, freezes, folds its eyes, bolts when poked.
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { fbm, islandHeight, mood, OBSTACLES } from "./world";

const V3 = THREE.Vector3;
const UP = new V3(0, 1, 0);
const tilt = new V3(), qTilt = new THREE.Quaternion(), qYaw = new THREE.Quaternion();
const SCALE = 0.8;

/** flat-ish dry sand only */
function walkable(x: number, z: number) {
  const h = islandHeight(x, z), e = 0.25;
  const slope = Math.hypot(islandHeight(x + e, z) - islandHeight(x - e, z), islandHeight(x, z + e) - islandHeight(x, z - e)) / (2 * e);
  return h > 0.12 && slope < 0.5 && OBSTACLES.every((o) => Math.hypot(o.x - x, o.z - z) > o.r * 0.8);
}

function carapace() {
  const R = 0.34, g = new THREE.SphereGeometry(R, 80, 56);
  const p = g.attributes.position, cols = new Float32Array(p.count * 3), c = new THREE.Color();
  const back = new THREE.Color("#c2a77a"), spot = new THREE.Color("#8e7150"), rim = new THREE.Color("#d9c39c"), belly = new THREE.Color("#ece0c8");
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const nx = x / R, nz = z / R, ny = y / R;
    const square = 1 + 0.22 * Math.abs(nx) * Math.abs(nz) * 2; // push corners out → boxy ghost-crab shell
    x *= 1.12 * square; z *= 0.98 * square;
    y *= y > 0 ? 0.42 : 0.26;
    if (nz > 0.55 && ny > -0.2) y -= 0.02 * (nz - 0.55) * 4 * (1 - Math.abs(nx)); // eye grooves at the front edge
    const g1 = fbm(x * 22 + 3, z * 22, 3), g2 = fbm(x * 60, z * 60 + 7, 2);
    y += (g1 * 0.006 + g2 * 0.002) * Math.max(0, ny); // pitted shell surface
    p.setXYZ(i, x, y, z);
    c.copy(back).lerp(rim, THREE.MathUtils.smoothstep(Math.abs(ny), 0.35, 0.05));
    if (ny > 0.1 && g1 > 0.12) c.lerp(spot, Math.min(1, (g1 - 0.12) * 4) * 0.8);
    c.multiplyScalar(0.94 + g2 * 0.12);
    c.lerp(belly, THREE.MathUtils.smoothstep(-ny, 0.0, 0.35));
    cols.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
}

function contactShadow() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d")!, gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(40,30,15,.5)"); gr.addColorStop(0.5, "rgba(40,30,15,.22)"); gr.addColorStop(1, "rgba(40,30,15,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const LEG = "#c9b089";

/** tapered segment between two points */
function Seg({ a, b, r0, r1, color = LEG, flat = 1 }: { a: number[]; b: number[]; r0: number; r1: number; color?: string; flat?: number }) {
  const { pos, quat, len } = useMemo(() => {
    const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A);
    return { pos: A.clone().add(B).multiplyScalar(0.5), quat: new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()), len: d.length() };
  }, [a, b]);
  return (
    <mesh position={pos} quaternion={quat} scale={[1, 1, flat]} castShadow>
      <cylinderGeometry args={[r1, r0, len, 10, 1]} />
      <meshPhysicalMaterial color={color} roughness={0.5} clearcoat={0.25} clearcoatRoughness={0.5} />
    </mesh>
  );
}
function Joint({ at, r, color = LEG }: { at: number[]; r: number; color?: string }) {
  return <mesh position={at as [number, number, number]}><sphereGeometry args={[r, 10, 8]} /><meshPhysicalMaterial color={color} roughness={0.5} clearcoat={0.25} /></mesh>;
}

/** one walking leg: merus raised like a knee, then down to a pointed dactyl on the sand */
function Leg({ side, z, k }: { side: number; z: number; k: number }) {
  const spread = 1 + k * 0.08, zz = z * 1.6;
  const P = [[0, 0, 0], [side * 0.22 * spread, 0.12, zz * 0.35], [side * 0.34 * spread, 0.12, zz * 0.52], [side * 0.44 * spread, 0.0, zz * 0.68], [side * 0.49 * spread, -0.17, zz * 0.8]];
  return (
    <>
      <Seg a={P[0]} b={P[1]} r0={0.05} r1={0.045} flat={0.55} />
      <Joint at={P[1]} r={0.04} />
      <Seg a={P[1]} b={P[2]} r0={0.04} r1={0.034} flat={0.6} />
      <Joint at={P[2]} r={0.032} />
      <Seg a={P[2]} b={P[3]} r0={0.032} r1={0.024} flat={0.7} />
      <Joint at={P[3]} r={0.023} />
      <Seg a={P[3]} b={P[4]} r0={0.023} r1={0.003} color="#9c805b" />
    </>
  );
}

function Claw({ side, big }: { side: number; big: boolean }) {
  const s = big ? 1.25 : 0.85;
  return (
    <group position={[side * 0.2, -0.02, 0.24]} rotation-y={-side * 0.5}>
      <Seg a={[0, 0, 0]} b={[side * 0.08, 0.05, 0.12 * s]} r0={0.03} r1={0.028} flat={0.7} />
      <Joint at={[side * 0.08, 0.05, 0.12 * s]} r={0.028} />
      <Seg a={[side * 0.08, 0.05, 0.12 * s]} b={[0, 0.04, 0.2 * s]} r0={0.028} r1={0.03} flat={0.7} />
      {/* chela: palm + fixed finger + movable dactyl */}
      <mesh position={[side * -0.03, 0.035, 0.24 * s]} rotation-y={side * 0.9} scale={[1.35 * s, 0.9 * s, 0.8 * s]} castShadow>
        <sphereGeometry args={[0.05, 24, 16]} /><meshPhysicalMaterial color="#e6dcc4" roughness={0.45} clearcoat={0.35} />
      </mesh>
      <mesh position={[side * -0.1 * s, 0.025, 0.27 * s]} rotation={[0, side * 0.9, side * Math.PI / 2]} castShadow>
        <coneGeometry args={[0.018 * s, 0.09 * s, 10]} /><meshPhysicalMaterial color="#efe8d8" roughness={0.4} clearcoat={0.4} />
      </mesh>
      <mesh position={[side * -0.1 * s, 0.05, 0.28 * s]} rotation={[0.25, side * 0.9, side * Math.PI / 2]} castShadow>
        <coneGeometry args={[0.016 * s, 0.085 * s, 10]} /><meshPhysicalMaterial color="#efe8d8" roughness={0.4} clearcoat={0.4} />
      </mesh>
    </group>
  );
}

export function Crab({ targetRef }: { targetRef: RefObject<THREE.Vector3 | null> }) {
  const shell = useMemo(() => carapace(), []);
  const shadowTex = useMemo(() => contactShadow(), []);
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const legs = useRef<THREE.Group[]>([]);
  const eyes = useRef<THREE.Group[]>([]);
  const s = useRef({ pos: new V3(0.4, 0, 1.6), target: new V3(0.4, 0, 1.6), yaw: 0, speed: 0, idle: 1, phase: 0, eyeFold: 0, init: false });

  const pick = (from?: THREE.Vector3, away?: THREE.Vector3) => {
    for (let k = 0; k < 60; k++) {
      let x: number, z: number;
      if (from && away) { // bolt away from the poke
        const a = Math.atan2(from.z - away.z, from.x - away.x) + (Math.random() - 0.5) * 1.2, r = 1.2 + Math.random() * 1.2;
        x = from.x + Math.cos(a) * r; z = from.z + Math.sin(a) * r;
      } else { const a = Math.random() * Math.PI * 2, r = 0.4 + Math.random() * 2.2; x = Math.cos(a) * r; z = Math.sin(a) * r; }
      if (walkable(x, z)) return new V3(x, 0, z);
    }
    return s.current.pos.clone();
  };

  useFrame(({ clock }, dt) => {
    dt = Math.min(dt, 0.05);
    const st = s.current, t = clock.elapsedTime;
    if (!st.init) { if (!walkable(st.pos.x, st.pos.z)) st.pos.copy(pick()); st.target.copy(st.pos); st.init = true; }
    if (targetRef.current) { st.target.set(targetRef.current.x, 0, targetRef.current.z); targetRef.current = null; st.idle = 0; }
    const to = st.target.clone().sub(st.pos); to.y = 0;
    const dist = to.length(), moving = dist > 0.03;
    const night = mood.night > 0.6;
    // ghost crabs move in bursts: accelerate hard, stop dead
    st.speed = moving ? Math.min(2.4, st.speed + dt * 9) : 0;
    if (moving) {
      const next = st.pos.clone().addScaledVector(to.normalize(), Math.min(dist, st.speed * dt));
      if (walkable(next.x, next.z)) st.pos.copy(next); else st.target.copy(st.pos);
      let yaw = Math.atan2(-to.z, to.x);
      if (Math.cos(yaw) < 0) yaw += Math.PI;
      let d = yaw - st.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); st.yaw += d * Math.min(1, dt * 10);
    } else {
      st.idle += dt;
      if (!night && st.idle > 1.5 + Math.random() * 4) { st.idle = 0; st.target.copy(pick()); }
    }
    st.phase += dt * 26 * Math.min(1, st.speed / 1.2);
    // eyes fold down into their grooves at night
    st.eyeFold += ((night ? 1 : 0) - st.eyeFold) * Math.min(1, dt * 2);

    const { x, z } = st.pos, e = 0.25;
    const hx0 = islandHeight(x - e, z), hx1 = islandHeight(x + e, z), hz0 = islandHeight(x, z - e), hz1 = islandHeight(x, z + e);
    const ground = (islandHeight(x, z) * 2 + hx0 + hx1 + hz0 + hz1) / 6;
    tilt.set(-(hx1 - hx0) / (2 * e), 1, -(hz1 - hz0) / (2 * e)).normalize();
    if (root.current) {
      root.current.position.set(x, ground, z);
      qTilt.setFromUnitVectors(UP, tilt); qYaw.setFromAxisAngle(UP, st.yaw);
      root.current.quaternion.copy(qTilt).multiply(qYaw);
    }
    const run = Math.min(1, st.speed / 1.2);
    if (body.current) {
      body.current.position.y = 0.17 + Math.abs(Math.sin(st.phase)) * 0.008 * run - st.eyeFold * 0.04;
      body.current.rotation.z = Math.sin(st.phase) * 0.02 * run;
      body.current.rotation.x = Math.sin(t * 0.7) * 0.01;
    }
    legs.current.forEach((l, i) => {
      if (!l) return;
      const side = i < 4 ? -1 : 1, k = i % 4, ph = st.phase + ((k + (side > 0 ? 1 : 0)) % 2) * Math.PI + k * 0.4;
      l.rotation.y = Math.sin(ph) * 0.22 * run;
      l.rotation.z = side * (Math.max(0, Math.cos(ph)) * 0.18 * run + st.eyeFold * 0.15);
    });
    eyes.current.forEach((g, i) => { if (g) g.rotation.x = st.eyeFold * 1.2 + Math.sin(t * 0.5 + i) * 0.03; });
  });

  return (
    <group ref={root} scale={SCALE}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.01} scale={[1.7, 1.4, 1]}>
        <planeGeometry /><meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>
      <group ref={body}
        onPointerDown={(ev: ThreeEvent<PointerEvent>) => { ev.stopPropagation(); const st = s.current; st.target.copy(pick(st.pos, ev.point)); st.idle = 0; }}
        onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
        <mesh geometry={shell} castShadow receiveShadow>
          <meshPhysicalMaterial vertexColors roughness={0.55} clearcoat={0.3} clearcoatRoughness={0.5} />
        </mesh>
        {/* mouthparts */}
        <mesh position={[0, -0.035, 0.27]} scale={[1.3, 0.5, 0.35]}><sphereGeometry args={[0.06, 16, 10]} /><meshStandardMaterial color="#b9a27a" roughness={0.7} /></mesh>
        {/* club-shaped eyes on tall stalks (ghost crab) */}
        {[-1, 1].map((sx, i) => (
          <group key={sx} ref={(g) => { if (g) eyes.current[i] = g; }} position={[sx * 0.12, 0.07, 0.27]}>
            <Seg a={[0, 0, 0]} b={[sx * 0.02, 0.15, 0.02]} r0={0.016} r1={0.014} color="#c4b18a" />
            <mesh position={[sx * 0.022, 0.19, 0.025]} castShadow><capsuleGeometry args={[0.024, 0.06, 6, 14]} /><meshPhysicalMaterial color="#231d18" roughness={0.18} clearcoat={1} clearcoatRoughness={0.1} /></mesh>
            <mesh position={[sx * 0.022, 0.255, 0.025]}><coneGeometry args={[0.006, 0.05, 6]} /><meshStandardMaterial color="#3a3028" /></mesh>
          </group>
        ))}
        <Claw side={-1} big />
        <Claw side={1} big={false} />
        {[-1, 1].flatMap((side) => [0.12, 0.02, -0.08, -0.18].map((z, k) => (
          <group key={`${side}${k}`} ref={(g) => { if (g) legs.current[(side < 0 ? 0 : 4) + k] = g; }} position={[side * 0.33, -0.01, z]}>
            <Leg side={side} z={z} k={k} />
          </group>
        )))}
      </group>
    </group>
  );
}
