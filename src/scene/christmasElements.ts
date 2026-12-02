import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { ThemePalette } from '../types';
import { createContactShadowTexture } from './proceduralTextures';

/**
 * Matches the snow mound elevation curve in treeDecorations.ts so imported studio
 * models sit flush on the winter snow surface without floating or sinking.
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

/**
 * Normalizes a cloned GLTF model so its bottom rests cleanly at y = 0, centered in XZ,
 * and scaled uniformly to targetHeight.
 */
function normalizeModelToHeight(source: THREE.Object3D, targetHeight: number): THREE.Group {
  const wrapper = new THREE.Group();
  const clone = source.clone(true);
  clone.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = size.y > 0.0001 ? targetHeight / size.y : 1;
  clone.scale.setScalar(scale);
  clone.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  wrapper.add(clone);
  return wrapper;
}

export interface CuratedAssetsRig {
  group: THREE.Group;
  textures: THREE.Texture[];
  updateTheme: (theme: ThemePalette) => void;
  updateMorph: (smoothMorph: number, elapsedSec: number) => void;
  dispose: () => void;
}

/**
 * Loads curated Poly Haven CC0 studio-grade PBR props that blend intimately around the
 * luxury gift boxes & snow floor (keeping 100% visual focus on the hero tree & gifts):
 * - 3x Antique Brushed-Brass Oil Lanterns (Lantern_01) with warm local snow-glow bounce
 * - 3x Ornate Baroque Brass Candleholders (brass_candleholders) with soft flickering flames
 */
export function buildCuratedLuxuryAssets(
  baseY: number,
  initialTheme: ThemePalette
): CuratedAssetsRig {
  const group = new THREE.Group();
  const groundY = baseY - 0.5;
  const loader = new GLTFLoader();

  const shadowTex = createContactShadowTexture();
  const textures: THREE.Texture[] = [shadowTex];

  // Smooth exponential-falloff warm candle halo texture (zero visible circular disc edge)
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 128;
  haloCanvas.height = 128;
  const hCtx = haloCanvas.getContext('2d')!;
  const grad = hCtx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0.0, 'rgba(255, 238, 198, 0.85)');
  grad.addColorStop(0.2, 'rgba(255, 214, 146, 0.42)');
  grad.addColorStop(0.45, 'rgba(255, 192, 110, 0.13)');
  grad.addColorStop(0.74, 'rgba(255, 178, 92, 0.02)');
  grad.addColorStop(1.0, 'rgba(255, 178, 92, 0.0)');
  hCtx.fillStyle = grad;
  hCtx.fillRect(0, 0, 128, 128);
  const haloTex = new THREE.CanvasTexture(haloCanvas);
  haloTex.colorSpace = THREE.SRGBColorSpace;
  textures.push(haloTex);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });

  const lanternHaloMat = new THREE.SpriteMaterial({
    map: haloTex,
    color: new THREE.Color(initialTheme.lightColors[0]),
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const warmCoreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(initialTheme.lightColors[0]).multiplyScalar(1.65),
    toneMapped: false,
  });

  let activeTheme = initialTheme;
  let disposed = false;

  const animatedNodes: {
    node: THREE.Group;
    baseY: number;
    light?: THREE.PointLight;
    baseIntensity?: number;
    phase: number;
  }[] = [];

  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];

  const applyThemeToMaterials = (theme: ThemePalette) => {
    activeTheme = theme;
    lanternHaloMat.color.set(theme.lightColors[0]);
    warmCoreMat.color.set(theme.lightColors[0]).multiplyScalar(1.65);

    for (const mat of emissiveMaterials) {
      mat.emissive.set(theme.lightColors[0]);
    }
    for (const item of animatedNodes) {
      if (item.light) {
        item.light.color.set(theme.lightColors[0]);
      }
    }
  };

  // 1. Load Antique Brass Oil Lanterns (Poly Haven CC0: Lantern_01) nestled among foreground gifts
  loader.load(
    '/models/lantern/Lantern_01.gltf',
    (gltf) => {
      if (disposed) return;

      gltf.scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (!(m instanceof THREE.MeshStandardMaterial)) return;
            if (m.name.includes('glass')) {
              m.transparent = true;
              m.opacity = 0.45;
              m.roughness = 0.22;
              m.emissive.set(activeTheme.lightColors[0]);
              m.emissiveIntensity = 0.78;
              emissiveMaterials.push(m);
            } else {
              m.envMapIntensity = 1.7;
            }
          });
        }
      });

      const lanternPlacements = [
        { x: 1.98, z: 3.55, height: 0.74, rotY: -0.45, phase: 0.8, withLight: true },
        { x: -1.96, z: 3.45, height: 0.7, rotY: 0.55, phase: 2.7, withLight: true },
        { x: 3.82, z: 2.25, height: 0.64, rotY: -1.1, phase: 4.5, withLight: false },
      ];

      const wickGeo = new THREE.OctahedronGeometry(0.038, 1);
      wickGeo.scale(0.65, 1.5, 0.65);

      for (const p of lanternPlacements) {
        const holder = new THREE.Group();
        const model = normalizeModelToHeight(gltf.scene, p.height);
        holder.add(model);

        const flameY = p.height * 0.34;
        const wick = new THREE.Mesh(wickGeo, warmCoreMat);
        wick.position.set(0, flameY, 0);
        holder.add(wick);

        const halo = new THREE.Sprite(lanternHaloMat);
        halo.position.set(0, flameY, 0);
        halo.scale.set(0.88, 0.88, 1);
        holder.add(halo);

        let ptLight: THREE.PointLight | undefined;
        if (p.withLight) {
          // Warm close-range lantern bounce illuminating neighboring gift foils & snow crystals
          ptLight = new THREE.PointLight(activeTheme.lightColors[0], 1.55, 5.2, 1.8);
          ptLight.position.set(0, flameY + 0.08, 0.12);
          holder.add(ptLight);
        }

        const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.65), shadowMat);
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.018;
        holder.add(shadow);

        const ly = groundY + snowElevationAt(p.x, p.z) - 0.012;
        holder.position.set(p.x, ly, p.z);
        holder.rotation.y = p.rotY;
        group.add(holder);

        animatedNodes.push({
          node: holder,
          baseY: ly,
          light: ptLight,
          baseIntensity: ptLight ? 1.55 : undefined,
          phase: p.phase,
        });
      }
    },
    undefined,
    (err) => {
      console.warn('Failed to load Lantern_01.gltf:', err);
    }
  );

  // 2. Load Ornate Baroque Brass Candleholders (Poly Haven CC0: brass_candleholders)
  loader.load(
    '/models/candleholders/brass_candleholders.gltf',
    (gltf) => {
      if (disposed) return;

      gltf.scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (!(m instanceof THREE.MeshStandardMaterial)) return;
            if (m.name.includes('flame')) {
              m.emissive.set('#ffd588');
              m.emissiveIntensity = 2.8;
              emissiveMaterials.push(m);
            } else if (!m.name.includes('candles')) {
              m.envMapIntensity = 1.85;
            }
          });
        }
      });

      const candSingle = gltf.scene.getObjectByName('brass_candleholder_01');
      const candTriple = gltf.scene.getObjectByName('brass_candleholder_02');

      const placements: {
        src: THREE.Object3D | undefined;
        x: number;
        z: number;
        height: number;
        rotY: number;
        phase: number;
      }[] = [
        { src: candTriple, x: -3.82, z: 2.32, height: 0.9, rotY: 0.58, phase: 1.2 },
        { src: candSingle, x: -4.22, z: 1.94, height: 0.62, rotY: -0.3, phase: 3.1 },
        { src: candTriple, x: 4.18, z: 1.48, height: 0.86, rotY: -0.74, phase: 4.8 },
      ];

      for (const p of placements) {
        if (!p.src) continue;
        const holder = new THREE.Group();
        const model = normalizeModelToHeight(p.src, p.height);
        holder.add(model);

        const halo = new THREE.Sprite(lanternHaloMat);
        halo.position.set(0, p.height * 0.92, 0);
        halo.scale.set(0.92, 0.7, 1);
        holder.add(halo);

        const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.68), shadowMat);
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.018;
        holder.add(shadow);

        const ly = groundY + snowElevationAt(p.x, p.z) - 0.012;
        holder.position.set(p.x, ly, p.z);
        holder.rotation.y = p.rotY;
        group.add(holder);

        animatedNodes.push({
          node: holder,
          baseY: ly,
          phase: p.phase,
        });
      }
    },
    undefined,
    (err) => {
      console.warn('Failed to load brass_candleholders.gltf:', err);
    }
  );

  const updateTheme = (theme: ThemePalette) => {
    applyThemeToMaterials(theme);
  };

  const updateMorph = (smoothMorph: number, elapsedSec: number) => {
    const vis = Math.max(0, 1 - smoothMorph * 1.5);
    group.visible = vis > 0.01;
    if (!group.visible) return;

    const sinkY = smoothMorph * 0.5;
    const warmPulse = 0.92 + 0.08 * Math.sin(elapsedSec * 2.8);
    lanternHaloMat.opacity = 0.5 * warmPulse * vis;
    shadowMat.opacity = 0.56 * vis;

    for (const item of animatedNodes) {
      item.node.scale.setScalar(Math.max(0.001, vis));
      item.node.position.y = item.baseY - sinkY;
      if (item.light && item.baseIntensity !== undefined) {
        const flicker =
          0.92 +
          0.06 * Math.sin(elapsedSec * 4.2 + item.phase) +
          0.03 * Math.sin(elapsedSec * 11.0 + item.phase);
        item.light.intensity = item.baseIntensity * flicker * vis;
      }
    }
  };

  const dispose = () => {
    disposed = true;
    for (const tex of textures) {
      tex.dispose();
    }
  };

  return { group, textures, updateTheme, updateMorph, dispose };
}
