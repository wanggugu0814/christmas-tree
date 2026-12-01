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

    // Deep dark-forest interior shadowing in Tree mode; profound quiet starlight contrast in Galaxy mode
    float depthShade = mix(0.58 + 0.42 * aLayer, 0.64 + 0.44 * twinkle, localMorph);
    vec3 warmSweep = vec3(0.96, 0.8, 0.48) * (sweepWave * 0.52);
    vColor = baseColor * depthShade * (0.78 + 0.22 * sweep) + warmSweep;

    // Varying star opacity gives true deep-space vastness (distant faint dust + crisp bright stars)
    float galaxyAlpha = (0.34 + 0.56 * pow(aLayer, 0.85)) * (0.65 + 0.35 * twinkle);
    vAlpha = mix(0.88 * (0.7 + 0.3 * twinkle) * (0.7 + 0.3 * sweep), galaxyAlpha, localMorph);
    vIsStar = localMorph;

    // Fine pinpoint cosmic dust in Galaxy mode (max 5.2px -> razor-crisp real night sky even zoomed in!)
    float treePt = aSize * (1.0 + sweepWave * 0.28 + uBeat * 0.1) * uPixelRatio * (76.0 / max(-mvPosition.z, 1.0));
    float galaxyPt = aSize * (0.58 + 0.36 * twinkle) * uPixelRatio * (52.0 / max(-mvPosition.z, 1.0));
    gl_PointSize = mix(clamp(treePt, 1.3, 7.6), clamp(galaxyPt, 1.05, 5.2), localMorph);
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
 * Moody Deep-Space Nebula Wisps (deep midnight indigo, dusty slate & warm galactic-core sepia)
 */
export const NEBULA_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;

  uniform float uTime;
  uniform float uMorph;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float vis = smoothstep(0.22, 0.92, uMorph);
    vec3 pos = position;
    float angle = uTime * 0.032;
    float s = sin(angle);
    float c = cos(angle);
    pos.xz = mat2(c, -s, s, c) * pos.xz;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float pulse = 0.86 + 0.14 * sin(uTime * 0.65 + aPhase * 6.2831);
    vColor = aColor;
    vAlpha = vis * pulse * 0.048;

    gl_PointSize = clamp(aSize * uPixelRatio * (275.0 / max(-mvPosition.z, 2.0)), 10.0, 155.0);
  }
`;

export const NEBULA_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float cloud = exp(-d * d * 9.0) * smoothstep(0.5, 0.1, d);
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

    float core = exp(-d * d * 60.0);
    float spikeH = exp(-abs(uv.y) * 36.0) * exp(-abs(uv.x) * 6.8);
    float spikeV = exp(-abs(uv.x) * 36.0) * exp(-abs(uv.y) * 6.8);

    float star = core * 1.15 + (spikeH + spikeV) * (0.38 + 0.48 * vTwinkle);
    float edgeMask = smoothstep(0.5, 0.34, d);
    gl_FragColor = vec4(vColor, clamp(star * edgeMask * vAlpha, 0.0, 0.94));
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

    float shimmer = 0.56 + flow1 * 0.34 + flow2 * 0.14 + fresnel * 0.4;
    float brightness = shimmer * (0.78 + uMid * 0.4 + uBeat * 0.26) * (0.35 + 0.65 * sweep);

    float ends = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.93, vUv.x);
    vec3 col = mix(uColor, vec3(1.0, 0.88, 0.62), fresnel * 0.26 + flow1 * 0.14) * brightness;
    float alpha = (0.28 + 0.34 * fresnel + 0.12 * flow1) * ends * fadeOut * (0.4 + 0.6 * sweep);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.7));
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
 * Delicate Falling Snow + Warm Rising Golden Embers (embers gently yield to pure night sky in Galaxy mode)
 */
export const SNOW_VERTEX_SHADER = /* glsl */ `
  attribute float aScale;
  attribute float aSpeed;
  attribute float aPhase;
  attribute float aIsEmber;

  uniform float uTime;
  uniform float uMorph;
  uniform float uPixelRatio;
  uniform float uTreble;
  uniform vec3 uSnowColor;
  uniform vec3 uEmberColor;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    float span = 16.0;
    if (aIsEmber > 0.5) {
      pos.y = mod(pos.y + uTime * (0.25 + aSpeed * 0.32) + 4.5, 11.0) - 4.2;
      pos.x += sin(uTime * (0.5 + aSpeed * 0.28) + aPhase * 6.2831) * 0.42;
      pos.z += cos(uTime * (0.45 + aSpeed * 0.26) + aPhase * 6.2831) * 0.42;
    } else {
      pos.y = mod(pos.y - uTime * (0.34 + aSpeed * 0.42) + 8.0, span) - 6.0;
      pos.x += sin(uTime * (0.32 + aSpeed * 0.22) + aPhase * 6.2831) * 0.55;
      pos.z += cos(uTime * (0.25 + aSpeed * 0.2) + aPhase * 6.2831) * 0.55;
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float shimmer = 0.65 + 0.35 * sin(uTime * (2.0 + aIsEmber * 1.6) + aPhase * 19.0) + uTreble * 0.2;
    float edgeFade = aIsEmber > 0.5
      ? smoothstep(-4.2, -3.0, pos.y) * smoothstep(6.8, 3.8, pos.y)
      : smoothstep(-6.0, -3.8, pos.y) * smoothstep(10.0, 7.2, pos.y);
    float depthFade = smoothstep(32.0, 6.0, -mvPosition.z);

    // Clear snow & warm embers smoothly when gazing into the deep astronomical Milky Way
    float skyClear = 1.0 - smoothstep(0.12, 0.82, uMorph) * mix(0.75, 0.92, aIsEmber);

    vColor = aIsEmber > 0.5 ? uEmberColor * (1.02 + uTreble * 0.28) : uSnowColor * (0.82 + uTreble * 0.14);
    vAlpha = (aIsEmber > 0.5 ? 0.3 + 0.36 * aScale : 0.14 + 0.32 * aScale) * edgeFade * depthFade * skyClear * clamp(shimmer, 0.35, 1.0);

    float pt = (0.75 + aScale * (aIsEmber > 0.5 ? 1.55 : 1.85)) * uPixelRatio * (78.0 / max(-mvPosition.z, 1.5));
    gl_PointSize = clamp(pt, 1.15, 7.0);
  }
`;

export const SNOW_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float soft = exp(-d * d * 20.0);
    gl_FragColor = vec4(vColor, soft * vAlpha);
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

    // In Galaxy mode, pull the entire dome deeper into ink-black astronomical midnight (#010308)
    vec3 deepCosmosTop = vec3(0.004, 0.009, 0.024);
    vec3 deepCosmosBottom = vec3(0.014, 0.028, 0.062);
    vec3 topCol = mix(uTopColor, deepCosmosTop, uMorph * 0.85);
    vec3 bottomCol = mix(uBottomColor, deepCosmosBottom, uMorph * 0.85);
    vec3 col = mix(bottomCol, topCol, t);

    // Subtle atmospheric aurora in Tree mode -> whisper-faint deep-indigo Milky Way horizon glow in Galaxy mode
    float wave1 = sin(vWorldDir.x * 3.4 + uTime * 0.16 + sin(vWorldDir.z * 2.1) * 0.8);
    float wave2 = cos(vWorldDir.x * 5.6 - uTime * 0.12 + vWorldDir.z * 3.0);
    float band = exp(-pow((h - 0.16 - wave1 * 0.08) * 5.2, 2.0));
    float curtains = 0.5 + 0.5 * sin(vWorldDir.x * 9.0 + wave2 * 1.4 + uTime * 0.2);

    vec3 veilTint = mix(uAuroraColor, vec3(0.11, 0.18, 0.34), uMorph);
    col += veilTint * band * curtains * mix(0.08, 0.11, uMorph);

    gl_FragColor = vec4(col, 1.0);
  }
`;
