import type { GreetingSettings, ThemePalette } from '../types';

export type PostcardOrientation = 'portrait' | 'landscape';

export interface GeneratedPostcard {
  dataUrl: string;
  filename: string;
  orientation: PostcardOrientation;
}

interface PostcardLayoutSpec {
  width: number;
  height: number;
  frameX: number;
  frameY: number;
  frameW: number;
  frameH: number;
  stampY: number;
  textMaxW: number;
  titleSizePrimary: number;
  titleSizeCompact: number;
  noteSize: number;
  noteLineHeight: number;
  noteMaxLines: number;
  gapTitleNote: number;
}

const POSTCARD_LAYOUTS: Record<PostcardOrientation, PostcardLayoutSpec> = {
  portrait: {
    width: 1200,
    height: 1600,
    frameX: 68,
    frameY: 72,
    frameW: 1064,
    frameH: 1120,
    stampY: 1524,
    textMaxW: 1010,
    titleSizePrimary: 48,
    titleSizeCompact: 40,
    noteSize: 26,
    noteLineHeight: 38,
    noteMaxLines: 3,
    gapTitleNote: 22,
  },
  landscape: {
    width: 1680,
    height: 1140,
    frameX: 64,
    frameY: 56,
    frameW: 1552,
    frameH: 824,
    stampY: 1076,
    textMaxW: 1440,
    titleSizePrimary: 42,
    titleSizeCompact: 36,
    noteSize: 24,
    noteLineHeight: 34,
    noteMaxLines: 2,
    gapTitleNote: 14,
  },
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('无法读取画布快照'));
    img.src = src;
  });
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const normalized = text.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return [];

  const lines: string[] = [];
  const paragraphs = normalized.split('\n');
  let truncated = false;

  for (const para of paragraphs) {
    if (lines.length >= maxLines) {
      truncated = true;
      break;
    }
    const chars = Array.from(para);
    let current = '';

    for (let i = 0; i < chars.length; i++) {
      const next = current + chars[i];
      if (ctx.measureText(next).width <= maxWidth || current.length === 0) {
        current = next;
      } else {
        lines.push(current.trimEnd());
        current = chars[i].trimStart();
        if (lines.length >= maxLines) {
          truncated = true;
          current = '';
          break;
        }
      }
    }

    if (current) {
      if (lines.length < maxLines) {
        lines.push(current.trimEnd());
      } else {
        truncated = true;
      }
    }
  }

  if (truncated && lines.length > 0) {
    let last = lines[lines.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[lines.length - 1] = `${last}…`;
  }

  return lines;
}

export async function generateChristmasPostcard(
  sceneDataUrl: string,
  greeting: GreetingSettings,
  theme: ThemePalette,
  orientation: PostcardOrientation = 'portrait'
): Promise<GeneratedPostcard> {
  const img = await loadImage(sceneDataUrl);
  const spec = POSTCARD_LAYOUTS[orientation];
  const { width, height, frameX, frameY, frameW, frameH, stampY, textMaxW } = spec;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('明信片画布初始化失败');
  }

  // Museum-grade warm ivory archival postcard paper
  const paper = ctx.createLinearGradient(0, 0, width, height);
  paper.addColorStop(0, '#f5efe3');
  paper.addColorStop(1, '#ebe2d0');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);

  // Subtle gold hairline outer border
  ctx.strokeStyle = 'rgba(176, 138, 76, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, width - 64, height - 64);

  // Inner scene window
  ctx.fillStyle = theme.bgTop;
  ctx.fillRect(frameX, frameY, frameW, frameH);

  // Cover-crop live 3D capture cleanly centered on the tree or galaxy
  const srcRatio = img.width / img.height;
  const dstRatio = frameW / frameH;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (srcRatio > dstRatio) {
    sw = img.height * dstRatio;
    sx = (img.width - sw) * 0.5;
  } else {
    sh = img.width / dstRatio;
    sy = (img.height - sh) * 0.5;
  }

  ctx.drawImage(img, sx, sy, sw, sh, frameX, frameY, frameW, frameH);

  // Fine gold inset frame around artwork
  ctx.strokeStyle = 'rgba(210, 174, 110, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(frameX, frameY, frameW, frameH);

  // Editorial calligraphy typography footer with clean centering when note is empty
  const titleText = greeting.title.trim() || 'Merry Christmas';
  const noteText = greeting.note.trim();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const titleFontFamily = '"Snell Roundhand", "Apple Chancery", "Didot", "Baskerville", "Songti SC", "STSong", Georgia, serif';
  let titleSize = Math.round(spec.titleSizePrimary * 1.28);
  ctx.font = `500 ${titleSize}px ${titleFontFamily}`;
  if (ctx.measureText(titleText).width > textMaxW) {
    titleSize = Math.round(spec.titleSizeCompact * 1.18);
    ctx.font = `500 ${titleSize}px ${titleFontFamily}`;
  }
  const titleLines = wrapCanvasLines(ctx, titleText, textMaxW, 2);

  ctx.font = `400 ${spec.noteSize}px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif`;
  const noteLines = noteText ? wrapCanvasLines(ctx, noteText, textMaxW, spec.noteMaxLines) : [];

  const titleLineHeight = titleSize * 1.2;
  const noteLineHeight = spec.noteLineHeight;
  const titleBlockH = titleLines.length * titleLineHeight;
  const noteBlockH = noteLines.length * noteLineHeight;
  const gap = noteLines.length > 0 ? spec.gapTitleNote : 0;
  const footerTop = frameY + frameH + 18;
  const availableH = stampY - 26 - footerTop;
  const contentH = titleBlockH + gap + noteBlockH;
  let cursorY = footerTop + Math.max(0, (availableH - contentH) * 0.5) + titleLineHeight * 0.5;

  ctx.fillStyle = '#1f1b17';
  ctx.font = `500 ${titleSize}px ${titleFontFamily}`;
  for (const line of titleLines) {
    ctx.fillText(line, width * 0.5, cursorY);
    cursorY += titleLineHeight;
  }

  if (noteLines.length > 0) {
    cursorY += spec.gapTitleNote - titleLineHeight * 0.5 + noteLineHeight * 0.5;
    ctx.fillStyle = '#5c5246';
    ctx.font = `400 ${spec.noteSize}px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif`;
    for (const line of noteLines) {
      ctx.fillText(line, width * 0.5, cursorY);
      cursorY += noteLineHeight;
    }
  }

  // Delicate date stamp
  const year = new Date().getFullYear();
  ctx.fillStyle = '#8b7960';
  ctx.font = 'italic 500 22px "Songti SC", "STSong", Georgia, serif';
  ctx.fillText(`Winter Conservatory · ${year}`, width * 0.5, stampY);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    filename:
      orientation === 'landscape'
        ? `christmas-galaxy-postcard-${year}.png`
        : `christmas-tree-postcard-${year}.png`,
    orientation,
  };
}

export function downloadPostcard(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
