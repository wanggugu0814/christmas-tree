import * as THREE from 'three';

const CARD_W = 512;
const CARD_H = 620;
const PHOTO_PAD = 34;
const PHOTO_SIZE = CARD_W - PHOTO_PAD * 2;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load polaroid image'));
    img.src = url;
  });
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

export async function createPolaroidTexture(
  thumbUrl: string,
  caption: string,
  date: string,
  maxAnisotropy: number
): Promise<THREE.CanvasTexture> {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D context for Polaroid');
  }

  // Warm matte ivory cardstock (kept strictly <= 0.94 luminance so Bloom > 1.05 never washes it out)
  const paperGrad = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  paperGrad.addColorStop(0, '#f0e9db');
  paperGrad.addColorStop(1, '#e3d9c6');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Subtle brass hairline border around the card
  ctx.strokeStyle = 'rgba(182, 146, 86, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, CARD_W - 16, CARD_H - 16);

  // Inner photo mat
  ctx.fillStyle = '#181c1a';
  ctx.fillRect(PHOTO_PAD, PHOTO_PAD, PHOTO_SIZE, PHOTO_SIZE);

  try {
    const img = await loadImage(thumbUrl);
    const minSide = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = ((img.naturalWidth || img.width) - minSide) * 0.5;
    const sy = ((img.naturalHeight || img.height) - minSide) * 0.5;
    ctx.drawImage(
      img,
      sx,
      sy,
      minSide,
      minSide,
      PHOTO_PAD,
      PHOTO_PAD,
      PHOTO_SIZE,
      PHOTO_SIZE
    );
  } catch {
    // Graceful fallback tone
    ctx.fillStyle = '#1a362d';
    ctx.fillRect(PHOTO_PAD, PHOTO_PAD, PHOTO_SIZE, PHOTO_SIZE);
  }

  // Fine inset shadow frame on photo
  ctx.strokeStyle = 'rgba(20, 18, 15, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(PHOTO_PAD, PHOTO_PAD, PHOTO_SIZE, PHOTO_SIZE);

  // Caption line
  ctx.fillStyle = '#25211c';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '500 25px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';
  const cleanCaption = caption.trim() || '冬日记忆';
  ctx.fillText(truncateText(ctx, cleanCaption, PHOTO_SIZE - 16), CARD_W * 0.5, PHOTO_PAD + PHOTO_SIZE + 54);

  // Date subtitle
  if (date.trim()) {
    ctx.fillStyle = '#736553';
    ctx.font = 'italic 500 20px "Songti SC", "STSong", "Noto Serif SC", Georgia, serif';
    ctx.fillText(truncateText(ctx, date.trim(), PHOTO_SIZE - 24), CARD_W * 0.5, PHOTO_PAD + PHOTO_SIZE + 94);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

export function createPolaroidBackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 310;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 310);
  grad.addColorStop(0, '#d8ccb7');
  grad.addColorStop(1, '#c6b79c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 310);

  ctx.strokeStyle = 'rgba(138, 108, 62, 0.42)';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 228, 282);

  // Delicate center star emblem
  ctx.save();
  ctx.translate(128, 142);
  ctx.fillStyle = 'rgba(145, 112, 60, 0.55)';
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    const len = i % 2 === 0 ? 26 : 14;
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.lineTo(3, 0);
    ctx.lineTo(0, 4);
    ctx.lineTo(-3, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = 'rgba(92, 74, 48, 0.72)';
  ctx.font = 'italic 500 18px "Songti SC", "STSong", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Winter Memory', 128, 198);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 248, 232, 1)');
  grad.addColorStop(0.24, 'rgba(248, 224, 178, 0.65)');
  grad.addColorStop(0.55, 'rgba(180, 195, 225, 0.16)');
  grad.addColorStop(1, 'rgba(120, 150, 210, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
