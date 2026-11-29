"use client";
// palms, grass, gulls, bottles.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { heightTexture } from "./env";
import { DEBUG, grassMask, islandHeight, noise2, PALMS, wind } from "./world";

const V3 = THREE.Vector3;
const srgb = (r: number, g: number, b: number) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);

/* ── Palm ────────────────────────────────────────── */
/** Coconut palm trunk: slender, slightly swollen base, grey-brown with leaf-scar rings. */
function makeTrunk(h: number, lean: number) {
  const curve = new THREE.CatmullRomCurve3([new V3(0, -0.15, 0), new V3(lean * 0.06, h * 0.35, 0), new V3(lean * 0.4, h * 0.72, 0), new V3(lean, h, 0)]);
  const tub = 140, rad = 18, g = new THREE.TubeGeometry(curve, tub, 0.13, rad, false);
  const p = g.attributes.position, cols = new Float32Array(p.count * 3), c = new V3(), tmp = new THREE.Color();
  const bark = new THREE.Color("#8d8170"), scar = new THREE.Color("#5f5446"), fiber = new THREE.Color("#7a5f43");
  for (let i = 0; i < p.count; i++) {
    const u = Math.floor(i / (rad + 1)) / tub, a = (i % (rad + 1)) / rad;
    curve.getPointAt(u, c);
    const ring = Math.pow(Math.abs(Math.sin(u * h * 11)), 10); // narrow leaf scars
    const base = 1 + 0.55 * Math.pow(1 - Math.min(1, u * 6), 2); // swollen bole
    const s = base * (1.08 - 0.3 * u) * (1 - 0.06 * ring) * (1 + 0.025 * noise2(a * 9, u * 40));
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * s, c.y + (p.getY(i) - c.y) * s, c.z + (p.getZ(i) - c.z) * s);
    tmp.copy(bark).multiplyScalar(0.9 + noise2(a * 14, u * 70) * 0.12).lerp(scar, ring * 0.8);
    if (u > 0.93) tmp.lerp(fiber, (u - 0.93) / 0.07); // fibrous crown shaft
    cols.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return { geo: g, top: curve.getPointAt(1) };
}

/** Pinnate coconut frond: arching rachis with ~70 pairs of long narrow drooping leaflets. */
function makeFrond(L: number, dead = false) {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const rib = (t: number) => new V3(t * L, L * (0.22 * t - 0.62 * t * t), 0);
  const green = new THREE.Color(dead ? "#8a6a43" : "#3f6b2a"), light = new THREE.Color(dead ? "#a98a5c" : "#6f9a3c"), tip = new THREE.Color(dead ? "#6e5236" : "#a3a95a"), c = new THREE.Color();
  const quad = (a: THREE.Vector3, b: THREE.Vector3, cc: THREE.Vector3, d: THREE.Vector3, ca: THREE.Color, cb: THREE.Color) => {
    const o = pos.length / 3;
    [a, b, cc, d].forEach((v) => pos.push(v.x, v.y, v.z));
    [ca, ca, cb, cb].forEach((k) => col.push(k.r, k.g, k.b));
    idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  };
  // rachis
  for (let i = 0; i < 30; i++) {
    const t0 = i / 30, t1 = (i + 1) / 30, A = rib(t0), B = rib(t1), w0 = 0.03 * (1 - t0) + 0.005, w1 = 0.03 * (1 - t1) + 0.005;
    quad(A.clone().setZ(-w0), A.clone().setZ(w0), B.clone().setZ(-w1), B.clone().setZ(w1), light, light);
  }
  const pairs = 70;
  for (let k = 0; k < pairs; k++) {
    const t = 0.1 + (k / pairs) * 0.88, B = rib(t), dir = rib(Math.min(1, t + 0.01)).sub(B).normalize();
    const len = (L * 0.34 * Math.sin(Math.PI * Math.min(1, (t - 0.05) * 1.1)) ** 0.7 + 0.05) * (0.8 + Math.random() * 0.35);
    for (const side of [-1, 1]) {
      if (!dead && Math.random() < 0.07) continue; // torn-out leaflets
      const droop = (dead ? 0.9 : 0.45) + Math.random() * 0.15;
      const out = new V3(0, 0, side).addScaledVector(dir, 0.55).normalize(); // leaflets angle forward
      const mid = B.clone().addScaledVector(out, len * 0.55).add(new V3(0, -len * droop * 0.35, 0));
      const end = B.clone().addScaledVector(out, len).add(new V3(0, -len * droop, 0));
      const w = 0.028 * (dead ? 0.7 : 1);
      const n = dir.clone().multiplyScalar(w);
      c.copy(green).lerp(light, Math.random() * 0.5).offsetHSL((Math.random() - 0.5) * 0.03, 0, (Math.random() - 0.5) * 0.05);
      const ct = Math.random() < 0.12 ? new THREE.Color("#8a6a3c") : c.clone().lerp(tip, 0.5 + t * 0.3); // some sun-burnt tips
      quad(B.clone().sub(n), B.clone().add(n), mid.clone().sub(n), mid.clone().add(n), c, c);
      quad(mid.clone().sub(n), mid.clone().add(n), end.clone().sub(n.clone().multiplyScalar(0.2)), end.clone().add(n.clone().multiplyScalar(0.2)), c, ct);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Leaves: the underside reads lighter and yellower, like sunlight coming through the leaf. */
function leafMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.62 });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb *= vec3(1.18, 1.22, 0.82);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(.10, .13, .03);");
  };
  return m;
}
const LEAF_MAT = leafMaterial();

export function Palm({ x, z, h, lean, rot, seed }: (typeof PALMS)[number]) {
  const g = useRef<THREE.Group>(null);
  const fronds = useRef<THREE.Group[]>([]);
  const { geo, top } = useMemo(() => makeTrunk(h, lean), [h, lean]);
  const fronds3 = useMemo(() => [makeFrond(2.8), makeFrond(2.6), makeFrond(3.0)], []);
  const deadFrond = useMemo(() => makeFrond(1.7, true), []);
  const defs = useMemo(() => Array.from({ length: 18 }, (_, i) => {
    const dead = i >= 16; // a couple of old brown fronds hang down
    return { ry: (i / 16) * Math.PI * 2 + Math.random() * 0.3, tilt: dead ? -1.15 - Math.random() * 0.2 : i % 3 === 0 ? 0.65 : i % 3 === 1 ? 0.25 : -0.15, s: 0.8 + Math.random() * 0.35, dead };
  }), []);
  const y = islandHeight(x, z);
  const windAngle = Math.atan2(-wind.dir.y, wind.dir.x);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, w = wind.s;
    if (g.current) { // the trunk barely moves: a slow lean with the gust
      g.current.rotation.z = Math.sin(t * 0.4 + seed) * 0.006 - w * 0.02 * Math.cos(windAngle - rot);
      g.current.rotation.x = w * 0.02 * Math.sin(windAngle - rot);
    }
    fronds.current.forEach((f, i) => {
      if (!f) return;
      const face = Math.cos(rot + defs[i].ry - windAngle); // +1 = frond points downwind
      const ph = i * 1.37 + seed;
      // slow sway + small quick shiver, both grow a little with the wind; gusts push fronds downwind
      const sway = Math.sin(t * 0.9 + ph) * (0.014 + w * 0.06) + Math.sin(t * 2.4 + ph * 2.1) * (0.003 + w * 0.014);
      f.rotation.z = defs[i].tilt + sway + w * 0.16 * face - w * 0.04;
      f.rotation.x = Math.sin(t * 1.7 + ph) * w * 0.025;
    });
    if (DEBUG) (window as unknown as { __palm?: number[] }).__palm = fronds.current.map((f) => f.rotation.z);
  });
  return (
    <group position={[x, y, z]} rotation-y={rot}>
      <group ref={g}>
        <mesh geometry={geo} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.97} /></mesh>
        <group position={top}>
          {defs.map((d, i) => (
            <group key={i} rotation-y={d.ry}>
              <group ref={(m) => { if (m) fronds.current[i] = m; }} scale={d.s}>
                <mesh geometry={d.dead ? deadFrond : fronds3[i % 3]} material={LEAF_MAT} castShadow />
              </group>
            </group>
          ))}
          {[0, 1.3, 2.6, 3.9, 5.2].map((a, i) => (
            <mesh key={a} position={[Math.cos(a) * 0.16, -0.2 - (i % 2) * 0.08, Math.sin(a) * 0.16]} scale={[1, 1.15, 1]} castShadow>
              <sphereGeometry args={[0.11, 20, 14]} /><meshStandardMaterial color={i % 3 ? "#6d7a35" : "#7a5a36"} roughness={0.55} />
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
  const windU = useMemo(() => ({ value: new THREE.Vector3(0.85, 0, 0.45) }), []);
  const { geo, mat, items } = useMemo(() => {
    // one tuft = 3 tapered blades fanned out
    const H = 0.32, blades: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 7; k++) {
      const b = new THREE.PlaneGeometry(0.022, H, 1, 4); b.translate(0, H / 2, 0);
      const bp = b.attributes.position;
      for (let i = 0; i < bp.count; i++) { const t = bp.getY(i) / H; bp.setX(i, bp.getX(i) * (1 - t * 0.95)); bp.setZ(i, t * t * 0.12); }
      b.rotateZ((k - 3) * 0.16 + (Math.random() - 0.5) * 0.2); b.rotateY(k * 0.9 + Math.random());
      blades.push(b);
    }
    const g = mergeGeometries(blades);
    const p = g.attributes.position, cols = new Float32Array(p.count * 3), nor = g.attributes.normal, c = new THREE.Color();
    const lo = new THREE.Color("#6b7a3a"), hi = new THREE.Color("#cfc58e"); // dry dune grass, sun-bleached tips
    for (let i = 0; i < p.count; i++) { c.copy(lo).lerp(hi, Math.min(1, p.getY(i) / H)); cols.set([c.r, c.g, c.b], i * 3); nor.setXYZ(i, 0, 1, 0); }
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = time; sh.uniforms.uWind = windU;
      sh.vertexShader = "uniform float uTime; uniform vec3 uWind;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        vec3 ip = instanceMatrix[3].xyz; float bend = pow(clamp(position.y / .32, 0., 1.), 2.);
        float w = length(uWind); vec2 wd = uWind.xz / max(w, .001);
        float wave = sin(uTime * (1.1 + w * 1.5) - dot(ip.xz, wd) * 1.6) * .5 + .5; // gust front rolls across the patch
        vec3 lean = vec3(wd.x, 0., wd.y) * (w * (.025 + .035 * wave)) + vec3(sin(uTime * 1.9 + ip.z * 1.7), 0., cos(uTime * 1.6 + ip.x)) * .006;
        mat3 inv = transpose(mat3(instanceMatrix));
        transformed += (inv * lean) * bend * 2.;`);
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
      list.push({ m: o.matrix.clone(), c: new THREE.Color().setHSL(0.12 + Math.random() * 0.08, 0.25, 0.75 + Math.random() * 0.3) });
    }
    return { geo: g, mat: m, items: list };
  }, [count, time]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useFrame(({ clock }) => {
    time.value = clock.elapsedTime;
    windU.value.set(wind.dir.x * wind.s, 0, wind.dir.y * wind.s);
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

/* ── Sand blown low over the beach during gusts (saltation: a few cm above the ground) ── */
export function SandDrift() {
  const heightTex = useMemo(() => heightTexture(), []);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uDrift: { value: 0 }, uGust: { value: 0 }, uDir: { value: new THREE.Vector2(1, 0) }, uH: { value: heightTex }, uColor: { value: new THREE.Color("#efe2c4") } },
    vertexShader: `attribute vec3 aSeed; uniform float uDrift, uGust; uniform vec2 uDir; uniform sampler2D uH; varying float vA;
      void main(){
        float L = 6.5;
        float s = mod(uDrift * (1.2 + aSeed.x * .8) + aSeed.y * L, L) - L * .5;
        vec2 xz = uDir * s + vec2(-uDir.y, uDir.x) * (aSeed.z - .5) * 5.;
        float g = texture2D(uH, (xz + 9.) / 18.).r * 4. - 2.;                 // ground height under the grain
        vA = smoothstep(.15, .5, uGust) * smoothstep(.12, .25, g) * smoothstep(-3.2, -2.4, s) * smoothstep(3.2, 2.4, s);
        vec3 p = vec3(xz.x, g + .015 + aSeed.x * .05 + abs(sin(uDrift * 4. + aSeed.y * 30.)) * .03, xz.y);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = (1. + aSeed.x) * 12. / -mv.z;
      }`,
    fragmentShader: `uniform vec3 uColor; varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(uColor, smoothstep(.5, .15, d) * vA * .35); }`,
  }), [heightTex]);
  const geo = useMemo(() => {
    const n = 900, pos = new Float32Array(n * 3), seed = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) seed.set([Math.random(), Math.random(), Math.random()], i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 3)); return g;
  }, []);
  useFrame(() => { mat.uniforms.uDrift.value = wind.drift; mat.uniforms.uGust.value = wind.gust; mat.uniforms.uDir.value.copy(wind.dir); });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}
