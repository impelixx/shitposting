"use client";
// daylight environment: sky, clouds, ocean, terrain, lights. One soft sunny mood, no night.
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { DAY, GLSL_NOISE, grassMask, islandHeight, MOON_DIR, mood, NIGHT, noise2, SUN_DIR, wind } from "./world";

const mixC = (a: THREE.Color, b: THREE.Color, t: number, out: THREE.Color) => out.copy(a).lerp(b, t);

/* ── Sky ─────────────────────────────────────────── */
export function Sky() {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uH: { value: DAY.horizon.clone() }, uM: { value: DAY.mid.clone() }, uZ: { value: DAY.zenith.clone() }, uSun: { value: SUN_DIR }, uSunCol: { value: DAY.sun }, uMoon: { value: MOON_DIR }, uNight: { value: 0 } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 uH, uM, uZ, uSun, uSunCol, uMoon; uniform float uNight; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir); float y = d.y;
        vec3 c = mix(uH, uM, smoothstep(-.02, .22, y)); c = mix(c, uZ, smoothstep(.18, .85, y));
        float s = max(dot(d, uSun), 0.);
        c += uSunCol * (pow(s, 8.) * .18 + pow(s, 64.) * .4) * (1. - uNight);
        float m = max(dot(d, uMoon), 0.);
        c += vec3(1., .97, .9) * (smoothstep(.9994, .9997, m) * 3.5 + pow(m, 120.) * .35 + pow(m, 12.) * .06) * uNight;
        gl_FragColor = vec4(c, 1.);
      }`,
  }), []);
  useFrame(() => {
    const n = mood.night, u = mat.uniforms;
    mixC(DAY.horizon, NIGHT.horizon, n, u.uH.value); mixC(DAY.mid, NIGHT.mid, n, u.uM.value); mixC(DAY.zenith, NIGHT.zenith, n, u.uZ.value);
    u.uNight.value = n;
  });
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
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, opacity: 0.95 }), [tex]);
  const tint = useMemo(() => ({ day: new THREE.Color("#ffffff"), night: new THREE.Color("#3b4472") }), []);
  useFrame(({ clock, camera }) => {
    mixC(tint.day, tint.night, mood.night, mat.color); mat.opacity = 0.95 - mood.night * 0.4;
    refs.forEach((m, i) => {
      const d = defs[i], a = d.a + clock.elapsedTime * 0.002 + wind.drift * 0.004;
      m.position.set(Math.sin(a) * d.d, d.y, -Math.cos(a) * d.d);
      m.lookAt(camera.position.x, d.y, camera.position.z);
    });
  });
  return (
    <>
      {defs.map((d, i) => (
        <mesh key={i} ref={(m) => { if (m) refs[i] = m; }} scale={[d.s, d.s / 2, 1]} renderOrder={-5}>
          <planeGeometry /><primitive object={mat} attach="material" />
        </mesh>
      ))}
    </>
  );
}

/* ── Terrain ─────────────────────────────────────── */
/** Normal map for sand: wind ripples + fine grain, generated once on a canvas. */
function sandNormalTexture() {
  const N = 512, hgt = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N;
    const ripple = Math.sin((u * 0.92 + v * 0.38) * Math.PI * 2 * 9 + noise2(u * 6, v * 6) * 2.2) * 0.5 + 0.5;
    hgt[j * N + i] = Math.pow(ripple, 1.6) * 0.6 + Math.random() * 0.4;
  }
  const c = document.createElement("canvas"); c.width = c.height = N;
  const g = c.getContext("2d")!, img = g.createImageData(N, N), k = 2.2;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const hL = hgt[j * N + ((i - 1 + N) % N)], hR = hgt[j * N + ((i + 1) % N)], hD = hgt[((j - 1 + N) % N) * N + i], hU = hgt[((j + 1) % N) * N + i];
    let nx = (hL - hR) * k, ny = (hD - hU) * k; const nz = 1, l = Math.hypot(nx, ny, nz); nx /= l; ny /= l;
    const o = (j * N + i) * 4;
    img.data[o] = (nx * 0.5 + 0.5) * 255; img.data[o + 1] = (ny * 0.5 + 0.5) * 255; img.data[o + 2] = (nz / l * 0.5 + 0.5) * 255; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(22, 22); t.anisotropy = 8; return t;
}

/** Sand material: wet sand near the waterline is darker and glossy (low roughness reflects the sky). */
function sandMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, normalMap: sandNormalTexture(), normalScale: new THREE.Vector2(0.55, 0.55) });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = "varying float vWY;\n" + sh.vertexShader.replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\n vWY = (modelMatrix * vec4(transformed, 1.)).y;");
    sh.fragmentShader = "varying float vWY;\n" + sh.fragmentShader.replace("#include <roughnessmap_fragment>",
      "#include <roughnessmap_fragment>\n roughnessFactor = mix(0.28, roughnessFactor, smoothstep(0.0, 0.16, vWY));");
  };
  return m;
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
  const { geo, mat } = useMemo(() => {
    const g = new THREE.PlaneGeometry(18, 18, 260, 260); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, cols = new Float32Array(p.count * 3), c = new THREE.Color(), tmp = new THREE.Color();
    const dry = new THREE.Color("#e8d4ab"), wet = new THREE.Color("#a68f68"), under = new THREE.Color("#d9d3b4"), grass = new THREE.Color("#8d9a5a");
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), h = Math.max(-1.7, islandHeight(x, z));
      p.setY(i, h);
      const n = noise2(x * 3.1, z * 3.1) * 0.5 + noise2(x * 9, z * 9) * 0.25;
      c.copy(dry).multiplyScalar(0.93 + n * 0.1);
      c.lerp(wet, THREE.MathUtils.smoothstep(-h, -0.16, -0.01));
      if (h < -0.05) c.lerp(under, THREE.MathUtils.smoothstep(-h, 0.05, 0.6));
      const gm = grassMask(x, z, h);
      if (gm > 0) c.lerp(tmp.copy(grass).multiplyScalar(0.85 + n * 0.3), gm * 0.95);
      cols.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    g.computeVertexNormals();
    return { geo: g, mat: sandMaterial() };
  }, []);
  return (
    <>
      <mesh geometry={geo} receiveShadow onPointerDown={(e) => { e.stopPropagation(); if (e.point.y > 0.12) onGround(e.point.clone()); }}>
        <primitive object={mat} attach="material" />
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
      uTime: { value: 0 }, uWind: { value: 0.3 }, uHeight: { value: heightTex },
      uDeep: { value: new THREE.Color("#0e4a73") }, uMid: { value: new THREE.Color("#18789a") }, uShallow: { value: new THREE.Color("#4cc4b8") }, uFoam: { value: new THREE.Color("#ffffff") },
      uHorizon: { value: DAY.haze.clone() }, uZenith: { value: DAY.mid.clone() }, uLightDir: { value: SUN_DIR.clone() }, uLightCol: { value: DAY.sun.clone() }, uNight: { value: 0 },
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
      uniform float uTime, uNight, uWind; uniform sampler2D uHeight;
      uniform vec3 uDeep, uMid, uShallow, uFoam, uHorizon, uZenith, uLightDir, uLightCol;
      varying vec3 vW; varying vec3 vN; varying float vCrest;
      ${GLSL_NOISE}
      vec2 dn(vec2 p){ float e = .07; return vec2(vnoise(p + vec2(e, 0.)) - vnoise(p - vec2(e, 0.)), vnoise(p + vec2(0., e)) - vnoise(p - vec2(0., e))) / (2. * e); }
      void main(){
        vec2 p = vW.xz;
        vec2 g = dn(p * 1.6 + uTime * vec2(.22, .1)) * .55 + dn(p * 4.1 - uTime * vec2(.09, .27)) * .3 + dn(p * 10.5 + uTime * .35) * .15;
        vec3 n = normalize(vN + vec3(g.x, 0., g.y) * (.1 + uWind * .18)); // gusts roughen the surface
        vec3 V = normalize(cameraPosition - vW); float dist = length(cameraPosition - vW);
        vec2 huv = (p + 9.) / 18.;
        float th = (huv.x < 0. || huv.x > 1. || huv.y < 0. || huv.y > 1.) ? -2. : texture2D(uHeight, huv).r * 4. - 2.;
        float depth = max(vW.y - th, 0.);
        float shallow = 1. - smoothstep(0., 1.6, depth);
        vec3 water = mix(uDeep, uMid, smoothstep(18., 6., length(p)));
        water = mix(water, uShallow, shallow * .9);
        water += uShallow * smoothstep(0., .25, vCrest) * .25;
        float ca = vnoise(p * 5. + vec2(uTime * .4, -uTime * .3)) * vnoise(p * 5.7 - vec2(uTime * .35, uTime * .25));
        water += vec3(1.) * smoothstep(.35, .6, ca) * shallow * .22 * (1. - uNight);
        water *= mix(1., .3, uNight);
        vec3 R = reflect(-V, n); R.y = abs(R.y);
        vec3 sky = mix(uHorizon, uZenith, pow(R.y, .5));
        float fres = .02 + .98 * pow(1. - max(dot(n, V), 0.), 5.);
        vec3 c = mix(water, sky, fres * .55);
        vec3 H = normalize(uLightDir + V);
        c += uLightCol * pow(max(dot(n, H), 0.), 500.) * mix(2.2, .7, uNight);
        float fn = vnoise(p * 3.2 + uTime * .3) * .6 + vnoise(p * 9. - uTime * .5) * .4;
        float band = sin(uTime * 1.2 - depth * 9.) * .5 + .5;
        float shore = smoothstep(.3, 0., depth + (fn - .5) * .26 - band * .12);
        shore += smoothstep(.06, 0., abs(depth - .45 - band * .25) - fn * .05) * .3 * step(depth, 1.);
        float foam = clamp(shore, 0., 1.) * smoothstep(.25, .6, fn + .2);
        c = mix(c, uFoam * mix(1., .45, uNight), foam * .9);
        c = mix(c, uHorizon, smoothstep(55., 150., dist));
        gl_FragColor = vec4(c, max(mix(.55, 1., smoothstep(0., 1.4, depth)), foam));
      }`,
  }), [heightTex]);
  useFrame(({ clock }) => {
    const u = mat.uniforms, n = mood.night;
    u.uTime.value = clock.elapsedTime; u.uNight.value = n; u.uWind.value = wind.s;
    mixC(DAY.haze, NIGHT.haze, n, u.uHorizon.value); mixC(DAY.mid, NIGHT.mid, n, u.uZenith.value);
    u.uLightDir.value.copy(SUN_DIR).lerp(MOON_DIR, n).normalize(); mixC(DAY.sun, NIGHT.moon, n, u.uLightCol.value);
  });
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(240, 240, 400, 400); g.rotateX(-Math.PI / 2); return g; }, []);
  return <mesh geometry={geo} material={mat} />;
}

/* ── Lights: warm key sun (cool moon at night) with soft VSM shadows + sky fill ── */
export function Lights() {
  const { scene } = useThree();
  const dir = useMemo(() => new THREE.DirectionalLight(), []);
  const hemi = useMemo(() => new THREE.HemisphereLight(), []);
  const k = useMemo(() => ({ v: new THREE.Vector3(), sunC: new THREE.Color("#fff3e4"), moonC: new THREE.Color("#9fb2ff"),
    sky: new THREE.Color("#cfe9ff"), skyN: new THREE.Color("#3a4a8a"), gr: new THREE.Color("#e9d3a6"), grN: new THREE.Color("#1b2140") }), []);
  useEffect(() => {
    scene.fog = new THREE.Fog(DAY.haze.clone(), 60, 170);
    dir.castShadow = true; dir.shadow.mapSize.set(2048, 2048); dir.shadow.radius = 10; dir.shadow.blurSamples = 16; dir.shadow.bias = -0.0004;
    Object.assign(dir.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 60 }); dir.shadow.camera.updateProjectionMatrix();
  }, [scene, dir]);
  useFrame(() => {
    mood.night += (mood.target - mood.night) * 0.04;
    const n = mood.night;
    dir.position.copy(k.v.copy(SUN_DIR).lerp(MOON_DIR, n).normalize().multiplyScalar(25));
    mixC(k.sunC, k.moonC, n, dir.color); dir.intensity = 3.4 - 2.85 * n;
    mixC(k.sky, k.skyN, n, hemi.color); mixC(k.gr, k.grN, n, hemi.groundColor); hemi.intensity = 0.6 - 0.2 * n;
    scene.environmentIntensity = 0.55 - 0.4 * n;
    if (scene.fog) mixC(DAY.haze, NIGHT.haze, n, (scene.fog as THREE.Fog).color);
  }, -5);
  return (<><primitive object={hemi} /><primitive object={dir} /></>);
}

/* ── Night extras: stars and a warm lantern by the sign ── */
export function Stars() {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOn: { value: 0 } },
    vertexShader: `attribute float aSeed; uniform float uTime; varying float vA;
      void main(){ vA = .55 + .45 * sin(uTime * (1. + aSeed * 3.) + aSeed * 40.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = 1.3 + aSeed * 2.4; }`,
    fragmentShader: `uniform float uOn; varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(1., .97, .9) * 2., smoothstep(.5, 0., d) * vA * uOn); }`,
  }), []);
  const geo = useMemo(() => {
    const n = 1500, a = new Float32Array(n * 3), sd = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * Math.PI * 2, v = Math.acos(0.05 + Math.random() * 0.95);
      a.set([Math.sin(v) * Math.cos(u) * 90, Math.cos(v) * 90, Math.sin(v) * Math.sin(u) * 90], i * 3); sd[i] = Math.random() ** 3;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(a, 3)); g.setAttribute("aSeed", new THREE.BufferAttribute(sd, 1)); return g;
  }, []);
  useFrame(({ clock }) => { mat.uniforms.uTime.value = clock.elapsedTime; mat.uniforms.uOn.value = THREE.MathUtils.smoothstep(mood.night, 0.3, 0.9); });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}
