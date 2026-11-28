"use client";
// daylight environment: sky, clouds, ocean, terrain, lights. One soft sunny mood, no night.
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { DAY, GLSL_NOISE, grassMask, islandHeight, noise2, SUN_DIR } from "./world";

/* ── Sky ─────────────────────────────────────────── */
export function Sky() {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uH: { value: DAY.horizon }, uM: { value: DAY.mid }, uZ: { value: DAY.zenith }, uSun: { value: SUN_DIR }, uSunCol: { value: DAY.sun } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 uH, uM, uZ, uSun, uSunCol; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir); float y = d.y;
        vec3 c = mix(uH, uM, smoothstep(-.02, .22, y)); c = mix(c, uZ, smoothstep(.18, .85, y));
        float s = max(dot(d, uSun), 0.);
        c += uSunCol * (pow(s, 8.) * .18 + pow(s, 64.) * .4);
        gl_FragColor = vec4(c, 1.);
      }`,
  }), []);
  return <mesh material={mat} frustumCulled={false} renderOrder={-10}><sphereGeometry args={[100, 48, 24]} /></mesh>;
}

/* ── Clouds: procedural puff texture on billboards ── */
function cloudTexture() {
  const c = document.createElement("canvas"); c.width = 512; c.height = 256;
  const g = c.getContext("2d")!;
  for (let i = 0; i < 60; i++) {
    const x = 70 + Math.random() * 372, y = 160 - Math.random() * 80 + Math.abs(x - 256) * 0.2, r = 24 + Math.random() * 52 * (1 - Math.abs(x - 256) / 300);
    const gr = g.createRadialGradient(x, y - r * 0.2, 0, x, y, r);
    gr.addColorStop(0, "rgba(255,255,255,.7)"); gr.addColorStop(0.7, "rgba(245,248,255,.35)"); gr.addColorStop(1, "rgba(235,242,252,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function Clouds() {
  const tex = useMemo(() => cloudTexture(), []);
  const defs = useMemo(() => Array.from({ length: 12 }, (_, i) => ({ a: -1.5 + i * 0.27 + Math.random() * 0.12, d: 60 + Math.random() * 20, y: 7 + Math.random() * 14, s: 14 + Math.random() * 16 })), []);
  const refs = useMemo(() => [] as THREE.Mesh[], []);
  useFrame(({ clock, camera }) => {
    refs.forEach((m, i) => {
      const d = defs[i], a = d.a + clock.elapsedTime * 0.004;
      m.position.set(Math.sin(a) * d.d, d.y, -Math.cos(a) * d.d);
      m.lookAt(camera.position.x, d.y, camera.position.z);
    });
  });
  return (
    <>
      {defs.map((d, i) => (
        <mesh key={i} ref={(m) => { if (m) refs[i] = m; }} scale={[d.s, d.s / 2, 1]} renderOrder={-5}>
          <planeGeometry /><meshBasicMaterial map={tex} transparent depthWrite={false} fog={false} opacity={0.95} />
        </mesh>
      ))}
    </>
  );
}

/* ── Terrain ─────────────────────────────────────── */
function grainTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d")!, img = g.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) { const v = 140 + Math.random() * 115; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(40, 40); return t;
}
export function heightTexture() {
  const N = 256, data = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i / (N - 1)) * 18 - 9, z = (j / (N - 1)) * 18 - 9;
    data[j * N + i] = Math.round(THREE.MathUtils.clamp((islandHeight(x, z) + 2) / 4, 0, 1) * 255);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

export function Terrain({ onGround }: { onGround: (p: THREE.Vector3) => void }) {
  const { geo, bump } = useMemo(() => {
    const g = new THREE.PlaneGeometry(18, 18, 260, 260); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, cols = new Float32Array(p.count * 3), c = new THREE.Color(), tmp = new THREE.Color();
    const dry = new THREE.Color("#f2dfb4"), wet = new THREE.Color("#cdb184"), under = new THREE.Color("#e9e2bd"), grass = new THREE.Color("#7fbf4d");
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), h = Math.max(-1.7, islandHeight(x, z));
      p.setY(i, h);
      const n = noise2(x * 3.1, z * 3.1) * 0.5 + noise2(x * 9, z * 9) * 0.25;
      c.copy(dry).multiplyScalar(0.95 + n * 0.06);
      c.lerp(wet, THREE.MathUtils.smoothstep(-h, -0.16, -0.01));
      if (h < -0.05) c.lerp(under, THREE.MathUtils.smoothstep(-h, 0.05, 0.6));
      const gm = grassMask(x, z, h);
      if (gm > 0) c.lerp(tmp.copy(grass).multiplyScalar(0.85 + n * 0.3), gm * 0.95);
      cols.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    g.computeVertexNormals();
    return { geo: g, bump: grainTexture() };
  }, []);
  return (
    <>
      <mesh geometry={geo} receiveShadow onPointerDown={(e) => { e.stopPropagation(); if (e.point.y > 0.12) onGround(e.point.clone()); }}>
        <meshStandardMaterial vertexColors roughness={0.95} bumpMap={bump} bumpScale={0.5} />
      </mesh>
      {/* flat sea floor under the whole ocean, so the island mesh edge never shows through the water */}
      <mesh rotation-x={-Math.PI / 2} position-y={-1.72}>
        <planeGeometry args={[300, 300]} />
        <meshStandardMaterial color="#e9e2bd" roughness={1} />
      </mesh>
    </>
  );
}

/* ── Ocean ───────────────────────────────────────── */
export function Ocean() {
  const heightTex = useMemo(() => heightTexture(), []);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 }, uHeight: { value: heightTex },
      uDeep: { value: new THREE.Color("#1a6ea6") }, uMid: { value: new THREE.Color("#1f9fbf") }, uShallow: { value: new THREE.Color("#6fe3d6") }, uFoam: { value: new THREE.Color("#ffffff") },
      uHorizon: { value: DAY.haze }, uZenith: { value: DAY.mid }, uLightDir: { value: SUN_DIR }, uLightCol: { value: DAY.sun },
    },
    vertexShader: /* glsl */ `
      uniform float uTime; varying vec3 vW; varying vec3 vN; varying float vCrest;
      vec3 gerstner(vec4 w, vec2 p, inout vec3 T, inout vec3 B){
        float k = 6.28318 / w.w, c = sqrt(9.8 / k), a = w.z / k; vec2 d = normalize(w.xy);
        float f = k * (dot(d, p) - c * uTime * .45);
        T += vec3(-d.x*d.x*w.z*sin(f), d.x*w.z*cos(f), -d.x*d.y*w.z*sin(f));
        B += vec3(-d.x*d.y*w.z*sin(f), d.y*w.z*cos(f), -d.y*d.y*w.z*sin(f));
        return vec3(d.x * a * cos(f), a * sin(f), d.y * a * cos(f));
      }
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.); vec2 p = wp.xz;
        float calm = .2 + .8 * smoothstep(4.5, 12., length(p));
        vec3 T = vec3(1., 0., 0.), B = vec3(0., 0., 1.), D = vec3(0.);
        D += gerstner(vec4(1., .35, .1 * calm, 16.), p, T, B);
        D += gerstner(vec4(-.3, 1., .08 * calm, 9.), p, T, B);
        D += gerstner(vec4(.65, -.7, .07 * calm, 5.), p, T, B);
        D += gerstner(vec4(-.8, -.25, .05 * calm, 2.8), p, T, B);
        wp.xyz += D; vN = normalize(cross(B, T)); vCrest = D.y; vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform sampler2D uHeight;
      uniform vec3 uDeep, uMid, uShallow, uFoam, uHorizon, uZenith, uLightDir, uLightCol;
      varying vec3 vW; varying vec3 vN; varying float vCrest;
      ${GLSL_NOISE}
      vec2 dn(vec2 p){ float e = .07; return vec2(vnoise(p + vec2(e, 0.)) - vnoise(p - vec2(e, 0.)), vnoise(p + vec2(0., e)) - vnoise(p - vec2(0., e))) / (2. * e); }
      void main(){
        vec2 p = vW.xz;
        vec2 g = dn(p * 1.6 + uTime * vec2(.22, .1)) * .55 + dn(p * 4.1 - uTime * vec2(.09, .27)) * .3 + dn(p * 10.5 + uTime * .35) * .15;
        vec3 n = normalize(vN + vec3(g.x, 0., g.y) * .16);
        vec3 V = normalize(cameraPosition - vW); float dist = length(cameraPosition - vW);
        vec2 huv = (p + 9.) / 18.;
        float th = (huv.x < 0. || huv.x > 1. || huv.y < 0. || huv.y > 1.) ? -2. : texture2D(uHeight, huv).r * 4. - 2.;
        float depth = max(vW.y - th, 0.);
        float shallow = 1. - smoothstep(0., 1.6, depth);
        vec3 water = mix(uDeep, uMid, smoothstep(18., 6., length(p)));
        water = mix(water, uShallow, shallow * .9);
        water += uShallow * smoothstep(0., .25, vCrest) * .25;
        float ca = vnoise(p * 5. + vec2(uTime * .4, -uTime * .3)) * vnoise(p * 5.7 - vec2(uTime * .35, uTime * .25));
        water += vec3(1.) * smoothstep(.35, .6, ca) * shallow * .22;
        vec3 R = reflect(-V, n); R.y = abs(R.y);
        vec3 sky = mix(uHorizon, uZenith, pow(R.y, .5));
        float fres = .02 + .98 * pow(1. - max(dot(n, V), 0.), 5.);
        vec3 c = mix(water, sky, fres * .55);
        vec3 H = normalize(uLightDir + V);
        c += uLightCol * pow(max(dot(n, H), 0.), 500.) * 2.2;
        float fn = vnoise(p * 3.2 + uTime * .3) * .6 + vnoise(p * 9. - uTime * .5) * .4;
        float band = sin(uTime * 1.2 - depth * 9.) * .5 + .5;
        float shore = smoothstep(.3, 0., depth + (fn - .5) * .26 - band * .12);
        shore += smoothstep(.06, 0., abs(depth - .45 - band * .25) - fn * .05) * .3 * step(depth, 1.);
        float foam = clamp(shore, 0., 1.) * smoothstep(.25, .6, fn + .2);
        c = mix(c, uFoam, foam * .9);
        c = mix(c, uHorizon, smoothstep(55., 150., dist));
        gl_FragColor = vec4(c, max(mix(.55, 1., smoothstep(0., 1.4, depth)), foam));
      }`,
  }), [heightTex]);
  useFrame(({ clock }) => { mat.uniforms.uTime.value = clock.elapsedTime; });
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(240, 240, 400, 400); g.rotateX(-Math.PI / 2); return g; }, []);
  return <mesh geometry={geo} material={mat} />;
}

/* ── Lights: warm key sun with soft VSM shadows + sky fill ── */
export function Lights() {
  const { scene } = useThree();
  useEffect(() => { scene.fog = new THREE.Fog(DAY.haze, 60, 170); scene.environmentIntensity = 0.7; }, [scene]);
  const pos = useMemo(() => SUN_DIR.clone().multiplyScalar(25), []);
  return (
    <>
      <hemisphereLight args={["#cfe9ff", "#e9d3a6", 1.0]} />
      <directionalLight position={pos} color="#fff1da" intensity={2.6} castShadow
        shadow-mapSize={[2048, 2048]} shadow-radius={10} shadow-blurSamples={16} shadow-bias={-0.0004}
        shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} shadow-camera-near={1} shadow-camera-far={60} />
    </>
  );
}
