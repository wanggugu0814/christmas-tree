import * as THREE from 'three';
import type { AudioMetrics, ThemePalette } from '../types';

export interface RingLightsRig {
  group: THREE.Group;
  update: (
    elapsedSec: number,
    smoothMorph: number,
    revealCurrent: number,
    audio: AudioMetrics
  ) => void;
  updateTheme: (theme: ThemePalette) => void;
}

interface HelixBulbSpec {
  pos: THREE.Vector3;
  helixIdx: number;
  t: number;
  colorIndex: number;
  sizeJitter: number;
}

interface DustSpec {
  baseAngle: number;
  t: number;
  radiusOffset: number;
  speed: number;
  phase: number;
  size: number;
  colorIndex: number;
}

interface BeatWaveSlot {
  active: boolean;
  progress: number;
  strength: number;
}

const STREAM_VERTEX_SHADER = /* glsl */ `
  uniform float uMorph;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    float scatter = smoothstep(0.0, 1.0, uMorph);
    float swirl = scatter * 3.8 + sin(scatter * 3.14159265) * 1.35;
    float s = sin(swirl);
    float c = cos(swirl);

    vec3 pos = position;
    pos.xz = mat2(c, -s, s, c) * (pos.xz * (1.0 + scatter * 2.45));
    pos.y = mix(pos.y, 0.45 + (pos.y - 0.45) * 0.22 + pos.z * 0.14, scatter);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STREAM_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uMorph;
  uniform float uMid;
  uniform float uBeat;
  uniform float uReveal;
  uniform float uPhase;
  uniform float uSpeed;
  uniform float uDir;
  uniform float uIsSheath;
  uniform vec3 uWaves;
  uniform vec3 uWaveStrengths;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float fadeOut = 1.0 - smoothstep(0.14, 0.78, uMorph);
    if (fadeOut < 0.01) discard;
    float burstFlare = 1.0 + sin(clamp(uMorph / 0.78, 0.0, 1.0) * 3.14159265) * 0.72;

    float t = vUv.x;
    float sweep = smoothstep(t - 0.14, t + 0.04, uReveal);
    float ends = smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.94, t);

    // 3 discrete shooting comet trails with genuine dark gaps (eliminates continuous neon-hose look)
    float flowCoord = uDir > 0.0 ? (t * 3.0 - uTime * uSpeed + uPhase) : ((1.0 - t) * 3.0 - uTime * uSpeed + uPhase);
    float phaseA = fract(flowCoord);
    float headA = smoothstep(0.84, 0.985, phaseA) * smoothstep(1.0, 0.98, phaseA);
    float tailA = pow(phaseA, 4.6) * 0.78;
    float cometA = max(headA * 1.45, tailA);

    // Crisp pinpoint diamond beads twinkling in the gaps
    float sparkle = pow(0.5 + 0.5 * sin(t * 78.0 - uTime * 4.8 * uDir - uPhase * 4.0), 6.0);

    // Chorus beat shockwave surging bottom-to-top
    float waveHit = 0.0;
    for (int i = 0; i < 3; i++) {
      float wp = uWaves[i];
      if (wp >= 0.0 && wp <= 1.15) {
        float dist = abs(t - wp);
        waveHit = max(waveHit, exp(-dist * dist * 165.0) * uWaveStrengths[i]);
      }
    }

    float fresnel = pow(abs(dot(vNormal, vViewDir)), uIsSheath > 0.5 ? 2.2 : 0.9);

    // Preserve rich jewel saturation in outer glow; keep white-gold spark tiny at leading comet tip
    vec3 richGold = mix(uColorA, uColorB, 0.48 + 0.52 * sin(t * 14.0 - uTime * 1.6 + uPhase));
    vec3 jewelTint = mix(richGold, uColorC, 0.36 * sparkle + 0.48 * waveHit);
    float whiteMix = uIsSheath > 0.5 ? 0.06 : clamp(pow(headA, 2.2) * 0.46 + waveHit * 0.2, 0.0, 0.54);
    vec3 finalTint = mix(jewelTint, vec3(1.0, 0.93, 0.76), whiteMix);

    float audioLift = (1.0 + uMid * 0.45 + uBeat * 0.35) * burstFlare;
    float streamEnergy = (cometA * 1.42 + sparkle * 0.52 + waveHit * 1.35) * audioLift * (0.25 + 0.75 * sweep);

    float baseAlpha = uIsSheath > 0.5
      ? (0.005 + 0.24 * cometA + 0.22 * waveHit) * fresnel
      : (0.015 + 0.78 * cometA + 0.28 * sparkle + 0.55 * waveHit);

    vec3 finalCol = finalTint * streamEnergy * (uIsSheath > 0.5 ? 0.92 : 1.16);
    gl_FragColor = vec4(finalCol, clamp(baseAlpha * ends * fadeOut * (0.28 + 0.72 * sweep), 0.0, 0.92));
  }
`;

const SWEEP_RING_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uMorph;
  uniform float uMid;
  uniform float uBeat;
  uniform float uSeed;
  uniform vec3 uColorA;
  uniform vec3 uColorC;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float fadeOut = 1.0 - smoothstep(0.12, 0.74, uMorph);
    if (fadeOut < 0.01) discard;
    float burstFlare = 1.0 + sin(clamp(uMorph / 0.74, 0.0, 1.0) * 3.14159265) * 0.65;

    float cycle = fract(uTime * 0.22 + uSeed);
    float lifeAlpha = sin(cycle * 3.14159265);
    float angle = vUv.x * 6.2831853;
    float beads = pow(0.5 + 0.5 * sin(angle * 16.0 - uTime * 4.5), 3.0);
    float fresnel = pow(abs(dot(vNormal, vViewDir)), 1.4);

    vec3 col = mix(uColorA, uColorC, 0.38 + 0.42 * sin(angle * 3.0 + uTime * 2.0));
    col = mix(col, vec3(1.0, 0.95, 0.84), beads * 0.3) * (0.95 + beads * 0.75 + uMid * 0.5 + uBeat * 0.45) * burstFlare;

    float alpha = (0.08 + 0.36 * beads) * fresnel * lifeAlpha * fadeOut;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.65));
  }
`;

const MOTES_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uMorph;
  uniform float uPixelRatio;
  uniform float uMid;
  uniform float uBeat;
  uniform float uReveal;
  uniform vec3 uWaves;
  uniform vec3 uWaveStrengths;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float fadeOut = 1.0 - smoothstep(0.2, 0.88, uMorph);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float twinkle = 0.3 + 0.7 * pow(0.5 + 0.5 * sin(uTime * 3.8 + aPhase), 3.0);
    float normY = clamp((position.y + 3.6) / 7.8, 0.0, 1.0);
    float sweep = smoothstep(normY - 0.14, normY + 0.05, uReveal);

    float waveHit = 0.0;
    for (int i = 0; i < 3; i++) {
      float wp = uWaves[i];
      if (wp >= 0.0 && wp <= 1.15) {
        float dist = abs(normY - wp);
        waveHit = max(waveHit, exp(-dist * dist * 130.0) * uWaveStrengths[i]);
      }
    }

    vColor = aColor * (0.95 + twinkle * 1.15 + waveHit * 1.2 + uMid * 0.4 + uBeat * 0.4);
    vAlpha = (0.14 + 0.74 * twinkle + 0.4 * waveHit) * fadeOut * (0.25 + 0.75 * sweep);

    float pt = aSize * (0.65 + 0.65 * twinkle + waveHit * 0.55 + uBeat * 0.2) * uPixelRatio * (92.0 / max(-mvPosition.z, 1.2));
    gl_PointSize = clamp(pt, 1.6, 16.0);
  }
`;

const MOTES_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha < 0.01) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = exp(-d * d * 46.0);
    float halo = exp(-d * d * 11.0) * 0.42;
    float edge = smoothstep(0.5, 0.25, d);
    gl_FragColor = vec4(vColor, clamp((core + halo) * edge * vAlpha, 0.0, 0.95));
  }
`;

/**
 * Builds a luxury multi-layered flowing helical light show around the Christmas tree:
 * 1) 3 braided shooting-comet light streams (2 ascending, 1 counter-braided) with anti-washout saturation
 * 2) 2 real Three.js PointLights riding the lead comets to genuinely illuminate pine boughs & baubles
 * 3) Beat-triggered bottom-to-top chorus shockwaves surging along streams, bulbs & fairy dust
 * 4) 480 chasing HDR marquee bulbs + 720 swirling fairy motes + 2 rising aura sweep rings
 */
export function buildTreeRingLightsRig(
  treeBaseY: number,
  treeHeight: number,
  treeRadiusAt: (h: number) => number,
  initialTheme: ThemePalette
): RingLightsRig {
  const group = new THREE.Group();

  const colorA = new THREE.Color(initialTheme.lightColors[0]);
  const colorB = new THREE.Color(initialTheme.ornamentColors[0]);
  const colorC = new THREE.Color(initialTheme.lightColors[2]);
  const palette = [colorA, colorB, colorC];

  const streamMaterials: THREE.ShaderMaterial[] = [];
  const curves: THREE.CatmullRomCurve3[] = [];
  const helixBulbs: HelixBulbSpec[] = [];

  const helixCount = 3;
  const turns = 5.6;
  const curveSteps = 260;
  const bulbsPerHelix = 160;

  const waveVec = new THREE.Vector3(-1, -1, -1);
  const waveStrVec = new THREE.Vector3(0, 0, 0);

  const smoothSpiralRadiusAt = (h: number) => {
    const clamped = Math.max(0, Math.min(1, h));
    return Math.max(0.1, 3.28 * Math.pow(1 - clamped, 0.9) * 0.98);
  };

  for (let hIdx = 0; hIdx < helixCount; hIdx++) {
    const baseAngleOffset = (hIdx / helixCount) * Math.PI * 2;
    const phase = hIdx * 0.33;
    const speed = 0.26 + hIdx * 0.04;
    const dir = hIdx === 1 ? -1 : 1;

    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= curveSteps; i++) {
      const t = i / curveSteps;
      const h = 0.035 + t * 0.905;
      const angle = t * Math.PI * 2 * turns + baseAngleOffset;
      const waveY = Math.sin(t * turns * Math.PI * 2.0 + baseAngleOffset) * 0.045 * (1 - t * 0.5);
      const y = treeBaseY + 0.42 + h * (treeHeight - 0.48) + waveY;
      const r = smoothSpiralRadiusAt(h) + THREE.MathUtils.lerp(0.28, 0.14, t);
      points.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
    }

    const curve = new THREE.CatmullRomCurve3(points);
    curves.push(curve);

    // Slender inner shooting-star filament
    const coreGeo = new THREE.TubeGeometry(curve, 240, 0.012, 8, false);
    const coreMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uMid: { value: 0 },
        uBeat: { value: 0 },
        uReveal: { value: 0 },
        uPhase: { value: phase },
        uSpeed: { value: speed },
        uDir: { value: dir },
        uIsSheath: { value: 0 },
        uWaves: { value: waveVec },
        uWaveStrengths: { value: waveStrVec },
        uColorA: { value: colorA.clone() },
        uColorB: { value: colorB.clone() },
        uColorC: { value: colorC.clone() },
      },
      vertexShader: STREAM_VERTEX_SHADER,
      fragmentShader: STREAM_FRAGMENT_SHADER,
    });
    streamMaterials.push(coreMat);
    group.add(new THREE.Mesh(coreGeo, coreMat));

    // Saturated outer volumetric glow sheath
    const sheathGeo = new THREE.TubeGeometry(curve, 200, 0.052, 8, false);
    const sheathMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uMid: { value: 0 },
        uBeat: { value: 0 },
        uReveal: { value: 0 },
        uPhase: { value: phase },
        uSpeed: { value: speed },
        uDir: { value: dir },
        uIsSheath: { value: 1 },
        uWaves: { value: waveVec },
        uWaveStrengths: { value: waveStrVec },
        uColorA: { value: colorA.clone() },
        uColorB: { value: colorB.clone() },
        uColorC: { value: colorC.clone() },
      },
      vertexShader: STREAM_VERTEX_SHADER,
      fragmentShader: STREAM_FRAGMENT_SHADER,
    });
    streamMaterials.push(sheathMat);
    group.add(new THREE.Mesh(sheathGeo, sheathMat));

    for (let b = 0; b < bulbsPerHelix; b++) {
      const t = b / (bulbsPerHelix - 1);
      const pos = curve.getPointAt(t);
      helixBulbs.push({
        pos,
        helixIdx: hIdx,
        t,
        colorIndex: (b + hIdx) % 3,
        sizeJitter: 0.85 + ((b * 17) % 10) * 0.035,
      });
    }
  }

  // 2 physical dynamic PointLights riding the lead comets to graze pine needles & ornaments
  const chaserLightA = new THREE.PointLight(colorA.clone(), 0, 4.6, 1.5);
  const chaserLightB = new THREE.PointLight(colorB.clone(), 0, 4.2, 1.5);
  group.add(chaserLightA, chaserLightB);

  // Chasing HDR micro-bulbs riding along the 3 helical streams
  const bulbGeo = new THREE.SphereGeometry(0.03, 8, 6);
  const bulbMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false,
  });
  const bulbMesh = new THREE.InstancedMesh(bulbGeo, bulbMat, helixBulbs.length);
  group.add(bulbMesh);

  // 2 rising luminous aura rings sweeping endlessly from bottom to star
  const sweepRings: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; seed: number }[] = [];
  const baseRingGeo = new THREE.TorusGeometry(1, 0.016, 8, 96);
  baseRingGeo.rotateX(Math.PI / 2);

  for (let rIdx = 0; rIdx < 2; rIdx++) {
    const seed = rIdx * 0.5;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uMid: { value: 0 },
        uBeat: { value: 0 },
        uSeed: { value: seed },
        uColorA: { value: colorA.clone() },
        uColorC: { value: colorC.clone() },
      },
      vertexShader: STREAM_VERTEX_SHADER,
      fragmentShader: SWEEP_RING_FRAGMENT_SHADER,
    });
    const mesh = new THREE.Mesh(baseRingGeo, mat);
    group.add(mesh);
    sweepRings.push({ mesh, mat, seed });
  }

  // 720 swirling rising fairy dust motes orbiting along the helical stream
  const moteCount = 720;
  const moteSpecs: DustSpec[] = [];
  const motePositions = new Float32Array(moteCount * 3);
  const moteColors = new Float32Array(moteCount * 3);
  const moteSizes = new Float32Array(moteCount);
  const motePhases = new Float32Array(moteCount);

  let s = 314159;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let i = 0; i < moteCount; i++) {
    const t = rand();
    const spec: DustSpec = {
      baseAngle: rand() * Math.PI * 2,
      t,
      radiusOffset: 0.18 + rand() * 0.34,
      speed: 0.045 + rand() * 0.055,
      phase: rand() * Math.PI * 2,
      size: 1.1 + rand() * 1.9,
      colorIndex: i % 3,
    };
    moteSpecs.push(spec);
    moteSizes[i] = spec.size;
    motePhases[i] = spec.phase;
    const c = palette[spec.colorIndex];
    moteColors[i * 3] = c.r;
    moteColors[i * 3 + 1] = c.g;
    moteColors[i * 3 + 2] = c.b;
  }

  const moteGeo = new THREE.BufferGeometry();
  const motePosAttr = new THREE.BufferAttribute(motePositions, 3);
  const moteColAttr = new THREE.BufferAttribute(moteColors, 3);
  moteGeo.setAttribute('position', motePosAttr);
  moteGeo.setAttribute('aColor', moteColAttr);
  moteGeo.setAttribute('aSize', new THREE.BufferAttribute(moteSizes, 1));
  moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhases, 1));

  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uMid: { value: 0 },
      uBeat: { value: 0 },
      uReveal: { value: 0 },
      uWaves: { value: waveVec },
      uWaveStrengths: { value: waveStrVec },
    },
    vertexShader: MOTES_VERTEX_SHADER,
    fragmentShader: MOTES_FRAGMENT_SHADER,
  });
  group.add(new THREE.Points(moteGeo, moteMat));

  const waveSlots: BeatWaveSlot[] = [
    { active: false, progress: -1, strength: 0 },
    { active: false, progress: -1, strength: 0 },
    { active: false, progress: -1, strength: 0 },
  ];
  let lastBeatSpawnSec = -10;
  let lastElapsedSec = 0;

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const tmpChaserPos = new THREE.Vector3();

  const update = (
    elapsedSec: number,
    smoothMorph: number,
    revealCurrent: number,
    audio: AudioMetrics
  ) => {
    const dt = Math.min(0.05, Math.max(0, elapsedSec - lastElapsedSec));
    lastElapsedSec = elapsedSec;

    const vis = Math.max(0, 1 - Math.max(0, smoothMorph - 0.12) / 0.76);
    group.visible = vis > 0.01;
    if (!group.visible) {
      chaserLightA.intensity = 0;
      chaserLightB.intensity = 0;
      return;
    }

    const scatter = smoothMorph;
    const swirl = scatter * 3.8 + Math.sin(scatter * Math.PI) * 1.35;
    const swSin = Math.sin(swirl);
    const swCos = Math.cos(swirl);
    const radialExpand = 1.0 + scatter * 2.45;
    const burstFlare = 1.0 + Math.sin(Math.min(1, smoothMorph / 0.78) * Math.PI) * 0.72;

    // Spawn bottom-to-top chorus shockwaves on clear music beats
    if (audio.isPlaying && audio.beatPulse > 0.42 && elapsedSec - lastBeatSpawnSec >= 0.34) {
      const slot = waveSlots.find((w) => !w.active);
      if (slot) {
        slot.active = true;
        slot.progress = 0;
        slot.strength = Math.min(1, 0.55 + audio.beatPulse * 0.45 + audio.energy * 0.3);
        lastBeatSpawnSec = elapsedSec;
      }
    }

    for (let k = 0; k < 3; k++) {
      const slot = waveSlots[k];
      if (slot.active) {
        slot.progress += dt * 0.88;
        if (slot.progress > 1.15) {
          slot.active = false;
          slot.progress = -1;
          slot.strength = 0;
        }
      }
    }
    waveVec.set(waveSlots[0].progress, waveSlots[1].progress, waveSlots[2].progress);
    waveStrVec.set(waveSlots[0].strength, waveSlots[1].strength, waveSlots[2].strength);

    for (let i = 0; i < streamMaterials.length; i++) {
      const u = streamMaterials[i].uniforms;
      u.uTime.value = elapsedSec;
      u.uMorph.value = smoothMorph;
      u.uMid.value = audio.mid;
      u.uBeat.value = audio.beatPulse;
      u.uReveal.value = revealCurrent;
    }

    // Move the 2 real grazing PointLights along lead comet heads (and swirl outward during morph)
    const revealClamp = Math.min(1, revealCurrent);
    const tLeadA = (((elapsedSec * 0.26 + 0.98) / 3.0) % 1 + 1) % 1;
    curves[0].getPointAt(tLeadA, tmpChaserPos);
    const lxA = tmpChaserPos.x * 1.12 * radialExpand;
    const lzA = tmpChaserPos.z * 1.12 * radialExpand;
    chaserLightA.position.set(
      lxA * swCos - lzA * swSin,
      THREE.MathUtils.lerp(tmpChaserPos.y, 0.45 + (tmpChaserPos.y - 0.45) * 0.24, scatter),
      lxA * swSin + lzA * swCos
    );
    chaserLightA.intensity = (2.8 + audio.mid * 2.2 + audio.beatPulse * 2.6) * vis * revealClamp;

    const tLeadB = (((elapsedSec * 0.34 - 0.66 + 1.98) / 3.0) % 1 + 1) % 1;
    curves[2].getPointAt(tLeadB, tmpChaserPos);
    const lxB = tmpChaserPos.x * 1.12 * radialExpand;
    const lzB = tmpChaserPos.z * 1.12 * radialExpand;
    chaserLightB.position.set(
      lxB * swCos - lzB * swSin,
      THREE.MathUtils.lerp(tmpChaserPos.y, 0.45 + (tmpChaserPos.y - 0.45) * 0.24, scatter),
      lxB * swSin + lzB * swCos
    );
    chaserLightB.intensity = (2.4 + audio.mid * 2.0 + audio.beatPulse * 2.4) * vis * revealClamp;

    // Update chasing HDR bulbs along helices + centrifugal burst scatter into Galaxy
    const bulbVis = Math.max(0, 1 - Math.max(0, smoothMorph - 0.14) / 0.68);
    for (let i = 0; i < helixBulbs.length; i++) {
      const bulb = helixBulbs[i];
      const phaseOffset = bulb.helixIdx * 0.33;
      const speed = 0.26 + bulb.helixIdx * 0.04;
      const dir = bulb.helixIdx === 1 ? -1 : 1;
      const flowCoord =
        dir > 0
          ? bulb.t * 3.0 - elapsedSec * speed + phaseOffset
          : (1.0 - bulb.t) * 3.0 - elapsedSec * speed + phaseOffset;
      const frac = ((flowCoord % 1) + 1) % 1;
      const cometBoost = Math.pow(frac, 4.2);

      let waveBoost = 0;
      for (let k = 0; k < 3; k++) {
        const wp = waveSlots[k].progress;
        if (wp >= 0 && wp <= 1.15) {
          const d = bulb.t - wp;
          waveBoost = Math.max(waveBoost, Math.exp(-d * d * 150) * waveSlots[k].strength);
        }
      }

      const revealFactor = bulb.t <= revealCurrent ? 1.0 : 0.18;
      const scale =
        (0.45 + cometBoost * 1.15 + waveBoost * 0.85 + audio.mid * 0.3 + audio.beatPulse * 0.28) *
        bulb.sizeJitter *
        bulbVis *
        revealFactor;

      const jitterExpand = radialExpand * (1 + (bulb.sizeJitter - 1) * scatter * 2.8);
      const bx = bulb.pos.x * jitterExpand;
      const bz = bulb.pos.z * jitterExpand;
      const rotX = bx * swCos - bz * swSin;
      const rotZ = bx * swSin + bz * swCos;
      dummy.position.set(
        rotX,
        THREE.MathUtils.lerp(bulb.pos.y, 0.45 + (bulb.pos.y - 0.45) * 0.22 + rotZ * 0.14, scatter),
        rotZ
      );
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      bulbMesh.setMatrixAt(i, dummy.matrix);

      const hdr =
        (0.52 + cometBoost * 2.15 + waveBoost * 1.75 + audio.mid * 0.55 + audio.beatPulse * 0.45) *
        burstFlare *
        bulbVis *
        revealFactor;
      tmpColor.copy(palette[bulb.colorIndex]).multiplyScalar(hdr);
      bulbMesh.setColorAt(i, tmpColor);
    }
    bulbMesh.instanceMatrix.needsUpdate = true;
    if (bulbMesh.instanceColor) bulbMesh.instanceColor.needsUpdate = true;

    // Update 2 rising sweeping aura rings (expanding outward during Galaxy morph)
    for (const sr of sweepRings) {
      const cycle = (elapsedSec * 0.22 + sr.seed) % 1;
      const h = 0.03 + cycle * 0.91;
      const r = treeRadiusAt(h) + 0.24;
      const y = THREE.MathUtils.lerp(
        treeBaseY + 0.42 + h * (treeHeight - 0.45),
        0.45 + (treeBaseY + 0.42 + h * (treeHeight - 0.45) - 0.45) * 0.24,
        scatter
      );
      sr.mesh.position.set(0, y, 0);
      sr.mesh.scale.set(r, 1, r);
      sr.mat.uniforms.uTime.value = elapsedSec;
      sr.mat.uniforms.uMorph.value = smoothMorph;
      sr.mat.uniforms.uMid.value = audio.mid;
      sr.mat.uniforms.uBeat.value = audio.beatPulse;
    }

    // Update swirling rising fairy dust motes (flung outward into cosmic spiral during morph)
    moteMat.uniforms.uTime.value = elapsedSec;
    moteMat.uniforms.uMorph.value = smoothMorph;
    moteMat.uniforms.uMid.value = audio.mid;
    moteMat.uniforms.uBeat.value = audio.beatPulse;
    moteMat.uniforms.uReveal.value = revealCurrent;

    for (let i = 0; i < moteCount; i++) {
      const m = moteSpecs[i];
      const tCur = (m.t + elapsedSec * m.speed) % 1;
      const h = 0.03 + tCur * 0.92;
      const swirlAngle =
        m.baseAngle +
        elapsedSec * (0.65 + m.speed * 4.0) +
        tCur * Math.PI * 4.0 +
        scatter * 4.6;
      const r =
        treeRadiusAt(h) +
        m.radiusOffset +
        Math.sin(elapsedSec * 2.0 + m.phase) * 0.06 +
        scatter * (4.4 + m.speed * 32.0);
      const treeY = treeBaseY + 0.4 + h * (treeHeight - 0.45);
      const y = THREE.MathUtils.lerp(treeY, 0.45 + Math.sin(swirlAngle) * 1.15, scatter * 0.85);

      motePositions[i * 3] = Math.cos(swirlAngle) * r;
      motePositions[i * 3 + 1] = y;
      motePositions[i * 3 + 2] = Math.sin(swirlAngle) * r;
    }
    motePosAttr.needsUpdate = true;
  };

  const updateTheme = (theme: ThemePalette) => {
    colorA.set(theme.lightColors[0]);
    colorB.set(theme.ornamentColors[0]);
    colorC.set(theme.lightColors[2]);
    chaserLightA.color.copy(colorA);
    chaserLightB.color.copy(colorB);

    for (const mat of streamMaterials) {
      mat.uniforms.uColorA.value.copy(colorA);
      mat.uniforms.uColorB.value.copy(colorB);
      mat.uniforms.uColorC.value.copy(colorC);
    }
    for (const sr of sweepRings) {
      sr.mat.uniforms.uColorA.value.copy(colorA);
      sr.mat.uniforms.uColorC.value.copy(colorC);
    }
    for (let i = 0; i < moteCount; i++) {
      const c = palette[moteSpecs[i].colorIndex];
      moteColors[i * 3] = c.r;
      moteColors[i * 3 + 1] = c.g;
      moteColors[i * 3 + 2] = c.b;
    }
    moteColAttr.needsUpdate = true;
  };

  return { group, update, updateTheme };
}
