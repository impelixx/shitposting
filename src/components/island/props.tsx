"use client";
// palms, grass, gulls, bottles.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { grassMask, islandHeight, PALMS } from "./world";

const V3 = THREE.Vector3;
const srgb = (r: number, g: number, b: number) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);

/* ── Palm ────────────────────────────────────────── */
function makeTrunk(h: number, lean: number) {
  const curve = new THREE.CatmullRomCurve3([new V3(0, -0.1, 0), new V3(lean * 0.08, h * 0.35, 0), new V3(lean * 0.42, h * 0.72, 0), new V3(lean, h, 0)]);
  const tub = 90, rad = 14, g = new THREE.TubeGeometry(curve, tub, 0.17, rad, false);
  const p = g.attributes.position, cols = new Float32Array(p.count * 3), c = new V3(), light = srgb(0.62, 0.48, 0.34), dark = srgb(0.36, 0.25, 0.16), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const u = Math.floor(i / (rad + 1)) / tub;
    curve.getPointAt(u, c);
    const ring = Math.pow(Math.abs(Math.sin(u * h * 8.5)), 4);
    const s = (1.3 - 0.5 * u) * (1 + 0.13 * ring);
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * s, c.y + (p.getY(i) - c.y) * s, c.z + (p.getZ(i) - c.z) * s);
    tmp.copy(dark).lerp(light, ring * 0.8 + Math.random() * 0.08);
    cols.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return { geo: g, top: curve.getPointAt(1) };
}

/** One palm frond as a folded, notched ribbon (reads as a stylized leaf, not a comb). */
function makeFrond(L: number) {
  const steps = 48, pos: number[] = [], col: number[] = [], idx: number[] = [];
  const rib = (t: number) => new V3(t * L, L * (0.24 * t - 0.52 * t * t), 0);
  const ribC = srgb(0.32, 0.5, 0.16), edgeC = srgb(0.44, 0.7, 0.24), tipC = srgb(0.72, 0.8, 0.34), c = new THREE.Color();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, R = rib(t);
    const width = L * 0.2 * Math.sin(Math.PI * Math.min(1, t * 1.04)) ** 0.8 * (1 - 0.25 * t);
    const lobe = t < 0.12 ? 1 : 0.62 + 0.38 * Math.abs(Math.cos(t * Math.PI * 11)); // notches between leaflets
    for (const side of [-1, 0, 1]) {
      const w = side === 0 ? 0 : width * lobe;
      const v = new V3(R.x + Math.abs(side) * w * 0.18, R.y - Math.abs(side) * w * 0.42, side * w); // V-fold + swept back
      pos.push(v.x, v.y, v.z);
      c.copy(side === 0 ? ribC : edgeC).lerp(tipC, t * t * 0.8);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < steps; i++) {
    const a = i * 3, b = (i + 1) * 3;
    idx.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function Palm({ x, z, h, lean, rot, seed }: (typeof PALMS)[number]) {
  const g = useRef<THREE.Group>(null);
  const fronds = useRef<THREE.Group[]>([]);
  const { geo, top } = useMemo(() => makeTrunk(h, lean), [h, lean]);
  const frond = useMemo(() => makeFrond(2.6), []);
  const defs = useMemo(() => Array.from({ length: 13 }, (_, i) => ({ ry: (i / 13) * Math.PI * 2 + Math.random() * 0.25, tilt: i % 3 === 0 ? 0.55 : i % 2 ? 0.15 : -0.12, s: 0.75 + Math.random() * 0.4 })), []);
  const y = islandHeight(x, z);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (g.current) g.current.rotation.z = Math.sin(t * 0.6 + seed) * 0.018;
    fronds.current.forEach((f, i) => { if (f) f.rotation.z = defs[i].tilt + Math.sin(t * 1.7 + i * 0.8 + seed) * 0.05 + Math.sin(t * 3.1 + i) * 0.015; });
  });
  return (
    <group position={[x, y, z]} rotation-y={rot}>
      <group ref={g}>
        <mesh geometry={geo} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.95} /></mesh>
        <group position={top}>
          {defs.map((d, i) => (
            <group key={i} rotation-y={d.ry}>
              <group ref={(m) => { if (m) fronds.current[i] = m; }} scale={d.s}>
                <mesh geometry={frond} castShadow><meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.6} /></mesh>
              </group>
            </group>
          ))}
          {[0, 1.6, 3.2, 4.6].map((a, i) => (
            <mesh key={a} position={[Math.cos(a) * 0.17, -0.16 - (i % 2) * 0.06, Math.sin(a) * 0.17]} castShadow>
              <sphereGeometry args={[0.12, 16, 12]} /><meshStandardMaterial color={i % 2 ? "#5a3a20" : "#6b7a2c"} roughness={0.6} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

/* ── Grass: short soft tufts, normals point up so they light like the ground they grow on ── */
export function Grass({ count = 6000 }: { count?: number }) {
  const time = useMemo(() => ({ value: 0 }), []);
  const { geo, mat, items } = useMemo(() => {
    // one tuft = 3 tapered blades fanned out
    const H = 0.18, blades: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 3; k++) {
      const b = new THREE.PlaneGeometry(0.05, H, 1, 3); b.translate(0, H / 2, 0);
      const bp = b.attributes.position;
      for (let i = 0; i < bp.count; i++) { const t = bp.getY(i) / H; bp.setX(i, bp.getX(i) * (1 - t * 0.9)); bp.setZ(i, t * t * 0.05); }
      b.rotateZ((k - 1) * 0.35); b.rotateY(k * 2.1);
      blades.push(b);
    }
    const g = mergeGeometries(blades);
    const p = g.attributes.position, cols = new Float32Array(p.count * 3), nor = g.attributes.normal, c = new THREE.Color();
    const lo = new THREE.Color("#5f9c38"), hi = new THREE.Color("#a7d65f");
    for (let i = 0; i < p.count; i++) { c.copy(lo).lerp(hi, Math.min(1, p.getY(i) / H)); cols.set([c.r, c.g, c.b], i * 3); nor.setXYZ(i, 0, 1, 0); }
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = time;
      sh.vertexShader = "uniform float uTime;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        vec3 ip = instanceMatrix[3].xyz; float bend = pow(clamp(position.y / .18, 0., 1.), 2.);
        float gust = sin(uTime * 1.4 + ip.x * .9 + ip.z * .5) + .4 * sin(uTime * 2.7 + ip.z * 1.7);
        transformed.x += gust * .03 * bend; transformed.z += cos(uTime * 1.1 + ip.x) * .015 * bend;`);
    };
    const list: { m: THREE.Matrix4; c: THREE.Color }[] = [], o = new THREE.Object3D();
    let tries = 0;
    while (list.length < count && tries < count * 30) {
      tries++;
      const x = (Math.random() * 2 - 1) * 4, z = (Math.random() * 2 - 1) * 4, h = islandHeight(x, z), mask = grassMask(x, z, h);
      if (mask < 0.12 || Math.random() > mask) continue;
      o.position.set(x, h - 0.01, z); o.rotation.set(0, Math.random() * Math.PI * 2, 0);
      const sc = (0.55 + Math.random() * 0.5) * (0.35 + 0.65 * mask); // shorter towards the edge of the patch
      o.scale.set(sc, sc * (0.8 + Math.random() * 0.4), sc); o.updateMatrix();
      list.push({ m: o.matrix.clone(), c: new THREE.Color().setHSL(0.24 + Math.random() * 0.04, 0.5, 0.82 + Math.random() * 0.25) });
    }
    return { geo: g, mat: m, items: list };
  }, [count, time]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useFrame(({ clock }) => {
    time.value = clock.elapsedTime;
    const im = ref.current;
    if (im && im.userData.filled !== true) {
      items.forEach((it, i) => { im.setMatrixAt(i, it.m); im.setColorAt(i, it.c); });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.userData.filled = true;
    }
  });
  return <instancedMesh ref={ref} args={[geo, mat, items.length]} receiveShadow frustumCulled={false} />;
}

/* ── Gulls ───────────────────────────────────────── */
export function Gulls() {
  const refs = useRef<THREE.Group[]>([]);
  const wings = useRef<THREE.Mesh[]>([]);
  const wing = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.12, 0, 0, -0.1, 0.55, 0.04, -0.06, 0, 0, -0.1, 0.55, 0.04, -0.06, 0.95, -0.05, -0.16], 3));
    g.computeVertexNormals(); return g;
  }, []);
  const defs = useMemo(() => Array.from({ length: 5 }, (_, i) => ({ r: 9 + i * 1.7, y: 5 + (i % 3) * 1.3, sp: 0.12 + i * 0.02, ph: i * 1.3 })), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    refs.current.forEach((g, i) => {
      if (!g) return; const d = defs[i], a = t * d.sp + d.ph;
      g.position.set(Math.cos(a) * d.r, d.y + Math.sin(t * 0.7 + i) * 0.4, Math.sin(a) * d.r - 6);
      g.rotation.set(0, -a, Math.sin(t * 0.5 + i) * 0.2);
    });
    wings.current.forEach((w, i) => { if (w) { const side = i % 2 ? -1 : 1; w.rotation.z = side * Math.sin(t * 5 + Math.floor(i / 2)) * 0.45; } });
  });
  return (
    <>
      {defs.map((_, i) => (
        <group key={i} ref={(g) => { if (g) refs.current[i] = g; }} scale={0.6}>
          {[1, -1].map((s, k) => (
            <mesh key={s} ref={(m) => { if (m) wings.current[i * 2 + k] = m; }} geometry={wing} scale={[s, 1, 1]}>
              <meshStandardMaterial color="#f4efe6" side={THREE.DoubleSide} roughness={0.8} />
            </mesh>
          ))}
          <mesh rotation-x={Math.PI / 2}><capsuleGeometry args={[0.06, 0.28, 4, 8]} /><meshStandardMaterial color="#f4efe6" /></mesh>
        </group>
      ))}
    </>
  );
}

/* ── Bottles: a few drifting in the lagoon, decoration only ── */
export function Bottles() {
  const refs = useRef<THREE.Group[]>([]);
  const lathe = useMemo(() => {
    const pts = [[0, 0], [0.15, 0], [0.175, 0.02], [0.18, 0.06], [0.18, 0.36], [0.165, 0.44], [0.11, 0.52], [0.065, 0.58], [0.06, 0.7], [0.072, 0.72], [0.072, 0.75]].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 32);
  }, []);
  const spots = useMemo(() => [0, 1, 2, 3].map((i) => ({ a: i * 1.6 + 0.6, r: 6 + (i % 2) * 1.8 })), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    refs.current.forEach((g, i) => {
      if (!g) return;
      const s = spots[i], a = s.a + t * 0.015;
      g.position.set(Math.cos(a) * s.r, Math.sin(t * 1.2 + i) * 0.06 + 0.01, Math.sin(a) * s.r);
      g.rotation.set(Math.sin(t + i) * 0.12, a + i, Math.PI / 2 - 0.15 + Math.sin(t * 0.8 + i * 2) * 0.12);
    });
  });
  return (
    <>
      {spots.map((_, i) => (
        <group key={i} ref={(g) => { if (g) refs.current[i] = g; }}>
          <mesh geometry={lathe}><meshPhysicalMaterial color="#bfe9d8" transparent opacity={0.55} roughness={0.05} clearcoat={1} /></mesh>
          <mesh position-y={0.24}><cylinderGeometry args={[0.07, 0.07, 0.28, 16]} /><meshStandardMaterial color="#fff3da" roughness={0.9} /></mesh>
          <mesh position-y={0.76}><cylinderGeometry args={[0.07, 0.062, 0.12, 16]} /><meshStandardMaterial color="#a0744a" roughness={0.9} /></mesh>
        </group>
      ))}
    </>
  );
}
