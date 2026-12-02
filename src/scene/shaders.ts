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

  varying vec3 vColor;
  varying float vAlpha;
  varying float vIsStar;

  void main() {
    float localMorph = smoothstep(0.0, 1.0, clamp(uMorph * 1.24 - aPhase * 0.24, 0.0, 1.0));

    // Graceful spiral vortex bloom during Tree <-> Galaxy morph
    float swirl = sin(localMorph * 3.14159265) * (1.85 + aPhase * 1.35);
    float s = sin(swirl);
    float c = cos(swirl);

    vec3 pos = mix(position, aGalaxyPos, localMorph);
    pos.xz = mat2(c, -s, s, c) * pos.xz;
    pos.xz *= (1.0 + sin(localMorph * 3.14159265) * 0.2);

    // Subtle winter breeze in Tree mode / serene slow celestial drift in Galaxy mode
    float sway = mix(0.015, 0.06, localMorph);
    pos.x += sin(uTime * 0.72 + aPhase * 6.2831 + pos.y * 0.8) * sway;
    pos.z += cos(uTime * 0.65 + aPhase * 6.2831 + pos.y * 0.7) * sway;

    float breath = (uEnergy * 0.02 + uBeat * 0.03) * (1.0 - localMorph * 0.35);
    pos.xz *= (1.0 + breath);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float normY = clamp((position.y + 3.6) / 8.0, 0.0, 1.0);
    float sweep = smoothstep(normY - 0.14, normY + 0.04, uReveal);
    float sweepWave = exp(-pow((normY - uReveal) * 9.5, 2.0)) * step(0.03, uReveal) * step(uReveal, 1.02);

    // Real subtle stellar scintillation in Galaxy mode
    float twinkle = 0.62 + 0.38 * sin(uTime * (1.8 + aPhase * 2.8) + aPhase * 43.0);
    vec3 baseColor = mix(aTreeColor, aGalaxyColor, localMorph);

    // Deep dark-forest interior shadowing in Tree mode; dramatic astronomical magnitude contrast in Galaxy mode
    float magCurve = pow(aLayer, 1.35);
    float depthShade = mix(0.46 + 0.44 * aLayer, 0.36 + 0.92 * magCurve * (0.72 + 0.36 * twinkle), localMorph);
    vec3 warmSweep = vec3(0.98, 0.84, 0.54) * (sweepWave * 0.58);
    vColor = baseColor * depthShade * (0.76 + 0.24 * sweep) + warmSweep;

    // Subtle frosty needle-tip shimmer in Tree mode; crisp magnitude hierarchy in Galaxy mode
    float galaxyAlpha = (0.24 + 0.72 * magCurve) * (0.68 + 0.32 * twinkle);
    vAlpha = mix(0.42 * (0.65 + 0.35 * twinkle) * (0.65 + 0.35 * sweep), galaxyAlpha, localMorph);
    vIsStar = localMorph;

    // Fine velvety needle dust in Tree mode -> razor-crisp pinpoint cosmic dust & bright arm stars in Galaxy mode
    float treePt = aSize * (0.78 + sweepWave * 0.26 + uBeat * 0.08) * uPixelRatio * (62.0 / max(-mvPosition.z, 1.0));
    float galaxyPt = aSize * (0.44 + 0.68 * magCurve * (0.78 + 0.28 * twinkle)) * uPixelRatio * (56.0 / max(-mvPosition.z, 1.0));
    gl_PointSize = mix(clamp(treePt, 1.1, 5.4), clamp(galaxyPt, 1.0, 6.4), localMorph);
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

  varying vec3 vColor;
  varying float vAlpha;
  varying float vRot;

  void main() {
    float vis = smoothstep(0.18, 0.92, uMorph);
    vec3 pos = position;
    float angle = uTime * 0.024;
    float s = sin(angle);
    float c = cos(angle);
    pos.xz = mat2(c, -s, s, c) * pos.xz;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float pulse = 0.88 + 0.12 * sin(uTime * 0.55 + aPhase * 6.2831);
    vColor = aColor;
    vAlpha = vis * pulse * aOpacity;
    vRot = aPhase * 6.2831 + uTime * 0.04 * (aPhase > 0.5 ? 1.0 : -1.0);

    gl_PointSize = clamp(aSize * uPixelRatio * (340.0 / max(-mvPosition.z, 2.2)), 18.0, 260.0);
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

  uniform float uTime;
  uniform float uMorph;
  uniform float uPixelRatio;
  uniform float uMid;
  uniform float uTreble;
  uniform float uBeat;
  uniform float uReveal;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vTwinkle;

  void main() {
    float localMorph = smoothstep(0.0, 1.0, clamp(uMorph * 1.22 - aPhase * 0.22, 0.0, 1.0));
    float swirl = sin(localMorph * 3.14159265) * (2.1 + aPhase * 1.4);
    float s = sin(swirl);
    float c = cos(swirl);

    vec3 pos = mix(position, aGalaxyPos, localMorph);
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

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float localMorph = smoothstep(0.0, 1.0, uMorph);
    float swirl = sin(localMorph * 3.14159265) * 2.2;
    float sw = sin(swirl);
    float cw = cos(swirl);

    vec3 pos = mix(position, aGalaxyPos, localMorph);
    pos.xz = mat2(cw, -sw, sw, cw) * pos.xz;

    float angle = uTime * mix(0.15, 0.06, localMorph);
    float s = sin(angle);
    float c = cos(angle);
    pos.xz = mat2(c, -s, s, c) * pos.xz;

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

    float core = exp(-d * d * 118.0) * mix(1.12, 0.78, uMorph);
    float softCorona = exp(-d * d * 24.0) * mix(0.24, 0.28, uMorph);

    float rayH = exp(-abs(uv.y) * 60.0) * exp(-abs(uv.x) * 6.4) * mix(0.82, 0.54, uMorph);
    float rayV = exp(-abs(uv.x) * 60.0) * exp(-abs(uv.y) * 6.8) * mix(0.82, 0.54, uMorph);

    float rot = 0.785398;
    vec2 ruv = mat2(cos(rot), -sin(rot), sin(rot), cos(rot)) * uv;
    float diagH = exp(-abs(ruv.y) * 70.0) * exp(-abs(ruv.x) * 10.5) * 0.32;
    float diagV = exp(-abs(ruv.x) * 70.0) * exp(-abs(ruv.y) * 10.5) * 0.32;

    float shimmer = 0.92 + 0.08 * sin(uTime * 3.0);
    float edgeFade = smoothstep(0.5, 0.34, d);

    float lum = (core + softCorona + rayH + rayV + diagH + diagV) * shimmer * (0.94 + uEnergy * 0.28 + uBeat * 0.24);
    vec3 col = mix(uColor, vec3(1.0, 0.94, 0.82), clamp(core * 0.5, 0.0, 1.0)) * (0.92 + lum * 0.34);
    gl_FragColor = vec4(col, clamp(lum * edgeFade, 0.0, 0.88));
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

    vColor = aIsEmber > 0.5 ? uEmberColor * (1.02 + uTreble * 0.24) : uSnowColor * (0.94 + uTreble * 0.12);
    float baseAlpha = aIsEmber > 0.5
      ? 0.26 + 0.34 * aScale
      : (aShape > 1.5 ? 0.16 + 0.22 * aScale : (aShape > 0.5 ? 0.3 + 0.34 * aScale : 0.24 + 0.42 * aScale));
    vAlpha = baseAlpha * edgeFade * depthFade * skyClear * clamp(shimmer, 0.4, 1.0);
    vShape = aIsEmber > 0.5 ? 0.0 : aShape;
    vSpin = aPhase * 6.2831 + uTime * (0.28 + aSpeed * 0.52) * (aPhase > 0.5 ? 1.0 : -1.0);

    float sizeMult = aIsEmber > 0.5
      ? (0.72 + aScale * 1.45) * 76.0
      : (aShape > 1.5
          ? (2.0 + aScale * 3.4) * 124.0
          : (aShape > 0.5 ? (1.05 + aScale * 1.95) * 98.0 : (0.65 + aScale * 1.85) * 86.0));
    float pt = sizeMult * uPixelRatio / max(-mvPosition.z, 1.6);
    float maxPx = aShape > 1.5 ? 32.0 : (aShape > 0.5 ? 17.0 : 9.0);
    gl_PointSize = clamp(pt, 1.15, maxPx);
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

    // Delicate crystalline hexagonal core
    float core = exp(-d * d * 85.0) * 0.9;
    float crystal = clamp(max(max(mainArm, branch1), branch2) + core, 0.0, 1.0);
    float edgeMask = smoothstep(0.5, 0.42, d);

    gl_FragColor = vec4(vColor * (0.95 + 0.35 * core), crystal * edgeMask * vAlpha);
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
