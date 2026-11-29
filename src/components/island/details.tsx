// Beach details that make the island feel lived-in: smooth rocks, shells, starfish,
// driftwood, a wooden sign and a striped hammock between two palms.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { fbm, islandHeight, mood, PALMS, PROPS } from "./world";

const V3 = THREE.Vector3;
const ground = (x: number, z: number) => islandHeight(x, z);

/* ── rocks: noise-displaced spheres, darker where wet ── */
function rockGeometry(seed: number) {
  const g = new THREE.IcosahedronGeometry(1, 6);
  const p = g.attributes.position, cols = new Float32Array(p.count * 3), v = new V3(), c = new THREE.Color();
  const top = new THREE.Color("#968c7e"), wet = new THREE.Color("#4a443d"), lichen = new THREE.Color("#a8a27a");
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = fbm(v.x * 1.6 + seed, v.z * 1.6 + v.y + seed * 2, 5), fine = fbm(v.x * 9 + seed, v.y * 9 - v.z * 5, 3);
    v.multiplyScalar(1 + n * 0.3 + fine * 0.04).multiply(new V3(1.25, 0.72, 1));
    p.setXYZ(i, v.x, v.y, v.z);
    c.copy(wet).lerp(top, THREE.MathUtils.smoothstep(v.y, -0.3, 0.35)).multiplyScalar(0.85 + fine * 0.35);
    if (v.y > 0.2 && fine > 0.15) c.lerp(lichen, 0.35);
    cols.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
}
function Rocks() {
  const geos = useMemo(() => PROPS.rocks.map((_, i) => rockGeometry(i * 3.7 + 1)), []);
  return (
    <>
      {PROPS.rocks.map((r, i) => (
        <mesh key={i} geometry={geos[i]} position={[r.x, ground(r.x, r.z) + r.s * 0.25, r.z]} scale={r.s} rotation-y={i * 1.3} castShadow receiveShadow>
          <meshStandardMaterial vertexColors roughness={0.88} />
        </mesh>
      ))}
    </>
  );
}

/* ── starfish ── */
function starGeometry() {
  const shape = new THREE.Shape();
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.065 : 0.17;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y); else shape.quadraticCurveTo(Math.cos(a - Math.PI / 10) * r * 0.95, Math.sin(a - Math.PI / 10) * r * 0.95, x, y);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.03, bevelSegments: 4, curveSegments: 6 });
  g.rotateX(-Math.PI / 2);
  return g;
}
function Starfish() {
  const geo = useMemo(() => starGeometry(), []);
  const colors = ["#c46a3e", "#b8643a", "#cf8552"];
  return (
    <>
      {PROPS.starfish.map((s, i) => (
        <mesh key={i} geometry={geo} position={[s.x, ground(s.x, s.z) + 0.02, s.z]} rotation-y={i * 2.1} scale={0.9 + i * 0.15} castShadow receiveShadow>
          <meshStandardMaterial color={colors[i]} roughness={0.85} />
        </mesh>
      ))}
    </>
  );
}

/* ── shells ── */
function scallopGeometry() {
  const g = new THREE.SphereGeometry(0.075, 28, 10, 0, Math.PI * 1.3, 0, Math.PI / 2);
  const p = g.attributes.position, cols = new Float32Array(p.count * 3), c = new THREE.Color();
  const a = new THREE.Color("#fff1e4"), b = new THREE.Color("#f2b8a6");
  for (let i = 0; i < p.count; i++) {
    const ang = Math.atan2(p.getZ(i), p.getX(i)), rib = Math.abs(Math.sin(ang * 9));
    p.setY(i, p.getY(i) * 0.4 * (1 + rib * 0.15));
    c.copy(a).lerp(b, rib * 0.7);
    cols.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
}
function conchGeometry() {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector2(0.055 * Math.sin(Math.PI * Math.min(1, t * 1.25)) * (1 - t * 0.6) + 0.002, t * 0.17)); }
  const g = new THREE.LatheGeometry(pts, 20);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 + 0.12 * Math.sin(y * 90); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  g.rotateZ(Math.PI / 2 - 0.2);
  g.computeVertexNormals();
  return g;
}
function Shells() {
  const scallop = useMemo(() => scallopGeometry(), []);
  const conch = useMemo(() => conchGeometry(), []);
  return (
    <>
      {PROPS.shells.map((s, i) => (
        <mesh key={i} geometry={s.kind === "conch" ? conch : scallop} position={[s.x, ground(s.x, s.z) + 0.01, s.z]} rotation-y={s.rot} castShadow>
          {s.kind === "conch"
            ? <meshPhysicalMaterial color="#f7dcc4" roughness={0.35} clearcoat={0.6} />
            : <meshPhysicalMaterial vertexColors roughness={0.4} clearcoat={0.5} side={THREE.DoubleSide} />}
        </mesh>
      ))}
    </>
  );
}

/* ── driftwood ── */
function Driftwood() {
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.07, 0.11, 1.5, 14, 12);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), bend = Math.sin(y * 2.2) * 0.06;
      const n = 1 + fbm(p.getX(i) * 9, y * 4 + p.getZ(i) * 9, 3) * 0.25;
      p.setXYZ(i, p.getX(i) * n + bend, y, p.getZ(i) * n);
    }
    g.rotateZ(Math.PI / 2);
    g.computeVertexNormals();
    return g;
  }, []);
  const { x, z } = PROPS.driftwood;
  return (
    <group position={[x, ground(x, z) + 0.07, z]} rotation-y={-0.6}>
      <mesh geometry={geo} castShadow receiveShadow><meshStandardMaterial color="#b8a690" roughness={0.95} /></mesh>
      <mesh position={[0.25, 0.12, 0.05]} rotation={[0.3, 0, 0.9]} castShadow><cylinderGeometry args={[0.025, 0.04, 0.4, 8]} /><meshStandardMaterial color="#a8967f" roughness={0.95} /></mesh>
    </group>
  );
}

/* ── wooden sign ── */
function signTexture() {
  const c = document.createElement("canvas"); c.width = 512; c.height = 200;
  const g = c.getContext("2d")!;
  g.fillStyle = "#9b8468"; g.fillRect(0, 0, 512, 200);
  for (let i = 0; i < 36; i++) { // wood grain
    g.strokeStyle = `rgba(${90 + Math.random() * 30},${55 + Math.random() * 20},30,${0.15 + Math.random() * 0.2})`;
    g.lineWidth = 1 + Math.random() * 2;
    g.beginPath(); const y = Math.random() * 200; g.moveTo(0, y);
    g.bezierCurveTo(170, y + Math.random() * 12 - 6, 340, y + Math.random() * 12 - 6, 512, y + Math.random() * 8 - 4); g.stroke();
  }
  g.fillStyle = "rgba(38,28,20,.82)"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "600 74px Fraunces, Georgia, serif"; g.fillText("impelix", 256, 86);
  g.font = "500 34px 'JetBrains Mono', Menlo, monospace"; g.fillText("blog ↓", 256, 152);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function Sign() {
  const tex = useMemo(() => signTexture(), []);
  const light = useRef<THREE.PointLight>(null);
  const bulb = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    const on = THREE.MathUtils.smoothstep(mood.night, 0.2, 0.8), f = 0.92 + Math.sin(clock.elapsedTime * 9) * 0.04 + Math.sin(clock.elapsedTime * 23) * 0.03;
    if (light.current) light.current.intensity = on * 6 * f;
    if (bulb.current) bulb.current.emissiveIntensity = on * 4 * f;
  });
  const { x, z } = PROPS.sign;
  const wood = <meshStandardMaterial color="#86715a" roughness={0.95} />;
  return (
    <group position={[x, ground(x, z), z]} rotation={[0, 0.12, -0.04]} scale={1.4}>
      <mesh position-y={0.5} castShadow><cylinderGeometry args={[0.045, 0.055, 1.0, 10]} />{wood}</mesh>
      <mesh position={[0, 0.88, 0.05]} castShadow>
        <boxGeometry args={[0.95, 0.37, 0.05]} />
        {[0, 1, 2, 3].map((i) => <meshStandardMaterial key={i} attach={`material-${i}`} color="#86715a" roughness={0.95} />)}
        <meshStandardMaterial attach="material-4" map={tex} roughness={0.85} />
        <meshStandardMaterial attach="material-5" color="#86715a" roughness={0.95} />
      </mesh>
      {/* lantern hanging off the post */}
      <mesh position={[0.5, 1.18, 0.05]}><sphereGeometry args={[0.06, 16, 12]} /><meshStandardMaterial ref={bulb} color="#ffe2a8" emissive="#ffb347" emissiveIntensity={0} /></mesh>
      <pointLight ref={light} position={[0.5, 1.2, 0.2]} color="#ffb060" distance={6} decay={1.6} intensity={0} />
    </group>
  );
}

/* ── hammock between the first two palms ── */
function Hammock() {
  const { geo, ends } = useMemo(() => {
    const [p0, p1] = PALMS;
    const A = new V3(p0.x, ground(p0.x, p0.z) + 1.0, p0.z), B = new V3(p1.x, ground(p1.x, p1.z) + 1.0, p1.z);
    const dir = B.clone().sub(A).normalize();
    A.addScaledVector(dir, 0.2); B.addScaledVector(dir, -0.2);
    const side = new V3().crossVectors(dir, new V3(0, 1, 0)).normalize();
    const U = 28, Vn = 10, pos: number[] = [], col: number[] = [], idx: number[] = [];
    const stripes = [new THREE.Color("#e6dfcf"), new THREE.Color("#ddd5c3"), new THREE.Color("#e9e3d5"), new THREE.Color("#d6ccb8")]; // weathered canvas
    for (let i = 0; i <= U; i++) for (let j = 0; j <= Vn; j++) {
      const u = i / U, v = (j / Vn) * 2 - 1, belly = Math.sin(Math.PI * u);
      const P = A.clone().lerp(B, u)
        .add(new V3(0, -0.42 * belly - 0.14 * (1 - v * v) * belly, 0))
        .addScaledVector(side, v * 0.32 * Math.pow(belly, 0.55));
      pos.push(P.x, P.y, P.z);
      const c = stripes[Math.floor((j / Vn) * 7.999) % stripes.length]; col.push(c.r, c.g, c.b);
    }
    for (let i = 0; i < U; i++) for (let j = 0; j < Vn; j++) {
      const a = i * (Vn + 1) + j, b = a + Vn + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return { geo: g, ends: [A, B] };
  }, []);
  return (
    <group>
      <mesh geometry={geo} castShadow receiveShadow><meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.85} /></mesh>
      {ends.map((e, i) => (
        <mesh key={i} position={e} rotation-x={Math.PI / 2}><torusGeometry args={[0.2, 0.015, 6, 20]} /><meshStandardMaterial color="#d8c3a0" roughness={0.9} /></mesh>
      ))}
    </group>
  );
}

export function BeachDetails() {
  return (
    <>
      <Rocks />
      <Starfish />
      <Shells />
      <Driftwood />
      <Sign />
      <Hammock />
    </>
  );
}
