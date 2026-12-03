import * as THREE from 'three';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface PineBranchTextures {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

/**
 * Procedural high-detail Nordmann fir bough cluster texture (color + alpha + bump).
 * Produces crisp natural pine needles, woody twig spine, deep interior shadowing,
 * and delicate frost-kissed tips — completely eliminating synthetic plastic look.
 */
export function createPineBranchTextures(maxAnisotropy = 4): PineBranchTextures {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  bCtx.fillStyle = '#000000';
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(20261202);

  // Helper to draw a realistic conifer shoot (central woody twig + dense radiating needles)
  const drawShoot = (
    startX: number,
    startY: number,
    angle: number,
    length: number,
    needleLenMax: number,
    density: number,
    frostBias: number
  ) => {
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const endX = startX + cosA * length;
    const endY = startY + sinA * length;

    // 1. Woody bark core twig
    ctx.strokeStyle = 'rgba(44, 30, 20, 0.94)';
    ctx.lineWidth = Math.max(2.2, length * 0.028);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    bCtx.strokeStyle = '#606060';
    bCtx.lineWidth = Math.max(2.5, length * 0.03);
    bCtx.lineCap = 'round';
    bCtx.beginPath();
    bCtx.moveTo(startX, startY);
    bCtx.lineTo(endX, endY);
    bCtx.stroke();

    // 2. Dense layered pine needles radiating forward along both sides of the twig
    for (let i = 0; i < density; i++) {
      const t = i / Math.max(1, density - 1);
      const bx = startX + cosA * (t * length);
      const by = startY + sinA * (t * length);

      // Taper needles gently toward the base and tip
      const taper = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.92 + 0.12);
      for (const side of [-1, 1]) {
        const splay = side * (0.42 + rand() * 0.68) * (1 - t * 0.28);
        const nAngle = angle + splay;
        const nLen = needleLenMax * (0.48 + 0.52 * taper) * (0.76 + rand() * 0.42);
        const nx = bx + Math.cos(nAngle) * nLen;
        const ny = by + Math.sin(nAngle) * nLen;

        // Neutral bright-to-dark foliage grayscale-tinted-green so instanceColor tints cleanly
        const depthTone = 0.42 + t * 0.45 + rand() * 0.2;
        const r = Math.round(138 * depthTone);
        const g = Math.round(182 * depthTone);
        const b = Math.round(156 * depthTone);

        const grad = ctx.createLinearGradient(bx, by, nx, ny);
        grad.addColorStop(0, `rgba(${Math.round(r * 0.5)}, ${Math.round(g * 0.56)}, ${Math.round(b * 0.54)}, 0.98)`);
        grad.addColorStop(0.68, `rgba(${r}, ${g}, ${b}, 0.98)`);

        // Delicate frost-kissed snow crystals on outer needle tips
        const isFrosted = t > 0.52 && rand() < frostBias;
        if (isFrosted) {
          grad.addColorStop(1, 'rgba(232, 240, 246, 0.96)');
        } else {
          grad.addColorStop(1, `rgba(${Math.min(255, Math.round(r * 1.18))}, ${Math.min(255, Math.round(g * 1.2))}, ${Math.min(255, Math.round(b * 1.12))}, 0.94)`);
        }

        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.0 + rand() * 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(nx, ny);
        ctx.stroke();

        // Bump height peaks along each needle ridge
        const bVal = Math.round(110 + (isFrosted ? 115 : 85 * depthTone));
        bCtx.strokeStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
        bCtx.lineWidth = 2.0 + rand() * 1.5;
        bCtx.beginPath();
        bCtx.moveTo(bx, by);
        bCtx.lineTo(nx, ny);
        bCtx.stroke();
      }
    }
  };

  // Build a lush, natural fan-shaped fir bough spray from bottom center upward
  const cx = size * 0.5;
  const baseY = size * 0.93;

  // Back shadow layer shoots for dense fullness
  drawShoot(cx, baseY, -Math.PI * 0.5 - 0.62, 230, 56, 46, 0.16);
  drawShoot(cx, baseY, -Math.PI * 0.5 + 0.62, 230, 56, 46, 0.16);
  drawShoot(cx, baseY - 26, -Math.PI * 0.5 - 0.34, 315, 62, 58, 0.22);
  drawShoot(cx, baseY - 26, -Math.PI * 0.5 + 0.34, 315, 62, 58, 0.22);

  // Secondary lateral twigs branching off the main stem
  drawShoot(cx - 8, baseY - 125, -Math.PI * 0.5 - 0.58, 195, 48, 42, 0.28);
  drawShoot(cx + 8, baseY - 125, -Math.PI * 0.5 + 0.58, 195, 48, 42, 0.28);
  drawShoot(cx - 5, baseY - 220, -Math.PI * 0.5 - 0.44, 155, 42, 36, 0.34);
  drawShoot(cx + 5, baseY - 220, -Math.PI * 0.5 + 0.44, 155, 42, 36, 0.34);

  // Main central shoot with freshest needle tips & light snow frosting
  drawShoot(cx, baseY, -Math.PI * 0.5, 420, 68, 76, 0.36);

  // Subtle fine snow-dust speckles clinging to upper bough tips
  for (let i = 0; i < 65; i++) {
    const sx = cx + (rand() - 0.5) * 340;
    const sy = 56 + rand() * 240;
    const distFromCenter = Math.hypot((sx - cx) * 1.15, (sy - 210) * 0.85);
    if (distFromCenter > 175) continue;
    const rad = 1.4 + rand() * 3.1;
    ctx.fillStyle = `rgba(238, 245, 252, ${0.35 + rand() * 0.4})`;
    ctx.beginPath();
    ctx.arc(sx, sy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(8, maxAnisotropy);
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = Math.min(4, maxAnisotropy);
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

/**
 * Fine tactile linen / velvet wrapping paper micro-grain bump texture for luxury gift boxes.
 */
export function createGiftPaperBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(991122);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Fine woven linen crosshatch
  for (let y = 0; y < size; y += 2) {
    const shade = Math.round(118 + rand() * 22);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, size, 1);
  }
  for (let x = 0; x < size; x += 2) {
    const shade = Math.round(116 + rand() * 24);
    ctx.fillStyle = `rgba(${shade},${shade},${shade},0.48)`;
    ctx.fillRect(x, 0, 1, size);
  }

  // Subtle embossed paper grain
  for (let i = 0; i < 3200; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const v = Math.round(92 + rand() * 76);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Subtle brushed-satin metallic ribbon bump texture.
 */
export function createRibbonSatinBumpTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(445566);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const v = Math.round(112 + rand() * 34);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, size, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Natural powdery snow ground texture (soft albedo variation + sparkling ice-grain bump).
 */
export function createSnowGroundTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const rand = mulberry32(12252026);
  const cx = size / 2;

  // Radial snow plaza grading: luminous powdery winter snow extending generously around tree & gifts before fading into midnight
  const bgGrad = ctx.createRadialGradient(cx, cx, 8, cx, cx, cx);
  bgGrad.addColorStop(0.0, '#f4f8fd');
  bgGrad.addColorStop(0.36, '#e2ebf6');
  bgGrad.addColorStop(0.58, '#b9cce2');
  bgGrad.addColorStop(0.76, '#6e88a6');
  bgGrad.addColorStop(0.9, '#24354a');
  bgGrad.addColorStop(1.0, '#070c14');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // Soft warm snow-drift shading ripples across the snowy apron
  for (let i = 0; i < 60; i++) {
    const x = cx + (rand() - 0.5) * size * 0.72;
    const y = cx + (rand() - 0.5) * size * 0.72;
    const r = 24 + rand() * 58;
    const d = Math.hypot(x - cx, y - cx) / cx;
    if (d > 0.78) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const bright = rand() > 0.45;
    g.addColorStop(
      0,
      bright
        ? `rgba(255, 250, 240, ${(1 - d) * 0.14})`
        : `rgba(82, 112, 148, ${(1 - d) * 0.14})`
    );
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Soft snow-drift clouds
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 180; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 18 + rand() * 64;
    const g = bCtx.createRadialGradient(x, y, 0, x, y, r);
    const peak = rand() > 0.45 ? 168 : 96;
    g.addColorStop(0, `rgba(${peak},${peak},${peak},0.22)`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    bCtx.fillStyle = g;
    bCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine glistening snow micro-crystals (low roughness sparkles + bright bump points)
  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const d = Math.hypot(x - cx, y - cx) / cx;
    if (d > 0.92) continue;

    const isSparkle = rand() < 0.08;
    const alpha = (1 - d * 0.85) * (isSparkle ? 0.85 : 0.25);
    ctx.fillStyle = isSparkle
      ? `rgba(255, 252, 245, ${alpha})`
      : `rgba(218, 232, 248, ${alpha})`;
    ctx.fillRect(x, y, isSparkle ? 2 : 1.5, isSparkle ? 2 : 1.5);

    const bv = isSparkle ? 238 : Math.round(115 + rand() * 50);
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.65)`;
    bCtx.fillRect(x, y, 2, 2);

    if (isSparkle) {
      rCtx.fillStyle = 'rgba(42, 42, 42, 0.9)';
      rCtx.fillRect(x, y, 2, 2);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.needsUpdate = true;

  return { map, bumpMap, roughnessMap };
}

/**
 * Soft contact shadow disc texture to ground gifts and the tree base realistically on snow.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;

  const grad = ctx.createRadialGradient(cx, cx, 4, cx, cx, cx);
  grad.addColorStop(0, 'rgba(3, 6, 12, 0.72)');
  grad.addColorStop(0.45, 'rgba(5, 10, 18, 0.42)');
  grad.addColorStop(0.78, 'rgba(5, 10, 18, 0.12)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Matte dark pine-needle bump texture for the deep shadow interior cone of the tree.
 */
export function createDarkCoreBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(778899);

  ctx.fillStyle = '#484848';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const a = rand() * Math.PI * 2;
    const len = 4 + rand() * 10;
    const v = Math.round(50 + rand() * 140);
    ctx.strokeStyle = `rgba(${v},${v},${v},0.55)`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 8);
  tex.needsUpdate = true;
  return tex;
}

export type GiftPatternKind =
  | 'pinstripe'
  | 'tartan'
  | 'artdeco'
  | 'snowflakes'
  | 'goldfoil'
  | 'velvet-stars';

export interface LuxuryGiftWrapTextures {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
  redraw: (baseHex: string, accentHex: string, foilHex: string) => void;
}

/**
 * Generates seamless boutique-grade Christmas wrapping paper PBR maps
 * (albedo + aligned foil roughnessMap + aligned metallic foil metalnessMap)
 * so matte velvet/linen paper contrasts sharply with gleaming hot-stamped gold/silver foil!
 */
export function createLuxuryGiftWrapTextures(
  pattern: GiftPatternKind,
  initialBase: string,
  initialAccent: string,
  initialFoil: string
): LuxuryGiftWrapTextures {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = size;
  metalCanvas.height = size;
  const mCtx = metalCanvas.getContext('2d')!;

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  const metalnessMap = new THREE.CanvasTexture(metalCanvas);
  metalnessMap.wrapS = THREE.RepeatWrapping;
  metalnessMap.wrapT = THREE.RepeatWrapping;

  const drawSnowflake = (
    c: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    rad: number,
    color: string,
    lw: number
  ) => {
    c.save();
    c.translate(cx, cy);
    c.strokeStyle = color;
    c.lineWidth = lw;
    c.lineCap = 'round';
    for (let k = 0; k < 6; k++) {
      c.rotate(Math.PI / 3);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -rad);
      c.moveTo(0, -rad * 0.48);
      c.lineTo(rad * 0.24, -rad * 0.72);
      c.moveTo(0, -rad * 0.48);
      c.lineTo(-rad * 0.24, -rad * 0.72);
      c.stroke();
    }
    c.restore();
  };

  const drawFourPointStar = (
    c: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    rad: number,
    color: string
  ) => {
    c.save();
    c.translate(cx, cy);
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? rad : rad * 0.28;
      const a = (i * Math.PI) / 4;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.closePath();
    c.fill();
    c.restore();
  };

  const redraw = (baseHex: string, accentHex: string, foilHex: string) => {
    const rand = mulberry32(
      pattern.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17)
    );

    // 1. Matte velvet / tactile cotton paper base
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    // Subtle tactile woven linen texture on base paper
    for (let y = 0; y < size; y += 2) {
      ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(0, y, size, 1);
    }
    for (let x = 0; x < size; x += 2) {
      ctx.fillStyle = x % 4 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.03)';
      ctx.fillRect(x, 0, 1, size);
    }

    // Matte base roughness (high) & metalness (very low)
    rCtx.fillStyle = '#d8d8d8';
    rCtx.fillRect(0, 0, size, size);
    mCtx.fillStyle = '#0c0c0c';
    mCtx.fillRect(0, 0, size, size);

    const drawFoilLine = (x1: number, y1: number, x2: number, y2: number, w: number) => {
      ctx.strokeStyle = foilHex;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      rCtx.strokeStyle = '#323232';
      rCtx.lineWidth = w + 0.5;
      rCtx.beginPath();
      rCtx.moveTo(x1, y1);
      rCtx.lineTo(x2, y2);
      rCtx.stroke();

      mCtx.strokeStyle = '#e8e8e8';
      mCtx.lineWidth = w + 0.5;
      mCtx.beginPath();
      mCtx.moveTo(x1, y1);
      mCtx.lineTo(x2, y2);
      mCtx.stroke();
    };

    if (pattern === 'pinstripe') {
      // Classic boutique diagonal paired gold pinstripes
      const step = 32;
      for (let d = -size; d < size * 2; d += step) {
        drawFoilLine(d, 0, d + size, size, 2.6);
        drawFoilLine(d + 7, 0, d + 7 + size, size, 1.1);
      }
    } else if (pattern === 'tartan') {
      // Heritage Christmas Scottish tartan plaid with shimmering gold overcheck
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.52;
      for (let p = 0; p < size; p += 64) {
        ctx.fillRect(p, 0, 22, size);
        ctx.fillRect(0, p, size, 22);
      }
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = '#070b0a';
      for (let p = 32; p < size; p += 64) {
        ctx.fillRect(p, 0, 8, size);
        ctx.fillRect(0, p, size, 8);
      }
      ctx.globalAlpha = 1.0;

      // Gleaming woven metallic gold threads framing tartan bands
      for (let p = 0; p < size; p += 64) {
        drawFoilLine(p + 11, 0, p + 11, size, 1.8);
        drawFoilLine(0, p + 11, size, p + 11, 1.8);
        drawFoilLine(p + 44, 0, p + 44, size, 1.1);
        drawFoilLine(0, p + 44, size, p + 44, 1.1);
      }
    } else if (pattern === 'artdeco') {
      // Luxury Art Deco geometric diamond lattice + metallic star nodes (matches Kerry Centre motif!)
      const step = 42.6667;
      for (let d = -size; d <= size * 2; d += step) {
        drawFoilLine(d, 0, d + size, size, 1.6);
        drawFoilLine(d, size, d + size, 0, 1.6);
      }
      for (let y = 0; y <= size; y += step) {
        for (let x = 0; x <= size; x += step) {
          drawFourPointStar(ctx, x, y, 6.2, foilHex);
          drawFourPointStar(rCtx, x, y, 6.5, '#2b2b2b');
          drawFourPointStar(mCtx, x, y, 6.5, '#ededed');
        }
      }
    } else if (pattern === 'snowflakes') {
      // Crisp hot-stamped metallic snowflakes + delicate star dust on linen cream / deep paper
      const coords = [
        [44, 44, 21],
        [172, 44, 17],
        [108, 108, 23],
        [232, 114, 16],
        [42, 178, 18],
        [168, 184, 22],
        [108, 236, 15],
      ];
      for (const [x, y, r] of coords) {
        for (const ox of [-size, 0, size]) {
          for (const oy of [-size, 0, size]) {
            const px = x + ox;
            const py = y + oy;
            if (px < -30 || px > size + 30 || py < -30 || py > size + 30) continue;
            drawSnowflake(ctx, px, py, r, foilHex, 2.0);
            drawSnowflake(rCtx, px, py, r, '#2c2c2c', 2.4);
            drawSnowflake(mCtx, px, py, r, '#ebebeb', 2.4);
          }
        }
      }
      for (let i = 0; i < 42; i++) {
        const sx = rand() * size;
        const sy = rand() * size;
        const sr = 1.4 + rand() * 1.8;
        ctx.fillStyle = foilHex;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
        rCtx.fillStyle = '#303030';
        rCtx.beginPath();
        rCtx.arc(sx, sy, sr, 0, Math.PI * 2);
        rCtx.fill();
        mCtx.fillStyle = '#e6e6e6';
        mCtx.beginPath();
        mCtx.arc(sx, sy, sr, 0, Math.PI * 2);
        mCtx.fill();
      }
    } else if (pattern === 'goldfoil') {
      // Subtle satin champagne base with shimmering embossed foil dots & micro-chevrons
      rCtx.fillStyle = '#8e8e8e';
      rCtx.fillRect(0, 0, size, size);
      mCtx.fillStyle = '#484848';
      mCtx.fillRect(0, 0, size, size);

      const step = 32;
      for (let row = 0; row < size / step; row++) {
        for (let col = 0; col < size / step; col++) {
          const x = col * step + (row % 2 === 0 ? 8 : 24);
          const y = row * step + 16;
          if ((row + col) % 2 === 0) {
            drawFourPointStar(ctx, x, y, 6.8, foilHex);
            drawFourPointStar(rCtx, x, y, 7.2, '#242424');
            drawFourPointStar(mCtx, x, y, 7.2, '#f2f2f2');
          } else {
            ctx.fillStyle = foilHex;
            ctx.beginPath();
            ctx.arc(x, y, 2.8, 0, Math.PI * 2);
            ctx.fill();
            rCtx.fillStyle = '#282828';
            rCtx.beginPath();
            rCtx.arc(x, y, 3.0, 0, Math.PI * 2);
            rCtx.fill();
            mCtx.fillStyle = '#eeeeee';
            mCtx.beginPath();
            mCtx.arc(x, y, 3.0, 0, Math.PI * 2);
            mCtx.fill();
          }
        }
      }
    } else {
      // 'velvet-stars': Deep plush velvet dotted with delicate constellations & metallic rings
      const step = 42.6667;
      for (let row = 0; row < 6; row++) {
        for (let col = 0; col < 6; col++) {
          const x = col * step + (row % 2 === 0 ? 12 : 32);
          const y = row * step + 18;
          const big = (row + col) % 2 === 0;
          drawFourPointStar(ctx, x, y, big ? 8.0 : 4.6, foilHex);
          drawFourPointStar(rCtx, x, y, big ? 8.4 : 5.0, '#2a2a2a');
          drawFourPointStar(mCtx, x, y, big ? 8.4 : 5.0, '#ededed');
        }
      }
    }

    map.needsUpdate = true;
    roughnessMap.needsUpdate = true;
    metalnessMap.needsUpdate = true;
  };

  redraw(initialBase, initialAccent, initialFoil);
  return { map, roughnessMap, metalnessMap, redraw };
}

/**
 * Miniature boutique cream-and-gold gift tag card texture ("For You" / golden star crest).
 */
export function createGiftTagTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f7f0e3';
  ctx.fillRect(0, 0, w, h);

  // Double gold foil border
  ctx.strokeStyle = '#c89e52';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(17, 17, w - 34, h - 34);

  // Brass eyelet hole at top
  ctx.fillStyle = '#b88d42';
  ctx.beginPath();
  ctx.arc(w / 2, 32, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2d241c';
  ctx.beginPath();
  ctx.arc(w / 2, 32, 4, 0, Math.PI * 2);
  ctx.fill();

  // Golden star crest
  ctx.save();
  ctx.translate(w / 2, 78);
  ctx.fillStyle = '#c89b4b';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? 18 : 6;
    const a = (i * Math.PI) / 4;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Elegant miniature script lines
  ctx.fillStyle = '#5e4630';
  ctx.font = 'italic 600 18px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('For You', w / 2, 128);

  ctx.fillStyle = '#9c7c48';
  ctx.font = '500 12px Georgia, serif';
  ctx.fillText('XMAS', w / 2, 152);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft organic multi-lobed cosmic nebula cloud puff texture for deep-space spiral arms
 * and dark dust lanes (avoids circular point artifacts).
 */
export function createNebulaCloudTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(421998);
  const cx = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Layer 26 softly overlapping asymmetrical cloud lobes for realistic wispy nebula gas
  for (let i = 0; i < 26; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.pow(rand(), 1.35) * (size * 0.24);
    const x = cx + Math.cos(angle) * dist;
    const y = cx + Math.sin(angle) * dist;
    const rad = size * (0.14 + rand() * 0.24);

    const grad = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const alpha = 0.08 + rand() * 0.1;
    grad.addColorStop(0.0, `rgba(255, 255, 255, ${alpha})`);
    grad.addColorStop(0.45, `rgba(255, 255, 255, ${alpha * 0.45})`);
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Smooth outer radial mask so no texture edge ever clips
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(cx, cx, size * 0.06, cx, cx, cx);
  mask.addColorStop(0.0, 'rgba(255,255,255,1)');
  mask.addColorStop(0.58, 'rgba(255,255,255,0.75)');
  mask.addColorStop(0.88, 'rgba(255,255,255,0.12)');
  mask.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
