export interface CompressedPhotoPair {
  thumbBlob: Blob;
  fullBlob: Blob;
}

const MAX_FULL_EDGE = 1440;
const THUMB_SIZE = 512;

let cachedMimeType: string | null = null;

function pickSupportedMime(): string {
  if (cachedMimeType) return cachedMimeType;
  const probe = document.createElement('canvas');
  probe.width = 2;
  probe.height = 2;
  const dataUrl = probe.toDataURL('image/webp');
  cachedMimeType = dataUrl.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
  return cachedMimeType;
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('图片编码失败'));
        }
      },
      mime,
      quality
    );
  });
}

async function decodeImageSource(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => bitmap.close(),
    };
  }

  const objectUrl = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('无法解码图片文件'));
    el.src = objectUrl;
  });

  return {
    source: img,
    width: img.naturalWidth,
    height: img.naturalHeight,
    cleanup: () => URL.revokeObjectURL(objectUrl),
  };
}

export async function compressUploadedImage(file: File): Promise<CompressedPhotoPair> {
  if (!file.type.startsWith('image/')) {
    throw new Error('请选择有效的图片文件');
  }

  const mime = pickSupportedMime();
  const decoded = await decodeImageSource(file);

  try {
    const { source, width, height } = decoded;

    // 1. Center-cropped square thumbnail (512x512) for crisp 3D Polaroid textures
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = THUMB_SIZE;
    thumbCanvas.height = THUMB_SIZE;
    const thumbCtx = thumbCanvas.getContext('2d');
    if (!thumbCtx) {
      throw new Error('Canvas 初始化失败');
    }

    const minSide = Math.min(width, height);
    const sx = (width - minSide) * 0.5;
    const sy = (height - minSide) * 0.5;
    thumbCtx.imageSmoothingEnabled = true;
    thumbCtx.imageSmoothingQuality = 'high';
    thumbCtx.drawImage(source, sx, sy, minSide, minSide, 0, 0, THUMB_SIZE, THUMB_SIZE);

    // 2. Full-resolution lightbox image (longest edge <= 1440px)
    const scale = Math.min(1, MAX_FULL_EDGE / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));
    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = targetW;
    fullCanvas.height = targetH;
    const fullCtx = fullCanvas.getContext('2d');
    if (!fullCtx) {
      throw new Error('Canvas 初始化失败');
    }

    fullCtx.imageSmoothingEnabled = true;
    fullCtx.imageSmoothingQuality = 'high';
    fullCtx.drawImage(source, 0, 0, targetW, targetH);

    const [thumbBlob, fullBlob] = await Promise.all([
      canvasToBlob(thumbCanvas, mime, 0.84),
      canvasToBlob(fullCanvas, mime, 0.86),
    ]);

    return { thumbBlob, fullBlob };
  } finally {
    decoded.cleanup();
  }
}
