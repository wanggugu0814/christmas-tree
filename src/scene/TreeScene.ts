import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BloomEffect,
  EffectComposer,
  EffectPass,
  RenderPass,
  ToneMappingEffect,
  ToneMappingMode,
} from 'postprocessing';
import type { AudioEngine } from '../audio/AudioEngine';
import type { GestureSample } from '../gesture/GestureEngine';
import { THEMES } from '../data/themes';
import type { PhotoViewItem, ThemeId, ThemePalette, TreeMode } from '../types';
import {
  createPolaroidBackTexture,
  createPolaroidTexture,
  createSoftGlowTexture,
} from './polaroidTexture';
import {
  createDarkCoreBumpTexture,
  createNebulaCloudTexture,
  createPineBranchTextures,
} from './proceduralTextures';
import {
  buildLuxuryCrownStar,
  buildLuxuryGiftCluster,
  buildSnowGroundMound,
  buildStarburstOrnaments,
  type GiftClusterRig,
  type LuxuryCrownStarRig,
  type SnowGroundRig,
  type StarburstRig,
} from './treeDecorations';
import {
  buildCuratedLuxuryAssets,
  type CuratedAssetsRig,
} from './christmasElements';
import { buildTreeRingLightsRig, type RingLightsRig } from './ringLights';
import {
  CONSTELLATION_FRAGMENT_SHADER,
  CONSTELLATION_VERTEX_SHADER,
  DEEP_STAR_FRAGMENT_SHADER,
  DEEP_STAR_VERTEX_SHADER,
  FOLIAGE_FRAGMENT_SHADER,
  FOLIAGE_VERTEX_SHADER,
  GALACTIC_CORE_FRAGMENT_SHADER,
  GALACTIC_CORE_VERTEX_SHADER,
  GARLAND_FRAGMENT_SHADER,
  GARLAND_VERTEX_SHADER,
  METEOR_FRAGMENT_SHADER,
  METEOR_VERTEX_SHADER,
  NEBULA_FRAGMENT_SHADER,
  NEBULA_VERTEX_SHADER,
  RIBBON_FRAGMENT_SHADER,
  RIBBON_VERTEX_SHADER,
  SKY_FRAGMENT_SHADER,
  SKY_VERTEX_SHADER,
  SNOW_FRAGMENT_SHADER,
  SNOW_VERTEX_SHADER,
  SPARKLE_FRAGMENT_SHADER,
  SPARKLE_VERTEX_SHADER,
  STARFLARE_FRAGMENT_SHADER,
  STARFLARE_VERTEX_SHADER,
} from './shaders';

interface OrnamentData {
  treePos: THREE.Vector3;
  galaxyPos: THREE.Vector3;
  scale: number;
  phase: number;
  colorIndex: number;
}

interface LightBulbData {
  treePos: THREE.Vector3;
  galaxyPos: THREE.Vector3;
  phase: number;
  speed: number;
  colorIndex: number;
  normY: number;
}

interface MeteorState {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  start: THREE.Vector3;
  dir: THREE.Vector3;
  length: number;
  width: number;
  speed: number;
  maxTravel: number;
  progress: number;
  cooldown: number;
}

interface PolaroidNode {
  id: string;
  group: THREE.Group;
  frontMesh: THREE.Mesh;
  frontMaterial: THREE.MeshBasicMaterial;
  frontTexture: THREE.Texture;
  haloMaterial: THREE.MeshBasicMaterial;
  treePos: THREE.Vector3;
  treeRot: THREE.Euler;
  galaxyPos: THREE.Vector3;
  leoStarIndex: number;
  phase: number;
  hoverAmount: number;
  signature: string;
}

export interface TreeSceneCallbacks {
  onPhotoSelect: (photoId: string) => void;
  onPhotoHoverChange?: (photoId: string | null) => void;
}

const TREE_BASE_Y = -3.55;
const TREE_HEIGHT = 7.75;
const MAX_ACTIVE_POLAROIDS = 24;

// Shared 24°-tilted 3D Cosmic Milky Way plane
const GALAXY_TILT = new THREE.Euler(0.42, 0.0, -0.18, 'XYZ');
const GALAXY_TILT_MATRIX = new THREE.Matrix3().setFromMatrix4(
  new THREE.Matrix4().makeRotationFromEuler(GALAXY_TILT)
);
const GALAXY_CENTER = new THREE.Vector3(0, 0.45, 0);

/**
 * Authentic 9-star Leo (狮子座) astronomical asterism in 3D space straddling the Milky Way:
 * - Left: iconic Sickle (狮头大镰刀) ε-μ-ζ-γ-η-α (Regulus at heart)
 * - Right: lion torso & tail triangle γ-δ-θ-α + δ-β-θ (Denebola at tail tip)
 */
interface LeoStarSpec {
  id: string;
  pos: THREE.Vector3;
  color: string;
  magnitude: number; // visual star prominence
}

const LEO_STARS: LeoStarSpec[] = [
  { id: 'epsilon', pos: new THREE.Vector3(-6.25, 1.55, 1.35), color: '#ffe0a8', magnitude: 1.05 }, // 0: 轩辕九 (狮首尖)
  { id: 'mu',      pos: new THREE.Vector3(-5.15, 3.05, 0.72), color: '#ffd8a0', magnitude: 0.96 }, // 1: 轩辕十 (狮额顶)
  { id: 'zeta',    pos: new THREE.Vector3(-3.55, 2.52, 0.35), color: '#f4f8ff', magnitude: 1.02 }, // 2: 轩辕十一 (狮颈拱)
  { id: 'gamma',   pos: new THREE.Vector3(-2.68, 1.18, 0.92), color: '#ffd996', magnitude: 1.24 }, // 3: 轩辕十二 Algieba (金黄双星)
  { id: 'eta',     pos: new THREE.Vector3(-3.45, -0.35, 1.24), color: '#e8f2ff', magnitude: 0.98 }, // 4: 轩辕十三 (镰刀柄)
  { id: 'alpha',   pos: new THREE.Vector3(-2.78, -1.88, 1.52), color: '#b8dcff', magnitude: 1.48 }, // 5: 轩辕十四 Regulus (一等蓝白狮心!)
  { id: 'delta',   pos: new THREE.Vector3(2.42, 1.48, -0.42), color: '#eef5ff', magnitude: 1.16 }, // 6: 西上相 Zosma (狮背)
  { id: 'theta',   pos: new THREE.Vector3(2.12, -0.82, 0.18), color: '#e6f0ff', magnitude: 1.06 }, // 7: 西次相 Chertan (狮腹)
  { id: 'beta',    pos: new THREE.Vector3(6.18, 0.58, -0.92), color: '#d8ecff', magnitude: 1.32 }, // 8: 五帝座一 Denebola (狮尾二等星!)
];

// Canonical 10 IAU Leo constellation line segments
const LEO_EDGES: [number, number][] = [
  [0, 1], // ε - μ (镰刀尖到顶)
  [1, 2], // μ - ζ
  [2, 3], // ζ - γ
  [3, 4], // γ - η
  [4, 5], // η - α (落至轩辕十四狮心)
  [3, 6], // γ - δ (狮背脊线)
  [5, 7], // α - θ (狮腹底线)
  [6, 7], // δ - θ (狮身竖连)
  [6, 8], // δ - β (狮尾上沿)
  [7, 8], // θ - β (狮尾下沿)
];

// Order in which Polaroid memories occupy Leo's most iconic stars (leaving μ as a gleaming crown star when 8 photos are present)
const LEO_PHOTO_STAR_ORDER = [5, 8, 3, 6, 0, 2, 7, 4, 1];

function applyGalaxyTilt(v: THREE.Vector3): THREE.Vector3 {
  return v.applyEuler(GALAXY_TILT).add(GALAXY_CENTER);
}

function seededRandom(seedStart: number): () => number {
  let s = seedStart >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Tiered sculptural fir silhouette radius at normalized height h in [0, 1]
 */
function treeRadiusAt(h: number): number {
  const clamped = Math.max(0, Math.min(1, h));
  const baseCone = 3.28 * Math.pow(1 - clamped, 0.9);
  const tiers = 8;
  const tierPos = (clamped * tiers) % 1;
  const tierFlare = 0.76 + 0.34 * Math.pow(1 - tierPos, 0.85);
  return Math.max(0.08, baseCone * tierFlare);
}

export class TreeScene {
  private container: HTMLElement;
  private audio: AudioEngine;
  private callbacks: TreeSceneCallbacks;

  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomEffect: BloomEffect;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private envRenderTarget: THREE.WebGLRenderTarget;

  private skyMaterial!: THREE.ShaderMaterial;
  private deepStarMaterial!: THREE.ShaderMaterial;
  private foliageMaterial!: THREE.ShaderMaterial;
  private foliageGeometry!: THREE.BufferGeometry;
  private foliageColorIndex: Uint8Array = new Uint8Array(0);
  private foliageGalaxyRad: Float32Array = new Float32Array(0);

  private nebulaMaterial!: THREE.ShaderMaterial;
  private nebulaGeometry!: THREE.BufferGeometry;
  private nebulaRadNorm: Float32Array = new Float32Array(0);
  private nebulaIsHII: Uint8Array = new Uint8Array(0);
  private dustLaneMaterial!: THREE.ShaderMaterial;
  private galacticCoreGroup!: THREE.Group;
  private galacticCoreMaterials: THREE.ShaderMaterial[] = [];
  private constellationLine!: THREE.Mesh;
  private constellationMaterial!: THREE.ShaderMaterial;
  private leoEdgeHighlights: Float32Array = new Float32Array(LEO_EDGES.length);
  private leoScaledStarPositions: THREE.Vector3[] = LEO_STARS.map((s) => s.pos.clone());
  private leoStarGroup!: THREE.Group;
  private leoStarNodes: { sprite: THREE.Sprite; material: THREE.SpriteMaterial; baseScale: number; phase: number }[] = [];
  private leoLayoutScale = 1.0;
  private galaxyCardScale = 1.0;
  private galaxyWaveProgress = -1;
  private lastGalaxyWaveTime = -10;
  private lastMeteorBeatBoost = -10;
  private userTookGalaxyCamera = false;
  private galaxySwayTime = 0;
  private meteorHeadVec = new THREE.Vector3();
  private meteorTailVec = new THREE.Vector3();
  private meteorViewVec = new THREE.Vector3();
  private meteorSideVec = new THREE.Vector3();
  private polaroidHaloGeometry = new THREE.PlaneGeometry(1.75, 2.05);

  private sparkleMaterial!: THREE.ShaderMaterial;
  private sparkleGeometry!: THREE.BufferGeometry;
  private garlandMaterial!: THREE.ShaderMaterial;
  private ribbonMaterial!: THREE.ShaderMaterial;
  private snowMaterial!: THREE.ShaderMaterial;
  private meteors: MeteorState[] = [];

  private baubleMesh!: THREE.InstancedMesh;
  private baubles: OrnamentData[] = [];
  private velvetBaubleMesh!: THREE.InstancedMesh;
  private velvetBaubles: OrnamentData[] = [];
  private baubleCapMesh!: THREE.InstancedMesh;
  private pearlMesh!: THREE.InstancedMesh;
  private pearlPositions: THREE.Vector3[] = [];
  private pearlScales: number[] = [];
  private crystalMesh!: THREE.InstancedMesh;
  private crystals: OrnamentData[] = [];
  private bulbMesh!: THREE.InstancedMesh;
  private bulbs: LightBulbData[] = [];

  // Tactile sculpted 3D Nordmann fir foliage boughs + deep shadow interior core
  private boughGroup!: THREE.Group;
  private boughMesh!: THREE.InstancedMesh;
  private boughColorIndex: Uint8Array = new Uint8Array(0);
  private boughShades: Float32Array = new Float32Array(0);
  private innerCoreMesh!: THREE.Mesh;
  private innerCoreMaterial!: THREE.MeshStandardMaterial;
  private proceduralTextures: THREE.Texture[] = [];

  private snowGroundRig!: SnowGroundRig;
  private giftClusterRig!: GiftClusterRig;
  private curatedAssetsRig!: CuratedAssetsRig;
  private starburstRig!: StarburstRig;
  private crownStarRig!: LuxuryCrownStarRig;
  private ringLightsRig!: RingLightsRig;
  private baseWarmLight!: THREE.PointLight;

  private dummy = new THREE.Object3D();
  private tempColor = new THREE.Color();
  private tempVec = new THREE.Vector3();
  private tempPos = new THREE.Vector3();
  private tempQuatA = new THREE.Quaternion();
  private tempQuatB = new THREE.Quaternion();
  private tempQuatOut = new THREE.Quaternion();

  private starGroup!: THREE.Group;
  private starFlareMesh!: THREE.Mesh;
  private starFlareMaterial!: THREE.ShaderMaterial;
  private coreGlowSprite!: THREE.Sprite;
  private coreGlowMaterial!: THREE.SpriteMaterial;
  private treeCoreLight!: THREE.PointLight;
  private trunkGroup!: THREE.Group;

  private polaroidRoot = new THREE.Group();
  private polaroidNodes = new Map<string, PolaroidNode>();
  private polaroidGeometry = new THREE.PlaneGeometry(1.04, 1.26);
  private claspGeometry = new THREE.BoxGeometry(0.14, 0.08, 0.032);
  private claspMaterial = new THREE.MeshStandardMaterial({
    color: 0xe6bf72,
    metalness: 0.85,
    roughness: 0.22,
    transparent: true,
    depthWrite: true,
  });
  private polaroidBackTexture: THREE.CanvasTexture;
  private polaroidBackMaterial: THREE.MeshBasicMaterial;
  private softGlowTexture: THREE.CanvasTexture;

  private theme: ThemePalette;
  private targetMorph = 0;
  private currentMorph = 0;
  private revealTarget = 0.0;
  private revealCurrent = 0.0;
  private focusedPhotoId: string | null = null;
  private hoveredPhotoId: string | null = null;

  private cameraAnimating = false;
  private cameraGoalPos = new THREE.Vector3();
  private cameraGoalTarget = new THREE.Vector3();
  private savedOverviewPos = new THREE.Vector3(0, 1.2, 13.6);
  private savedOverviewTarget = new THREE.Vector3(0, 0.35, 0);

  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2(-10, -10);
  private pointerDownPos = { x: 0, y: 0, time: 0 };

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private elapsedSec = 0;
  private disposed = false;
  private reducedMotion = false;
  private photoSyncToken = 0;
  private gestureSampler: (() => GestureSample) | null = null;
  private gestureWasActive = false;
  private gestureSpherical = new THREE.Spherical();
  private gestureVelTheta = 0;
  private gestureTmpDir = new THREE.Vector3();
  private lastNotifiedHoverId: string | null = null;

  constructor(
    container: HTMLElement,
    audio: AudioEngine,
    initialTheme: ThemeId,
    callbacks: TreeSceneCallbacks
  ) {
    this.container = container;
    this.audio = audio;
    this.callbacks = callbacks;
    this.theme = THEMES[initialTheme];
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(this.theme.fogColor, 0.018);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 180);
    this.applyResponsiveOverviewCamera(width, height, true);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 5.4;
    this.controls.maxDistance = 32;
    this.controls.minPolarAngle = Math.PI * 0.12;
    this.controls.maxPolarAngle = Math.PI * 0.56;
    this.controls.autoRotate = !this.reducedMotion;
    this.controls.autoRotateSpeed = 0.4;
    this.controls.target.copy(this.savedOverviewTarget);
    this.controls.update();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.65;
    pmrem.dispose();

    // Restrained cinema-grade selective mipmapBlur Bloom + ACES Filmic ToneMapping
    this.composer = new EffectComposer(this.renderer, {
      frameBufferType: THREE.HalfFloatType,
    });
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.bloomEffect = new BloomEffect({
      mipmapBlur: true,
      luminanceThreshold: 1.18,
      luminanceSmoothing: 0.44,
      intensity: 0.44,
      radius: 0.56,
    });

    const toneMappingEffect = new ToneMappingEffect({
      mode: ToneMappingMode.ACES_FILMIC,
    });

    this.composer.addPass(new EffectPass(this.camera, this.bloomEffect, toneMappingEffect));

    this.polaroidBackTexture = createPolaroidBackTexture();
    this.polaroidBackMaterial = new THREE.MeshBasicMaterial({
      map: this.polaroidBackTexture,
      toneMapped: true,
      transparent: true,
      depthWrite: true,
    });
    this.softGlowTexture = createSoftGlowTexture();

    this.buildLights();
    this.buildSkyDome();
    this.buildDeepStarfield();
    this.buildShootingStars();
    this.buildSnowFloorAndGifts();
    this.buildTreeTrunkAndBase();
    this.buildInnerCoreGlow();
    this.buildSculptedPineCanopy();
    this.buildFoliageParticles();
    this.buildGalaxyNebula();
    this.buildDiamondSparkles();
    this.buildSilkGarland();
    this.buildPearlGarland();
    this.buildGoldenRibbon();
    this.buildOrnaments();
    this.buildClassicChristmasElements();
    this.buildStarbursts();
    this.buildFairyLights();
    this.ringLightsRig = buildTreeRingLightsRig(TREE_BASE_Y, TREE_HEIGHT, treeRadiusAt, this.theme);
    this.scene.add(this.ringLightsRig.group);
    this.buildCrownStar();
    this.buildSnowfall();
    this.scene.add(this.polaroidRoot);

    this.bindEvents();
    this.lastFrameMs = performance.now();
    this.animate(this.lastFrameMs);
  }

  private applyResponsiveOverviewCamera(width: number, height: number, immediate: boolean): void {
    const aspect = width / Math.max(1, height);
    const zDist = aspect < 0.72 ? 22.6 : aspect < 1.0 ? 17.4 : 15.2;
    const yPos = aspect < 0.72 ? 1.05 : 1.08;
    this.savedOverviewPos.set(0, yPos, zDist);
    this.savedOverviewTarget.set(0, aspect < 0.72 ? 0.05 : -0.28, 0);
    this.updateResponsiveLeoScale(aspect);
    if (immediate) {
      this.camera.position.copy(this.savedOverviewPos);
    }
  }

  private updateResponsiveLeoScale(aspect: number): void {
    const nextLeoScale =
      aspect >= 1.15
        ? 1.0
        : aspect < 0.72
          ? THREE.MathUtils.clamp(aspect / 0.79, 0.54, 0.63)
          : THREE.MathUtils.lerp(0.72, 1.0, (aspect - 0.72) / (1.15 - 0.72));
    const nextCardScale = aspect < 0.72 ? 0.71 : aspect < 1.0 ? 0.86 : 1.0;

    const changed =
      Math.abs(nextLeoScale - this.leoLayoutScale) > 0.004 ||
      Math.abs(nextCardScale - this.galaxyCardScale) > 0.004;
    this.leoLayoutScale = nextLeoScale;
    this.galaxyCardScale = nextCardScale;

    if (changed && this.constellationLine && this.leoStarNodes.length === LEO_STARS.length) {
      this.syncLeoConstellationGeometry();
    }
  }

  private getScaledLeoStarPos(starIdx: number, out: THREE.Vector3): THREE.Vector3 {
    const base = LEO_STARS[starIdx].pos;
    out.copy(base).sub(GALAXY_CENTER).multiplyScalar(this.leoLayoutScale).add(GALAXY_CENTER);
    return out;
  }

  private syncLeoConstellationGeometry(): void {
    const pa = new THREE.Vector3();
    for (let i = 0; i < LEO_STARS.length; i++) {
      this.getScaledLeoStarPos(i, pa);
      this.leoScaledStarPositions[i].copy(pa);
      if (this.leoStarNodes[i]) {
        this.leoStarNodes[i].sprite.position.copy(pa);
      }
    }

    // Reposition existing Polaroids anchored to Leo stars so narrow mobile screens never clip Leo
    let idx = 0;
    const total = this.polaroidNodes.size;
    for (const node of this.polaroidNodes.values()) {
      const layout = this.computePolaroidLayout(idx, total);
      node.galaxyPos.copy(layout.galaxyPos);
      idx++;
    }
  }

  private updateLeoConstellationRibbons(): void {
    const posAttr = this.constellationLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    const hlAttr = this.constellationLine.geometry.getAttribute('aHighlight') as THREE.BufferAttribute;
    const edgeDir = this.meteorHeadVec;
    const midPt = this.meteorTailVec;
    const viewDir = this.meteorViewVec;
    const side = this.meteorSideVec;

    for (let idx = 0; idx < LEO_EDGES.length; idx++) {
      const [a, b] = LEO_EDGES[idx];
      const pa = this.leoScaledStarPositions[a];
      const pb = this.leoScaledStarPositions[b];
      const hl = this.leoEdgeHighlights[idx];

      edgeDir.subVectors(pb, pa).normalize();
      midPt.addVectors(pa, pb).multiplyScalar(0.5);
      viewDir.subVectors(this.camera.position, midPt).normalize();
      side.crossVectors(edgeDir, viewDir);
      if (side.lengthSq() < 1e-4) {
        side.set(0, 1, 0);
      } else {
        side.normalize();
      }
      const halfW = (0.038 + hl * 0.036) * THREE.MathUtils.lerp(0.82, 1.0, this.leoLayoutScale);
      side.multiplyScalar(halfW);

      const vBase = idx * 4;
      // Recess starlight ribbons slightly behind the Polaroid hanging plane so lines never slice across photos
      const zRecess = -0.18;
      posAttr.setXYZ(vBase, pa.x - side.x, pa.y - side.y, pa.z + zRecess - side.z);
      posAttr.setXYZ(vBase + 1, pa.x + side.x, pa.y + side.y, pa.z + zRecess + side.z);
      posAttr.setXYZ(vBase + 2, pb.x - side.x, pb.y - side.y, pb.z + zRecess - side.z);
      posAttr.setXYZ(vBase + 3, pb.x + side.x, pb.y + side.y, pb.z + zRecess + side.z);

      hlAttr.setX(vBase, hl);
      hlAttr.setX(vBase + 1, hl);
      hlAttr.setX(vBase + 2, hl);
      hlAttr.setX(vBase + 3, hl);
    }
    posAttr.needsUpdate = true;
    hlAttr.needsUpdate = true;
  }

  private buildLights(): void {
    // Deep nocturnal sky ambient + dark courtyard bounce (preserves dramatic night-tree contrast)
    const hemi = new THREE.HemisphereLight(0xaec6e8, 0x050a0c, 0.42);
    this.scene.add(hemi);

    // Sculpted warm champagne key light carving realistic pine bough volume & satin ribbons
    const keyDir = new THREE.DirectionalLight(0xffe0ad, 0.94);
    keyDir.position.set(7.5, 11.5, 9);
    this.scene.add(keyDir);

    // Crisp winter moonlight rim backlight separating dark fir needles & frost tips from night sky
    const rimDir = new THREE.DirectionalLight(0x74b2eb, 0.92);
    rimDir.position.set(-9, 7.5, -10);
    this.scene.add(rimDir);

    // Gentle front-left fill so foreground gift boxes & snow textures stay clearly readable
    const fillDir = new THREE.DirectionalLight(0xbcd5f2, 0.36);
    fillDir.position.set(-5.5, 3.0, 9.5);
    this.scene.add(fillDir);

    // Warm interior golden tree core radiance
    this.treeCoreLight = new THREE.PointLight(0xffcb78, 3.4, 15, 1.45);
    this.treeCoreLight.position.set(0, 0.4, 0);
    this.scene.add(this.treeCoreLight);

    // Dedicated warm lower lantern bounce illuminating the snow mound and surrounding gifts
    this.baseWarmLight = new THREE.PointLight(0xffd28c, 4.4, 13.0, 1.5);
    this.baseWarmLight.position.set(0, TREE_BASE_Y + 1.05, 1.1);
    this.scene.add(this.baseWarmLight);
  }

  private buildSkyDome(): void {
    const skyGeo = new THREE.SphereGeometry(85, 36, 24);
    this.skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(this.theme.bgTop) },
        uBottomColor: { value: new THREE.Color(this.theme.bgBottom) },
        uAuroraColor: { value: new THREE.Color(this.theme.needleColors[3]) },
        uTime: { value: 0 },
        uMorph: { value: 0 },
      },
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
    });
    this.scene.add(new THREE.Mesh(skyGeo, this.skyMaterial));
  }

  /**
   * 2,800 distant 360° circular pinpoint astronomical stars surrounding the entire scene
   */
  private buildDeepStarfield(): void {
    const count = 2800;
    const rand = seededRandom(44219);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    const starTints = [
      new THREE.Color('#eef3ff'),
      new THREE.Color('#ffffff'),
      new THREE.Color('#c4dafc'),
      new THREE.Color('#ffe8c4'),
    ];

    for (let i = 0; i < count; i++) {
      const r = 38 + rand() * 34;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const tint = starTints[i % starTints.length];
      const mag = Math.pow(rand(), 2.4);
      const bright = 0.24 + mag * 0.86;
      colors[i * 3] = tint.r * bright;
      colors[i * 3 + 1] = tint.g * bright;
      colors[i * 3 + 2] = tint.b * bright;
      sizes[i] = 0.48 + mag * 1.45;
      phases[i] = rand();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.deepStarMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: DEEP_STAR_VERTEX_SHADER,
      fragmentShader: DEEP_STAR_FRAGMENT_SHADER,
    });
    this.scene.add(new THREE.Points(geo, this.deepStarMaterial));
  }

  /**
   * 5 tapered ionized-tail shooting stars arcing frequently across the visible upper night sky in Galaxy mode
   */
  private buildShootingStars(): void {
    const rand = seededRandom(60606);
    const tailPalette = this.getMeteorColors(this.theme.id);
    for (let i = 0; i < 5; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
      geo.setAttribute(
        'uv',
        new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 0, 1, 1], 2)
      );
      geo.setIndex([0, 2, 1, 1, 2, 3]);

      const material = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        uniforms: {
          uOpacity: { value: 0 },
          uHeadColor: { value: tailPalette.head.clone() },
          uTailColor: { value: tailPalette.tail.clone() },
        },
        vertexShader: METEOR_VERTEX_SHADER,
        fragmentShader: METEOR_FRAGMENT_SHADER,
      });

      const mesh = new THREE.Mesh(geo, material);
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.scene.add(mesh);

      const m: MeteorState = {
        mesh,
        material,
        start: new THREE.Vector3(),
        dir: new THREE.Vector3(),
        length: 5.2,
        width: 0.11,
        speed: 22,
        maxTravel: 20,
        progress: 0,
        cooldown: 0.55 + i * 1.45 + rand() * 0.9,
      };
      this.resetMeteor(m, rand);
      this.meteors.push(m);
    }
  }

  private getMeteorColors(themeId: ThemeId): { head: THREE.Color; tail: THREE.Color } {
    if (themeId === 'aurora-frost') {
      return { head: new THREE.Color('#eef9ff'), tail: new THREE.Color('#6cd4e8') };
    }
    if (themeId === 'velvet-hearth') {
      return { head: new THREE.Color('#fff1dc'), tail: new THREE.Color('#e08a6c') };
    }
    return { head: new THREE.Color('#f4f8ff'), tail: new THREE.Color('#9ec4f5') };
  }

  private resetMeteor(m: MeteorState, rand: () => number): void {
    // Anchor meteor trajectories across the upper sky arc in front of the current camera view
    const camAzimuth = Math.atan2(this.camera.position.x, this.camera.position.z);
    const skyAzimuth = camAzimuth + Math.PI + (rand() - 0.5) * 1.45;
    const dist = 24 + rand() * 14;
    const startY = 7.5 + rand() * 8.5;
    m.start.set(Math.sin(skyAzimuth) * dist, startY, Math.cos(skyAzimuth) * dist);

    // Tangential downward glide across the screen (left-to-right or right-to-left)
    const sweepSign = rand() > 0.5 ? 1 : -1;
    const tangentX = Math.cos(skyAzimuth) * sweepSign;
    const tangentZ = -Math.sin(skyAzimuth) * sweepSign;
    m.dir
      .set(
        tangentX * (0.85 + rand() * 0.45),
        -0.38 - rand() * 0.34,
        tangentZ * (0.85 + rand() * 0.45)
      )
      .normalize();

    m.length = 4.6 + rand() * 3.2;
    m.width = 0.095 + rand() * 0.048;
    m.speed = 21 + rand() * 13;
    m.maxTravel = 18 + rand() * 9;
    m.progress = 0;
  }

  private buildSnowFloorAndGifts(): void {
    this.snowGroundRig = buildSnowGroundMound(TREE_BASE_Y, this.theme);
    this.scene.add(this.snowGroundRig.group);
    this.proceduralTextures.push(...this.snowGroundRig.textures);

    this.giftClusterRig = buildLuxuryGiftCluster(TREE_BASE_Y, this.theme.id);
    this.scene.add(this.giftClusterRig.group);
    this.proceduralTextures.push(...this.giftClusterRig.textures);
  }

  private buildTreeTrunkAndBase(): void {
    this.trunkGroup = new THREE.Group();

    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.31, 1.3, 16);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x321d14,
      roughness: 0.9,
      metalness: 0.06,
    });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = TREE_BASE_Y + 0.08;
    this.trunkGroup.add(trunk);

    // Refined antique cedar & brushed-brass collar grounding the tree on the snowy floor
    const standGeo = new THREE.CylinderGeometry(0.48, 0.62, 0.36, 24);
    const standMat = new THREE.MeshStandardMaterial({
      color: 0x261812,
      roughness: 0.72,
      metalness: 0.22,
    });
    const stand = new THREE.Mesh(standGeo, standMat);
    stand.position.y = TREE_BASE_Y - 0.32;
    this.trunkGroup.add(stand);

    const brassRimGeo = new THREE.TorusGeometry(0.5, 0.022, 10, 32);
    const brassRimMat = new THREE.MeshStandardMaterial({
      color: 0xc89d54,
      metalness: 0.85,
      roughness: 0.26,
    });
    const rim = new THREE.Mesh(brassRimGeo, brassRimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = TREE_BASE_Y - 0.14;
    this.trunkGroup.add(rim);

    this.scene.add(this.trunkGroup);
  }

  private buildInnerCoreGlow(): void {
    this.coreGlowMaterial = new THREE.SpriteMaterial({
      map: this.softGlowTexture,
      color: new THREE.Color('#f0d29e'),
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.coreGlowSprite = new THREE.Sprite(this.coreGlowMaterial);
    this.coreGlowSprite.position.set(0, 0.15, 0);
    this.coreGlowSprite.scale.set(4.4, 6.4, 1);
    this.scene.add(this.coreGlowSprite);

    // Continuous GPU Volumetric Silk-Nebula Spiral Galaxy Disk (aligned strictly to GALAXY_TILT)
    const corePalette = this.getGalacticCoreColors(this.theme.id);
    this.galacticCoreGroup = new THREE.Group();
    this.galacticCoreGroup.position.copy(GALAXY_CENTER);
    this.galacticCoreGroup.rotation.copy(GALAXY_TILT);
    this.galacticCoreGroup.visible = false;

    const corePlaneSpecs = [
      { size: 29.0, rotX: 0, rotY: 0, rotZ: 0, opacityScale: 0.78 },
      { size: 18.6, rotX: 0.24, rotY: 0.0, rotZ: 0.14, opacityScale: 0.28 },
    ];
    for (const spec of corePlaneSpecs) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uMorph: { value: 0 },
          uBass: { value: 0 },
          uBeat: { value: 0 },
          uWaveProgress: { value: -1 },
          uCoreColor: { value: corePalette.core.clone() },
          uArmColor: { value: corePalette.arm.clone() },
          uHiiColor: { value: corePalette.hii.clone() },
          uOuterColor: { value: corePalette.outer.clone() },
          uDiskRadius: { value: spec.size * 0.5 },
          uOpacityScale: { value: spec.opacityScale },
        },
        vertexShader: GALACTIC_CORE_VERTEX_SHADER,
        fragmentShader: GALACTIC_CORE_FRAGMENT_SHADER,
      });
      const diskGeo = new THREE.PlaneGeometry(spec.size, spec.size);
      // Bake -PI/2 into geometry so vertex position.xz maps identically to buildFoliageParticles disk-local (x, z)
      diskGeo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(diskGeo, mat);
      mesh.rotation.set(spec.rotX, spec.rotY, spec.rotZ);
      mesh.renderOrder = -2;
      this.galacticCoreGroup.add(mesh);
      this.galacticCoreMaterials.push(mat);
    }
    this.scene.add(this.galacticCoreGroup);

    // Canonical Leo (狮子座) 3D camera-facing luminous starlight ribbons (replaces 1px WebGL lines)
    const edgeCount = LEO_EDGES.length;
    const ribbonPositions = new Float32Array(edgeCount * 4 * 3);
    const ribbonUvs = new Float32Array(edgeCount * 4 * 2);
    const ribbonEdgeIdx = new Float32Array(edgeCount * 4);
    const ribbonHighlight = new Float32Array(edgeCount * 4);
    const ribbonIndices: number[] = [];

    for (let idx = 0; idx < edgeCount; idx++) {
      const vBase = idx * 4;
      ribbonUvs[vBase * 2] = 0;
      ribbonUvs[vBase * 2 + 1] = 0;
      ribbonUvs[(vBase + 1) * 2] = 0;
      ribbonUvs[(vBase + 1) * 2 + 1] = 1;
      ribbonUvs[(vBase + 2) * 2] = 1;
      ribbonUvs[(vBase + 2) * 2 + 1] = 0;
      ribbonUvs[(vBase + 3) * 2] = 1;
      ribbonUvs[(vBase + 3) * 2 + 1] = 1;

      ribbonEdgeIdx[vBase] = idx;
      ribbonEdgeIdx[vBase + 1] = idx;
      ribbonEdgeIdx[vBase + 2] = idx;
      ribbonEdgeIdx[vBase + 3] = idx;

      ribbonIndices.push(vBase, vBase + 2, vBase + 1, vBase + 1, vBase + 2, vBase + 3);
    }

    const constGeo = new THREE.BufferGeometry();
    constGeo.setAttribute('position', new THREE.BufferAttribute(ribbonPositions, 3));
    constGeo.setAttribute('uv', new THREE.BufferAttribute(ribbonUvs, 2));
    constGeo.setAttribute('aEdgeIdx', new THREE.BufferAttribute(ribbonEdgeIdx, 1));
    constGeo.setAttribute('aHighlight', new THREE.BufferAttribute(ribbonHighlight, 1));
    constGeo.setIndex(ribbonIndices);

    const constColors = this.getConstellationColors(this.theme.id);
    this.constellationMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uMid: { value: 0 },
        uColor: { value: constColors.base },
        uHighlightColor: { value: constColors.highlight },
      },
      vertexShader: CONSTELLATION_VERTEX_SHADER,
      fragmentShader: CONSTELLATION_FRAGMENT_SHADER,
    });
    this.constellationLine = new THREE.Mesh(constGeo, this.constellationMaterial);
    this.constellationLine.frustumCulled = false;
    this.constellationLine.renderOrder = 1;
    this.scene.add(this.constellationLine);

    // 9 crisp astrolabe-ringed 8-point diffraction-spiked star nodes marking Leo's exact skeleton
    const leoStarCanvas = document.createElement('canvas');
    leoStarCanvas.width = 256;
    leoStarCanvas.height = 256;
    const sCtx = leoStarCanvas.getContext('2d')!;
    const cx = 128;

    const sGrad = sCtx.createRadialGradient(cx, cx, 2, cx, cx, 78);
    sGrad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    sGrad.addColorStop(0.14, 'rgba(255, 252, 240, 0.92)');
    sGrad.addColorStop(0.36, 'rgba(218, 236, 255, 0.28)');
    sGrad.addColorStop(1.0, 'rgba(195, 224, 255, 0.0)');
    sCtx.fillStyle = sGrad;
    sCtx.fillRect(0, 0, 256, 256);

    // Delicate celestial astrolabe ring framing each principal star
    sCtx.strokeStyle = 'rgba(255, 244, 214, 0.42)';
    sCtx.lineWidth = 1.6;
    sCtx.beginPath();
    sCtx.arc(cx, cx, 42, 0, Math.PI * 2);
    sCtx.stroke();

    // Primary 4-point diffraction spikes
    const hGrad = sCtx.createLinearGradient(12, cx, 244, cx);
    hGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
    hGrad.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    hGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
    sCtx.strokeStyle = hGrad;
    sCtx.lineWidth = 2.6;
    sCtx.beginPath();
    sCtx.moveTo(12, cx);
    sCtx.lineTo(244, cx);
    sCtx.stroke();

    const vGrad = sCtx.createLinearGradient(cx, 12, cx, 244);
    vGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
    vGrad.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    vGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
    sCtx.strokeStyle = vGrad;
    sCtx.lineWidth = 2.6;
    sCtx.beginPath();
    sCtx.moveTo(cx, 12);
    sCtx.lineTo(cx, 244);
    sCtx.stroke();

    // Secondary delicate diagonal diamond micro-rays
    sCtx.strokeStyle = 'rgba(240, 248, 255, 0.48)';
    sCtx.lineWidth = 1.5;
    sCtx.beginPath();
    sCtx.moveTo(cx - 46, cx - 46);
    sCtx.lineTo(cx + 46, cx + 46);
    sCtx.moveTo(cx + 46, cx - 46);
    sCtx.lineTo(cx - 46, cx + 46);
    sCtx.stroke();

    const leoStarTex = new THREE.CanvasTexture(leoStarCanvas);
    leoStarTex.colorSpace = THREE.SRGBColorSpace;
    this.proceduralTextures.push(leoStarTex);

    this.leoStarGroup = new THREE.Group();
    const pa = new THREE.Vector3();
    LEO_STARS.forEach((star, idx) => {
      const mat = new THREE.SpriteMaterial({
        map: leoStarTex,
        color: new THREE.Color(star.color),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      this.getScaledLeoStarPos(idx, pa);
      this.leoScaledStarPositions[idx].copy(pa);
      sprite.position.copy(pa);
      const baseScale = 0.88 * star.magnitude;
      sprite.scale.setScalar(baseScale);
      sprite.renderOrder = 14;
      this.leoStarGroup.add(sprite);
      this.leoStarNodes.push({ sprite, material: mat, baseScale, phase: idx * 1.13 });
    });
    this.scene.add(this.leoStarGroup);
  }

  /**
   * Builds a curved crossed two-plane fir bough cluster geometry so every pine spray
   * has full 3D volumetric needles from every viewing angle (zero paper-thin artifacts).
   */
  private createCrossedBoughGeometry(): THREE.BufferGeometry {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const addCurvedBlade = (tiltZ: number, yLift: number) => {
      const segX = 2;
      const segY = 3;
      const width = 0.86;
      const length = 1.06;
      const baseVertex = positions.length / 3;
      const cosT = Math.cos(tiltZ);
      const sinT = Math.sin(tiltZ);

      for (let iy = 0; iy <= segY; iy++) {
        const v = iy / segY; // 0 = twig stem, 1 = outer tip
        const zLocal = v * length;
        // Natural gentle fir-bough gravity arch droop toward outer tips
        const archY = Math.sin(v * Math.PI * 0.78) * 0.085 - v * v * 0.17 + yLift;
        const spreadW = width * (0.68 + 0.36 * Math.sin(v * Math.PI * 0.88));

        for (let ix = 0; ix <= segX; ix++) {
          const u = ix / segX;
          const xRaw = (u - 0.5) * spreadW;
          // Cup cross-section slightly so each frond catches directional light organically
          const cupY = -Math.abs(u - 0.5) * 0.075;

          const rx = xRaw * cosT - cupY * sinT;
          const ry = xRaw * sinT + cupY * cosT + archY;
          positions.push(rx, ry, zLocal);

          const nx = -sinT * 0.25 + (u - 0.5) * 0.35;
          const ny = cosT;
          const nz = 0.22;
          const invLen = 1 / Math.hypot(nx, ny, nz);
          normals.push(nx * invLen, ny * invLen, nz * invLen);
          uvs.push(u, v);
        }
      }

      const stride = segX + 1;
      for (let iy = 0; iy < segY; iy++) {
        for (let ix = 0; ix < segX; ix++) {
          const a = baseVertex + iy * stride + ix;
          const b = a + stride;
          const c = b + 1;
          const d = a + 1;
          indices.push(a, b, d, b, c, d);
        }
      }
    };

    // Two softly intersecting curved fir fronds creating lush 3D needle depth
    addCurvedBlade(0.32, 0.0);
    addCurvedBlade(-0.34, 0.025);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  /**
   * Sculpted physical 3D Nordmann fir foliage canopy (3,150 crossed pine-needle boughs +
   * deep shadow interior core cone) delivering authentic botanical mass & rich lighting depth.
   */
  private buildSculptedPineCanopy(): void {
    this.boughGroup = new THREE.Group();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // 1. Deep shadow matte interior core cone (blocks stray background light like a real dense fir)
    const coreBump = createDarkCoreBumpTexture();
    this.proceduralTextures.push(coreBump);

    const coreHeight = TREE_HEIGHT - 0.55;
    const coreGeo = new THREE.ConeGeometry(2.35, coreHeight, 28, 16, true);
    const corePos = coreGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < corePos.count; i++) {
      const y = corePos.getY(i);
      const h = THREE.MathUtils.clamp((y + coreHeight * 0.5) / coreHeight, 0, 1);
      const targetR = treeRadiusAt(h) * 0.64;
      const curR = Math.hypot(corePos.getX(i), corePos.getZ(i));
      if (curR > 0.001) {
        const scaleR = targetR / curR;
        corePos.setX(i, corePos.getX(i) * scaleR);
        corePos.setZ(i, corePos.getZ(i) * scaleR);
      }
    }
    coreGeo.computeVertexNormals();

    this.innerCoreMaterial = new THREE.MeshStandardMaterial({
      color: this.computeInnerCoreColor(this.theme.id),
      bumpMap: coreBump,
      bumpScale: 0.08,
      roughness: 0.96,
      metalness: 0.02,
      envMapIntensity: 0.16,
      side: THREE.DoubleSide,
    });
    this.innerCoreMesh = new THREE.Mesh(coreGeo, this.innerCoreMaterial);
    this.innerCoreMesh.position.y = TREE_BASE_Y + 0.42 + coreHeight * 0.5;
    this.boughGroup.add(this.innerCoreMesh);

    // 2. 3,150 layered physical 3D pine-needle bough clusters
    const pineTex = createPineBranchTextures(maxAniso);
    this.proceduralTextures.push(pineTex.map, pineTex.bumpMap);

    const boughGeo = this.createCrossedBoughGeometry();
    const boughMat = new THREE.MeshStandardMaterial({
      map: pineTex.map,
      bumpMap: pineTex.bumpMap,
      bumpScale: 0.036,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.87,
      metalness: 0.03,
      envMapIntensity: 0.42,
    });

    const boughCount = 3150;
    this.boughMesh = new THREE.InstancedMesh(boughGeo, boughMat, boughCount);
    this.boughColorIndex = new Uint8Array(boughCount);
    this.boughShades = new Float32Array(boughCount);

    const rand = seededRandom(20260409);
    const dummy = new THREE.Object3D();
    const palette = this.computeBoughPalette(this.theme.id);
    const cTmp = new THREE.Color();

    for (let i = 0; i < boughCount; i++) {
      // Bias slightly denser toward wider lower/mid tiers so bottom silhouette feels sumptuous
      const u = rand();
      const h = Math.min(0.985, Math.pow(u, 0.78));
      const maxR = treeRadiusAt(h);
      const yBase = TREE_BASE_Y + 0.36 + h * (TREE_HEIGHT - 0.32);

      // Golden-angle spiral + organic radial depth layers (inner dark fill + outer lush silhouette)
      const isOuterLayer = rand() > 0.34;
      const radialFrac = isOuterLayer ? 0.48 + rand() * 0.38 : 0.18 + rand() * 0.34;
      const r = maxR * radialFrac;
      const theta = i * 2.399963 + (rand() - 0.5) * 0.42;

      dummy.position.set(
        Math.cos(theta) * r,
        yBase + (rand() - 0.5) * 0.18,
        Math.sin(theta) * r
      );

      // Orient each fir bough radiating outward from the trunk with natural droop
      const outwardY = dummy.position.y - (0.38 * (1 - h * 0.85)) + (rand() - 0.5) * 0.25;
      dummy.lookAt(
        Math.cos(theta) * (r + 3.0),
        outwardY,
        Math.sin(theta) * (r + 3.0)
      );
      dummy.rotateZ((rand() - 0.5) * 0.55);

      // Larger, fuller boughs near bottom; delicate compact shoots near the crown
      const sizeBase = THREE.MathUtils.lerp(1.22, 0.34, Math.pow(h, 0.88));
      const scaleW = sizeBase * (0.78 + rand() * 0.46);
      const scaleL = sizeBase * (0.85 + rand() * 0.48) * (isOuterLayer ? 1.06 : 0.86);
      dummy.scale.set(scaleW, scaleW * 0.92, scaleL);
      dummy.updateMatrix();
      this.boughMesh.setMatrixAt(i, dummy.matrix);

      // Authentic botanical depth shading: darker shadowed interior, richer emerald exterior
      const cIdx = isOuterLayer
        ? Math.min(3, 1 + Math.floor(rand() * 3))
        : Math.floor(rand() * 2);
      const shade = (isOuterLayer ? 0.82 : 0.48) + rand() * 0.36;
      this.boughColorIndex[i] = cIdx;
      this.boughShades[i] = shade;

      cTmp.copy(palette[cIdx]).multiplyScalar(shade);
      this.boughMesh.setColorAt(i, cTmp);
    }

    if (this.boughMesh.instanceColor) this.boughMesh.instanceColor.needsUpdate = true;
    this.boughGroup.add(this.boughMesh);
    this.scene.add(this.boughGroup);
  }

  private computeInnerCoreColor(themeId: ThemeId): THREE.Color {
    if (themeId === 'aurora-frost') return new THREE.Color('#071829');
    if (themeId === 'velvet-hearth') return new THREE.Color('#091a12');
    return new THREE.Color('#051710');
  }

  private computeBoughPalette(themeId: ThemeId): THREE.Color[] {
    if (themeId === 'aurora-frost') {
      return [
        new THREE.Color('#13304a'),
        new THREE.Color('#1e4968'),
        new THREE.Color('#346d8c'),
        new THREE.Color('#64a8c4'),
      ];
    }
    if (themeId === 'velvet-hearth') {
      return [
        new THREE.Color('#0f261b'),
        new THREE.Color('#1a3d29'),
        new THREE.Color('#2a5639'),
        new THREE.Color('#466c4c'),
      ];
    }
    // Deep nocturnal Nordmann fir evergreen tones (rich dark emerald like real night photography)
    return [
      new THREE.Color('#0c291e'),
      new THREE.Color('#15412f'),
      new THREE.Color('#215840'),
      new THREE.Color('#3a7359'),
    ];
  }

  /**
   * Astronomical deep-space Milky Way stellar palette:
   * - Dense warm champagne-amber Galactic Bulge at core
   * - Luminous ice-blue & sapphire O/B-type stars hugging the primary spiral ridges
   * - Subtle rose-gold / starlight-white magnitude hierarchy for authentic astrophotography depth
   */
  private computeDeepGalaxyColor(
    radNorm: number,
    randVal: number,
    themeId: ThemeId,
    out: THREE.Color
  ): void {
    const core =
      themeId === 'aurora-frost'
        ? new THREE.Color('#ebf5ff')
        : themeId === 'velvet-hearth'
          ? new THREE.Color('#ffd9b3')
          : new THREE.Color('#ffe2ba');
    const innerArm =
      themeId === 'aurora-frost'
        ? new THREE.Color('#8ec8f0')
        : themeId === 'velvet-hearth'
          ? new THREE.Color('#c893b8')
          : new THREE.Color('#a4c2e8');
    const outerArm =
      themeId === 'aurora-frost'
        ? new THREE.Color('#4274b8')
        : themeId === 'velvet-hearth'
          ? new THREE.Color('#5a5896')
          : new THREE.Color('#496cb0');
    const siriusBlue = new THREE.Color('#c8e4ff');
    const warmAmber = new THREE.Color('#ffd39e');

    if (radNorm < 0.22) {
      out.copy(core).lerp(innerArm, radNorm / 0.22);
    } else {
      out.copy(innerArm).lerp(outerArm, (radNorm - 0.22) / 0.78);
    }

    // Authentic astronomical magnitude & stellar temperature variation
    if (randVal > 0.88) {
      // Rare 1st-magnitude crisp Sirius blue-white or warm amber accent stars
      out.lerp(randVal > 0.94 ? warmAmber : siriusBlue, 0.78);
      out.multiplyScalar(1.48);
    } else if (randVal > 0.65) {
      out.lerp(siriusBlue, 0.45);
      out.multiplyScalar(0.95 + (randVal - 0.65) * 0.9);
    } else {
      // Vast majority: subtle dim cosmic dust forming velvety Milky Way clouds
      const coreBoost = radNorm < 0.16 ? 1.18 : 0.44 + randVal * 0.62;
      out.multiplyScalar(coreBoost);
    }
  }

  private buildFoliageParticles(): void {
    const count = 20000;
    const rand = seededRandom(20261225);

    const treePositions = new Float32Array(count * 3);
    const galaxyPositions = new Float32Array(count * 3);
    const treeColors = new Float32Array(count * 3);
    const galaxyColors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const layers = new Float32Array(count);

    this.foliageColorIndex = new Uint8Array(count);
    this.foliageGalaxyRad = new Float32Array(count);

    const needlePalette = this.theme.needleColors.map((hex) => new THREE.Color(hex));
    const cTmp = new THREE.Color();

    const tiers = 9;

    for (let i = 0; i < count; i++) {
      // Sculpted radiating evergreen bough fronds
      const tierIdx = Math.floor(Math.pow(rand(), 0.76) * tiers);
      const tierBaseH = tierIdx / tiers;
      const hJitter = rand() / tiers;
      const h = Math.min(0.995, tierBaseH + hJitter * 0.92);
      const maxR = treeRadiusAt(h);

      const branchCount = Math.max(5, Math.round(13 - tierIdx * 0.95));
      const branchIdx = Math.floor(rand() * branchCount);
      const branchBaseAngle = (branchIdx / branchCount) * Math.PI * 2 + tierIdx * 0.58;

      const alongBranch = Math.pow(rand(), 0.56);
      const angularSpread = (rand() - 0.5) * (0.34 + (1 - alongBranch) * 0.42);
      const theta = branchBaseAngle + angularSpread;

      const r = maxR * (0.14 + 0.86 * alongBranch);
      const archDroop = Math.pow(alongBranch, 1.55) * (0.42 * (1 - h * 0.65));
      const y = TREE_BASE_Y + 0.4 + h * (TREE_HEIGHT - 0.36) - archDroop + (rand() - 0.5) * 0.12;

      treePositions[i * 3] = Math.cos(theta) * r;
      treePositions[i * 3 + 1] = y;
      treePositions[i * 3 + 2] = Math.sin(theta) * r;

      // Iconic grand-design 2-primary-arm + 2-spur logarithmic spiral galaxy (M51 / Milky Way aesthetic!)
      const roll = rand();
      const radNorm = Math.pow(rand(), 0.72);
      const gRadius = 0.18 + radNorm * 12.2;
      const spiralTwist = Math.log(1 + gRadius * 0.62) * 2.45;
      // Gaussian-like central ridge concentration using summed randoms (crisp arm spine + wispy outer halo)
      const gauss = (rand() + rand() + rand()) / 3 - 0.5;

      let gTheta: number;
      let thickness: number;
      if (roll < 0.72) {
        // Two sculpted luminous primary spiral arms (0° and 180°)
        const primaryArm = i % 2;
        const tightSpread = gauss * (0.58 + radNorm * 0.82);
        gTheta = primaryArm * Math.PI + spiralTwist + tightSpread;
        thickness = (0.95 * Math.exp(-gRadius * 0.38) + 0.16 + radNorm * 0.18) * gauss * 2.2;
      } else if (roll < 0.9) {
        // Two delicate secondary spur arms (90° and 270°) adding natural complexity
        const spurArm = i % 2;
        const spurSpread = gauss * (0.85 + radNorm * 1.15);
        gTheta = spurArm * Math.PI + Math.PI * 0.52 + spiralTwist * 0.96 + spurSpread;
        thickness = (0.75 * Math.exp(-gRadius * 0.35) + 0.22 + radNorm * 0.24) * gauss * 2.4;
      } else {
        // Deep 3D globular halo & galactic bulge scatter
        gTheta = rand() * Math.PI * 2;
        const haloR = gRadius * 0.92;
        thickness = (1.8 * Math.exp(-haloR * 0.22) + 0.65) * (rand() - 0.5) * 2.0;
      }

      // Store in disk-local coordinates; shader performs coaxial galactic rotation + tilt
      galaxyPositions[i * 3] = Math.cos(gTheta) * gRadius;
      galaxyPositions[i * 3 + 1] = thickness;
      galaxyPositions[i * 3 + 2] = Math.sin(gTheta) * gRadius;

      const cIdx = Math.min(3, Math.floor(alongBranch * 3.6 + rand() * 0.6));
      this.foliageColorIndex[i] = cIdx;
      this.foliageGalaxyRad[i] = radNorm;

      const tCol = needlePalette[cIdx];
      const shade = 0.7 + rand() * 0.44;
      treeColors[i * 3] = tCol.r * shade;
      treeColors[i * 3 + 1] = tCol.g * shade;
      treeColors[i * 3 + 2] = tCol.b * shade;

      this.computeDeepGalaxyColor(radNorm, rand(), this.theme.id, cTmp);
      galaxyColors[i * 3] = cTmp.r;
      galaxyColors[i * 3 + 1] = cTmp.g;
      galaxyColors[i * 3 + 2] = cTmp.b;

      sizes[i] = 0.72 + Math.pow(rand(), 1.85) * 1.75;
      phases[i] = rand();
      layers[i] = alongBranch;
    }

    this.foliageGeometry = new THREE.BufferGeometry();
    this.foliageGeometry.setAttribute('position', new THREE.BufferAttribute(treePositions, 3));
    this.foliageGeometry.setAttribute('aGalaxyPos', new THREE.BufferAttribute(galaxyPositions, 3));
    this.foliageGeometry.setAttribute('aTreeColor', new THREE.BufferAttribute(treeColors, 3));
    this.foliageGeometry.setAttribute('aGalaxyColor', new THREE.BufferAttribute(galaxyColors, 3));
    this.foliageGeometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.foliageGeometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    this.foliageGeometry.setAttribute('aLayer', new THREE.BufferAttribute(layers, 1));

    this.foliageMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uEnergy: { value: 0 },
        uBeat: { value: 0 },
        uReveal: { value: this.revealCurrent },
        uWaveProgress: { value: -1 },
        uGalaxyTilt: { value: GALAXY_TILT_MATRIX },
        uGalaxyCenter: { value: GALAXY_CENTER },
      },
      vertexShader: FOLIAGE_VERTEX_SHADER,
      fragmentShader: FOLIAGE_FRAGMENT_SHADER,
    });

    this.scene.add(new THREE.Points(this.foliageGeometry, this.foliageMaterial));
  }

  /**
   * Volumetric multi-layer spiral nebula gas (420 luminous textured wisps) paired with
   * 140 dark cosmic dust lanes hugging the inner edge of the primary spiral arms
   * for dramatic Hubble/JWST-style light-and-shadow depth.
   */
  private buildGalaxyNebula(): void {
    const cloudTex = createNebulaCloudTexture();
    this.proceduralTextures.push(cloudTex);

    const count = 420;
    const rand = seededRandom(314159);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const opacities = new Float32Array(count);
    this.nebulaRadNorm = new Float32Array(count);
    this.nebulaIsHII = new Uint8Array(count);

    const cTmp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const arm = i % 2;
      const radNorm = Math.pow(rand(), 0.78);
      const r = 0.45 + radNorm * 11.2;
      const spiralTwist = Math.log(1 + r * 0.62) * 2.45;
      const isHII = i % 7 === 0 && radNorm > 0.16 && radNorm < 0.78 ? 1 : 0;
      const spreadScale = isHII ? 0.24 + radNorm * 0.28 : 0.45 + radNorm * 0.62;
      const spread = (rand() - 0.5) * spreadScale;
      const theta = arm * Math.PI + spiralTwist + spread;
      const y = (rand() - 0.5) * (0.75 * Math.exp(-r * 0.34) + (isHII ? 0.18 : 0.32));
      // Store disk-local coordinates; shader rotates coaxially before applying GALAXY_TILT
      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(theta) * r;

      this.nebulaRadNorm[i] = radNorm;
      this.nebulaIsHII[i] = isHII;
      this.computeNebulaWispColor(radNorm, this.theme.id, isHII > 0, cTmp);
      colors[i * 3] = cTmp.r;
      colors[i * 3 + 1] = cTmp.g;
      colors[i * 3 + 2] = cTmp.b;

      sizes[i] = isHII ? 2.1 + rand() * 2.4 : 3.2 + rand() * 5.4;
      phases[i] = rand();
      opacities[i] = isHII
        ? 0.13 + rand() * 0.07
        : radNorm < 0.26
          ? 0.045 + rand() * 0.035
          : 0.08 + rand() * 0.065;
    }

    this.nebulaGeometry = new THREE.BufferGeometry();
    this.nebulaGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.nebulaGeometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    this.nebulaGeometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.nebulaGeometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    this.nebulaGeometry.setAttribute('aOpacity', new THREE.BufferAttribute(opacities, 1));

    this.nebulaMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uMid: { value: 0 },
        uWaveProgress: { value: -1 },
        uCloudMap: { value: cloudTex },
        uGalaxyTilt: { value: GALAXY_TILT_MATRIX },
        uGalaxyCenter: { value: GALAXY_CENTER },
      },
      vertexShader: NEBULA_VERTEX_SHADER,
      fragmentShader: NEBULA_FRAGMENT_SHADER,
    });

    this.scene.add(new THREE.Points(this.nebulaGeometry, this.nebulaMaterial));

    // Dark cosmic dust lanes carving dramatic silhouettes along the inner curves of the 2 primary arms
    const dustCount = 140;
    const dustPos = new Float32Array(dustCount * 3);
    const dustCol = new Float32Array(dustCount * 3);
    const dustSize = new Float32Array(dustCount);
    const dustPhase = new Float32Array(dustCount);
    const dustOpacity = new Float32Array(dustCount);

    for (let i = 0; i < dustCount; i++) {
      const arm = i % 2;
      const radNorm = 0.08 + Math.pow(rand(), 0.85) * 0.82;
      const r = 1.0 + radNorm * 9.8;
      // Slightly trailed inward from the bright spiral ridge to form authentic dark dust rifts
      const spiralTwist = Math.log(1 + r * 0.62) * 2.45 - 0.26;
      const theta = arm * Math.PI + spiralTwist + (rand() - 0.5) * 0.28;
      const y = (rand() - 0.5) * 0.26;
      // Store disk-local coordinates so dark dust rifts stay permanently locked to the inner spiral edge
      dustPos[i * 3] = Math.cos(theta) * r;
      dustPos[i * 3 + 1] = y;
      dustPos[i * 3 + 2] = Math.sin(theta) * r;

      dustCol[i * 3] = 0.01;
      dustCol[i * 3 + 1] = 0.012;
      dustCol[i * 3 + 2] = 0.022;
      dustSize[i] = 2.8 + rand() * 3.8;
      dustPhase[i] = rand();
      dustOpacity[i] = 0.34 + rand() * 0.24;
    }

    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('aColor', new THREE.BufferAttribute(dustCol, 3));
    dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSize, 1));
    dustGeo.setAttribute('aPhase', new THREE.BufferAttribute(dustPhase, 1));
    dustGeo.setAttribute('aOpacity', new THREE.BufferAttribute(dustOpacity, 1));

    this.dustLaneMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uMid: { value: 0 },
        uWaveProgress: { value: -1 },
        uCloudMap: { value: cloudTex },
        uGalaxyTilt: { value: GALAXY_TILT_MATRIX },
        uGalaxyCenter: { value: GALAXY_CENTER },
      },
      vertexShader: NEBULA_VERTEX_SHADER,
      fragmentShader: NEBULA_FRAGMENT_SHADER,
    });

    this.scene.add(new THREE.Points(dustGeo, this.dustLaneMaterial));
  }

  private getGalacticCoreColors(themeId: ThemeId): {
    core: THREE.Color;
    arm: THREE.Color;
    hii: THREE.Color;
    outer: THREE.Color;
  } {
    if (themeId === 'aurora-frost') {
      return {
        core: new THREE.Color('#cceeff'),
        arm: new THREE.Color('#2ab5c9'),
        hii: new THREE.Color('#6a64d9'),
        outer: new THREE.Color('#133368'),
      };
    }
    if (themeId === 'velvet-hearth') {
      return {
        core: new THREE.Color('#f7bc80'),
        arm: new THREE.Color('#b34572'),
        hii: new THREE.Color('#e37e58'),
        outer: new THREE.Color('#381d59'),
      };
    }
    return {
      core: new THREE.Color('#f0c47f'),
      arm: new THREE.Color('#3c78de'),
      hii: new THREE.Color('#c74f7a'),
      outer: new THREE.Color('#15295c'),
    };
  }

  private getConstellationColors(themeId: ThemeId): { base: THREE.Color; highlight: THREE.Color } {
    if (themeId === 'aurora-frost') {
      return { base: new THREE.Color('#a4d4f8'), highlight: new THREE.Color('#e6f8ff') };
    }
    if (themeId === 'velvet-hearth') {
      return { base: new THREE.Color('#e6c4aa'), highlight: new THREE.Color('#ffe5bd') };
    }
    return { base: new THREE.Color('#d8c8a4'), highlight: new THREE.Color('#ffe8b6') };
  }

  private computeNebulaWispColor(
    radNorm: number,
    themeId: ThemeId,
    isHII: boolean,
    out: THREE.Color
  ): void {
    if (isHII) {
      // Restrained Hubble/JWST H-II star-forming emission knots nestled along the primary spiral ridges
      const hiiA =
        themeId === 'aurora-frost'
          ? new THREE.Color('#2fa3ad')
          : themeId === 'velvet-hearth'
            ? new THREE.Color('#b64c6b')
            : new THREE.Color('#a04a6c');
      const hiiB =
        themeId === 'aurora-frost'
          ? new THREE.Color('#4d78cc')
          : themeId === 'velvet-hearth'
            ? new THREE.Color('#c87c4b')
            : new THREE.Color('#4378c4');
      out.copy(hiiA).lerp(hiiB, radNorm > 0.48 ? 0.62 : 0.22);
      return;
    }

    const core =
      themeId === 'aurora-frost'
        ? new THREE.Color('#8bb8db')
        : themeId === 'velvet-hearth'
          ? new THREE.Color('#b56c4c')
          : new THREE.Color('#b0824e');
    const mid =
      themeId === 'aurora-frost'
        ? new THREE.Color('#27628f')
        : themeId === 'velvet-hearth'
          ? new THREE.Color('#5a3975')
          : new THREE.Color('#244e8a');
    const outer =
      themeId === 'aurora-frost'
        ? new THREE.Color('#19386b')
        : themeId === 'velvet-hearth'
          ? new THREE.Color('#2b2c63')
          : new THREE.Color('#343273');

    if (radNorm < 0.3) {
      out.copy(core).lerp(mid, radNorm / 0.3);
    } else {
      out.copy(mid).lerp(outer, (radNorm - 0.3) / 0.7);
    }
  }

  private buildDiamondSparkles(): void {
    const count = 1500;
    const rand = seededRandom(71829);

    const treePositions = new Float32Array(count * 3);
    const galaxyPositions = new Float32Array(count * 3);
    const treeColors = new Float32Array(count * 3);
    const galaxyColors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const inDisk = new Float32Array(count);

    const palette = this.theme.lightColors.map((hex) => new THREE.Color(hex));
    // Authentic astrophotography 1st-magnitude star temperatures (Sirius blue, pure white, champagne gold, Betelgeuse amber)
    const galaxyStarTints = [
      new THREE.Color('#b8dcff'),
      new THREE.Color('#f4f8ff'),
      new THREE.Color('#ffe3b0'),
      new THREE.Color('#ffca96'),
    ];
    const tmp = new THREE.Vector3();

    for (let i = 0; i < count; i++) {
      const h = Math.pow(rand(), 0.85);
      const y = TREE_BASE_Y + 0.42 + h * (TREE_HEIGHT - 0.35);
      const r = treeRadiusAt(h) * (0.78 + rand() * 0.32);
      const theta = rand() * Math.PI * 2;

      treePositions[i * 3] = Math.cos(theta) * r;
      treePositions[i * 3 + 1] = y;
      treePositions[i * 3 + 2] = Math.sin(theta) * r;

      // Anchor 1st-magnitude diffraction-spike stars cleanly along the 2 primary spiral arms & surrounding deep sky
      if (i % 4 === 0) {
        const d = 9 + rand() * 14;
        const a = rand() * Math.PI * 2;
        const elev = (rand() - 0.5) * 13;
        tmp.set(Math.cos(a) * d, elev, Math.sin(a) * d);
        inDisk[i] = 0.0;
      } else {
        const arm = i % 2;
        const gR = 0.65 + Math.pow(rand(), 0.74) * 11.4;
        const spiralTwist = Math.log(1 + gR * 0.62) * 2.45;
        const gTheta = arm * Math.PI + spiralTwist + (rand() - 0.5) * 0.52;
        const gY = (rand() - 0.5) * (1.25 * Math.exp(-gR * 0.3) + 0.48);
        // Disk-local coordinates for coaxial rotation in shader
        tmp.set(Math.cos(gTheta) * gR, gY, Math.sin(gTheta) * gR);
        inDisk[i] = 1.0;
      }

      galaxyPositions[i * 3] = tmp.x;
      galaxyPositions[i * 3 + 1] = tmp.y;
      galaxyPositions[i * 3 + 2] = tmp.z;

      const tc = palette[i % palette.length];
      treeColors[i * 3] = tc.r;
      treeColors[i * 3 + 1] = tc.g;
      treeColors[i * 3 + 2] = tc.b;

      const gc = galaxyStarTints[i % galaxyStarTints.length];
      galaxyColors[i * 3] = gc.r;
      galaxyColors[i * 3 + 1] = gc.g;
      galaxyColors[i * 3 + 2] = gc.b;

      // Dramatic magnitude hierarchy: a select few blazing hero stars + many delicate pinpoint glints
      sizes[i] = i % 24 === 0 ? 2.1 + rand() * 1.15 : 0.55 + Math.pow(rand(), 2.4) * 1.75;
      phases[i] = rand();
    }

    this.sparkleGeometry = new THREE.BufferGeometry();
    this.sparkleGeometry.setAttribute('position', new THREE.BufferAttribute(treePositions, 3));
    this.sparkleGeometry.setAttribute('aGalaxyPos', new THREE.BufferAttribute(galaxyPositions, 3));
    this.sparkleGeometry.setAttribute('aColor', new THREE.BufferAttribute(treeColors, 3));
    this.sparkleGeometry.setAttribute('aGalaxyColor', new THREE.BufferAttribute(galaxyColors, 3));
    this.sparkleGeometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.sparkleGeometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    this.sparkleGeometry.setAttribute('aInDisk', new THREE.BufferAttribute(inDisk, 1));

    this.sparkleMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uBeat: { value: 0 },
        uReveal: { value: this.revealCurrent },
        uGalaxyTilt: { value: GALAXY_TILT_MATRIX },
        uGalaxyCenter: { value: GALAXY_CENTER },
      },
      vertexShader: SPARKLE_VERTEX_SHADER,
      fragmentShader: SPARKLE_FRAGMENT_SHADER,
    });

    this.scene.add(new THREE.Points(this.sparkleGeometry, this.sparkleMaterial));
  }

  /**
   * Whisper-thin champagne-gold silk guide wire hugging the softly draped pearl garland
   * (no rigid white plastic tubes — real twinkling fairy-bulb chains carry the illumination!).
   */
  private buildSilkGarland(): void {
    const steps = 240;
    const turns = 5.3;

    this.garlandMaterial = new THREE.ShaderMaterial({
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
        uReveal: { value: this.revealCurrent },
        uColor: { value: new THREE.Color(this.theme.ribbonColor) },
      },
      vertexShader: GARLAND_VERTEX_SHADER,
      fragmentShader: GARLAND_FRAGMENT_SHADER,
    });

    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const angle = t * Math.PI * 2 * turns;
      // Soft natural catenary swags draping gracefully between fir boughs
      const sag = -Math.abs(Math.sin(t * turns * Math.PI * 5.0)) * 0.135 * (1 - t * 0.58);
      const y = TREE_BASE_Y + 0.62 + t * (TREE_HEIGHT - 0.78) + sag;
      const r = treeRadiusAt(t) + 0.065;
      points.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    const tubeGeo = new THREE.TubeGeometry(curve, 260, 0.0055, 6, false);
    this.scene.add(new THREE.Mesh(tubeGeo, this.garlandMaterial));
  }

  /**
   * Softly draped champagne pearlescent bead garland nestled organically into the pine boughs.
   */
  private buildPearlGarland(): void {
    const turns = 5.3;
    const pearlCount = 440;
    const sphereGeo = new THREE.SphereGeometry(1, 14, 10);
    const pearlMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e8d7b8'),
      roughness: 0.28,
      metalness: 0.16,
      envMapIntensity: 1.15,
    });

    this.pearlMesh = new THREE.InstancedMesh(sphereGeo, pearlMat, pearlCount);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < pearlCount; i++) {
      const t = i / (pearlCount - 1);
      const angle = t * Math.PI * 2 * turns;
      const sag = -Math.abs(Math.sin(t * turns * Math.PI * 5.0)) * 0.135 * (1 - t * 0.58);
      const y = TREE_BASE_Y + 0.62 + t * (TREE_HEIGHT - 0.78) + sag;
      // Nestle slightly inward so natural fir tips peek organically over the garland
      const r = treeRadiusAt(t) + 0.065;

      const pos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
      const rhythm = 0.88 + 0.18 * Math.sin(i * 1.57);
      const radius = THREE.MathUtils.lerp(0.066, 0.028, Math.pow(t, 0.85)) * rhythm;

      this.pearlPositions.push(pos);
      this.pearlScales.push(radius);

      dummy.position.copy(pos);
      dummy.scale.setScalar(radius);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      this.pearlMesh.setMatrixAt(i, dummy.matrix);
    }

    this.pearlMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.pearlMesh);
  }

  private buildGoldenRibbon(): void {
    const count = 1750;
    const rand = seededRandom(88421);
    const treePositions = new Float32Array(count * 3);
    const galaxyPositions = new Float32Array(count * 3);
    const offsets = new Float32Array(count);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const turns = 6.2;
      const strand = i % 2 === 0 ? 0 : Math.PI;
      const angle = t * Math.PI * 2 * turns + strand;
      const y = TREE_BASE_Y + 0.45 + t * (TREE_HEIGHT - 0.5);
      const r = treeRadiusAt(t) + 0.16 + (rand() - 0.5) * 0.15;

      treePositions[i * 3] = Math.cos(angle) * r;
      treePositions[i * 3 + 1] = y + (rand() - 0.5) * 0.1;
      treePositions[i * 3 + 2] = Math.sin(angle) * r;

      // Delicate translucent cosmic dust orbits framing the Milky Way (disk-local coords for coaxial spin)
      const gAngle = t * Math.PI * 4 + strand;
      const ringR = i % 2 === 0 ? 4.6 + (rand() - 0.5) * 0.55 : 8.1 + (rand() - 0.5) * 0.7;
      galaxyPositions[i * 3] = Math.cos(gAngle) * ringR;
      galaxyPositions[i * 3 + 1] = (rand() - 0.5) * 0.35;
      galaxyPositions[i * 3 + 2] = Math.sin(gAngle) * ringR;

      offsets[i] = t;
      sizes[i] = 1.0 + rand() * 1.65;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(treePositions, 3));
    geo.setAttribute('aGalaxyPos', new THREE.BufferAttribute(galaxyPositions, 3));
    geo.setAttribute('aOffset', new THREE.BufferAttribute(offsets, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    this.ribbonMaterial = new THREE.ShaderMaterial({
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
        uReveal: { value: this.revealCurrent },
        uColor: { value: new THREE.Color(this.theme.ribbonColor) },
        uGalaxyTilt: { value: GALAXY_TILT_MATRIX },
        uGalaxyCenter: { value: GALAXY_CENTER },
      },
      vertexShader: RIBBON_VERTEX_SHADER,
      fragmentShader: RIBBON_FRAGMENT_SHADER,
    });

    this.scene.add(new THREE.Points(geo, this.ribbonMaterial));
  }

  private buildOrnaments(): void {
    const rand = seededRandom(55109);
    const colors = this.theme.ornamentColors.map((hex) => new THREE.Color(hex));
    const tmp = new THREE.Vector3();

    // 1A. High-Mirror Electroplated Glass Baubles (96 — crisp metallic reflections, zero plastic sheen!)
    const mirrorCount = 96;
    const sphereGeo = new THREE.SphereGeometry(1, 24, 18);
    const mirrorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.94,
      roughness: 0.07,
      envMapIntensity: 2.15,
    });
    this.baubleMesh = new THREE.InstancedMesh(sphereGeo, mirrorMat, mirrorCount);

    for (let i = 0; i < mirrorCount; i++) {
      const h = 0.06 + rand() * 0.84;
      const y = TREE_BASE_Y + 0.48 + h * (TREE_HEIGHT - 0.56);
      const r = treeRadiusAt(h) * (0.9 + rand() * 0.15);
      const theta = i * 2.399963 + rand() * 0.28;

      const treePos = new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);
      const gR = 2.8 + rand() * 6.4;
      const gTheta = theta + gR * 0.45;
      tmp.set(Math.cos(gTheta) * gR, (rand() - 0.5) * 1.4, Math.sin(gTheta) * gR);
      applyGalaxyTilt(tmp);

      // Rich size variety (some hero large mirror spheres + smaller tucked spheres)
      const isHero = i % 7 === 0;
      const scale = (isHero ? 0.115 : 0.064) + rand() * (isHero ? 0.045 : 0.048) * (1.08 - h * 0.4);
      const colorIndex = i % 3 === 0 ? 0 : i % 3 === 1 ? 3 : 2;
      this.baubles.push({
        treePos,
        galaxyPos: tmp.clone(),
        scale,
        phase: rand() * Math.PI * 2,
        colorIndex,
      });
      this.baubleMesh.setColorAt(i, colors[colorIndex]);
    }
    if (this.baubleMesh.instanceColor) this.baubleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.baubleMesh);

    // 1B. Deep Matte Velvet & Flocked Crimson/Bronze Baubles (78 — tactile light-absorbing contrast!)
    const velvetCount = 78;
    const velvetMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.08,
      roughness: 0.84,
      envMapIntensity: 0.42,
    });
    this.velvetBaubleMesh = new THREE.InstancedMesh(sphereGeo, velvetMat, velvetCount);

    for (let i = 0; i < velvetCount; i++) {
      const h = 0.07 + rand() * 0.82;
      const y = TREE_BASE_Y + 0.48 + h * (TREE_HEIGHT - 0.56);
      const r = treeRadiusAt(h) * (0.88 + rand() * 0.16);
      const theta = i * 2.399963 * 1.17 + 2.1 + rand() * 0.25;

      const treePos = new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);
      const gR = 3.0 + rand() * 6.0;
      const gTheta = theta + gR * 0.4;
      tmp.set(Math.cos(gTheta) * gR, (rand() - 0.5) * 1.4, Math.sin(gTheta) * gR);
      applyGalaxyTilt(tmp);

      const scale = 0.076 + rand() * 0.056 * (1.05 - h * 0.36);
      const colorIndex = i % 2 === 0 ? 1 : 2;
      this.velvetBaubles.push({
        treePos,
        galaxyPos: tmp.clone(),
        scale,
        phase: rand() * Math.PI * 2,
        colorIndex,
      });
      this.velvetBaubleMesh.setColorAt(i, colors[colorIndex]);
    }
    if (this.velvetBaubleMesh.instanceColor) this.velvetBaubleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.velvetBaubleMesh);

    // 1C. Tiny Brushed-Brass Bauble Crown Caps seated neatly atop every ornament sphere
    const capGeo = new THREE.CylinderGeometry(0.24, 0.3, 0.26, 10);
    const capMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d8b268'),
      metalness: 0.9,
      roughness: 0.22,
      envMapIntensity: 1.5,
    });
    this.baubleCapMesh = new THREE.InstancedMesh(capGeo, capMat, mirrorCount + velvetCount);
    this.scene.add(this.baubleCapMesh);

    // 2. Faceted Crystal Diamond Drops (64 — shrink to tiny glittering cosmic dust shards in Galaxy mode)
    const crystalCount = 64;
    const crystalGeo = new THREE.OctahedronGeometry(1, 0);
    crystalGeo.scale(0.62, 1.38, 0.62);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.94,
      roughness: 0.08,
      envMapIntensity: 1.85,
    });
    this.crystalMesh = new THREE.InstancedMesh(crystalGeo, crystalMat, crystalCount);

    for (let i = 0; i < crystalCount; i++) {
      const h = 0.09 + rand() * 0.84;
      const y = TREE_BASE_Y + 0.45 + h * (TREE_HEIGHT - 0.55);
      const r = treeRadiusAt(h) * (0.95 + rand() * 0.14);
      const theta = i * 2.399963 * 1.31 + 1.1;

      const treePos = new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);
      const gR = 3.4 + rand() * 6.4;
      const gTheta = theta * 1.2;
      tmp.set(Math.cos(gTheta) * gR, (rand() - 0.5) * 1.6, Math.sin(gTheta) * gR);
      applyGalaxyTilt(tmp);

      const scale = 0.068 + rand() * 0.05;
      const colorIndex = i % 2 === 0 ? 0 : 3;
      this.crystals.push({
        treePos,
        galaxyPos: tmp.clone(),
        scale,
        phase: rand() * Math.PI * 2,
        colorIndex,
      });
      this.crystalMesh.setColorAt(i, colors[colorIndex]);
    }
    if (this.crystalMesh.instanceColor) this.crystalMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.crystalMesh);
  }

  private buildClassicChristmasElements(): void {
    this.curatedAssetsRig = buildCuratedLuxuryAssets(TREE_BASE_Y, this.theme);
    this.scene.add(this.curatedAssetsRig.group);
  }

  private buildStarbursts(): void {
    this.starburstRig = buildStarburstOrnaments(
      TREE_BASE_Y,
      TREE_HEIGHT,
      treeRadiusAt,
      this.theme
    );
    this.scene.add(this.starburstRig.group);
  }

  /**
   * 3,100 dense warm champagne micro fairy-light LEDs:
   * - 1,050 strung tightly in dual gracefully-draped swags framing the pearl garland
   * - 2,050 scattered deep and shallow across the dark fir canopy for real nocturnal sparkle
   */
  private buildFairyLights(): void {
    const swagCount = 1050;
    const canopyCount = 2050;
    const count = swagCount + canopyCount;
    const rand = seededRandom(90317);
    const geo = new THREE.SphereGeometry(0.0145, 6, 5);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
    });
    const tmp = new THREE.Vector3();

    this.bulbMesh = new THREE.InstancedMesh(geo, mat, count);
    const turns = 5.3;

    // 1. Draped twin micro-bulb chains accompanying the pearl garland
    for (let i = 0; i < swagCount; i++) {
      const t = (i / (swagCount - 1)) * 0.985;
      const railSign = i % 2 === 0 ? 1 : -1;
      const angle = t * Math.PI * 2 * turns + (rand() - 0.5) * 0.03;
      const sag = -Math.abs(Math.sin(t * turns * Math.PI * 5.0)) * 0.135 * (1 - t * 0.58);
      const yOff = railSign * 0.088 * (1 - t * 0.45) + (rand() - 0.5) * 0.025;
      const y = TREE_BASE_Y + 0.62 + t * (TREE_HEIGHT - 0.78) + sag + yOff;
      const r = treeRadiusAt(t) + 0.082 + (rand() - 0.5) * 0.03;

      const treePos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
      const gR = 1.6 + rand() * 9.4;
      const gTheta = angle * 1.2;
      tmp.set(Math.cos(gTheta) * gR, (rand() - 0.5) * 1.5, Math.sin(gTheta) * gR);
      applyGalaxyTilt(tmp);

      this.bulbs.push({
        treePos,
        galaxyPos: tmp.clone(),
        phase: t * 24.0 + rand() * 1.2,
        speed: 1.5 + rand() * 2.2,
        colorIndex: i % 3,
        normY: t,
      });
    }

    // 2. Deep & outer canopy starry warm fairy-light sea
    for (let i = 0; i < canopyCount; i++) {
      const h = 0.025 + Math.pow(i / canopyCount, 0.8) * 0.945;
      const y = TREE_BASE_Y + 0.4 + h * (TREE_HEIGHT - 0.42);
      const r = treeRadiusAt(h) * (0.84 + rand() * 0.24);
      const theta = i * 2.399963 * 1.7 + rand() * 0.38;

      const treePos = new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);
      const gR = 1.4 + rand() * 9.6;
      const gTheta = theta * 1.4;
      tmp.set(Math.cos(gTheta) * gR, (rand() - 0.5) * 1.6, Math.sin(gTheta) * gR);
      applyGalaxyTilt(tmp);

      this.bulbs.push({
        treePos,
        galaxyPos: tmp.clone(),
        phase: rand() * Math.PI * 2,
        speed: 1.3 + rand() * 2.6,
        colorIndex: i % 3,
        normY: h,
      });
    }
    this.scene.add(this.bulbMesh);
  }

  private buildCrownStar(): void {
    const apexY = TREE_BASE_Y + TREE_HEIGHT + 0.38;
    this.crownStarRig = buildLuxuryCrownStar(apexY, this.theme);
    this.starGroup = this.crownStarRig.starGroup;

    this.starFlareMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uBeat: { value: 0 },
        uMorph: { value: 0 },
        uColor: { value: new THREE.Color(this.theme.starColor) },
      },
      vertexShader: STARFLARE_VERTEX_SHADER,
      fragmentShader: STARFLARE_FRAGMENT_SHADER,
    });
    this.starFlareMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), this.starFlareMaterial);
    this.scene.add(this.starFlareMesh);
    this.scene.add(this.crownStarRig.finialGroup);
    this.scene.add(this.starGroup);
  }

  private buildSnowfall(): void {
    const fineSnowCount = 1900;
    const crystalFlakeCount = 420;
    const bokehFlakeCount = 260;
    const snowCount = fineSnowCount + crystalFlakeCount + bokehFlakeCount;
    const emberCount = 360;
    const count = snowCount + emberCount;
    const rand = seededRandom(77331);

    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const speeds = new Float32Array(count);
    const phases = new Float32Array(count);
    const isEmber = new Float32Array(count);
    const shapes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ember = i >= snowCount;
      let shape = 0.0;
      let r = 0;

      if (ember) {
        r = 0.6 + Math.sqrt(rand()) * 5.2;
      } else if (i < fineSnowCount) {
        shape = 0.0; // Distant & ambient pinpoint winter flurries
        r = 1.2 + Math.sqrt(rand()) * 20.0;
      } else if (i < fineSnowCount + crystalFlakeCount) {
        shape = 1.0; // Crisp rotating 6-point crystal snowflakes around the tree & mid-foreground
        r = 1.6 + Math.sqrt(rand()) * 12.5;
      } else {
        shape = 2.0; // Cinema foreground bokeh large snowflakes drifting near lens
        r = 4.2 + Math.sqrt(rand()) * 11.5;
      }

      const theta = rand() * Math.PI * 2;
      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = ember ? -4.2 + rand() * 11.0 : -5.5 + rand() * 17.5;
      positions[i * 3 + 2] = Math.sin(theta) * r;
      scales[i] = shape > 0.5 ? 0.38 + rand() * 0.62 : 0.25 + rand() * 0.75;
      speeds[i] = rand();
      phases[i] = rand();
      isEmber[i] = ember ? 1.0 : 0.0;
      shapes[i] = shape;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aIsEmber', new THREE.BufferAttribute(isEmber, 1));
    geo.setAttribute('aShape', new THREE.BufferAttribute(shapes, 1));

    this.snowMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uTreble: { value: 0 },
        uSnowColor: { value: new THREE.Color(this.theme.snowColor) },
        uEmberColor: { value: new THREE.Color(this.theme.ribbonColor) },
      },
      vertexShader: SNOW_VERTEX_SHADER,
      fragmentShader: SNOW_FRAGMENT_SHADER,
    });

    this.scene.add(new THREE.Points(geo, this.snowMaterial));
  }

  public async updatePhotos(items: PhotoViewItem[]): Promise<void> {
    const token = ++this.photoSyncToken;
    const active = items.slice(0, MAX_ACTIVE_POLAROIDS);
    const activeIds = new Set(active.map((p) => p.id));

    for (const [id, node] of this.polaroidNodes.entries()) {
      if (!activeIds.has(id)) {
        this.polaroidRoot.remove(node.group);
        node.frontTexture.dispose();
        node.frontMaterial.dispose();
        node.haloMaterial.dispose();
        this.polaroidNodes.delete(id);
      }
    }

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    for (let i = 0; i < active.length; i++) {
      const item = active[i];
      const signature = `${item.thumbUrl}|${item.caption}|${item.date}`;
      const existing = this.polaroidNodes.get(item.id);
      const layout = this.computePolaroidLayout(i, active.length);

      if (existing) {
        existing.treePos.copy(layout.treePos);
        existing.treeRot.copy(layout.treeRot);
        existing.galaxyPos.copy(layout.galaxyPos);
        existing.leoStarIndex = layout.leoStarIndex;

        if (existing.signature !== signature) {
          const nextTex = await createPolaroidTexture(item.thumbUrl, item.caption, item.date, maxAniso);
          if (this.disposed || token !== this.photoSyncToken) {
            nextTex.dispose();
            return;
          }
          existing.frontTexture.dispose();
          existing.frontTexture = nextTex;
          existing.frontMaterial.map = nextTex;
          existing.frontMaterial.needsUpdate = true;
          existing.signature = signature;
        }
        continue;
      }

      const frontTexture = await createPolaroidTexture(item.thumbUrl, item.caption, item.date, maxAniso);
      if (this.disposed || token !== this.photoSyncToken) {
        frontTexture.dispose();
        return;
      }

      const group = new THREE.Group();
      const frontMaterial = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#f7efe2'),
        map: frontTexture,
        toneMapped: true,
        transparent: true,
        depthWrite: true,
      });

      const frontMesh = new THREE.Mesh(this.polaroidGeometry, frontMaterial);
      frontMesh.userData.photoId = item.id;
      frontMesh.renderOrder = 12;

      const backMesh = new THREE.Mesh(this.polaroidGeometry, this.polaroidBackMaterial);
      backMesh.rotation.y = Math.PI;
      backMesh.position.z = -0.012;
      backMesh.userData.photoId = item.id;
      backMesh.renderOrder = 12;

      const clasp = new THREE.Mesh(this.claspGeometry, this.claspMaterial);
      clasp.position.set(0, 0.63, 0.004);
      clasp.userData.photoId = item.id;
      clasp.renderOrder = 13;

      // Subtle starlight back-halo that blooms softly behind each Polaroid only in Galaxy mode
      const haloMaterial = new THREE.MeshBasicMaterial({
        map: this.softGlowTexture,
        color: new THREE.Color('#dfe8f8'),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const haloMesh = new THREE.Mesh(this.polaroidHaloGeometry, haloMaterial);
      haloMesh.position.z = -0.028;
      haloMesh.renderOrder = 11;

      group.add(frontMesh, backMesh, clasp, haloMesh);
      group.position.copy(layout.treePos);
      group.rotation.copy(layout.treeRot);

      this.polaroidRoot.add(group);
      this.polaroidNodes.set(item.id, {
        id: item.id,
        group,
        frontMesh,
        frontMaterial,
        frontTexture,
        haloMaterial,
        treePos: layout.treePos,
        treeRot: layout.treeRot,
        galaxyPos: layout.galaxyPos,
        leoStarIndex: layout.leoStarIndex,
        phase: (i * 1.37) % (Math.PI * 2),
        hoverAmount: 0,
        signature,
      });
    }
  }

  private computePolaroidLayout(index: number, total: number): {
    treePos: THREE.Vector3;
    treeRot: THREE.Euler;
    galaxyPos: THREE.Vector3;
    leoStarIndex: number;
  } {
    const frac = total <= 1 ? 0.45 : index / Math.max(1, total - 1);
    const h = 0.14 + frac * 0.66;
    const y = TREE_BASE_Y + 0.45 + h * (TREE_HEIGHT - 0.55);
    const r = treeRadiusAt(h) + 0.46;
    const angle = index * 2.399963 + 0.45;

    const treePos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
    const lookObj = new THREE.Object3D();
    lookObj.position.copy(treePos);
    lookObj.lookAt(Math.cos(angle) * (r + 5), y + 0.35, Math.sin(angle) * (r + 5));
    const treeRot = lookObj.rotation.clone();
    treeRot.z += ((index % 3) - 1) * 0.08;

    // Anchor the first 9 Polaroid memories directly beneath Leo's 9 principal stars so each
    // Polaroid's golden clasp hangs right on a star of the Lion; overflow photos orbit gently outside!
    let galaxyPos: THREE.Vector3;
    let leoStarIndex = -1;
    if (index < LEO_PHOTO_STAR_ORDER.length) {
      const starIdx = LEO_PHOTO_STAR_ORDER[index];
      leoStarIndex = starIdx;
      const anchor = this.getScaledLeoStarPos(starIdx, new THREE.Vector3());
      // Hang Polaroid neatly from the star slightly forward of the constellation ribbon plane
      galaxyPos = new THREE.Vector3(anchor.x, anchor.y - 0.62 * this.galaxyCardScale, anchor.z + 0.42);
    } else {
      const extraIdx = index - LEO_PHOTO_STAR_ORDER.length;
      const extraTotal = Math.max(1, total - LEO_PHOTO_STAR_ORDER.length);
      const gAngle = (extraIdx / extraTotal) * Math.PI * 2 + 0.5;
      const ringRadius = (8.4 + (extraIdx % 2) * 1.1) * this.leoLayoutScale;
      const localOrbit = new THREE.Vector3(
        Math.cos(gAngle) * ringRadius,
        0.4 + Math.sin(extraIdx * 1.7) * 0.9,
        Math.sin(gAngle) * ringRadius
      );
      galaxyPos = applyGalaxyTilt(localOrbit);
    }

    return { treePos, treeRot, galaxyPos, leoStarIndex };
  }

  public setTheme(themeId: ThemeId): void {
    const next = THEMES[themeId];
    this.theme = next;

    this.scene.fog = new THREE.FogExp2(next.fogColor, 0.017);
    this.skyMaterial.uniforms.uTopColor.value.set(next.bgTop);
    this.skyMaterial.uniforms.uBottomColor.value.set(next.bgBottom);
    this.skyMaterial.uniforms.uAuroraColor.value.set(next.needleColors[3]);
    this.garlandMaterial.uniforms.uColor.value.set(next.ribbonColor);
    this.ribbonMaterial.uniforms.uColor.value.set(next.ribbonColor);
    this.snowMaterial.uniforms.uSnowColor.value.set(next.snowColor);
    this.snowMaterial.uniforms.uEmberColor.value.set(next.ribbonColor);
    this.treeCoreLight.color.set(next.lightColors[0]);
    this.baseWarmLight.color.set(next.lightColors[0]);

    this.snowGroundRig.updateTheme(next);
    this.giftClusterRig.updateTheme(themeId);
    this.curatedAssetsRig.updateTheme(next);
    this.starburstRig.updateTheme(next);
    this.crownStarRig.updateTheme(next);
    this.ringLightsRig.updateTheme(next);
    this.starFlareMaterial.uniforms.uColor.value.set(next.starColor);
    const corePalette = this.getGalacticCoreColors(themeId);
    for (const mat of this.galacticCoreMaterials) {
      mat.uniforms.uCoreColor.value.copy(corePalette.core);
      mat.uniforms.uArmColor.value.copy(corePalette.arm);
      mat.uniforms.uHiiColor.value.copy(corePalette.hii);
      mat.uniforms.uOuterColor.value.copy(corePalette.outer);
    }
    const constColors = this.getConstellationColors(themeId);
    this.constellationMaterial.uniforms.uColor.value.copy(constColors.base);
    this.constellationMaterial.uniforms.uHighlightColor.value.copy(constColors.highlight);
    const meteorColors = this.getMeteorColors(themeId);
    for (const m of this.meteors) {
      m.material.uniforms.uHeadColor.value.copy(meteorColors.head);
      m.material.uniforms.uTailColor.value.copy(meteorColors.tail);
    }

    // Update physical sculpted pine canopy & dark interior core colors
    this.innerCoreMaterial.color.copy(this.computeInnerCoreColor(themeId));
    const boughPalette = this.computeBoughPalette(themeId);
    const bCol = new THREE.Color();
    for (let i = 0; i < this.boughColorIndex.length; i++) {
      bCol.copy(boughPalette[this.boughColorIndex[i]]).multiplyScalar(this.boughShades[i]);
      this.boughMesh.setColorAt(i, bCol);
    }
    if (this.boughMesh.instanceColor) this.boughMesh.instanceColor.needsUpdate = true;

    const pearlMat = this.pearlMesh.material as THREE.MeshStandardMaterial;
    pearlMat.color.set(
      themeId === 'aurora-frost' ? '#dceaf7' : themeId === 'velvet-hearth' ? '#ebd4be' : '#e6d5b8'
    );

    const needlePalette = next.needleColors.map((hex) => new THREE.Color(hex));
    const tAttr = this.foliageGeometry.getAttribute('aTreeColor') as THREE.BufferAttribute;
    const gAttr = this.foliageGeometry.getAttribute('aGalaxyColor') as THREE.BufferAttribute;
    const rand = seededRandom(20261225);
    const cTmp = new THREE.Color();

    for (let i = 0; i < tAttr.count; i++) {
      const shade = 0.7 + rand() * 0.44;
      const tCol = needlePalette[this.foliageColorIndex[i]];
      tAttr.setXYZ(i, tCol.r * shade, tCol.g * shade, tCol.b * shade);

      this.computeDeepGalaxyColor(this.foliageGalaxyRad[i], rand(), themeId, cTmp);
      gAttr.setXYZ(i, cTmp.r, cTmp.g, cTmp.b);
    }
    tAttr.needsUpdate = true;
    gAttr.needsUpdate = true;

    const nebAttr = this.nebulaGeometry.getAttribute('aColor') as THREE.BufferAttribute;
    for (let i = 0; i < nebAttr.count; i++) {
      this.computeNebulaWispColor(this.nebulaRadNorm[i], themeId, this.nebulaIsHII[i] > 0, cTmp);
      nebAttr.setXYZ(i, cTmp.r, cTmp.g, cTmp.b);
    }
    nebAttr.needsUpdate = true;

    const spPalette = next.lightColors.map((hex) => new THREE.Color(hex));
    const spAttr = this.sparkleGeometry.getAttribute('aColor') as THREE.BufferAttribute;
    for (let i = 0; i < spAttr.count; i++) {
      const c = spPalette[i % spPalette.length];
      spAttr.setXYZ(i, c.r, c.g, c.b);
    }
    spAttr.needsUpdate = true;

    const ornPalette = next.ornamentColors.map((hex) => new THREE.Color(hex));
    for (let i = 0; i < this.baubles.length; i++) {
      this.baubleMesh.setColorAt(i, ornPalette[this.baubles[i].colorIndex]);
    }
    if (this.baubleMesh.instanceColor) this.baubleMesh.instanceColor.needsUpdate = true;

    for (let i = 0; i < this.velvetBaubles.length; i++) {
      this.velvetBaubleMesh.setColorAt(i, ornPalette[this.velvetBaubles[i].colorIndex]);
    }
    if (this.velvetBaubleMesh.instanceColor) this.velvetBaubleMesh.instanceColor.needsUpdate = true;

    for (let i = 0; i < this.crystals.length; i++) {
      this.crystalMesh.setColorAt(i, ornPalette[this.crystals[i].colorIndex]);
    }
    if (this.crystalMesh.instanceColor) this.crystalMesh.instanceColor.needsUpdate = true;
  }

  public setMode(mode: TreeMode): void {
    this.targetMorph = mode === 'galaxy' ? 1 : 0;
    if (!this.focusedPhotoId) {
      const width = this.container.clientWidth;
      const height = this.container.clientHeight;
      const aspect = width / Math.max(1, height);
      this.updateResponsiveLeoScale(aspect);
      const baseZ = aspect < 0.72 ? 22.6 : aspect < 1.0 ? 17.4 : 15.2;

      if (mode === 'galaxy') {
        const galaxyZ = aspect < 0.72 ? 25.5 : aspect < 1.0 ? 20.2 : baseZ + 1.2;
        const galaxyY = aspect < 0.72 ? 4.4 : 3.8;
        this.cameraGoalPos.set(0, galaxyY, galaxyZ);
        this.cameraGoalTarget.copy(GALAXY_CENTER);
        this.userTookGalaxyCamera = false;
        this.galaxySwayTime = 0;
      } else {
        this.cameraGoalPos.set(0, aspect < 0.72 ? 1.05 : 1.08, baseZ);
        this.cameraGoalTarget.set(0, aspect < 0.72 ? 0.05 : -0.28, 0);
        this.userTookGalaxyCamera = false;
      }
      this.cameraAnimating = true;
    }
  }

  public triggerEntrance(): void {
    this.revealTarget = 1.15;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    this.applyResponsiveOverviewCamera(width, height, false);
    this.cameraGoalPos.copy(this.savedOverviewPos);
    this.cameraGoalTarget.copy(this.savedOverviewTarget);
    this.cameraAnimating = true;
  }

  public focusPhoto(photoId: string): void {
    const node = this.polaroidNodes.get(photoId);
    if (!node) return;

    if (!this.focusedPhotoId) {
      this.savedOverviewPos.copy(this.camera.position);
      this.savedOverviewTarget.copy(this.controls.target);
    }

    this.focusedPhotoId = photoId;
    this.controls.autoRotate = false;

    const worldPos = new THREE.Vector3();
    node.group.getWorldPosition(worldPos);
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(node.group.quaternion).normalize();

    this.cameraGoalPos.copy(worldPos).addScaledVector(forward, 3.35);
    this.cameraGoalPos.y += 0.1;
    this.cameraGoalTarget.copy(worldPos);
    this.cameraAnimating = true;
  }

  public unfocusPhoto(): void {
    if (!this.focusedPhotoId) return;
    this.focusedPhotoId = null;
    this.userTookGalaxyCamera = false;
    this.controls.autoRotate = !this.reducedMotion && this.targetMorph < 0.5;
    this.cameraGoalPos.copy(this.savedOverviewPos);
    this.cameraGoalTarget.copy(this.savedOverviewTarget);
    this.cameraAnimating = true;
  }

  public captureSnapshot(): string {
    this.composer.render();
    return this.renderer.domElement.toDataURL('image/png');
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerup', this.handlePointerUp);
    this.controls.addEventListener('start', this.handleControlStart);
  }

  private handleControlStart = (): void => {
    this.cameraAnimating = false;
    if (this.targetMorph > 0.5) {
      this.userTookGalaxyCamera = true;
    }
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);

    this.deepStarMaterial.uniforms.uPixelRatio.value = dpr;
    this.foliageMaterial.uniforms.uPixelRatio.value = dpr;
    this.nebulaMaterial.uniforms.uPixelRatio.value = dpr;
    this.dustLaneMaterial.uniforms.uPixelRatio.value = dpr;
    this.sparkleMaterial.uniforms.uPixelRatio.value = dpr;
    this.ribbonMaterial.uniforms.uPixelRatio.value = dpr;
    this.snowMaterial.uniforms.uPixelRatio.value = dpr;
    this.snowGroundRig.setPixelRatio(dpr);
    this.updateResponsiveLeoScale(width / height);
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    } else if (!this.disposed && this.rafId === null) {
      this.lastFrameMs = performance.now();
      this.animate(this.lastFrameMs);
    }
  };

  private updatePointerNdc(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickPolaroidId(): string | null {
    if (this.polaroidNodes.size === 0) return null;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const targets: THREE.Object3D[] = [];
    for (const node of this.polaroidNodes.values()) {
      targets.push(node.frontMesh);
    }
    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length === 0) return null;
    return (hits[0].object.userData.photoId as string) ?? null;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY, time: performance.now() };
    this.updatePointerNdc(e);
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (e.pointerType !== 'mouse') return;
    this.updatePointerNdc(e);
    const hitId = this.pickPolaroidId();
    this.hoveredPhotoId = hitId;
    this.renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    const dt = performance.now() - this.pointerDownPos.time;
    if (Math.hypot(dx, dy) < 6 && dt < 340) {
      this.updatePointerNdc(e);
      const hitId = this.pickPolaroidId();
      if (hitId) {
        this.focusPhoto(hitId);
        this.callbacks.onPhotoSelect(hitId);
      }
    }
  };

  private animate = (nowMs: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min((nowMs - this.lastFrameMs) * 0.001, 0.05);
    this.lastFrameMs = nowMs;
    this.elapsedSec += dt;

    const audio = this.audio.sample(this.elapsedSec);

    this.currentMorph += (this.targetMorph - this.currentMorph) * Math.min(1, dt * 2.8);
    this.revealCurrent += (this.revealTarget - this.revealCurrent) * Math.min(1, dt * 1.65);
    const smoothMorph =
      this.currentMorph * this.currentMorph * (3 - 2 * this.currentMorph);

    this.skyMaterial.uniforms.uTime.value = this.elapsedSec;
    this.skyMaterial.uniforms.uMorph.value = smoothMorph;

    this.deepStarMaterial.uniforms.uTime.value = this.elapsedSec;
    this.deepStarMaterial.uniforms.uMorph.value = smoothMorph;

    // Music-driven & serene ambient cosmic radial density wave sweeping outward across the Milky Way
    if (smoothMorph > 0.5) {
      const beatTrigger = audio.beatPulse > 0.44 && this.elapsedSec - this.lastGalaxyWaveTime > 1.25;
      const ambientTrigger = this.elapsedSec - this.lastGalaxyWaveTime > 5.8;
      if (
        (beatTrigger || ambientTrigger) &&
        (this.galaxyWaveProgress < 0 || this.galaxyWaveProgress > 0.72)
      ) {
        this.galaxyWaveProgress = 0;
        this.lastGalaxyWaveTime = this.elapsedSec;
      }
      if (this.galaxyWaveProgress >= 0) {
        this.galaxyWaveProgress += dt * 0.64;
        if (this.galaxyWaveProgress > 1.38) {
          this.galaxyWaveProgress = -1;
        }
      }
    } else {
      this.galaxyWaveProgress = -1;
    }

    this.foliageMaterial.uniforms.uTime.value = this.elapsedSec;
    this.foliageMaterial.uniforms.uMorph.value = this.currentMorph;
    this.foliageMaterial.uniforms.uEnergy.value = audio.energy;
    this.foliageMaterial.uniforms.uBeat.value = audio.beatPulse;
    this.foliageMaterial.uniforms.uReveal.value = this.revealCurrent;
    this.foliageMaterial.uniforms.uWaveProgress.value = this.galaxyWaveProgress;

    this.nebulaMaterial.uniforms.uTime.value = this.elapsedSec;
    this.nebulaMaterial.uniforms.uMorph.value = smoothMorph;
    this.nebulaMaterial.uniforms.uMid.value = audio.mid;
    this.nebulaMaterial.uniforms.uWaveProgress.value = this.galaxyWaveProgress;
    this.dustLaneMaterial.uniforms.uTime.value = this.elapsedSec;
    this.dustLaneMaterial.uniforms.uMorph.value = smoothMorph;

    this.sparkleMaterial.uniforms.uTime.value = this.elapsedSec;
    this.sparkleMaterial.uniforms.uMorph.value = this.currentMorph;
    this.sparkleMaterial.uniforms.uMid.value = audio.mid;
    this.sparkleMaterial.uniforms.uTreble.value = audio.treble;
    this.sparkleMaterial.uniforms.uBeat.value = audio.beatPulse;
    this.sparkleMaterial.uniforms.uReveal.value = this.revealCurrent;

    this.garlandMaterial.uniforms.uTime.value = this.elapsedSec;
    this.garlandMaterial.uniforms.uMorph.value = smoothMorph;
    this.garlandMaterial.uniforms.uMid.value = audio.mid;
    this.garlandMaterial.uniforms.uBeat.value = audio.beatPulse;
    this.garlandMaterial.uniforms.uReveal.value = this.revealCurrent;

    this.ribbonMaterial.uniforms.uTime.value = this.elapsedSec;
    this.ribbonMaterial.uniforms.uMorph.value = this.currentMorph;
    this.ribbonMaterial.uniforms.uMid.value = audio.mid;
    this.ribbonMaterial.uniforms.uBeat.value = audio.beatPulse;
    this.ribbonMaterial.uniforms.uReveal.value = this.revealCurrent;

    this.snowMaterial.uniforms.uTime.value = this.elapsedSec;
    this.snowMaterial.uniforms.uMorph.value = smoothMorph;
    this.snowMaterial.uniforms.uTreble.value = audio.treble;

    // Tapered ionized-tail shooting stars arcing across the visible upper sky in Galaxy mode
    const rand = seededRandom(Math.floor(this.elapsedSec * 1000) + 29);
    const beatMeteorBoost =
      smoothMorph > 0.65 &&
      audio.beatPulse > 0.72 &&
      this.elapsedSec - this.lastMeteorBeatBoost > 2.8;
    let boostedOne = false;

    for (const m of this.meteors) {
      if (smoothMorph < 0.3) {
        m.mesh.visible = false;
        m.material.uniforms.uOpacity.value = 0;
        continue;
      }
      if (m.cooldown > 0) {
        if (beatMeteorBoost && !boostedOne && m.cooldown > 0.35) {
          m.cooldown = 0.12;
          boostedOne = true;
          this.lastMeteorBeatBoost = this.elapsedSec;
        }
        m.cooldown -= dt;
        m.mesh.visible = false;
        m.material.uniforms.uOpacity.value = 0;
        continue;
      }
      m.progress += dt * m.speed;
      const frac = m.progress / m.maxTravel;
      if (frac >= 1) {
        this.resetMeteor(m, rand);
        m.cooldown = 0.85 + rand() * 2.4;
        m.mesh.visible = false;
        m.material.uniforms.uOpacity.value = 0;
        continue;
      }

      this.meteorHeadVec.copy(m.start).addScaledVector(m.dir, m.progress);
      const tailLen = m.length * Math.sin(frac * Math.PI);
      this.meteorTailVec.copy(this.meteorHeadVec).addScaledVector(m.dir, -tailLen);

      // Compute camera-facing ribbon side vector so the tapered comet trail stays razor-crisp at any angle
      this.meteorViewVec.copy(this.camera.position).sub(this.meteorHeadVec).normalize();
      this.meteorSideVec.crossVectors(m.dir, this.meteorViewVec);
      if (this.meteorSideVec.lengthSq() < 1e-4) {
        this.meteorSideVec.set(0, 1, 0);
      } else {
        this.meteorSideVec.normalize();
      }
      const halfW = m.width * (0.75 + 0.35 * Math.sin(frac * Math.PI));
      this.meteorSideVec.multiplyScalar(halfW);

      const posAttr = m.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      posAttr.setXYZ(
        0,
        this.meteorTailVec.x - this.meteorSideVec.x,
        this.meteorTailVec.y - this.meteorSideVec.y,
        this.meteorTailVec.z - this.meteorSideVec.z
      );
      posAttr.setXYZ(
        1,
        this.meteorTailVec.x + this.meteorSideVec.x,
        this.meteorTailVec.y + this.meteorSideVec.y,
        this.meteorTailVec.z + this.meteorSideVec.z
      );
      posAttr.setXYZ(
        2,
        this.meteorHeadVec.x - this.meteorSideVec.x,
        this.meteorHeadVec.y - this.meteorSideVec.y,
        this.meteorHeadVec.z - this.meteorSideVec.z
      );
      posAttr.setXYZ(
        3,
        this.meteorHeadVec.x + this.meteorSideVec.x,
        this.meteorHeadVec.y + this.meteorSideVec.y,
        this.meteorHeadVec.z + this.meteorSideVec.z
      );
      posAttr.needsUpdate = true;

      m.mesh.visible = true;
      m.material.uniforms.uOpacity.value = Math.sin(frac * Math.PI) * 0.88 * smoothMorph;
    }

    // Sculpted physical fir canopy & pearl garland smoothly recede when transforming into the Milky Way
    const treeSolidVis = Math.max(0, 1 - smoothMorph * 1.48);
    this.boughGroup.visible = treeSolidVis > 0.01;
    if (this.boughGroup.visible) {
      const breath = 1 + audio.energy * 0.012 + audio.beatPulse * 0.015;
      this.boughGroup.scale.set(
        treeSolidVis * breath,
        treeSolidVis,
        treeSolidVis * breath
      );
      this.boughGroup.rotation.y = Math.sin(this.elapsedSec * 0.35) * 0.012;
    }

    this.pearlMesh.visible = treeSolidVis > 0.01;
    if (this.pearlMesh.visible) {
      const pearlPulse = (1 + audio.beatPulse * 0.04) * treeSolidVis;
      for (let i = 0; i < this.pearlPositions.length; i++) {
        this.dummy.position.copy(this.pearlPositions[i]);
        this.dummy.scale.setScalar(this.pearlScales[i] * pearlPulse);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.pearlMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.pearlMesh.instanceMatrix.needsUpdate = true;
    }

    this.starburstRig.updateMorph(smoothMorph, this.elapsedSec, audio.mid, audio.beatPulse);
    this.snowGroundRig.updateMorph(smoothMorph, this.elapsedSec, audio.energy, audio.beatPulse);
    this.giftClusterRig.updateMorph(smoothMorph, this.elapsedSec);
    this.curatedAssetsRig.updateMorph(smoothMorph, this.elapsedSec);

    // High-mirror glass baubles + matte velvet baubles + brass crown caps (dissolve cleanly in Galaxy mode!)
    const baubleVisibility = Math.max(0, 1 - smoothMorph * 1.45);
    this.baubleMesh.visible = baubleVisibility > 0.01;
    this.velvetBaubleMesh.visible = baubleVisibility > 0.01;
    this.baubleCapMesh.visible = baubleVisibility > 0.01;
    if (this.baubleMesh.visible) {
      const pulse = 1 + audio.bass * 0.06 + audio.beatPulse * 0.05;
      let capIdx = 0;

      for (let i = 0; i < this.baubles.length; i++) {
        const b = this.baubles[i];
        this.tempPos.lerpVectors(b.treePos, b.galaxyPos, smoothMorph * 0.45);
        this.tempPos.y += Math.sin(this.elapsedSec * 1.15 + b.phase) * 0.022;
        const rScaled = b.scale * pulse * baubleVisibility;

        this.dummy.position.copy(this.tempPos);
        this.dummy.scale.setScalar(rScaled);
        this.dummy.rotation.set(0, this.elapsedSec * 0.35 + b.phase, 0);
        this.dummy.updateMatrix();
        this.baubleMesh.setMatrixAt(i, this.dummy.matrix);

        // Seat brass cap right atop each glass sphere
        this.dummy.position.set(this.tempPos.x, this.tempPos.y + rScaled * 1.02, this.tempPos.z);
        this.dummy.scale.setScalar(rScaled);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.baubleCapMesh.setMatrixAt(capIdx++, this.dummy.matrix);
      }
      this.baubleMesh.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < this.velvetBaubles.length; i++) {
        const b = this.velvetBaubles[i];
        this.tempPos.lerpVectors(b.treePos, b.galaxyPos, smoothMorph * 0.45);
        this.tempPos.y += Math.cos(this.elapsedSec * 1.05 + b.phase) * 0.02;
        const rScaled = b.scale * pulse * baubleVisibility;

        this.dummy.position.copy(this.tempPos);
        this.dummy.scale.setScalar(rScaled);
        this.dummy.rotation.set(0, this.elapsedSec * 0.25 + b.phase, 0);
        this.dummy.updateMatrix();
        this.velvetBaubleMesh.setMatrixAt(i, this.dummy.matrix);

        this.dummy.position.set(this.tempPos.x, this.tempPos.y + rScaled * 1.02, this.tempPos.z);
        this.dummy.scale.setScalar(rScaled);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.baubleCapMesh.setMatrixAt(capIdx++, this.dummy.matrix);
      }
      this.velvetBaubleMesh.instanceMatrix.needsUpdate = true;
      this.baubleCapMesh.instanceMatrix.needsUpdate = true;
    }

    // Faceted diamond crystals dissolve smoothly when entering deep space (zero visual clutter in Galaxy mode)
    const crystalVisibility = Math.max(0, 1 - smoothMorph * 1.42);
    this.crystalMesh.visible = crystalVisibility > 0.01;
    if (this.crystalMesh.visible) {
      for (let i = 0; i < this.crystals.length; i++) {
        const c = this.crystals[i];
        this.tempPos.lerpVectors(c.treePos, c.galaxyPos, smoothMorph * 0.55);
        this.tempPos.y += Math.cos(this.elapsedSec * 1.3 + c.phase) * 0.035;
        this.dummy.position.copy(this.tempPos);
        this.dummy.scale.setScalar(c.scale * crystalVisibility * (1 + audio.treble * 0.1));
        this.dummy.rotation.set(
          Math.sin(this.elapsedSec * 0.5 + c.phase) * 0.25,
          this.elapsedSec * 0.9 + c.phase,
          0
        );
        this.dummy.updateMatrix();
        this.crystalMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.crystalMesh.instanceMatrix.needsUpdate = true;
    }

    // Warm candlelit micro fairy bulbs recede cleanly during Galaxy transition (saves 3,100 CPU matrix updates & keeps spiral arms crisp)
    const bulbVisibility = Math.max(0, 1 - smoothMorph * 1.38);
    this.bulbMesh.visible = bulbVisibility > 0.01;
    if (this.bulbMesh.visible) {
      const lightColors = this.theme.lightColors;
      for (let i = 0; i < this.bulbs.length; i++) {
        const bulb = this.bulbs[i];
        this.tempPos.lerpVectors(bulb.treePos, bulb.galaxyPos, smoothMorph * 0.5);
        this.dummy.position.copy(this.tempPos);

        const twinkle = 0.42 + 0.58 * Math.pow(0.5 + 0.5 * Math.sin(this.elapsedSec * bulb.speed + bulb.phase), 2.2);
        const revealFactor = bulb.normY <= this.revealCurrent ? 1.0 : 0.28;
        const scale = (0.76 + 0.36 * twinkle + audio.mid * 0.24) * (0.72 + 0.28 * revealFactor) * bulbVisibility;
        this.dummy.scale.setScalar(scale);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.bulbMesh.setMatrixAt(i, this.dummy.matrix);

        const hdrBoost = (0.95 + twinkle * 0.72 + audio.mid * 0.48 + audio.beatPulse * 0.32) * revealFactor * bulbVisibility;
        this.tempColor.set(lightColors[bulb.colorIndex]).multiplyScalar(hdrBoost);
        this.bulbMesh.setColorAt(i, this.tempColor);
      }
      this.bulbMesh.instanceMatrix.needsUpdate = true;
      if (this.bulbMesh.instanceColor) this.bulbMesh.instanceColor.needsUpdate = true;
    }

    this.ringLightsRig.update(this.elapsedSec, smoothMorph, this.revealCurrent, audio);

    // Trunk base & finial collar smoothly yield to deep ink-black cosmos in Galaxy mode
    const trunkScale = Math.max(0.001, 1 - smoothMorph * 1.45);
    this.trunkGroup.scale.setScalar(trunkScale);
    this.trunkGroup.visible = trunkScale > 0.02;
    this.crownStarRig.finialGroup.scale.setScalar(trunkScale);
    this.crownStarRig.finialGroup.visible = trunkScale > 0.02;

    // Tree core glow fades back in Galaxy mode so the 3D silk core stays crisp and never washes out
    this.coreGlowSprite.position.set(0, THREE.MathUtils.lerp(0.15, GALAXY_CENTER.y, smoothMorph), 0);
    const coreW = THREE.MathUtils.lerp(4.2, 3.2, smoothMorph) * (1 + audio.energy * 0.08);
    const coreH = THREE.MathUtils.lerp(6.2, 2.4, smoothMorph) * (1 + audio.energy * 0.08);
    this.coreGlowSprite.scale.set(coreW, coreH, 1);
    this.coreGlowMaterial.opacity = THREE.MathUtils.lerp(0.1, 0.025, smoothMorph) + audio.beatPulse * 0.015;

    this.galacticCoreGroup.visible = smoothMorph > 0.03;
    if (this.galacticCoreGroup.visible) {
      for (const mat of this.galacticCoreMaterials) {
        mat.uniforms.uTime.value = this.elapsedSec;
        mat.uniforms.uMorph.value = smoothMorph;
        mat.uniforms.uBass.value = audio.bass;
        mat.uniforms.uBeat.value = audio.beatPulse;
        mat.uniforms.uWaveProgress.value = this.galaxyWaveProgress;
      }
    }

    // Petite Tree Star transitions seamlessly into the Leo (♌) Celestial Emblem at the Galactic Core
    const apexY = TREE_BASE_Y + TREE_HEIGHT + 0.38;
    const starY = THREE.MathUtils.lerp(apexY, GALAXY_CENTER.y, smoothMorph) + Math.sin(this.elapsedSec * 1.5) * 0.022;
    this.starGroup.position.set(0, starY, 0);
    const starScale = THREE.MathUtils.lerp(0.96, 1.04, smoothMorph) * (1 + audio.bass * 0.06 + audio.beatPulse * 0.07);
    this.starGroup.scale.setScalar(starScale);
    // Do not spin the whole starGroup in Galaxy mode so Leo ♌ always stays legible front-facing
    this.starGroup.rotation.y = 0;
    this.crownStarRig.updateAnimation(this.elapsedSec, smoothMorph, audio.energy, audio.beatPulse);

    this.starFlareMesh.position.copy(this.starGroup.position);
    this.starFlareMesh.quaternion.copy(this.camera.quaternion);
    const flareScale = THREE.MathUtils.lerp(0.68, 0.88, smoothMorph) * (1 + audio.energy * 0.1 + audio.beatPulse * 0.09);
    this.starFlareMesh.scale.setScalar(flareScale);
    this.starFlareMaterial.uniforms.uTime.value = this.elapsedSec;
    this.starFlareMaterial.uniforms.uEnergy.value = audio.energy;
    this.starFlareMaterial.uniforms.uBeat.value = audio.beatPulse;
    this.starFlareMaterial.uniforms.uMorph.value = smoothMorph;

    this.treeCoreLight.intensity = 3.2 + audio.mid * 1.15 + audio.beatPulse * 0.65;
    this.baseWarmLight.intensity = (4.2 + audio.energy * 0.85) * (1 - smoothMorph * 0.9);

    this.applyGestureInput(dt, smoothMorph);

    // Animate 3D Polaroid Ornaments hanging gently from Leo's principal stars in Galaxy mode
    for (const node of this.polaroidNodes.values()) {
      const targetHover = this.hoveredPhotoId === node.id || this.focusedPhotoId === node.id ? 1 : 0;
      node.hoverAmount += (targetHover - node.hoverAmount) * Math.min(1, dt * 8);

      this.tempVec.lerpVectors(node.treePos, node.galaxyPos, smoothMorph);
      this.tempVec.y += Math.sin(this.elapsedSec * 1.05 + node.phase) * 0.045;
      if (node.hoverAmount > 0.01) {
        this.gestureTmpDir.copy(this.camera.position).sub(this.tempVec).normalize();
        this.tempVec.addScaledVector(this.gestureTmpDir, node.hoverAmount * 0.42);
        // Shift slightly downward when enlarged in Galaxy mode so the top edge never eclipses its Leo star
        this.tempVec.y -= node.hoverAmount * 0.18 * smoothMorph;
      }
      node.group.position.copy(this.tempVec);

      this.tempQuatA.setFromEuler(node.treeRot);
      this.dummy.position.copy(this.tempVec);
      this.dummy.lookAt(this.camera.position.x, this.tempVec.y + 0.15, this.camera.position.z);
      this.tempQuatB.copy(this.dummy.quaternion);
      this.tempQuatOut.slerpQuaternions(this.tempQuatA, this.tempQuatB, smoothMorph);
      node.group.quaternion.copy(this.tempQuatOut);

      const swayZ = Math.sin(this.elapsedSec * 1.3 + node.phase) * 0.03 * (1 - node.hoverAmount * 0.7);
      node.group.rotateZ(swayZ);

      const baseScale = THREE.MathUtils.lerp(0.86, 1.0 * this.galaxyCardScale, smoothMorph);
      node.group.scale.setScalar(baseScale * (1 + node.hoverAmount * 0.34));

      // Clear golden aura when selected/hovered in either Tree or Galaxy mode
      if (node.hoverAmount > 0.04) {
        node.haloMaterial.color.set('#ffe29e');
      } else {
        node.haloMaterial.color.set('#dfe8f8');
      }
      node.haloMaterial.opacity = Math.max(smoothMorph * 0.16, node.hoverAmount * 0.68);
    }

    // Animate Leo (狮子座) 9 astrolabe-ringed principal stars & 10 3D flowing constellation light ribbons
    const showLeo = smoothMorph > 0.06;
    this.constellationLine.visible = showLeo;
    this.leoStarGroup.visible = showLeo;
    if (showLeo) {
      const activePhotoId = this.hoveredPhotoId ?? this.focusedPhotoId;
      const activeLeoStar = activePhotoId
        ? (this.polaroidNodes.get(activePhotoId)?.leoStarIndex ?? -1)
        : -1;

      this.constellationMaterial.uniforms.uTime.value = this.elapsedSec;
      this.constellationMaterial.uniforms.uMorph.value = smoothMorph;
      this.constellationMaterial.uniforms.uMid.value = audio.mid;

      const hlEase = Math.min(1, dt * 8.5);
      for (let idx = 0; idx < LEO_EDGES.length; idx++) {
        const [a, b] = LEO_EDGES[idx];
        const targetHl = activeLeoStar >= 0 && (a === activeLeoStar || b === activeLeoStar) ? 1 : 0;
        this.leoEdgeHighlights[idx] += (targetHl - this.leoEdgeHighlights[idx]) * hlEase;
      }
      this.updateLeoConstellationRibbons();

      for (let i = 0; i < this.leoStarNodes.length; i++) {
        const ls = this.leoStarNodes[i];
        const starBoost = i === activeLeoStar ? 0.44 : 0;
        const twinkle = 0.8 + 0.28 * Math.sin(this.elapsedSec * 2.2 + ls.phase);
        const s =
          ls.baseScale *
          (0.88 + 0.22 * twinkle + audio.beatPulse * 0.18 + starBoost) *
          smoothMorph;
        ls.sprite.scale.setScalar(s);
        ls.material.opacity = Math.min(1, smoothMorph * (0.85 + 0.22 * twinkle + starBoost * 0.5));
      }
    }

    // Gentle front-facing golden-angle sway in Galaxy mode so Leo never flips backward or collapses edge-on
    const inGalaxyView = smoothMorph >= 0.55;
    if (inGalaxyView) {
      this.controls.autoRotate = false;
      if (
        !this.reducedMotion &&
        !this.focusedPhotoId &&
        !this.cameraAnimating &&
        !this.gestureWasActive &&
        !this.userTookGalaxyCamera
      ) {
        this.galaxySwayTime += dt * 0.26;
        this.tempVec.copy(this.camera.position).sub(this.controls.target);
        this.gestureSpherical.setFromVector3(this.tempVec);
        const targetAzimuth = Math.sin(this.galaxySwayTime) * 0.36;
        const basePolar = Math.PI * 0.5 - 0.21;
        const targetPolar = basePolar + Math.sin(this.galaxySwayTime * 0.63) * 0.035;
        this.gestureSpherical.theta += (targetAzimuth - this.gestureSpherical.theta) * Math.min(1, dt * 1.4);
        this.gestureSpherical.phi += (targetPolar - this.gestureSpherical.phi) * Math.min(1, dt * 1.2);
        this.tempVec.setFromSpherical(this.gestureSpherical);
        this.camera.position.copy(this.controls.target).add(this.tempVec);
      }
    } else if (!this.focusedPhotoId && !this.gestureWasActive) {
      this.controls.autoRotate = !this.reducedMotion;
    }

    if (this.cameraAnimating) {
      const ease = Math.min(1, dt * 3.8);
      this.camera.position.lerp(this.cameraGoalPos, ease);
      this.controls.target.lerp(this.cameraGoalTarget, ease);
      if (
        this.camera.position.distanceTo(this.cameraGoalPos) < 0.03 &&
        this.controls.target.distanceTo(this.cameraGoalTarget) < 0.03
      ) {
        this.cameraAnimating = false;
      }
    }

    this.controls.update();
    this.composer.render();
  };

  public setGestureSampler(sampler: (() => GestureSample) | null): void {
    this.gestureSampler = sampler;
    if (!sampler && this.gestureWasActive) {
      this.gestureWasActive = false;
      this.setHoveredPhotoId(null);
      this.controls.autoRotate = !this.reducedMotion && !this.focusedPhotoId;
    }
  }

  public getHoveredPhotoId(): string | null {
    return this.hoveredPhotoId;
  }

  public selectHoveredPhoto(): string | null {
    if (!this.hoveredPhotoId) return null;
    const hitId = this.hoveredPhotoId;
    this.focusPhoto(hitId);
    return hitId;
  }

  private setHoveredPhotoId(nextId: string | null): void {
    this.hoveredPhotoId = nextId;
    if (nextId !== this.lastNotifiedHoverId) {
      this.lastNotifiedHoverId = nextId;
      this.callbacks.onPhotoHoverChange?.(nextId);
    }
  }

  private applyGestureInput(dt: number, smoothMorph: number): void {
    if (!this.gestureSampler) return;
    const g = this.gestureSampler();
    const active = g.hasHand;
    const inGalaxy = smoothMorph >= 0.45;

    if (g.freezeHover) {
      if (!this.hoveredPhotoId) {
        this.setHoveredPhotoId(this.pickPolaroidForGesture(g.palmX, g.palmY, inGalaxy));
      }
    } else if (g.hasHand) {
      this.setHoveredPhotoId(this.pickPolaroidForGesture(g.palmX, g.palmY, inGalaxy));
    } else if (this.gestureWasActive) {
      this.setHoveredPhotoId(null);
    }

    const maxSpeed = inGalaxy ? 1.35 : 1.75;
    const targetRate = g.orbitRateX * maxSpeed;
    this.gestureVelTheta += (targetRate - this.gestureVelTheta) * Math.min(1, dt * 10);

    if (Math.abs(this.gestureVelTheta) > 0.002) {
      if (inGalaxy) {
        this.userTookGalaxyCamera = true;
      }
      const deltaTheta = this.gestureVelTheta * dt;
      this.tempVec.copy(this.camera.position).sub(this.controls.target);
      this.gestureSpherical.setFromVector3(this.tempVec);
      this.gestureSpherical.theta += deltaTheta;
      this.tempVec.setFromSpherical(this.gestureSpherical);
      this.camera.position.copy(this.controls.target).add(this.tempVec);

      if (this.cameraAnimating) {
        this.tempVec.copy(this.cameraGoalPos).sub(this.cameraGoalTarget);
        this.gestureSpherical.setFromVector3(this.tempVec);
        this.gestureSpherical.theta += deltaTheta;
        this.tempVec.setFromSpherical(this.gestureSpherical);
        this.cameraGoalPos.copy(this.cameraGoalTarget).add(this.tempVec);
      }
    }

    if (active) {
      this.controls.autoRotate = false;
    } else if (this.gestureWasActive) {
      this.controls.autoRotate = !this.reducedMotion && !this.focusedPhotoId && !inGalaxy;
    }

    this.gestureWasActive = active;
  }

  private pickPolaroidForGesture(
    palmX: number,
    palmY: number,
    inGalaxy: boolean
  ): string | null {
    if (this.polaroidNodes.size === 0) return null;

    const targetX = inGalaxy ? (palmX - 0.5) * 1.65 : 0;
    const targetY = inGalaxy ? -(palmY - 0.5) * 1.15 : -(palmY - 0.5) * 0.65;
    const weightX = inGalaxy ? 1.0 : 1.85;
    const weightY = inGalaxy ? 1.0 : 0.65;

    let bestId: string | null = null;
    let bestDist = inGalaxy ? 1.1 : 0.9;

    for (const node of this.polaroidNodes.values()) {
      node.group.getWorldPosition(this.tempPos);
      if (!inGalaxy) {
        this.tempVec.set(0, 0, 1).applyQuaternion(node.group.quaternion);
        this.gestureTmpDir.copy(this.camera.position).sub(this.tempPos);
        if (this.tempVec.dot(this.gestureTmpDir) <= 0) continue;
      }

      this.tempPos.project(this.camera);
      if (this.tempPos.z < -1 || this.tempPos.z > 1) continue;

      const d = Math.hypot(
        (this.tempPos.x - targetX) * weightX,
        (this.tempPos.y - targetY) * weightY
      );
      if (d < bestDist) {
        bestDist = d;
        bestId = node.id;
      }
    }

    return bestId;
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    this.controls.removeEventListener('start', this.handleControlStart);
    this.controls.dispose();

    for (const node of this.polaroidNodes.values()) {
      node.frontTexture.dispose();
      node.frontMaterial.dispose();
      node.haloMaterial.dispose();
    }
    this.polaroidNodes.clear();
    this.polaroidGeometry.dispose();
    this.polaroidHaloGeometry.dispose();
    this.claspGeometry.dispose();
    this.claspMaterial.dispose();
    this.polaroidBackTexture.dispose();
    this.polaroidBackMaterial.dispose();
    this.softGlowTexture.dispose();
    this.envRenderTarget.dispose();
    this.curatedAssetsRig.dispose();
    for (const tex of this.proceduralTextures) {
      tex.dispose();
    }
    this.proceduralTextures = [];

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
        obj.geometry?.dispose();
        const mat = obj.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else if (mat) {
          mat.dispose();
        }
      }
    });

    this.composer.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
