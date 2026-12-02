import * as THREE from 'three';
import type { ThemeId, ThemePalette } from '../types';
import {
  createContactShadowTexture,
  createGiftPaperBumpTexture,
  createGiftTagTexture,
  createLuxuryGiftWrapTextures,
  createRibbonSatinBumpTexture,
  createSnowGroundTextures,
  type GiftPatternKind,
  type LuxuryGiftWrapTextures,
} from './proceduralTextures';

function seededRandom(seedStart: number): () => number {
  let s = seedStart >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface SnowGroundRig {
  group: THREE.Group;
  snowMaterial: THREE.MeshStandardMaterial;
  glowMaterial: THREE.MeshBasicMaterial;
  archMetalMaterial: THREE.MeshStandardMaterial;
  archLightMaterial: THREE.MeshBasicMaterial;
  textures: THREE.Texture[];
  updateTheme: (theme: ThemePalette) => void;
  updateMorph: (smoothMorph: number, audioEnergy: number) => void;
}

/**
 * Natural gently-mounded snowy ground + subtle Art Deco illuminated base ring
 * inspired by the luxury courtyard tree installation in the reference photos.
 */
export function buildSnowGroundMound(
  baseY: number,
  theme: ThemePalette
): SnowGroundRig {
  const group = new THREE.Group();
  const groundY = baseY - 0.5;

  const { map, bumpMap, roughnessMap } = createSnowGroundTextures();
  const contactShadowTex = createContactShadowTexture();

  // Gently sculpted snow mound disk (soft rise around tree trunk, seamless fade outward)
  const radius = 11.5;
  const segments = 72;
  const rings = 28;
  const geo = new THREE.CircleGeometry(radius, segments);
  // Build custom radial grid so vertices can undulate naturally
  const posArr: number[] = [];
  const uvArr: number[] = [];
  const colArr: number[] = [];
  const idxArr: number[] = [];
  const rand = seededRandom(80801);

  for (let r = 0; r <= rings; r++) {
    const frac = r / rings;
    const rad = frac * radius;
    for (let s = 0; s <= segments; s++) {
      const ang = (s / segments) * Math.PI * 2;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;

      // Natural soft snow mound under the tree & gifts, undulating subtly, flattening at outer edge
      const centerLift = Math.exp(-rad * rad * 0.085) * 0.24;
      const driftWave =
        (Math.sin(x * 0.85 + 0.5) * Math.cos(z * 0.78 - 0.3) * 0.055 +
          Math.sin(ang * 3.0 + rad * 0.7) * 0.028) *
        (1 - frac) *
        Math.min(1, rad * 0.7);
      const y = centerLift + driftWave + (r === 0 ? 0 : (rand() - 0.5) * 0.004);

      posArr.push(x, y, z);
      uvArr.push(0.5 + (x / (radius * 2)), 0.5 + (z / (radius * 2)));

      // Smooth fade at outer edge into night floor (keep inner snowy plaza clearly visible!)
      const fade = 1 - Math.pow(frac, 3.1);
      colArr.push(fade, fade, fade);
    }
  }

  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segments; s++) {
      const a = r * (segments + 1) + s;
      const b = a + segments + 1;
      const c = b + 1;
      const d = a + 1;
      idxArr.push(a, b, d);
      idxArr.push(b, c, d);
    }
  }

  geo.dispose();
  const moundGeo = new THREE.BufferGeometry();
  moundGeo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  moundGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
  moundGeo.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
  moundGeo.setIndex(idxArr);
  moundGeo.computeVertexNormals();

  // Radial smooth alpha mask so snow plaza melts seamlessly into the midnight horizon
  const alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = 256;
  alphaCanvas.height = 256;
  const aCtx = alphaCanvas.getContext('2d')!;
  const aGrad = aCtx.createRadialGradient(128, 128, 22, 128, 128, 128);
  aGrad.addColorStop(0.0, '#ffffff');
  aGrad.addColorStop(0.42, '#f2f2f2');
  aGrad.addColorStop(0.7, '#727272');
  aGrad.addColorStop(0.9, '#1c1c1c');
  aGrad.addColorStop(1.0, '#000000');
  aCtx.fillStyle = aGrad;
  aCtx.fillRect(0, 0, 256, 256);
  const snowAlphaTex = new THREE.CanvasTexture(alphaCanvas);

  const snowMaterial = new THREE.MeshStandardMaterial({
    map,
    alphaMap: snowAlphaTex,
    bumpMap,
    bumpScale: 0.065,
    roughnessMap,
    roughness: 0.84,
    metalness: 0.08,
    emissive: new THREE.Color('#192530'),
    emissiveIntensity: 0.56,
    vertexColors: true,
    transparent: true,
    opacity: 0.98,
    envMapIntensity: 0.72,
  });

  const moundMesh = new THREE.Mesh(moundGeo, snowMaterial);
  moundMesh.position.y = groundY;
  group.add(moundMesh);

  // Soft dark ambient occlusion shadow tucked neatly beneath the evergreen trunk & core canopy
  const treeShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const treeShadow = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4), treeShadowMat);
  treeShadow.rotation.x = -Math.PI / 2;
  treeShadow.position.y = groundY + 0.14;
  group.add(treeShadow);

  // Warm golden courtyard light pool cast by the illuminated tree onto surrounding powdery snow
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 512;
  glowCanvas.height = 512;
  const gCtx = glowCanvas.getContext('2d')!;
  const cx = 256;
  const grad = gCtx.createRadialGradient(cx, cx, 8, cx, cx, cx);
  grad.addColorStop(0.0, 'rgba(255, 224, 158, 0.46)');
  grad.addColorStop(0.32, 'rgba(235, 198, 138, 0.25)');
  grad.addColorStop(0.62, 'rgba(136, 168, 196, 0.1)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  gCtx.fillStyle = grad;
  gCtx.fillRect(0, 0, 512, 512);

  const glowTex = new THREE.CanvasTexture(glowCanvas);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  const glowMaterial = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: new THREE.Color(theme.floorGlowColor),
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowMesh = new THREE.Mesh(new THREE.PlaneGeometry(16.5, 16.5), glowMaterial);
  glowMesh.rotation.x = -Math.PI / 2;
  glowMesh.position.y = groundY + 0.17;
  group.add(glowMesh);

  // Refined Art Deco brushed champagne-gold base podium ring + subtle illuminated rim
  // (echos the iconic Kerry Centre architectural base arches without obstructing the gifts!)
  const archMetalMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#caa463'),
    metalness: 0.88,
    roughness: 0.24,
    envMapIntensity: 1.4,
  });
  const archLightMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color(theme.lightColors[0]).multiplyScalar(1.22),
    toneMapped: false,
    transparent: true,
    opacity: 0.92,
  });

  const baseRingGroup = new THREE.Group();
  baseRingGroup.position.y = groundY + 0.18;

  // Low stepped architectural plinth edge under the lowest pine boughs
  const plinthGeo = new THREE.CylinderGeometry(2.15, 2.32, 0.22, 48);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#131b1c'),
    roughness: 0.62,
    metalness: 0.35,
  });
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.y = 0.04;
  baseRingGroup.add(plinth);

  // Illuminated champagne LED ring tucked neatly at the rim
  const ledRingGeo = new THREE.TorusGeometry(2.22, 0.018, 10, 72);
  const ledRing = new THREE.Mesh(ledRingGeo, archLightMaterial);
  ledRing.rotation.x = Math.PI / 2;
  ledRing.position.y = 0.14;
  baseRingGroup.add(ledRing);

  const brassRingGeo = new THREE.TorusGeometry(2.3, 0.026, 10, 72);
  const brassRing = new THREE.Mesh(brassRingGeo, archMetalMaterial);
  brassRing.rotation.x = Math.PI / 2;
  brassRing.position.y = 0.02;
  baseRingGroup.add(brassRing);

  // 8 architectural triple-nested Art Deco illuminated arches inspired by the Kerry Centre
  // reference photos — crisp champagne-gold metalwork with warm inner LED coves framing the base
  const archCount = 8;
  const outerArchGeo = new THREE.TorusGeometry(0.56, 0.02, 8, 28, Math.PI);
  const midGlowArchGeo = new THREE.TorusGeometry(0.46, 0.013, 8, 24, Math.PI);
  const innerArchGeo = new THREE.TorusGeometry(0.36, 0.014, 8, 22, Math.PI);
  const outerPillarGeo = new THREE.CylinderGeometry(0.018, 0.021, 0.72, 8);
  const midGlowPillarGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.72, 6);
  const innerPillarGeo = new THREE.CylinderGeometry(0.012, 0.014, 0.72, 6);

  for (let i = 0; i < archCount; i++) {
    const angle = (i / archCount) * Math.PI * 2 + 0.2;
    const archUnit = new THREE.Group();
    const r = 2.38;
    archUnit.position.set(Math.cos(angle) * r, 0.04, Math.sin(angle) * r);
    archUnit.rotation.y = -angle + Math.PI / 2;

    const archTopY = 0.72;
    const outerArch = new THREE.Mesh(outerArchGeo, archMetalMaterial);
    outerArch.position.y = archTopY;
    const midGlowArch = new THREE.Mesh(midGlowArchGeo, archLightMaterial);
    midGlowArch.position.y = archTopY;
    const innerArch = new THREE.Mesh(innerArchGeo, archMetalMaterial);
    innerArch.position.y = archTopY;

    for (const side of [-1, 1]) {
      const pOut = new THREE.Mesh(outerPillarGeo, archMetalMaterial);
      pOut.position.set(side * 0.56, archTopY * 0.5, 0);
      const pGlow = new THREE.Mesh(midGlowPillarGeo, archLightMaterial);
      pGlow.position.set(side * 0.46, archTopY * 0.5, 0);
      const pIn = new THREE.Mesh(innerPillarGeo, archMetalMaterial);
      pIn.position.set(side * 0.36, archTopY * 0.5, 0);
      archUnit.add(pOut, pGlow, pIn);
    }

    archUnit.add(outerArch, midGlowArch, innerArch);
    baseRingGroup.add(archUnit);
  }

  group.add(baseRingGroup);

  const updateTheme = (next: ThemePalette) => {
    glowMaterial.color.set(next.floorGlowColor);
    archLightMaterial.color.set(next.lightColors[0]).multiplyScalar(1.22);
    if (next.id === 'aurora-frost') {
      archMetalMaterial.color.set('#b8cde0');
      snowMaterial.color.set('#e6f2fc');
      snowMaterial.emissive.set('#142c44');
    } else if (next.id === 'velvet-hearth') {
      archMetalMaterial.color.set('#d2a16a');
      snowMaterial.color.set('#f5ebe4');
      snowMaterial.emissive.set('#27181c');
    } else {
      archMetalMaterial.color.set('#cfa964');
      snowMaterial.color.set('#eef4fa');
      snowMaterial.emissive.set('#1b2732');
    }
  };
  updateTheme(theme);

  const updateMorph = (smoothMorph: number, audioEnergy: number) => {
    const vis = Math.max(0, 1 - smoothMorph * 1.45);
    group.visible = vis > 0.01;
    if (!group.visible) return;
    snowMaterial.opacity = 0.98 * vis;
    treeShadowMat.opacity = 0.44 * vis;
    glowMaterial.opacity = (0.54 + audioEnergy * 0.1) * vis;
    archLightMaterial.opacity = 0.92 * vis;
    baseRingGroup.scale.setScalar(Math.max(0.001, vis));
  };

  return {
    group,
    snowMaterial,
    glowMaterial,
    archMetalMaterial,
    archLightMaterial,
    textures: [map, snowAlphaTex, bumpMap, roughnessMap, contactShadowTex, glowTex],
    updateTheme,
    updateMorph,
  };
}

/**
 * Helper to compute the snow mound elevation at (x, z) so gifts sit flush on snow.
 */
function snowElevationAt(x: number, z: number): number {
  const rad = Math.hypot(x, z);
  const frac = Math.min(1, rad / 11.5);
  const ang = Math.atan2(z, x);
  const centerLift = Math.exp(-rad * rad * 0.085) * 0.24;
  const driftWave =
    (Math.sin(x * 0.85 + 0.5) * Math.cos(z * 0.78 - 0.3) * 0.055 +
      Math.sin(ang * 3.0 + rad * 0.7) * 0.028) *
    (1 - frac) *
    Math.min(1, rad * 0.7);
  return centerLift + driftWave;
}

export interface GiftClusterRig {
  group: THREE.Group;
  textures: THREE.Texture[];
  updateTheme: (themeId: ThemeId) => void;
  updateMorph: (smoothMorph: number, elapsedSec: number) => void;
}

interface GiftSpec {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  paletteSlot: number;
  ribbonSlot: number;
  shape?: 'box' | 'round';
  hasTag?: boolean;
  hasHolly?: boolean;
  stackedOn?: number; // index of parent box to stack neatly atop
  stackOffsetX?: number;
  stackOffsetZ?: number;
}

interface GiftThemeConfig {
  wraps: { pattern: GiftPatternKind; base: string; accent: string; foil: string }[];
  ribbons: string[];
  trimMetal: string;
  lanternFlame: string;
  scatteredBalls: string[];
}

const GIFT_THEMES: Record<ThemeId, GiftThemeConfig> = {
  'pine-gold': {
    wraps: [
      { pattern: 'pinstripe', base: '#6e1623', accent: '#4a0d16', foil: '#e6c278' },
      { pattern: 'tartan', base: '#153a28', accent: '#751925', foil: '#e8c474' },
      { pattern: 'goldfoil', base: '#c7a467', accent: '#9e7c44', foil: '#fff0c4' },
      { pattern: 'artdeco', base: '#182438', accent: '#0f1826', foil: '#e4be73' },
      { pattern: 'snowflakes', base: '#ebe2d3', accent: '#d8cbb7', foil: '#c79b4b' },
      { pattern: 'velvet-stars', base: '#501624', accent: '#360d18', foil: '#ecc87a' },
    ],
    ribbons: ['#e8c374', '#d6a956', '#8d1c2c', '#f0dec0'],
    trimMetal: '#dfb86b',
    lanternFlame: '#ffd996',
    scatteredBalls: ['#e8c272', '#9c1b2c', '#e6dfd4'],
  },
  'aurora-frost': {
    wraps: [
      { pattern: 'artdeco', base: '#183352', accent: '#102338', foil: '#d7ebfa' },
      { pattern: 'tartan', base: '#1d4559', accent: '#365e7a', foil: '#b2e8e2' },
      { pattern: 'snowflakes', base: '#dce8f5', accent: '#bfd4e8', foil: '#5d9ec4' },
      { pattern: 'pinstripe', base: '#1a2742', accent: '#111a2e', foil: '#cce2f8' },
      { pattern: 'goldfoil', base: '#8eb1cc', accent: '#6d93b0', foil: '#f0f7ff' },
      { pattern: 'velvet-stars', base: '#2c3d61', accent: '#1e2b47', foil: '#e8d9b8' },
    ],
    ribbons: ['#dcecf8', '#7cd6d0', '#e5d6b5', '#b9d4f0'],
    trimMetal: '#cce2f2',
    lanternFlame: '#dff2ff',
    scatteredBalls: ['#d4e8f8', '#72dad2', '#f0e2c4'],
  },
  'velvet-hearth': {
    wraps: [
      { pattern: 'pinstripe', base: '#781424', accent: '#4d0b16', foil: '#f0be74' },
      { pattern: 'velvet-stars', base: '#4a111d', accent: '#300912', foil: '#ebb368' },
      { pattern: 'goldfoil', base: '#c99354', accent: '#a17039', foil: '#ffebc7' },
      { pattern: 'tartan', base: '#1c3626', accent: '#7e1a28', foil: '#ebb66c' },
      { pattern: 'snowflakes', base: '#efe2d4', accent: '#dbC8b4', foil: '#c28446' },
      { pattern: 'artdeco', base: '#5e1e26', accent: '#3d1117', foil: '#f2c179' },
    ],
    ribbons: ['#f0b970', '#d89b52', '#f5e2c6', '#9e2132'],
    trimMetal: '#e6b16a',
    lanternFlame: '#ffca82',
    scatteredBalls: ['#ebb064', '#9e1c2e', '#f2dfc8'],
  },
};

/**
 * Builds 23 boutique luxury Christmas gift boxes (square lidded boxes + round hatboxes)
 * featuring hot-stamped metallic foil patterns (tartan, Art Deco lattice, snowflakes,
 * pinstripes, gold foil), gold lid trim, plush 8-loop French bows, holly sprigs,
 * miniature "For You" tags, 3 vintage glowing candle lanterns, scattered mirror baubles,
 * and a winding warm ground fairy-light strand.
 */
export function buildLuxuryGiftCluster(
  baseY: number,
  initialThemeId: ThemeId
): GiftClusterRig {
  const group = new THREE.Group();
  const groundY = baseY - 0.5;

  const paperBump = createGiftPaperBumpTexture();
  const ribbonBump = createRibbonSatinBumpTexture();
  const shadowTex = createContactShadowTexture();
  const tagTex = createGiftTagTexture();

  const textures: THREE.Texture[] = [paperBump, ribbonBump, shadowTex, tagTex];

  // 1. Six boutique patterned foil PBR wrapping materials
  const initialPalette = GIFT_THEMES[initialThemeId];
  const wrapSets: LuxuryGiftWrapTextures[] = initialPalette.wraps.map((w) => {
    const set = createLuxuryGiftWrapTextures(w.pattern, w.base, w.accent, w.foil);
    textures.push(set.map, set.roughnessMap, set.metalnessMap);
    return set;
  });

  const paperMaterials = wrapSets.map(
    (set) =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: set.map,
        roughnessMap: set.roughnessMap,
        metalnessMap: set.metalnessMap,
        bumpMap: paperBump,
        bumpScale: 0.01,
        roughness: 1.0,
        metalness: 1.0,
        envMapIntensity: 1.25,
      })
  );

  const ribbonMaterials = initialPalette.ribbons.map(
    (hex) =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(hex),
        bumpMap: ribbonBump,
        bumpScale: 0.008,
        roughness: 0.22,
        metalness: 0.82,
        envMapIntensity: 1.5,
      })
  );

  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialPalette.trimMetal),
    metalness: 0.92,
    roughness: 0.18,
    envMapIntensity: 1.75,
  });

  const tagMat = new THREE.MeshStandardMaterial({
    map: tagTex,
    roughness: 0.65,
    metalness: 0.14,
    side: THREE.DoubleSide,
  });

  const berryMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#a61428'),
    roughness: 0.18,
    metalness: 0.15,
    envMapIntensity: 1.4,
  });

  const hollyLeafMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#184a2f'),
    roughness: 0.56,
    metalness: 0.06,
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });

  // Curated 360° boutique arrangement mixing lidded boxes, slim jewelry boxes & round hatboxes
  const specs: GiftSpec[] = [
    // Front-right hero cluster
    { x: 2.55, z: 2.25, w: 1.04, h: 0.78, d: 0.9, rotY: 0.34, paletteSlot: 0, ribbonSlot: 0, hasTag: true, hasHolly: true },
    { x: 3.55, z: 1.62, w: 0.74, h: 0.58, d: 0.74, rotY: -0.42, paletteSlot: 2, ribbonSlot: 2, shape: 'round', hasHolly: true },
    { x: 1.72, z: 2.98, w: 0.84, h: 0.46, d: 0.68, rotY: 0.18, paletteSlot: 1, ribbonSlot: 0, hasTag: true },
    { x: 2.55, z: 2.25, w: 0.52, h: 0.42, d: 0.48, rotY: -0.25, paletteSlot: 4, ribbonSlot: 2, hasHolly: true, stackedOn: 0, stackOffsetX: -0.06, stackOffsetZ: 0.04 },
    { x: 3.12, z: 2.78, w: 0.54, h: 0.38, d: 0.52, rotY: 0.62, paletteSlot: 5, ribbonSlot: 0 },

    // Front-left hero cluster
    { x: -2.42, z: 2.42, w: 1.0, h: 0.74, d: 0.88, rotY: -0.38, paletteSlot: 1, ribbonSlot: 1, hasTag: true, hasHolly: true },
    { x: -1.42, z: 3.05, w: 0.72, h: 0.58, d: 0.72, rotY: 0.48, paletteSlot: 0, ribbonSlot: 3, shape: 'round', hasTag: true },
    { x: -3.38, z: 1.78, w: 0.78, h: 0.48, d: 0.72, rotY: 0.22, paletteSlot: 3, ribbonSlot: 0, hasHolly: true },
    { x: -2.42, z: 2.42, w: 0.5, h: 0.38, d: 0.48, rotY: 0.42, paletteSlot: 2, ribbonSlot: 2, hasHolly: true, stackedOn: 5, stackOffsetX: 0.08, stackOffsetZ: -0.05 },
    { x: -2.95, z: 2.86, w: 0.52, h: 0.36, d: 0.48, rotY: -0.68, paletteSlot: 4, ribbonSlot: 2 },

    // Center-front hero centerpiece gifts framing the snowy apron
    { x: 0.32, z: 3.24, w: 0.94, h: 0.48, d: 0.72, rotY: -0.14, paletteSlot: 4, ribbonSlot: 2, hasTag: true, hasHolly: true },
    { x: -0.54, z: 3.58, w: 0.56, h: 0.4, d: 0.56, rotY: 0.52, paletteSlot: 5, ribbonSlot: 0, shape: 'round' },
    { x: 1.14, z: 3.62, w: 0.5, h: 0.34, d: 0.46, rotY: -0.45, paletteSlot: 2, ribbonSlot: 2, hasTag: true },

    // Right flank
    { x: 3.48, z: -0.18, w: 0.94, h: 0.68, d: 0.84, rotY: 0.66, paletteSlot: 3, ribbonSlot: 0, hasHolly: true },
    { x: 2.95, z: -1.48, w: 0.74, h: 0.56, d: 0.7, rotY: -0.28, paletteSlot: 0, ribbonSlot: 1 },
    { x: 4.18, z: 0.68, w: 0.56, h: 0.42, d: 0.52, rotY: 0.88, paletteSlot: 1, ribbonSlot: 1 },

    // Left flank
    { x: -3.55, z: -0.16, w: 0.92, h: 0.66, d: 0.8, rotY: -0.58, paletteSlot: 5, ribbonSlot: 0, hasTag: true },
    { x: -2.95, z: -1.52, w: 0.72, h: 0.52, d: 0.72, rotY: 0.35, paletteSlot: 4, ribbonSlot: 2, shape: 'round' },
    { x: -4.12, z: 0.74, w: 0.54, h: 0.4, d: 0.52, rotY: -0.82, paletteSlot: 0, ribbonSlot: 0 },

    // Back-side gifts (full 360° orbit completeness)
    { x: 1.72, z: -2.74, w: 0.96, h: 0.74, d: 0.84, rotY: 0.28, paletteSlot: 1, ribbonSlot: 0, hasHolly: true },
    { x: 1.72, z: -2.74, w: 0.48, h: 0.36, d: 0.46, rotY: -0.35, paletteSlot: 0, ribbonSlot: 3, stackedOn: 19, stackOffsetX: -0.04, stackOffsetZ: 0.05 },
    { x: 0.14, z: -3.12, w: 0.82, h: 0.54, d: 0.72, rotY: -0.18, paletteSlot: 2, ribbonSlot: 2, hasTag: true },
    { x: -1.62, z: -2.68, w: 0.94, h: 0.68, d: 0.82, rotY: 0.44, paletteSlot: 0, ribbonSlot: 0, hasHolly: true },
  ];

  // Shared plush French bow & embellishment geometries
  const outerLoopGeo = new THREE.TorusGeometry(0.115, 0.026, 8, 22);
  outerLoopGeo.scale(1.38, 0.76, 0.56);
  const innerLoopGeo = new THREE.TorusGeometry(0.082, 0.021, 8, 18);
  innerLoopGeo.scale(1.22, 0.85, 0.54);
  const bowKnotGeo = new THREE.SphereGeometry(0.046, 12, 10);
  const bowTailGeo = new THREE.BoxGeometry(0.052, 0.011, 0.22);
  const berryGeo = new THREE.SphereGeometry(0.024, 8, 8);
  const leafGeo = new THREE.ConeGeometry(0.028, 0.11, 4);
  leafGeo.rotateX(Math.PI / 2);
  const tagGeo = new THREE.PlaneGeometry(0.14, 0.21);

  const boxNodes: { node: THREE.Group; baseY: number; delay: number }[] = [];
  const resolvedTopY: number[] = new Array(specs.length).fill(0);

  specs.forEach((spec, idx) => {
    const gift = new THREE.Group();
    const paperMat = paperMaterials[spec.paletteSlot % paperMaterials.length];
    const ribbonMat = ribbonMaterials[spec.ribbonSlot % ribbonMaterials.length];

    const lidH = Math.min(0.13, spec.h * 0.24);
    const bodyH = spec.h - lidH * 0.58;
    const lidOverhang = 0.036;
    const isRound = spec.shape === 'round';

    if (isRound) {
      // Boutique Cylindrical Hatbox with gold trim band along lid lip
      const rad = spec.w * 0.5;
      const lidRad = rad + lidOverhang * 0.55;

      const bodyMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(rad, rad, bodyH, 28),
        paperMat
      );
      bodyMesh.position.y = bodyH * 0.5;
      gift.add(bodyMesh);

      const lidMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(lidRad, lidRad, lidH, 28),
        paperMat
      );
      lidMesh.position.y = spec.h - lidH * 0.5;
      gift.add(lidMesh);

      // Gleaming metallic gold piping around lid seam & base collar
      const lidTrim = new THREE.Mesh(
        new THREE.TorusGeometry(lidRad + 0.004, 0.009, 8, 32),
        goldTrimMat
      );
      lidTrim.rotation.x = Math.PI / 2;
      lidTrim.position.y = spec.h - lidH + 0.004;
      gift.add(lidTrim);

      // Wide satin ribbon belt hugging the hatbox + crossed top straps
      const belt = new THREE.Mesh(
        new THREE.CylinderGeometry(rad + 0.007, rad + 0.007, Math.max(0.068, spec.h * 0.18), 28, 1, true),
        ribbonMat
      );
      belt.position.y = spec.h * 0.44;
      gift.add(belt);

      const rWidth = Math.max(0.06, rad * 0.28);
      const topStrapA = new THREE.Mesh(
        new THREE.BoxGeometry(lidRad * 2 + 0.014, lidH + 0.012, rWidth),
        ribbonMat
      );
      topStrapA.position.y = spec.h - lidH * 0.5 + 0.004;
      const topStrapB = new THREE.Mesh(
        new THREE.BoxGeometry(rWidth, lidH + 0.012, lidRad * 2 + 0.014),
        ribbonMat
      );
      topStrapB.position.y = spec.h - lidH * 0.5 + 0.005;
      gift.add(topStrapA, topStrapB);
    } else {
      // Classic Square / Rectangular Boutique Lidded Box + Gold Trim Seam
      const bodyMesh = new THREE.Mesh(
        new THREE.BoxGeometry(spec.w, bodyH, spec.d),
        paperMat
      );
      bodyMesh.position.y = bodyH * 0.5;
      gift.add(bodyMesh);

      const lidW = spec.w + lidOverhang;
      const lidD = spec.d + lidOverhang;
      const lidMesh = new THREE.Mesh(
        new THREE.BoxGeometry(lidW, lidH, lidD),
        paperMat
      );
      lidMesh.position.y = spec.h - lidH * 0.5;
      gift.add(lidMesh);

      // Thin luxury metallic gold trim right along the underside lip of the lid
      const trimH = 0.012;
      const trimMesh = new THREE.Mesh(
        new THREE.BoxGeometry(lidW + 0.006, trimH, lidD + 0.006),
        goldTrimMat
      );
      trimMesh.position.y = spec.h - lidH + trimH * 0.5;
      gift.add(trimMesh);

      // Physical metallic satin cross-ribbons wrapping snugly around body & lid
      const rWidth = Math.max(0.066, Math.min(spec.w, spec.d) * 0.16);
      const rThick = 0.014;

      const ribX = new THREE.Mesh(
        new THREE.BoxGeometry(lidW + rThick, spec.h + rThick, rWidth),
        ribbonMat
      );
      ribX.position.y = spec.h * 0.5 + 0.002;

      const ribZ = new THREE.Mesh(
        new THREE.BoxGeometry(rWidth, spec.h + rThick, lidD + rThick),
        ribbonMat
      );
      ribZ.position.y = spec.h * 0.5 + 0.003;
      gift.add(ribX, ribZ);
    }

    // 4. Plush 8-Loop Double-Tiered French Satin Bow + Jewel Center + Trailing Tails
    const bowGroup = new THREE.Group();
    const bowScale = Math.max(0.75, Math.min(1.32, Math.min(spec.w, spec.d) * 1.52));
    bowGroup.position.y = spec.h + 0.018;
    bowGroup.scale.setScalar(bowScale);

    const knot = new THREE.Mesh(bowKnotGeo, goldTrimMat);
    knot.position.y = 0.032;
    bowGroup.add(knot);

    // Lower wide tier (4 plush loops)
    for (let l = 0; l < 4; l++) {
      const loopAngle = (l / 4) * Math.PI * 2 + Math.PI * 0.25;
      const loopHolder = new THREE.Group();
      loopHolder.rotation.y = loopAngle;

      const loop = new THREE.Mesh(outerLoopGeo, ribbonMat);
      loop.position.set(0.105, 0.056, 0);
      loop.rotation.z = 0.36;
      loop.rotation.x = 0.2;
      loopHolder.add(loop);
      bowGroup.add(loopHolder);
    }

    // Upper perky tier (4 smaller offset loops for boutique fullness)
    for (let l = 0; l < 4; l++) {
      const loopAngle = (l / 4) * Math.PI * 2;
      const loopHolder = new THREE.Group();
      loopHolder.rotation.y = loopAngle;

      const loop = new THREE.Mesh(innerLoopGeo, ribbonMat);
      loop.position.set(0.068, 0.088, 0);
      loop.rotation.z = 0.68;
      loop.rotation.x = -0.15;
      loopHolder.add(loop);
      bowGroup.add(loopHolder);
    }

    // Graceful sweeping ribbon tails
    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(bowTailGeo, ribbonMat);
      tail.position.set(side * 0.082, 0.012, 0.115);
      tail.rotation.y = side * 0.44;
      tail.rotation.x = 0.1;
      bowGroup.add(tail);
    }

    // Optional crimson holly berries & evergreen sprig tucked beside bow center
    if (spec.hasHolly) {
      const hollyGroup = new THREE.Group();
      hollyGroup.position.set(0.055, 0.052, 0.055);
      for (const [bx, by, bz] of [
        [0, 0.012, 0],
        [0.028, 0.004, 0.018],
        [-0.018, 0.002, 0.026],
      ]) {
        const berry = new THREE.Mesh(berryGeo, berryMat);
        berry.position.set(bx, by, bz);
        hollyGroup.add(berry);
      }
      for (const ang of [-0.55, 0.45, 1.35]) {
        const leaf = new THREE.Mesh(leafGeo, hollyLeafMat);
        leaf.position.set(Math.cos(ang) * 0.05, 0.0, Math.sin(ang) * 0.05);
        leaf.rotation.y = -ang + Math.PI * 0.5;
        hollyGroup.add(leaf);
      }
      bowGroup.add(hollyGroup);
    }

    gift.add(bowGroup);

    // 5. Boutique Cream & Gold-Foil "For You" Hanging Gift Tag on hero boxes
    if (spec.hasTag) {
      const tag = new THREE.Mesh(tagGeo, tagMat);
      tag.position.set(spec.w * 0.24, spec.h - lidH * 0.32, (isRound ? spec.w * 0.5 : spec.d * 0.5) + 0.032);
      tag.rotation.set(-0.22, 0.18, -0.26);
      gift.add(tag);
    }

    // Exact grounded elevation
    let posX = spec.x;
    let posZ = spec.z;
    let posY = groundY + snowElevationAt(posX, posZ) - 0.015;

    if (spec.stackedOn !== undefined) {
      const parent = specs[spec.stackedOn];
      posX = parent.x + (spec.stackOffsetX ?? 0);
      posZ = parent.z + (spec.stackOffsetZ ?? 0);
      posY = resolvedTopY[spec.stackedOn] - 0.005;
    } else {
      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(spec.w * 1.6, spec.d * 1.6),
        shadowMat
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.022;
      gift.add(shadow);
    }

    resolvedTopY[idx] = posY + spec.h;
    gift.position.set(posX, posY, posZ);
    gift.rotation.y = spec.rotY;

    group.add(gift);
    boxNodes.push({
      node: gift,
      baseY: posY,
      delay: (idx % 7) * 0.04,
    });
  });

  // 6. Scattered High-Mirror Glass Ornaments resting organically on snow between gifts
  // (Genuine Poly Haven CC0 antique brass lanterns & baroque candleholders are loaded by christmasElements.ts)
  const ballGeo = new THREE.SphereGeometry(1, 18, 14);
  const ballMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.94,
    roughness: 0.08,
    envMapIntensity: 2.1,
  });
  const scatteredPositions = [
    { x: 0.96, z: 3.12, r: 0.095, c: 0 },
    { x: -0.94, z: 3.36, r: 0.085, c: 1 },
    { x: 2.52, z: 3.18, r: 0.105, c: 0 },
    { x: -2.32, z: 3.22, r: 0.09, c: 2 },
    { x: 3.88, z: 1.24, r: 0.088, c: 1 },
    { x: -3.76, z: 1.38, r: 0.095, c: 0 },
    { x: 0.02, z: 3.74, r: 0.078, c: 1 },
    { x: 1.54, z: 3.45, r: 0.072, c: 2 },
    { x: -3.42, z: 2.48, r: 0.082, c: 0 },
    { x: 3.54, z: 2.18, r: 0.076, c: 1 },
  ];
  const scatteredBallsMesh = new THREE.InstancedMesh(ballGeo, ballMat, scatteredPositions.length);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  const updateScatteredBallColors = (palette: GiftThemeConfig) => {
    scatteredPositions.forEach((sp, i) => {
      cTmp.set(palette.scatteredBalls[sp.c % palette.scatteredBalls.length]);
      scatteredBallsMesh.setColorAt(i, cTmp);
    });
    if (scatteredBallsMesh.instanceColor) scatteredBallsMesh.instanceColor.needsUpdate = true;
  };
  updateScatteredBallColors(initialPalette);

  scatteredPositions.forEach((sp, i) => {
    const sy = groundY + snowElevationAt(sp.x, sp.z) + sp.r * 0.82;
    dummy.position.set(sp.x, sy, sp.z);
    dummy.scale.setScalar(sp.r);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    scatteredBallsMesh.setMatrixAt(i, dummy.matrix);
  });
  scatteredBallsMesh.instanceMatrix.needsUpdate = true;
  group.add(scatteredBallsMesh);

  // 8. Winding Warm Ground Fairy-Light Strand weaving softly around the gift perimeter
  const groundBulbCount = 110;
  const groundBulbGeo = new THREE.SphereGeometry(0.021, 7, 6);
  const groundBulbMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(initialPalette.lanternFlame).multiplyScalar(1.45),
    toneMapped: false,
  });
  const groundBulbMesh = new THREE.InstancedMesh(groundBulbGeo, groundBulbMat, groundBulbCount);
  const groundBulbData: { pos: THREE.Vector3; phase: number }[] = [];

  for (let i = 0; i < groundBulbCount; i++) {
    const t = i / groundBulbCount;
    const angle = t * Math.PI * 2;
    const waveR = 3.55 + Math.sin(angle * 5.0 + 0.6) * 0.42 + Math.cos(angle * 3.0) * 0.22;
    const gx = Math.cos(angle) * waveR;
    const gz = Math.sin(angle) * waveR;
    const gy = groundY + snowElevationAt(gx, gz) + 0.04 + Math.abs(Math.sin(angle * 11.0)) * 0.04;
    groundBulbData.push({ pos: new THREE.Vector3(gx, gy, gz), phase: i * 0.73 });
  }
  group.add(groundBulbMesh);

  const updateTheme = (themeId: ThemeId) => {
    const pal = GIFT_THEMES[themeId];
    pal.wraps.forEach((w, i) => {
      wrapSets[i]?.redraw(w.base, w.accent, w.foil);
    });
    ribbonMaterials.forEach((mat, i) => {
      mat.color.set(pal.ribbons[i % pal.ribbons.length]);
    });
    goldTrimMat.color.set(pal.trimMetal);
    groundBulbMat.color.set(pal.lanternFlame).multiplyScalar(1.45);
    updateScatteredBallColors(pal);
  };

  const updateMorph = (smoothMorph: number, elapsedSec: number) => {
    const vis = Math.max(0, 1 - smoothMorph * 1.55);
    group.visible = vis > 0.01;
    if (!group.visible) return;

    for (const item of boxNodes) {
      const localScale = Math.max(0.001, Math.min(1, vis * 1.08 - item.delay * smoothMorph));
      item.node.scale.setScalar(localScale);
      item.node.position.y = item.baseY - smoothMorph * 0.45;
    }

    scatteredBallsMesh.scale.setScalar(Math.max(0.001, vis));

    for (let i = 0; i < groundBulbData.length; i++) {
      const gb = groundBulbData[i];
      const twinkle = 0.62 + 0.48 * Math.pow(0.5 + 0.5 * Math.sin(elapsedSec * 2.2 + gb.phase), 2.0);
      dummy.position.set(gb.pos.x, gb.pos.y - smoothMorph * 0.4, gb.pos.z);
      dummy.scale.setScalar(twinkle * vis);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      groundBulbMesh.setMatrixAt(i, dummy.matrix);
    }
    groundBulbMesh.instanceMatrix.needsUpdate = true;

    shadowMat.opacity = 0.58 * vis;
  };

  return {
    group,
    textures,
    updateTheme,
    updateMorph,
  };
}

export interface StarburstRig {
  group: THREE.Group;
  updateTheme: (theme: ThemePalette) => void;
  updateMorph: (smoothMorph: number, elapsedSec: number, audioMid: number, audioBeat: number) => void;
}

/**
 * 20 signature radiating 12-ray metallic starburst snowflake ornaments perched across
 * the fir canopy — directly inspired by the luxury landmark tree in the reference photos.
 */
export function buildStarburstOrnaments(
  treeBaseY: number,
  treeHeight: number,
  treeRadiusAt: (h: number) => number,
  theme: ThemePalette
): StarburstRig {
  const group = new THREE.Group();
  const rand = seededRandom(202688);

  const metalMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f0cf88'),
    emissive: new THREE.Color('#b8893a'),
    emissiveIntensity: 0.35,
    metalness: 0.92,
    roughness: 0.16,
    envMapIntensity: 1.7,
  });

  const coreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(theme.starColor).multiplyScalar(1.38),
    toneMapped: false,
  });

  // Reusable slim tapered ray + center jewel geometries
  const mainRayGeo = new THREE.ConeGeometry(0.018, 0.38, 4);
  mainRayGeo.translate(0, 0.19, 0);
  const subRayGeo = new THREE.ConeGeometry(0.013, 0.25, 4);
  subRayGeo.translate(0, 0.125, 0);
  const coreGeo = new THREE.OctahedronGeometry(0.055, 1);

  const starburstNodes: {
    node: THREE.Group;
    baseScale: number;
    phase: number;
  }[] = [];

  const count = 20;
  for (let i = 0; i < count; i++) {
    const frac = i / (count - 1);
    const h = 0.11 + frac * 0.79;
    const y = treeBaseY + 0.48 + h * (treeHeight - 0.56);
    const r = treeRadiusAt(h) + 0.14;
    const theta = i * 2.399963 + 0.95;

    const unit = new THREE.Group();

    const core = new THREE.Mesh(coreGeo, coreMat);
    unit.add(core);

    // 6 long primary rays + 6 alternating medium rays in a crisp sunburst star disc
    const totalRays = 12;
    for (let k = 0; k < totalRays; k++) {
      const rayAngle = (k / totalRays) * Math.PI * 2;
      const isPrimary = k % 2 === 0;
      const ray = new THREE.Mesh(isPrimary ? mainRayGeo : subRayGeo, metalMat);
      ray.rotation.z = rayAngle;
      // Slight 3D cup tilt so rays catch specular light from multiple angles
      ray.rotation.x = isPrimary ? 0.12 : -0.14;
      unit.add(ray);
    }

    unit.position.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
    // Orient starburst outward along the conical surface normal of the tree
    unit.lookAt(Math.cos(theta) * (r + 4.5), y + 0.85, Math.sin(theta) * (r + 4.5));

    const baseScale = (0.78 + (1 - h * 0.42) * 0.55) * (0.88 + rand() * 0.24);
    unit.scale.setScalar(baseScale);

    group.add(unit);
    starburstNodes.push({
      node: unit,
      baseScale,
      phase: rand() * Math.PI * 2,
    });
  }

  const updateTheme = (next: ThemePalette) => {
    coreMat.color.set(next.starColor).multiplyScalar(1.38);
    if (next.id === 'aurora-frost') {
      metalMat.color.set('#d8ecfa');
      metalMat.emissive.set('#4c8fb8');
    } else if (next.id === 'velvet-hearth') {
      metalMat.color.set('#f2c588');
      metalMat.emissive.set('#b86832');
    } else {
      metalMat.color.set('#f0cf88');
      metalMat.emissive.set('#b8893a');
    }
  };

  const updateMorph = (
    smoothMorph: number,
    elapsedSec: number,
    audioMid: number,
    audioBeat: number
  ) => {
    const vis = Math.max(0, 1 - smoothMorph * 1.45);
    group.visible = vis > 0.01;
    if (!group.visible) return;

    metalMat.emissiveIntensity = 0.34 + audioMid * 0.28 + audioBeat * 0.24;
    for (const item of starburstNodes) {
      const shimmer = 1 + Math.sin(elapsedSec * 2.1 + item.phase) * 0.045 + audioBeat * 0.07;
      item.node.scale.setScalar(item.baseScale * shimmer * vis);
      item.node.rotation.z = Math.sin(elapsedSec * 0.45 + item.phase) * 0.08;
    }
  };

  return { group, updateTheme, updateMorph };
}

export interface LuxuryCrownStarRig {
  starGroup: THREE.Group;
  finialGroup: THREE.Group;
  starCoreMaterial: THREE.MeshBasicMaterial;
  starFacetMaterial: THREE.MeshStandardMaterial;
  updateTheme: (theme: ThemePalette) => void;
}

/**
 * Faceted 8-point sculpted champagne-gold starburst tree topper + Art Deco arched finial
 * collar (recreating the sharp architectural star crown in the reference photos).
 */
export function buildLuxuryCrownStar(
  apexY: number,
  theme: ThemePalette
): LuxuryCrownStarRig {
  const starGroup = new THREE.Group();
  starGroup.position.set(0, apexY, 0);

  const starCoreMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color(theme.starColor).multiplyScalar(1.48),
    toneMapped: false,
  });

  const starFacetMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f6dca0'),
    emissive: new THREE.Color(theme.starColor),
    emissiveIntensity: 0.65,
    metalness: 0.9,
    roughness: 0.14,
    envMapIntensity: 1.9,
  });

  // Sharp elongated 4-sided diamond prism spikes for crisp architectural 8-point star
  const mainSpikeGeo = new THREE.OctahedronGeometry(0.115, 0);
  mainSpikeGeo.scale(0.5, 4.3, 0.42);

  const diagSpikeGeo = new THREE.OctahedronGeometry(0.105, 0);
  diagSpikeGeo.scale(0.46, 2.55, 0.38);

  const mainV = new THREE.Mesh(mainSpikeGeo, starFacetMaterial);
  const mainH = new THREE.Mesh(mainSpikeGeo, starFacetMaterial);
  mainH.rotation.z = Math.PI / 2;

  const diagA = new THREE.Mesh(diagSpikeGeo, starFacetMaterial);
  diagA.rotation.z = Math.PI / 4;

  const diagB = new THREE.Mesh(diagSpikeGeo, starFacetMaterial);
  diagB.rotation.z = -Math.PI / 4;

  const depthSpike = new THREE.Mesh(diagSpikeGeo, starFacetMaterial);
  depthSpike.scale.setScalar(0.55);
  depthSpike.rotation.x = Math.PI / 2;

  // Inner luminous core jewel (sharp architectural silhouette, no blurry outer hoop)
  const centerCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 1), starCoreMaterial);

  starGroup.add(mainV, mainH, diagA, diagB, depthSpike, centerCore);

  // Art Deco golden finial pedestal connecting star cleanly to the tree peak (like Kerry Centre!)
  const finialGroup = new THREE.Group();
  finialGroup.position.set(0, apexY - 0.52, 0);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.036, 0.56, 12),
    starFacetMaterial
  );
  stem.position.y = 0.06;
  finialGroup.add(stem);

  const upperRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.014, 8, 28),
    starFacetMaterial
  );
  upperRing.rotation.x = Math.PI / 2;
  upperRing.position.y = 0.14;
  finialGroup.add(upperRing);

  const lowerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.25, 0.016, 8, 32),
    starFacetMaterial
  );
  lowerRing.rotation.x = Math.PI / 2;
  lowerRing.position.y = -0.14;
  finialGroup.add(lowerRing);

  // 4 slender vertical Art Deco ribs framing the topper collar
  const ribGeo = new THREE.TorusGeometry(0.22, 0.011, 6, 18, Math.PI);
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(ribGeo, starFacetMaterial);
    rib.rotation.y = (i / 4) * Math.PI * 2;
    rib.position.y = -0.14;
    finialGroup.add(rib);
  }

  const updateTheme = (next: ThemePalette) => {
    starCoreMaterial.color.set(next.starColor).multiplyScalar(1.48);
    starFacetMaterial.emissive.set(next.starColor);
    starFacetMaterial.color.set(
      next.id === 'aurora-frost' ? '#dff0ff' : next.id === 'velvet-hearth' ? '#f8d2a0' : '#f6dca0'
    );
  };

  return {
    starGroup,
    finialGroup,
    starCoreMaterial,
    starFacetMaterial,
    updateTheme,
  };
}
