// Red king crab (Paralithodes) after the reference photo: domed spiny carapace in deep red-orange with dark
// crevices, three pairs of thick spiny walking legs (red on top, cream underneath), heavy spiny claws with dark tips.
// Behaviour: slow deliberate walk; poke it and it rears up and raises its claws.
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { DEBUG, fbm, grassMask, islandHeight, mood, OBSTACLES } from "./world";

const V3 = THREE.Vector3;
const UP = new V3(0, 1, 0);
const tilt = new V3(), qTilt = new THREE.Quaternion(), qYaw = new THREE.Quaternion();
const SCALE = 0.82;
const STRIDE = 0.24;    // leg-local stride per half step cycle
const REACH_AMP = 0.14; // leg extension amplitude (fraction of leg length)
const REACH = 0.8; // leg span radius in world units — keep the whole crab, not just its centre, clear of things
const RED = "#b8391a", UNDER = "#e7c98f", TIP = "#2a140c";

function walkable(x: number, z: number) {
  const h = islandHeight(x, z), e = 0.25;
  const slope = Math.hypot(islandHeight(x + e, z) - islandHeight(x - e, z), islandHeight(x, z + e) - islandHeight(x, z - e)) / (2 * e);
  return h > 0.14 && slope < 0.38 && grassMask(x, z, h) < 0.1 && OBSTACLES.every((o) => Math.hypot(o.x - x, o.z - z) > o.r * 0.6 + REACH);
}

/** Red on top, cream underneath — by world-space normal, like the real animal. */
function shellMaterial(top = RED, under = UNDER, vertexColors = false) {
  const m = new THREE.MeshPhysicalMaterial({ color: top, roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.35, vertexColors });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uUnder = { value: new THREE.Color(under) };
    sh.vertexShader = "varying vec3 vWN;\n" + sh.vertexShader.replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n vWN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = "uniform vec3 uUnder; varying vec3 vWN;\n" + sh.fragmentShader.replace("#include <color_fragment>",
      "#include <color_fragment>\n diffuseColor.rgb = mix(uUnder, diffuseColor.rgb, smoothstep(-0.45, 0.25, vWN.y));");
  };
  return m;
}

/** spine cone with base at the origin pointing +Y, coloured dark-red at the base → orange tip */
function spineGeometry() {
  const g = new THREE.ConeGeometry(1, 2.4, 7, 2); g.translate(0, 1.2, 0);
  const p = g.attributes.position, cols = new Float32Array(p.count * 3), c = new THREE.Color(), a = new THREE.Color("#8e2a12"), b = new THREE.Color("#f08a3e");
  for (let i = 0; i < p.count; i++) { c.copy(a).lerp(b, THREE.MathUtils.clamp(p.getY(i) / 2.4, 0, 1)); cols.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  return g;
}
const SPINE = spineGeometry();
const SPINE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 });

/** Instanced spines: list of [position, direction, size] in the parent's space. */
function Spines({ items }: { items: [THREE.Vector3, THREE.Vector3, number][] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    items.forEach(([p, d, s], i) => { o.position.copy(p); o.quaternion.setFromUnitVectors(UP, d.clone().normalize()); o.scale.setScalar(s); o.updateMatrix(); ref.current!.setMatrixAt(i, o.matrix); });
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [items]);
  return <instancedMesh ref={ref} args={[SPINE, SPINE_MAT, items.length]} castShadow />;
}

/* ── carapace ── */
const R = 0.32;
function shellPoint(dir: THREE.Vector3, out = new V3()) {
  const nx = dir.x, ny = dir.y, nz = dir.z;
  const bump = fbm(nx * 4 + 2, nz * 4 + ny * 2, 3) * 0.06;
  out.set(nx * R * 1.18 * (1 - 0.22 * Math.max(0, nz)), ny * R * (ny > 0 ? 0.62 : 0.34) * (1 + bump), nz * R * 1.02);
  return out;
}
function carapace() {
  const g = new THREE.SphereGeometry(1, 96, 64);
  const p = g.attributes.position, cols = new Float32Array(p.count * 3), c = new THREE.Color(), d = new V3(), o = new V3();
  const base = new THREE.Color("#b33717"), light = new THREE.Color("#de6127"), dark = new THREE.Color("#5e160b"), belly = new THREE.Color(UNDER);
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).normalize();
    shellPoint(d, o); p.setXYZ(i, o.x, o.y, o.z);
    const n = fbm(d.x * 7 + 1, d.z * 7 + d.y * 3, 4);
    c.copy(base).lerp(light, THREE.MathUtils.smoothstep(n, 0.05, 0.35)).lerp(dark, THREE.MathUtils.smoothstep(-n, 0.1, 0.4) * 0.8);
    c.lerp(belly, THREE.MathUtils.smoothstep(-d.y, 0.05, 0.45));
    cols.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
}
function shellSpines() {
  const items: [THREE.Vector3, THREE.Vector3, number][] = [], n = 190, golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 1.15; if (y < -0.12) continue;
    const r = Math.sqrt(1 - y * y), a = i * golden, d = new V3(Math.cos(a) * r, y, Math.sin(a) * r);
    const rim = 1 - Math.abs(y);
    items.push([shellPoint(d), d.clone().add(new V3(0, 0.6, 0)), 0.008 + rim * 0.014 + Math.random() * 0.006]);
  }
  return items;
}

/* ── legs ── */
function segSpines(A: THREE.Vector3, B: THREE.Vector3, r: number, count: number) {
  const items: [THREE.Vector3, THREE.Vector3, number][] = [], d = B.clone().sub(A);
  for (let i = 0; i < count; i++) {
    const t = 0.15 + (i / Math.max(1, count - 1)) * 0.7, p = A.clone().addScaledVector(d, t);
    const out = new V3(0, 1, 0).addScaledVector(d.clone().normalize(), -0.3).add(new V3((Math.random() - 0.5) * 0.8, 0, (Math.random() - 0.5) * 0.8));
    items.push([p.add(out.clone().normalize().multiplyScalar(r * 0.8)), out, r * 0.42 + Math.random() * 0.006]);
  }
  return items;
}
function Seg({ a, b, r0, r1, mat }: { a: THREE.Vector3; b: THREE.Vector3; r0: number; r1: number; mat: THREE.Material }) {
  const { pos, quat, len } = useMemo(() => {
    const d = b.clone().sub(a);
    return { pos: a.clone().add(b).multiplyScalar(0.5), quat: new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()), len: d.length() };
  }, [a, b]);
  return <mesh position={pos} quaternion={quat} material={mat} castShadow><cylinderGeometry args={[r1, r0, len, 14, 1]} /></mesh>;
}
function Knuckle({ at, r, mat }: { at: THREE.Vector3; r: number; mat: THREE.Material }) {
  return <mesh position={at} material={mat}><sphereGeometry args={[r, 14, 10]} /></mesh>;
}

function Leg({ side, z, mat, tipMat }: { side: number; z: number; mat: THREE.Material; tipMat: THREE.Material }) {
  const { P, R0, spines } = useMemo(() => {
    const zz = z * 1.8;
    const P = [new V3(0, 0, 0), new V3(side * 0.33, 0.22, zz * 0.35), new V3(side * 0.58, 0.24, zz * 0.58), new V3(side * 0.8, 0.04, zz * 0.78), new V3(side * 0.9, -0.27, zz * 0.9)];
    const R0 = [0.06, 0.05, 0.04, 0.03];
    const spines = [0, 1, 2].flatMap((k) => segSpines(P[k], P[k + 1], R0[k], 10 - k * 2));
    return { P, R0, spines };
  }, [side, z]);
  return (
    <>
      <Seg a={P[0]} b={P[1]} r0={R0[0]} r1={R0[1]} mat={mat} /><Knuckle at={P[1]} r={R0[1] * 1.05} mat={mat} />
      <Seg a={P[1]} b={P[2]} r0={R0[1]} r1={R0[2]} mat={mat} /><Knuckle at={P[2]} r={R0[2] * 1.05} mat={mat} />
      <Seg a={P[2]} b={P[3]} r0={R0[2]} r1={R0[3]} mat={mat} /><Knuckle at={P[3]} r={R0[3] * 1.05} mat={mat} />
      <Seg a={P[3]} b={P[4].clone().lerp(P[3], 0.2)} r0={R0[3]} r1={0.012} mat={mat} />
      <Seg a={P[4].clone().lerp(P[3], 0.2)} b={P[4]} r0={0.012} r1={0.002} mat={tipMat} />
      <Spines items={spines} />
    </>
  );
}

function Claw({ side, big, mat, tipMat, armRef }: { side: number; big: boolean; mat: THREE.Material; tipMat: THREE.Material; armRef: (g: THREE.Group | null) => void }) {
  const s = big ? 1.3 : 0.95;
  const { P, spines, palmA, palmB } = useMemo(() => {
    const P = [new V3(0, 0, 0), new V3(side * 0.12 * s, 0.1, 0.12 * s), new V3(side * 0.06 * s, 0.08, 0.26 * s)];
    const palmA = P[2], palmB = new V3(-side * 0.02 * s, 0.05, 0.44 * s);
    const spines = [...segSpines(P[0], P[1], 0.045 * s, 5), ...segSpines(P[1], P[2], 0.045 * s, 5), ...segSpines(palmA, palmB, 0.06 * s, 7)];
    return { P, spines, palmA, palmB };
  }, [side, s]);
  const dir = palmB.clone().sub(palmA).normalize();
  const fingerBase = palmB.clone();
  return (
    <group ref={armRef} position={[side * 0.24, -0.02, 0.26]}>
      <Seg a={P[0]} b={P[1]} r0={0.045 * s} r1={0.042 * s} mat={mat} /><Knuckle at={P[1]} r={0.045 * s} mat={mat} />
      <Seg a={P[1]} b={P[2]} r0={0.042 * s} r1={0.05 * s} mat={mat} /><Knuckle at={P[2]} r={0.052 * s} mat={mat} />
      <Seg a={palmA} b={palmB} r0={0.06 * s} r1={0.055 * s} mat={mat} />
      {/* fixed + movable finger, dark tips */}
      {[-0.025, 0.03].map((dy, i) => {
        const tip = fingerBase.clone().addScaledVector(dir, 0.13 * s).add(new V3(0, dy * s - (i ? 0 : 0.01), 0));
        return (
          <group key={i}>
            <Seg a={fingerBase.clone().add(new V3(0, dy * s, 0))} b={tip.clone().lerp(fingerBase, 0.35)} r0={0.026 * s} r1={0.016 * s} mat={mat} />
            <Seg a={tip.clone().lerp(fingerBase, 0.35)} b={tip} r0={0.016 * s} r1={0.002} mat={tipMat} />
          </group>
        );
      })}
      <Spines items={spines} />
    </group>
  );
}

function contactShadow() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d")!, gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(35,25,12,.5)"); gr.addColorStop(0.5, "rgba(35,25,12,.2)"); gr.addColorStop(1, "rgba(35,25,12,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function Crab({ targetRef }: { targetRef: RefObject<THREE.Vector3 | null> }) {
  const shell = useMemo(() => carapace(), []);
  const spines = useMemo(() => shellSpines(), []);
  const mats = useMemo(() => ({ shell: shellMaterial(RED, UNDER, true), leg: shellMaterial("#a3311a", UNDER), tip: new THREE.MeshPhysicalMaterial({ color: TIP, roughness: 0.3, clearcoat: 0.8 }) }), []);
  const shadowTex = useMemo(() => contactShadow(), []);
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const legs = useRef<THREE.Group[]>([]);
  const arms = useRef<THREE.Group[]>([]);
  const s = useRef({ pos: new V3(0.5, 0, 1.5), target: new V3(0.5, 0, 1.5), yaw: 0, dirSign: 1, speed: 0, idle: 1, phase: 0, rear: 0, init: false });

  const pick = () => {
    for (let k = 0; k < 60; k++) {
      const a = Math.random() * Math.PI * 2, r = 0.4 + Math.random() * 2.1, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (walkable(x, z)) return new V3(x, 0, z);
    }
    return s.current.pos.clone();
  };

  useFrame(({ clock }, dt) => {
    dt = Math.min(dt, 0.05);
    const st = s.current, t = clock.elapsedTime;
    if (DEBUG) (window as unknown as { __crab?: object }).__crab = st;
    if (!st.init) { if (!walkable(st.pos.x, st.pos.z)) st.pos.copy(pick()); st.target.copy(st.pos); st.init = true; }
    if (targetRef.current) { st.target.set(targetRef.current.x, 0, targetRef.current.z); targetRef.current = null; st.idle = 0; }
    const to = st.target.clone().sub(st.pos); to.y = 0;
    const dist = to.length(), moving = dist > 0.03 && st.rear < 0.2;
    const night = mood.night > 0.6;
    st.speed += ((moving ? 0.75 : 0) - st.speed) * Math.min(1, dt * 3); // slow, deliberate walk
    if (moving) {
      const next = st.pos.clone().addScaledVector(to.normalize(), Math.min(dist, st.speed * dt));
      if (walkable(next.x, next.z)) st.pos.copy(next); else st.target.copy(st.pos);
      // walk sideways: local +x (or -x) points along the path; keep the face towards the viewer
      let yaw = Math.atan2(-to.z, to.x), sign = 1;
      if (Math.cos(yaw) < 0) { yaw += Math.PI; sign = -1; }
      let d = yaw - st.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      st.yaw += THREE.MathUtils.clamp(d, -dt * 1.6, dt * 1.6); // turn gently, never snap
      st.dirSign = sign;
    } else {
      st.idle += dt;
      if (!night && st.idle > 3 + Math.random() * 5) { st.idle = 0; st.target.copy(pick()); }
    }
    st.rear = Math.max(0, st.rear - dt * 0.45);
    // step rate follows ground speed so planted feet don't slide: half a cycle covers one stride (~0.2)
    st.phase += dt * Math.PI * st.speed / (STRIDE * SCALE);

    const { x, z } = st.pos, e = 0.3;
    const hx0 = islandHeight(x - e, z), hx1 = islandHeight(x + e, z), hz0 = islandHeight(x, z - e), hz1 = islandHeight(x, z + e);
    const ground = (islandHeight(x, z) * 2 + hx0 + hx1 + hz0 + hz1) / 6;
    tilt.set(-(hx1 - hx0) / (2 * e), 1, -(hz1 - hz0) / (2 * e)).normalize();
    if (root.current) {
      root.current.position.set(x, ground, z);
      qTilt.setFromUnitVectors(UP, tilt); qYaw.setFromAxisAngle(UP, st.yaw);
      root.current.quaternion.copy(qTilt).multiply(qYaw);
    }
    const walk = Math.min(1, st.speed / 0.5), rear = THREE.MathUtils.smoothstep(st.rear, 0, 0.3);
    if (body.current) {
      body.current.position.y = 0.27 + Math.abs(Math.sin(st.phase)) * 0.012 * walk + rear * 0.08 - (night ? 0.05 : 0);
      body.current.rotation.x = -rear * 0.28 + Math.sin(t * 0.6) * 0.008; // rears back to show the claws
      body.current.rotation.z = Math.sin(st.phase) * 0.025 * walk;
    }
    legs.current.forEach((l, i) => {
      if (!l) return;
      // sideways gait (alternating tripods): leading legs reach and pull, trailing legs push.
      // stance (sin < 0): foot planted, moves back relative to the body; swing (sin > 0): foot lifted and brought forward.
      const side = i < 3 ? -1 : 1, k = i % 3, ph = st.phase + ((k + (side > 0 ? 1 : 0)) % 2) * Math.PI;
      const reach = Math.cos(ph) * -st.dirSign * side * REACH_AMP * walk;
      l.scale.x = 1 + reach;
      l.rotation.z = side * Math.max(0, Math.sin(ph)) * 0.22 * walk; // lift during swing
      l.rotation.y = Math.sin(ph + k) * 0.04 * walk;                   // a little natural wobble
    });
    arms.current.forEach((a, i) => { if (a) { a.rotation.x = -rear * 0.9 + Math.sin(t * 0.8 + i) * 0.02; a.rotation.y = (i ? 1 : -1) * rear * 0.35; } });
  });

  return (
    <group ref={root} scale={SCALE}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.01} scale={[2.2, 1.9, 1]}>
        <planeGeometry /><meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>
      <group ref={body}
        onPointerDown={(ev: ThreeEvent<PointerEvent>) => { ev.stopPropagation(); s.current.rear = 2.2; s.current.target.copy(s.current.pos); }}
        onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
        <mesh geometry={shell} material={mats.shell} castShadow receiveShadow />
        <Spines items={spines} />
        {/* rostrum spine and small eyes at the front */}
        <mesh position={[0, 0.05, R * 1.02]} rotation-x={Math.PI / 2 - 0.25} material={mats.shell}><coneGeometry args={[0.03, 0.12, 10]} /></mesh>
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * 0.07, 0.07, R * 0.98]}><sphereGeometry args={[0.018, 12, 10]} /><meshPhysicalMaterial color="#120a06" roughness={0.15} clearcoat={1} /></mesh>
        ))}
        <Claw side={1} big mat={mats.leg} tipMat={mats.tip} armRef={(g) => { if (g) arms.current[1] = g; }} />
        <Claw side={-1} big={false} mat={mats.leg} tipMat={mats.tip} armRef={(g) => { if (g) arms.current[0] = g; }} />
        {[-1, 1].flatMap((side) => [0.1, -0.04, -0.17].map((z, k) => (
          <group key={`${side}${k}`} ref={(g) => { if (g) legs.current[(side < 0 ? 0 : 3) + k] = g; }} position={[side * 0.3, -0.02, z]}>
            <Leg side={side} z={z} mat={mats.leg} tipMat={mats.tip} />
          </group>
        )))}
      </group>
    </group>
  );
}
