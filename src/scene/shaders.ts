/**
 * v3-Restored High-Luxury Light-Sculpture Tree + Deep Mysterious Cosmic Milky Way Shaders:
 * - 20,000 sculpted velvety emerald micro-particles morphing via vortex swirl into a deep astronomical Milky Way
 * - Deep mysterious night-sky color grading (ink-black space, silver-sapphire arms, warm antique-gold core)
 * - Restrained candlelit warmth & crisp 4-point diamond glints (zero glaring whiteout)
 * - Translucent moody cosmic nebula clouds & delicate champagne-gold silk garland
 */

export const FOLIAGE_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aGalaxyPos;
  attribute vec3 aTreeColor;
  attribute vec3 aGalaxyColor;
  attribute float aSize;
  attribute float aPhase;
  attribute float aLayer;

  uniform float uTime;
  uniform float uMorph;
  uniform float uPixelRatio;
  uniform float uEnergy;
  uniform float uBeat;
  uniform float uReveal;
  uniform float uWaveProgress;
  uniform mat3 uGalaxyTilt;
  uniform vec3 uGalaxyCenter;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vIsStar;

  void main() {
    float normY = clamp((position.y + 3.6) / 8.0, 0.0, 1.0);
    // Cascade starfall morph: crown blooms into starlight first, cascading down into the spiral arms
    float cascade = (1.0 - normY) * 0.16 + aPhase * 0.14;
    float localMorph = smoothstep(0.0, 1.0, clamp(uMorph * 1.3 - cascade, 0.0, 1.0));

    // Coaxial galactic disk rotation around the tilted disk normal (lively, visibly flowing celestial spin)
    vec3 gLocal = aGalaxyPos;
    float radNorm = clamp(length(gLocal.xz) / 12.4, 0.0, 1.0);
    float gAngle = uTime * 0.068;
    float gs = sin(gAngle);
    float gc = cos(gAngle);
    gLocal.xz = mat2(gc, -gs, gs, gc) * gLocal.xz;
    vec3 galaxyWorld = uGalaxyTilt * gLocal + uGalaxyCenter;

    // Graceful spiral vortex bloom during Tree <-> Galaxy morph
    float swirl = sin(localMorph * 3.14159265) * (1.85 + aPhase * 1.35);
    float s = sin(swirl);
    float c = cos(swirl);

    vec3 pos = mix(position, galaxyWorld, localMorph);
    pos.xz = mat2(c, -s, s, c) * pos.xz;
    pos.xz *= (1.0 + sin(localMorph * 3.14159265) * 0.2);

    // Subtle winter breeze in Tree mode / serene slow celestial drift in Galaxy mode
    float sway = mix(0.015, 0.035, localMorph);
    pos.x += sin(uTime * 0.72 + aPhase * 6.2831 + pos.y * 0.8) * sway;
    pos.z += cos(uTime * 0.65 + aPhase * 6.2831 + pos.y * 0.7) * sway;

    // Radial music / cosmic density wave sweeping outward across the spiral arms in Galaxy mode
    float waveHit = 0.0;
    if (uWaveProgress >= 0.0 && uWaveProgress <= 1.35) {
      float dw = radNorm - uWaveProgress;
      waveHit = exp(-dw * dw * 24.0) * smoothstep(1.35, 0.85, uWaveProgress) * localMorph;
    }

    float breath = (uEnergy * 0.02 + uBeat * 0.03) * (1.0 - localMorph * 0.35) + waveHit * 0.024;
    pos.xz *= (1.0 + breath);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float sweep = smoothstep(normY - 0.14, normY + 0.04, uReveal);
    float sweepWave = exp(-pow((normY - uReveal) * 9.5, 2.0)) * step(0.03, uReveal) * step(uReveal, 1.02);

    // Real subtle stellar scintillation in Galaxy mode
    float twinkle = 0.62 + 0.38 * sin(uTime * (1.8 + aPhase * 2.8) + aPhase * 43.0);
    vec3 baseColor = mix(aTreeColor, aGalaxyColor, localMorph);

    // Deep dark-forest interior shadowing in Tree mode; dramatic astronomical magnitude contrast in Galaxy mode
    float magCurve = pow(aLayer, 1.35);
    float depthShade = mix(0.46 + 0.44 * aLayer, 0.36 + 0.96 * magCurve * (0.72 + 0.36 * twinkle), localMorph);
    vec3 warmSweep = vec3(0.98, 0.84, 0.54) * (sweepWave * 0.58);
    float waveLift = 1.0 + waveHit * 0.58;
    vColor = baseColor * depthShade * (0.76 + 0.24 * sweep) * waveLift + warmSweep;

    // Subtle frosty needle-tip shimmer in Tree mode; crisp magnitude hierarchy in Galaxy mode
    float galaxyAlpha = (0.24 + 0.74 * magCurve) * (0.68 + 0.32 * twinkle) * (1.0 + waveHit * 0.32);
    vAlpha = mix(0.42 * (0.65 + 0.35 * twinkle) * (0.65 + 0.35 * sweep), galaxyAlpha, localMorph);
    vIsStar = localMorph;

    // Fine velvety needle dust in Tree mode -> razor-crisp pinpoint cosmic dust & bright arm stars in Galaxy mode
    float treePt = aSize * (0.78 + sweepWave * 0.26 + uBeat * 0.08) * uPixelRatio * (62.0 / max(-mvPosition.z, 1.0));
    float galaxyPt = aSize * (0.44 + 0.7 * magCurve * (0.78 + 0.28 * twinkle) + waveHit * 0.36) * uPixelRatio * (56.0 / max(-mvPosition.z, 1.0));
    gl_PointSize = mix(clamp(treePt, 1.1, 5.4), clamp(galaxyPt, 1.0, 7.2), localMorph);
  }
`;

export const FOLIAGE_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vIsStar;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float dist = length(uv);
    if (dist > 0.5) discard;

    float disc = smoothstep(0.5, 0.06, dist);
    float pinCore = exp(-dist * dist * mix(18.0, 36.0, vIsStar));
    vec3 col = vColor * (0.86 + 0.36 * pinCore);
    float alpha = (disc * mix(0.62, 0.28, vIsStar) + pinCore * mix(0.52, 0.82, vIsStar)) * vAlpha;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  }
`;

/**
 * Volumetric Deep-Space Nebula Gas Wisps + Dark Dust Lanes (textured wispy clouds, rotating gently)
 */
export const NEBULA_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;
  attribute float aOpacity;

  uniform float uTime;
  uniform float uMorph;
  uniform float uPixelRatio;
  uniform float uMid;
  uniform float uWaveProgress;
  uniform mat3 uGalaxyTilt;
  uniform vec3 uGalaxyCenter;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vRot;

  void main() {
    float vis = smoothstep(0.18, 0.92, uMorph);
    // Rotate in disk-local coordinates first so nebula & dust lanes stay locked to the tilted spiral arms
    vec3 localPos = position;
    float radNorm = clamp(length(localPos.xz) / 11.8, 0.0, 1.0);
    float angle = uTime * 0.068;
    float s = sin(angle);
    float c = cos(angle);
    localPos.xz = mat2(c, -s, s, c) * localPos.xz;
    vec3 pos = uGalaxyTilt * localPos + uGalaxyCenter;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float waveHit = 0.0;
    if (uWaveProgress >= 0.0 && uWaveProgress <= 1.35) {
      float dw = radNorm - uWaveProgress;
      waveHit = exp(-dw * dw * 26.0) * smoothstep(1.35, 0.9, uWaveProgress);
    }

    float pulse = 0.88 + 0.12 * sin(uTime * 0.55 + aPhase * 6.2831);
    vColor = aColor * (1.0 + uMid * 0.14 + waveHit * 0.28);
    vAlpha = vis * pulse * aOpacity * (1.0 + waveHit * 0.22);
    vRot = aPhase * 6.2831 + uTime * 0.04 * (aPhase > 0.5 ? 1.0 : -1.0);

    gl_PointSize = clamp(aSize * (1.0 + waveHit * 0.08) * uPixelRatio * (340.0 / max(-mvPosition.z, 2.2)), 18.0, 260.0);
  }
`;

export const NEBULA_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uCloudMap;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vRot;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float cs = cos(vRot);
    float sn = sin(vRot);
    vec2 ruv = mat2(cs, -sn, sn, cs) * uv + vec2(0.5);
    if (ruv.x < 0.0 || ruv.x > 1.0 || ruv.y < 0.0 || ruv.y > 1.0) discard;

    float cloud = texture2D(uCloudMap, ruv).a;
    if (cloud < 0.005) discard;
    gl_FragColor = vec4(vColor, cloud * vAlpha);
  }
`;

/**
 * Restrained 4-Point Jewel Diffraction Sparkles (warm gold on tree -> crisp silver-white 1st-mag stars in Galaxy!)
 */
export const SPARKLE_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aGalaxyPos;
  attribute vec3 aColor;
  attribute vec3 aGalaxyColor;
  attribute float aSize;
  attribute float aPhase;
  attribute float aInDisk;

  uniform float uTime;
  uniform float uMorph;
  uniform float uPixelRatio;
  uniform float uMid;
  uniform float uTreble;
  uniform float uBeat;
  uniform float uReveal;
  uniform mat3 uGalaxyTilt;
  uniform vec3 uGalaxyCenter;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vTwinkle;

  void main() {
    float localMorph = smoothstep(0.0, 1.0, clamp(uMorph * 1.22 - aPhase * 0.22, 0.0, 1.0));

    vec3 gPos = aGalaxyPos;
    if (aInDisk > 0.5) {
      float gAngle = uTime * 0.068;
      float gs = sin(gAngle);
      float gc = cos(gAngle);
      gPos.xz = mat2(gc, -gs, gs, gc) * gPos.xz;
      gPos = uGalaxyTilt * gPos + uGalaxyCenter;
    }

    float swirl = sin(localMorph * 3.14159265) * (2.1 + aPhase * 1.4);
    float s = sin(swirl);
    float c = cos(swirl);

    vec3 pos = mix(position, gPos, localMorph);
    pos.xz = mat2(c, -s, s, c) * pos.xz;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float normY = clamp((position.y + 3.6) / 8.0, 0.0, 1.0);
    float sweep = smoothstep(normY - 0.12, normY + 0.05, uReveal);

    float wave = 0.5 + 0.5 * sin(uTime * (2.0 + aPhase * 3.2) + aPhase * 43.0);
    float glint = pow(wave, 3.8);

    vec3 starTint = mix(aColor, aGalaxyColor, localMorph);
    float intensity = (0.58 + glint * 1.12 + uMid * 0.38 + uTreble * 0.35 + uBeat * 0.4) * (0.4 + 0.6 * sweep);
    vColor = starTint * intensity;
    vAlpha = (0.16 + 0.72 * glint) * (0.45 + 0.55 * sweep);
    vTwinkle = glint;

    float pt = aSize * (0.6 + 0.62 * glint + uBeat * 0.2) * uPixelRatio * (mix(98.0, 82.0, localMorph) / max(-mvPosition.z, 1.2));
    gl_PointSize = clamp(pt, 1.8, 17.5);
  }
`;

export const SPARKLE_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = exp(-d * d * 78.0);
    float halo = exp(-d * d * 18.0) * 0.24;
    float spikeH = exp(-abs(uv.y) * 52.0) * exp(-abs(uv.x) * 6.2);
    float spikeV = exp(-abs(uv.x) * 52.0) * exp(-abs(uv.y) * 6.2);

    float star = core * 1.25 + halo + (spikeH + spikeV) * (0.42 + 0.54 * vTwinkle);
    float edgeMask = smoothstep(0.5, 0.34, d);
    gl_FragColor = vec4(vColor, clamp(star * edgeMask * vAlpha, 0.0, 0.96));
  }
`;

/**
 * Delicate Translucent Champagne-Gold Silk Garland (frames the pine tree gracefully, dissolves in Galaxy)
 */
export const GARLAND_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const GARLAND_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uMorph;
  uniform float uMid;
  uniform float uBeat;
  uniform float uReveal;
  uniform vec3 uColor;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float flow1 = 0.5 + 0.5 * sin(vUv.x * 42.0 - uTime * 2.6);
    float flow2 = 0.5 + 0.5 * sin(vUv.x * 96.0 + uTime * 1.7);
    float fresnel = pow(1.0 - abs(dot(vNormal, vViewDir)), 1.5);

    float sweep = smoothstep(vUv.x - 0.14, vUv.x + 0.04, uReveal);
    float fadeOut = 1.0 - smoothstep(0.05, 0.5, uMorph);
    if (fadeOut < 0.01) discard;

    float shimmer = 0.56 + flow1 * 0.32 + flow2 * 0.14 + fresnel * 0.28;
    float brightness = shimmer * (0.72 + uMid * 0.28 + uBeat * 0.2) * (0.38 + 0.62 * sweep);

    float ends = smoothstep(0.0, 0.04, vUv.x) * smoothstep(1.0, 0.94, vUv.x);
    vec3 col = mix(uColor, vec3(1.0, 0.86, 0.56), 0.24 + fresnel * 0.2 + flow1 * 0.12) * brightness;
    float alpha = (0.28 + 0.22 * fresnel + 0.1 * flow1) * ends * fadeOut * (0.42 + 0.58 * sweep);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.56));
  }
`;

/**
 * Delicate Dust Stream (warm golden sparkle trail on tree -> faint silver-gold celestial dust orbit in Galaxy)
 */
export const RIBBON_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aGalaxyPos;
  attribute float aOffset;
  attribute float aSize;

  uniform float uTime;
  uniform float uMorph;
  uniform float uPixelRatio;
  uniform float uMid;
  uniform float uBeat;
  uniform float uReveal;
  uniform vec3 uColor;
  uniform mat3 uGalaxyTilt;
  uniform vec3 uGalaxyCenter;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float localMorph = smoothstep(0.0, 1.0, uMorph);

    // Tree-mode helical spin around tree Y axis
    float tAngle = uTime * 0.15;
    float ts = sin(tAngle);
    float tc = cos(tAngle);
    vec3 treePos = position;
    treePos.xz = mat2(tc, -ts, ts, tc) * treePos.xz;

    // Galaxy-mode coaxial orbital stream around the tilted galactic plane normal
    float gAngle = uTime * 0.11;
    float gs = sin(gAngle);
    float gc = cos(gAngle);
    vec3 gLocal = aGalaxyPos;
    gLocal.xz = mat2(gc, -gs, gs, gc) * gLocal.xz;
    vec3 galaxyWorld = uGalaxyTilt * gLocal + uGalaxyCenter;

    float swirl = sin(localMorph * 3.14159265) * 2.2;
    float sw = sin(swirl);
    float cw = cos(swirl);

    vec3 pos = mix(treePos, galaxyWorld, localMorph);
    pos.xz = mat2(cw, -sw, sw, cw) * pos.xz;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float wave = 0.5 + 0.5 * sin(aOffset * 32.0 - uTime * 2.4);
    float sweep = smoothstep(aOffset - 0.12, aOffset + 0.03, uReveal);
    float intensity = mix(0.68 + wave * 0.62, 0.45 + wave * 0.48, localMorph) * (1.0 + uMid * 0.35 + uBeat * 0.3) * (0.3 + 0.7 * sweep);

    // Subtle cool starlight silver-champagne in Galaxy mode so it blends mysteriously into real deep space
    vec3 galaxyDustTint = mix(uColor, vec3(0.76, 0.84, 0.96), 0.52);
    vColor = mix(uColor, galaxyDustTint, localMorph) * intensity;
    vAlpha = mix(0.28 + 0.46 * wave, 0.16 + 0.34 * wave, localMorph) * (0.28 + 0.72 * sweep);

    gl_PointSize = clamp(aSize * (0.74 + 0.34 * wave + uMid * 0.15) * uPixelRatio * (mix(82.0, 58.0, localMorph) / max(-mvPosition.z, 1.0)), 1.2, 7.5);
  }
`;

export const RIBBON_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float core = exp(-d * d * 30.0);
    float alpha = core * smoothstep(0.5, 0.3, d) * vAlpha;
    gl_FragColor = vec4(vColor, clamp(alpha, 0.0, 0.85));
  }
`;

/**
 * Refined Optical Crown Starburst Flare (slender jewel rays; softly serene at the Galactic Core!)
 */
export const STARFLARE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const STARFLARE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uEnergy;
  uniform float uBeat;
  uniform float uMorph;
  uniform vec3 uColor;

  varying vec2 vUv;

  void main() {
    vec2 uv = vUv - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Gentle optical sparkle breathe & subtle chromatic diamond prism shimmer
    float core = exp(-d * d * 155.0) * mix(0.82, 0.26, uMorph);
    float softCorona = exp(-d * d * 28.0) * mix(0.16, 0.12, uMorph);

    // Subtle delicate lens diffraction ring (high-jewelry starlight signature)
    float ringD = abs(d - mix(0.18, 0.24, uMorph));
    float opticRing = exp(-ringD * ringD * 520.0) * mix(0.1, 0.14, uMorph);

    // Razor-slender primary cardinal rays + graceful 45-degree diamond micro-rays
    float rayH = exp(-abs(uv.y) * 92.0) * exp(-abs(uv.x) * 5.6) * mix(0.76, 0.48, uMorph);
    float rayV = exp(-abs(uv.x) * 92.0) * exp(-abs(uv.y) * 5.8) * mix(0.76, 0.48, uMorph);

    float rot = 0.785398;
    vec2 ruv = mat2(cos(rot), -sin(rot), sin(rot), cos(rot)) * uv;
    float diagH = exp(-abs(ruv.y) * 96.0) * exp(-abs(ruv.x) * 8.6) * mix(0.46, 0.42, uMorph);
    float diagV = exp(-abs(ruv.x) * 96.0) * exp(-abs(ruv.y) * 8.6) * mix(0.46, 0.42, uMorph);

    // Subtle warm-to-ice-blue diamond prism chromatic fringe along outer ray tips
    float raySum = rayH + rayV + diagH + diagV;
    vec3 prismTint = mix(uColor, vec3(0.76, 0.88, 1.0), smoothstep(0.14, 0.42, d) * 0.42);

    float shimmer = 0.92 + 0.08 * sin(uTime * 3.2);
    float edgeFade = smoothstep(0.5, 0.34, d);

    float lum = (core + softCorona + opticRing + raySum) * shimmer * (0.92 + uEnergy * 0.24 + uBeat * 0.22);
    vec3 col = mix(prismTint, vec3(1.0, 0.96, 0.88), clamp(core * 0.72 + raySum * 0.22, 0.0, 1.0)) * (0.88 + lum * 0.36);
    gl_FragColor = vec4(col, clamp(lum * edgeFade, 0.0, 0.86));
  }
`;

/**
 * Multi-Layered Winter Snowfall (crisp rotating 6-point crystal snowflakes + foreground bokeh flurries + warm rising embers)
 */
export const SNOW_VERTEX_SHADER = /* glsl */ `
  attribute float aScale;
  attribute float aSpeed;
  attribute float aPhase;
  attribute float aIsEmber;
  attribute float aShape;

  uniform float uTime;
  uniform float uMorph;
  uniform float uPixelRatio;
  uniform float uTreble;
  uniform vec3 uSnowColor;
  uniform vec3 uEmberColor;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vShape;
  varying float vSpin;

  void main() {
    vec3 pos = position;
    float span = 17.5;
    if (aIsEmber > 0.5) {
      pos.y = mod(pos.y + uTime * (0.24 + aSpeed * 0.3) + 4.5, 11.0) - 4.2;
      pos.x += sin(uTime * (0.5 + aSpeed * 0.28) + aPhase * 6.2831) * 0.42;
      pos.z += cos(uTime * (0.45 + aSpeed * 0.26) + aPhase * 6.2831) * 0.42;
    } else {
      float fallSpeed = (aShape > 1.5 ? 0.52 : (aShape > 0.5 ? 0.36 : 0.44)) + aSpeed * 0.42;
      pos.y = mod(pos.y - uTime * fallSpeed + 9.0, span) - 5.5;
      float driftAmp = aShape > 0.5 ? 0.72 : 0.55;
      pos.x += sin(uTime * (0.34 + aSpeed * 0.22) + aPhase * 6.2831 + pos.y * 0.24) * driftAmp;
      pos.z += cos(uTime * (0.27 + aSpeed * 0.2) + aPhase * 6.2831 + pos.y * 0.2) * driftAmp;
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float shimmer = 0.68 + 0.32 * sin(uTime * (1.8 + aIsEmber * 1.6) + aPhase * 19.0) + uTreble * 0.18;
    float edgeFade = aIsEmber > 0.5
      ? smoothstep(-4.2, -3.0, pos.y) * smoothstep(6.8, 3.8, pos.y)
      : smoothstep(-5.5, -3.6, pos.y) * smoothstep(12.0, 8.5, pos.y);
    float depthFade = smoothstep(36.0, 5.0, -mvPosition.z);

    // Clear snow & warm embers smoothly when gazing into the deep astronomical Milky Way
    float skyClear = 1.0 - smoothstep(0.12, 0.82, uMorph) * mix(0.76, 0.92, aIsEmber);

    vColor = aIsEmber > 0.5 ? uEmberColor * (1.02 + uTreble * 0.24) : uSnowColor * (1.04 + uTreble * 0.14);
    float baseAlpha = aIsEmber > 0.5
      ? 0.24 + 0.32 * aScale
      : (aShape > 1.5 ? 0.22 + 0.28 * aScale : (aShape > 0.5 ? 0.48 + 0.42 * aScale : 0.3 + 0.44 * aScale));
    vAlpha = baseAlpha * edgeFade * depthFade * skyClear * clamp(shimmer, 0.48, 1.0);
    vShape = aIsEmber > 0.5 ? 0.0 : aShape;
    vSpin = aPhase * 6.2831 + uTime * (0.28 + aSpeed * 0.52) * (aPhase > 0.5 ? 1.0 : -1.0);

    float sizeMult = aIsEmber > 0.5
      ? (0.72 + aScale * 1.45) * 76.0
      : (aShape > 1.5
          ? (2.1 + aScale * 3.5) * 130.0
          : (aShape > 0.5 ? (1.28 + aScale * 2.25) * 116.0 : (0.72 + aScale * 1.95) * 92.0));
    float pt = sizeMult * uPixelRatio / max(-mvPosition.z, 1.6);
    float maxPx = aShape > 1.5 ? 34.0 : (aShape > 0.5 ? 21.0 : 9.5);
    gl_PointSize = clamp(pt, 1.25, maxPx);
  }
`;

export const SNOW_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vShape;
  varying float vSpin;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Mode 0: Crisp pinpoint fine snow & warm embers
    if (vShape < 0.5) {
      float soft = exp(-d * d * 18.0) * smoothstep(0.5, 0.22, d);
      gl_FragColor = vec4(vColor, soft * vAlpha);
      return;
    }

    // Mode 2: Soft foreground cinema-bokeh large snowflakes
    if (vShape > 1.5) {
      float bokeh = smoothstep(0.5, 0.14, d) * (0.68 + 0.32 * exp(-d * d * 10.0));
      gl_FragColor = vec4(vColor, bokeh * vAlpha * 0.72);
      return;
    }

    // Mode 1: Rotating procedural 6-point crystalline snowflake with dendritic side branches
    float cs = cos(vSpin);
    float sn = sin(vSpin);
    vec2 p = mat2(cs, -sn, sn, cs) * uv;

    float ang = atan(p.y, p.x);
    float sector = 1.04719755; // PI / 3 (6-fold symmetry)
    float localAng = abs(mod(ang + sector * 0.5, sector) - sector * 0.5);
    vec2 q = vec2(cos(localAng), sin(localAng)) * d;

    // Primary crystal arm
    float mainArm = smoothstep(0.036, 0.008, q.y) * smoothstep(0.48, 0.36, q.x);

    // Two pairs of 60-degree dendritic branches along each arm
    vec2 b1 = q - vec2(0.18, 0.0);
    float branch1 = smoothstep(0.026, 0.006, abs(b1.y - b1.x * 0.78)) * step(0.0, b1.x) * smoothstep(0.15, 0.09, b1.x);

    vec2 b2 = q - vec2(0.31, 0.0);
    float branch2 = smoothstep(0.022, 0.005, abs(b2.y - b2.x * 0.85)) * step(0.0, b2.x) * smoothstep(0.11, 0.06, b2.x);

    // Delicate crystalline hexagonal core + airy frost halo so falling snowflakes feel soft & natural
    float core = exp(-d * d * 72.0) * 0.92;
    float frostHalo = exp(-d * d * 12.0) * 0.24;
    float crystal = clamp(max(max(mainArm, branch1), branch2) * 0.85 + core + frostHalo, 0.0, 1.0);
    float edgeMask = smoothstep(0.5, 0.36, d);

    gl_FragColor = vec4(vColor * (0.95 + 0.32 * core), crystal * edgeMask * vAlpha);
  }
`;

/**
 * Deep Cosmic Sky Dome: subtle forest night mist in Tree mode -> profound ink-black mysterious cosmos in Galaxy mode
 */
export const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uBottomColor;
  uniform vec3 uAuroraColor;
  uniform float uTime;
  uniform float uMorph;

  varying vec3 vWorldDir;

  void main() {
    float h = vWorldDir.y;
    float t = smoothstep(-0.32, 0.62, h);

    // In Galaxy mode, pull the entire dome into profound ink-black astronomical obsidian (#02040a)
    // so spiral arms, nebula clouds, and 1st-magnitude stars pop with cinema contrast!
    vec3 deepCosmosTop = vec3(0.002, 0.004, 0.011);
    vec3 deepCosmosBottom = vec3(0.006, 0.013, 0.028);
    vec3 topCol = mix(uTopColor, deepCosmosTop, uMorph * 0.94);
    vec3 bottomCol = mix(uBottomColor, deepCosmosBottom, uMorph * 0.94);
    vec3 col = mix(bottomCol, topCol, t);

    // Subtle atmospheric aurora in Tree mode -> faint tilted Milky Way backdrop glow in Galaxy mode
    float wave1 = sin(vWorldDir.x * 3.4 + uTime * 0.16 + sin(vWorldDir.z * 2.1) * 0.8);
    float wave2 = cos(vWorldDir.x * 5.6 - uTime * 0.12 + vWorldDir.z * 3.0);
    float band = exp(-pow((h - 0.16 - wave1 * 0.08) * 5.2, 2.0));
    float curtains = 0.5 + 0.5 * sin(vWorldDir.x * 9.0 + wave2 * 1.4 + uTime * 0.2);

    // Subtle inclined deep-space galactic plane veil behind the spiral galaxy
    float tiltedPlane = vWorldDir.y + vWorldDir.x * 0.24 - vWorldDir.z * 0.14;
    float galacticVeil = exp(-pow(tiltedPlane * 4.4, 2.0)) * (0.65 + 0.35 * sin(vWorldDir.x * 4.5 + vWorldDir.z * 3.2));

    vec3 veilTint = mix(uAuroraColor, vec3(0.07, 0.12, 0.24), uMorph);
    col += veilTint * band * curtains * mix(0.08, 0.04, uMorph);
    col += vec3(0.055, 0.09, 0.18) * galacticVeil * uMorph * 0.16;

    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * Crisp Circular Deep-Space Background Starfield (eliminates hard square PointsMaterial pixels)
 */
export const DEEP_STAR_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;

  uniform float uTime;
  uniform float uMorph;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float twinkle = 0.78 + 0.22 * sin(uTime * (0.9 + aPhase * 1.9) + aPhase * 62.83);
    float galaxyBoost = mix(0.76, 1.08, uMorph);
    vColor = aColor * (0.88 + 0.24 * twinkle) * galaxyBoost;
    vAlpha = (0.45 + 0.52 * twinkle) * mix(0.72, 0.96, uMorph);

    float pt = aSize * uPixelRatio * (115.0 / max(-mvPosition.z, 6.0));
    gl_PointSize = clamp(pt, 1.15, 4.4);
  }
`;

export const DEEP_STAR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = exp(-d * d * 34.0);
    float halo = smoothstep(0.5, 0.08, d) * 0.26;
    float alpha = (core * 0.92 + halo) * vAlpha;
    gl_FragColor = vec4(vColor * (0.9 + 0.35 * core), clamp(alpha, 0.0, 1.0));
  }
`;

/**
 * Continuous GPU Volumetric Silk-Nebula Spiral Galaxy Disk:
 * - Domain-warped 4-octave FBM filaments locked mathematically to the 2 primary logarithmic spiral arms
 * - Sculpted dark cosmic dust rifts carving Hubble/JWST depth along the inner spiral edge
 * - Luminous H-II rose/cyan star-forming emission clouds + warm barred galactic core + radial density wave
 */
export const GALACTIC_CORE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vDiskXZ;
  void main() {
    vDiskXZ = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const GALACTIC_CORE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uMorph;
  uniform float uBass;
  uniform float uBeat;
  uniform float uWaveProgress;
  uniform vec3 uCoreColor;
  uniform vec3 uArmColor;
  uniform vec3 uHiiColor;
  uniform vec3 uOuterColor;
  uniform float uDiskRadius;
  uniform float uOpacityScale;

  varying vec2 vDiskXZ;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.52;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += amp * noise2D(p);
      p = rot * p * 2.06 + vec2(17.1, 31.7);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    if (uMorph < 0.02) discard;

    // Exact inverse coaxial rotation so procedural spiral clouds stay 100% locked to the 20,000 stars
    float gAngle = uTime * 0.068;
    float gc = cos(gAngle);
    float gs = sin(gAngle);
    vec2 xz = mat2(gc, gs, -gs, gc) * vDiskXZ;

    float R = length(xz);
    float rNorm = R / uDiskRadius;
    if (rNorm > 1.0) discard;

    float theta = atan(xz.y, xz.x);
    float logSpiral = log(1.0 + R * 0.62) * 2.45;
    float phase = theta - logSpiral;

    // Domain-warped silk nebula coordinates swirling gently along the spiral flow
    vec2 warpBase = xz * 0.34;
    float w1 = fbm(warpBase + vec2(uTime * 0.028, -uTime * 0.022));
    float w2 = fbm(warpBase * 1.45 + vec2(w1 * 1.85, -w1 * 1.35) + vec2(-uTime * 0.018, uTime * 0.024));
    float silk = smoothstep(0.18, 0.86, w2);

    // Two grand-design primary spiral arms + delicate secondary spur wisps + soft continuous inter-arm veil
    float phaseWarped = phase + (w1 - 0.5) * 0.62;
    float primaryArm = pow(0.5 + 0.5 * cos(2.0 * phaseWarped), 2.35);
    float secondarySpur = pow(0.5 + 0.5 * cos(2.0 * (phaseWarped - 1.5708)), 3.2) * 0.42;

    // Sculpted dark cosmic dust lane hugging the inner concave edge of both primary arms
    float dustTrack = pow(0.5 + 0.5 * cos(2.0 * (phaseWarped + 0.44)), 3.8);
    float dustFilament = smoothstep(0.32, 0.78, fbm(xz * 0.62 + vec2(w2 * 1.4, -w1 * 1.1)));
    float dustAbsorption = dustTrack * dustFilament * smoothstep(0.08, 0.24, rNorm) * smoothstep(0.92, 0.35, rNorm);

    // Restrained warm barred galactic bulge (sculpted & translucent, zero whiteout overexposure)
    vec2 barXZ = vec2(xz.x * 0.78, xz.y * 1.24);
    float barR = length(barXZ) / uDiskRadius;
    float bulge = exp(-barR * barR * 48.0) * 0.44 + exp(-rNorm * rNorm * 15.0) * 0.14;

    float radialMask = smoothstep(1.0, 0.32, rNorm);
    float armEnvelope = smoothstep(0.08, 0.26, rNorm) * radialMask;
    float interArmMist = exp(-rNorm * 2.15) * (0.26 + 0.42 * silk) * smoothstep(0.08, 0.28, rNorm) * radialMask;
    float spiralCloud = (primaryArm * (0.58 + 0.75 * silk) + secondarySpur * (0.45 + 0.65 * w1)) * armEnvelope;

    // Rose/cyan H-II emission nebulae blooming inside dense knots along the spiral ridges
    float hiiNoise = smoothstep(0.56, 0.84, fbm(xz * 0.78 + vec2(4.2, -7.8) + w1 * 0.8));
    float hiiKnot = primaryArm * hiiNoise * smoothstep(0.14, 0.34, rNorm) * smoothstep(0.84, 0.45, rNorm);

    // Visible radial music / cosmic density wave sweeping outward across the silk cloud disk
    float waveHit = 0.0;
    if (uWaveProgress >= 0.0 && uWaveProgress <= 1.35) {
      float dw = rNorm - uWaveProgress * 0.92;
      waveHit = exp(-dw * dw * 24.0) * smoothstep(1.35, 0.82, uWaveProgress);
    }

    // Compose multi-band astronomical palette with carved dark-dust contrast
    vec3 col = uOuterColor * interArmMist * 0.95;
    col += mix(uOuterColor, uArmColor, smoothstep(0.15, 0.75, silk)) * spiralCloud * 0.92;
    col += uHiiColor * hiiKnot * 0.95;
    col += uCoreColor * bulge * (0.62 + uBass * 0.16 + uBeat * 0.1);
    col += mix(uArmColor, uCoreColor, 0.55) * waveHit * (0.24 + 0.48 * primaryArm) * radialMask;

    // Apply dark dust lane absorption to carve dramatic Hubble/JWST depth
    col *= (1.0 - dustAbsorption * 0.65);

    float density = bulge * 0.34 + spiralCloud * 0.48 + interArmMist * 0.34 + hiiKnot * 0.34 + waveHit * 0.22 * radialMask;
    float alpha = density * (1.0 - dustAbsorption * 0.38) * radialMask * uMorph * uOpacityScale;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));
  }
`;

/**
 * 3D Camera-Facing Luminous Constellation Starlight Ribbon (replaces 1px WebGL LineSegments)
 * - Razor-crisp bright filament core + soft celestial halo glow
 * - Dual travelling starlight sparks + rich golden ignition on hovered/focused photo star
 */
export const CONSTELLATION_VERTEX_SHADER = /* glsl */ `
  attribute float aEdgeIdx;
  attribute float aHighlight;

  varying vec2 vUv;
  varying float vEdgeIdx;
  varying float vHighlight;

  void main() {
    vUv = uv;
    vEdgeIdx = aEdgeIdx;
    vHighlight = aHighlight;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const CONSTELLATION_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uMorph;
  uniform float uMid;
  uniform vec3 uColor;
  uniform vec3 uHighlightColor;

  varying vec2 vUv;
  varying float vEdgeIdx;
  varying float vHighlight;

  void main() {
    if (uMorph < 0.04) discard;
    float along = vUv.x;
    float crossDist = abs(vUv.y - 0.5) * 2.0;

    // Clean breathing gap right around each star core
    float endMask = smoothstep(0.02, 0.13, along) * smoothstep(0.98, 0.87, along);

    // Crisp luminous inner filament + dreamy outer starlight halo
    float coreLine = exp(-crossDist * crossDist * 32.0);
    float outerHalo = exp(-crossDist * crossDist * 5.2) * (0.28 + vHighlight * 0.26);

    // Dual staggered travelling starlight beads flowing gracefully along each Leo edge
    float p1 = fract(along - uTime * (0.28 + vHighlight * 0.36) + vEdgeIdx * 0.21);
    float p2 = fract(along + uTime * 0.19 + vEdgeIdx * 0.47);
    float bead1 = exp(-pow((p1 - 0.5) * 7.2, 2.0));
    float bead2 = exp(-pow((p2 - 0.5) * 9.5, 2.0)) * 0.55;
    float flow = bead1 + bead2;

    vec3 baseTint = mix(uColor, uHighlightColor, clamp(vHighlight * 0.85 + flow * 0.28, 0.0, 1.0));
    vec3 col = mix(baseTint, vec3(1.0, 0.98, 0.92), clamp(coreLine * (0.42 + vHighlight * 0.38 + flow * 0.32), 0.0, 0.88));

    float energy = 0.72 + flow * (0.62 + vHighlight * 0.72) + uMid * 0.24 + vHighlight * 0.52;
    float shape = coreLine * (0.8 + flow * 0.42) + outerHalo * (0.48 + flow * 0.48);
    float alpha = shape * endMask * (0.42 + vHighlight * 0.44 + flow * 0.2) * uMorph;
    gl_FragColor = vec4(col * energy, clamp(alpha, 0.0, 0.92));
  }
`;

/**
 * Tapered Meteor Comet Ribbon (blazing pinpoint head + exponential fading ionized tail)
 */
export const METEOR_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const METEOR_FRAGMENT_SHADER = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uHeadColor;
  uniform vec3 uTailColor;

  varying vec2 vUv;

  void main() {
    if (uOpacity < 0.005) discard;
    // vUv.x: 0 = far tail, 1 = leading blazing head; vUv.y: 0..1 across thin width
    float along = clamp(vUv.x, 0.0, 1.0);
    float crossDist = abs(vUv.y - 0.5) * 2.0;

    // Taper width sharply toward the tail and round off nicely at the leading head
    float widthProfile = mix(0.28, 1.0, pow(along, 1.35)) * smoothstep(1.0, 0.94, along);
    float coreCross = exp(-pow(crossDist / max(widthProfile, 0.08), 2.0) * 5.2);

    float head = exp(-pow((1.0 - along) * 9.5, 2.0)) * 1.45;
    float tail = pow(along, 3.1) * 0.85;
    float lum = (head + tail) * coreCross;

    vec3 col = mix(uTailColor, uHeadColor, smoothstep(0.35, 0.95, along));
    col = mix(col, vec3(1.0, 0.99, 0.96), clamp(head * 0.55, 0.0, 1.0));
    gl_FragColor = vec4(col * (0.95 + head * 0.7), clamp(lum * uOpacity, 0.0, 0.96));
  }
`;

/**
 * High-Jewelry Astrolabe Medallion Backdrop for the Galactic Leo Emblem:
 * - Translucent celestial compass dial with engraved concentric degree rings & 16 radial sun-lines
 */
export const LEO_MEDALLION_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const LEO_MEDALLION_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColor;
  uniform vec3 uAccent;

  varying vec2 vUv;

  void main() {
    if (uOpacity < 0.005) discard;
    vec2 p = (vUv - vec2(0.5)) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float ang = atan(p.y, p.x);

    // Subtle engraved celestial astrolabe concentric rings
    float ringInner = exp(-pow((r - 0.52) * 58.0, 2.0)) * 0.42;
    float ringMid = exp(-pow((r - 0.78) * 62.0, 2.0)) * 0.52;
    float ringOuter = exp(-pow((r - 0.93) * 54.0, 2.0)) * 0.36;

    // 24 delicate zodiac degree ticks between inner and outer astrolabe circles
    float tickWave = pow(0.5 + 0.5 * cos(ang * 24.0 - uTime * 0.08), 18.0);
    float ticks = tickWave * smoothstep(0.76, 0.80, r) * smoothstep(0.94, 0.89, r) * 0.55;

    // 16 whisper-thin radial solar filigree rays behind the ♌ glyph
    float rays = pow(0.5 + 0.5 * cos(ang * 16.0 + uTime * 0.05), 24.0) * smoothstep(0.18, 0.45, r) * smoothstep(0.82, 0.55, r) * 0.24;

    // Soft translucent amber-gold inner veil (never washes out the 3D ♌ calligraphy)
    float softVeil = exp(-r * r * 3.4) * 0.16;
    float shimmer = 0.9 + 0.1 * sin(uTime * 1.8 + ang * 4.0);

    float lum = (ringInner + ringMid + ringOuter + ticks + rays + softVeil) * shimmer;
    vec3 col = mix(uColor, uAccent, clamp(ringMid + ticks * 0.65, 0.0, 1.0));
    gl_FragColor = vec4(col * 1.12, clamp(lum * uOpacity, 0.0, 0.72));
  }
`;

/**
 * Frost-Kissed Snowfield Ripple Sea (22,000 icy snow crystals + 6-point frost flakes + warm tree-light glints)
 */
export const GROUND_RIPPLE_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpark;
  attribute float aBand;

  uniform float uTime;
  uniform float uMorph;
  uniform float uPixelRatio;
  uniform float uEnergy;
  uniform float uBeat;
  uniform vec3 uColorPrimary;
  uniform vec3 uColorSecondary;
  uniform vec3 uColorAccent;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vCrystal;
  varying float vSpin;

  void main() {
    float vis = 1.0 - smoothstep(0.05, 0.72, uMorph);
    vec3 pos = position;
    float r = length(pos.xz);

    // Subtle frosty breeze drift across the snowfield ripples
    float spin = uTime * (0.022 / (0.75 + r * 0.22));
    float cs = cos(spin);
    float sn = sin(spin);
    pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;

    // Gentle outward scatter lift when morphing into the Galaxy
    float scatter = smoothstep(0.0, 0.75, uMorph);
    pos.xz *= (1.0 + scatter * 0.45);
    pos.y += scatter * (0.5 + aPhase * 1.1);

    // Concentric snow-drift ripple waves radiating gently from the Christmas tree
    float wavePhase = r * 2.45 - uTime * 0.85;
    float crest = 0.5 + 0.5 * sin(wavePhase);
    float sharpCrest = pow(crest, 2.25);

    float innerMask = smoothstep(1.8, 2.75, r);
    float outerFade = smoothstep(17.8, 4.8, r);
    pos.y += (crest - 0.35) * (0.09 + uBeat * 0.03) * innerMask * outerFade;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    // Snow crystal facets glint cleanly under moonlight & tree lights
    float glintWave = pow(0.5 + 0.5 * sin(uTime * (2.2 + aPhase * 3.8) + aPhase * 57.0), 2.4);
    float twinkle = 0.48 + 0.52 * glintWave;
    float bandLift = mix(0.68, 1.32, aBand);
    float waveBright = (0.32 + 1.05 * sharpCrest) * bandLift * (0.76 + 0.44 * twinkle + uEnergy * 0.14 + uBeat * 0.18);

    // Mostly crisp icy snow-white & moonlight frost, kissed by warm golden tree reflections near the center
    float innerWarmth = smoothstep(7.8, 2.4, r) * (0.4 + 0.45 * sharpCrest);
    vec3 snowCol = mix(uColorSecondary, uColorPrimary, clamp(sharpCrest * 0.76 + glintWave * 0.28, 0.0, 1.0));
    vec3 baseCol = mix(snowCol, uColorAccent, clamp(innerWarmth * (0.42 + aSpark * 0.48), 0.0, 0.82));

    // Top 8% brightest snow grains catch crisp 4-point diamond ice glints; remaining 92% are soft powdery snow puffs
    float isCrystal = step(0.92, aSpark);
    vCrystal = isCrystal;
    vSpin = aPhase * 6.2831 + uTime * 0.14 * (aPhase > 0.5 ? 1.0 : -1.0);
    vColor = baseCol * waveBright;
    vAlpha = clamp((0.18 + 0.68 * sharpCrest) * (0.56 + 0.44 * twinkle) * innerMask * outerFade * vis, 0.0, 0.92);

    float crystalSizeBoost = mix(1.0, 1.48, isCrystal);
    float pt = aSize * crystalSizeBoost * (0.64 + 0.54 * sharpCrest + 0.22 * twinkle + uBeat * 0.08) * uPixelRatio * (54.0 / max(-mvPosition.z, 1.4));
    gl_PointSize = clamp(pt, 1.1, mix(4.6, 7.6, isCrystal));
  }
`;

export const GROUND_RIPPLE_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vCrystal;
  varying float vSpin;

  void main() {
    if (vAlpha < 0.01) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    if (vCrystal > 0.5) {
      // Delicate 4-point diamond ice-crystal sparkle catching tree & moonlight on the snow
      float cs = cos(vSpin);
      float sn = sin(vSpin);
      vec2 p = mat2(cs, -sn, sn, cs) * uv;
      float core = exp(-d * d * 54.0);
      float spikeH = exp(-abs(p.y) * 44.0) * exp(-abs(p.x) * 6.5);
      float spikeV = exp(-abs(p.x) * 44.0) * exp(-abs(p.y) * 6.5);
      float flake = (core * 1.1 + (spikeH + spikeV) * 0.62) * smoothstep(0.5, 0.28, d);
      gl_FragColor = vec4(vColor * (0.96 + 0.35 * core), clamp(flake * vAlpha, 0.0, 0.92));
      return;
    }

    // Soft powdery snow grain & frosty glow
    float core = exp(-d * d * 24.0);
    float halo = smoothstep(0.5, 0.06, d) * 0.42;
    float alpha = (core * 0.78 + halo) * vAlpha;
    gl_FragColor = vec4(vColor * (0.9 + 0.3 * core), clamp(alpha, 0.0, 0.88));
  }
`;
