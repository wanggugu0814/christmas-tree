import type { PhotoRecord } from '../types';

interface DefaultArtworkSpec {
  id: string;
  caption: string;
  date: string;
  skyTop: string;
  skyBottom: string;
  accent: string;
  motif: 'cabin' | 'moon-lake' | 'lantern' | 'pine-ridge' | 'starlight' | 'fireplace' | 'window' | 'snowglobe';
}

const DEFAULT_ARTWORKS: DefaultArtworkSpec[] = [
  {
    id: 'default-cabin',
    caption: '林间木屋亮起暖灯',
    date: 'Dec 24 · 雪夜初临',
    skyTop: '#0b1c26',
    skyBottom: '#1d3c47',
    accent: '#ffcf86',
    motif: 'cabin',
  },
  {
    id: 'default-moon-lake',
    caption: '冰湖上的银色弦月',
    date: 'Dec 20 · 寒湖微光',
    skyTop: '#071426',
    skyBottom: '#1c3e5e',
    accent: '#d8f0ff',
    motif: 'moon-lake',
  },
  {
    id: 'default-lantern',
    caption: '提一盏暖金灯笼赴约',
    date: 'Dec 22 · 岁暮灯火',
    skyTop: '#1c0f16',
    skyBottom: '#3e2022',
    accent: '#ffbe6b',
    motif: 'lantern',
  },
  {
    id: 'default-pine-ridge',
    caption: '落雪压弯了冷杉枝桠',
    date: 'Dec 18 · 北国松林',
    skyTop: '#081b19',
    skyBottom: '#184038',
    accent: '#f4d593',
    motif: 'pine-ridge',
  },
  {
    id: 'default-starlight',
    caption: '把一整年的心愿挂上树梢',
    date: 'Dec 25 · 星河祈愿',
    skyTop: '#0a0f24',
    skyBottom: '#23284a',
    accent: '#ffe29c',
    motif: 'starlight',
  },
  {
    id: 'default-fireplace',
    caption: '壁炉柴火与热红酒香气',
    date: 'Dec 24 · 围炉夜话',
    skyTop: '#1f0b0e',
    skyBottom: '#4e1f1c',
    accent: '#ffae5c',
    motif: 'fireplace',
  },
  {
    id: 'default-window',
    caption: '霜花窗棂外的第一场雪',
    date: 'Dec 15 · 窗前初雪',
    skyTop: '#0c1f29',
    skyBottom: '#264954',
    accent: '#f7d89c',
    motif: 'window',
  },
  {
    id: 'default-snowglobe',
    caption: '装进玻璃球里的冬日童话',
    date: 'Dec 25 · 冬日私藏',
    skyTop: '#09181f',
    skyBottom: '#1a3c42',
    accent: '#ffd88a',
    motif: 'snowglobe',
  },
];

function drawArtwork(ctx: CanvasRenderingContext2D, size: number, spec: DefaultArtworkSpec): void {
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, spec.skyTop);
  grad.addColorStop(1, spec.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Soft celestial glow
  const glow = ctx.createRadialGradient(
    size * 0.5,
    size * 0.42,
    size * 0.04,
    size * 0.5,
    size * 0.42,
    size * 0.55
  );
  glow.addColorStop(0, `${spec.accent}44`);
  glow.addColorStop(1, `${spec.accent}00`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Deterministic twinkling stars / snow bokeh
  let seed = spec.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 17, 13);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size * 0.72;
    const r = (0.002 + rand() * 0.007) * size;
    ctx.fillStyle = `rgba(255, 248, 232, ${0.22 + rand() * 0.65})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Motif silhouettes & painterly accents
  ctx.save();
  if (spec.motif === 'cabin') {
    // Distant hills
    ctx.fillStyle = '#0c1f21';
    ctx.beginPath();
    ctx.moveTo(0, size * 0.76);
    ctx.quadraticCurveTo(size * 0.3, size * 0.62, size * 0.65, size * 0.73);
    ctx.quadraticCurveTo(size * 0.85, size * 0.78, size, size * 0.68);
    ctx.lineTo(size, size);
    ctx.lineTo(0, size);
    ctx.closePath();
    ctx.fill();

    // Snow ground
    ctx.fillStyle = '#dce6e8';
    ctx.beginPath();
    ctx.ellipse(size * 0.5, size * 0.94, size * 0.68, size * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cabin body & roof
    ctx.fillStyle = '#231715';
    ctx.fillRect(size * 0.34, size * 0.56, size * 0.32, size * 0.22);
    ctx.beginPath();
    ctx.moveTo(size * 0.28, size * 0.58);
    ctx.lineTo(size * 0.5, size * 0.42);
    ctx.lineTo(size * 0.72, size * 0.58);
    ctx.closePath();
    ctx.fill();

    // Snow on roof
    ctx.strokeStyle = '#eef4f5';
    ctx.lineWidth = size * 0.02;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(size * 0.29, size * 0.57);
    ctx.lineTo(size * 0.5, size * 0.42);
    ctx.lineTo(size * 0.71, size * 0.57);
    ctx.stroke();

    // Warm window glow
    const winGlow = ctx.createRadialGradient(
      size * 0.5,
      size * 0.67,
      size * 0.02,
      size * 0.5,
      size * 0.67,
      size * 0.22
    );
    winGlow.addColorStop(0, 'rgba(255, 214, 130, 0.85)');
    winGlow.addColorStop(1, 'rgba(255, 180, 90, 0)');
    ctx.fillStyle = winGlow;
    ctx.fillRect(size * 0.26, size * 0.46, size * 0.48, size * 0.42);

    ctx.fillStyle = '#ffe29c';
    ctx.fillRect(size * 0.44, size * 0.62, size * 0.12, size * 0.1);
  } else if (spec.motif === 'moon-lake') {
    // Crescent moon
    ctx.fillStyle = '#f5f9ff';
    ctx.beginPath();
    ctx.arc(size * 0.52, size * 0.32, size * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = spec.skyTop;
    ctx.beginPath();
    ctx.arc(size * 0.57, size * 0.29, size * 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Pine shore
    ctx.fillStyle = '#091a26';
    ctx.beginPath();
    ctx.moveTo(0, size * 0.66);
    for (let i = 0; i <= 14; i++) {
      const px = (i / 14) * size;
      const py = size * (i % 2 === 0 ? 0.63 : 0.57 + (i % 3) * 0.02);
      ctx.lineTo(px, py);
    }
    ctx.lineTo(size, size * 0.66);
    ctx.lineTo(0, size * 0.66);
    ctx.closePath();
    ctx.fill();

    // Lake reflection shimmer
    ctx.fillStyle = '#0d2336';
    ctx.fillRect(0, size * 0.66, size, size * 0.34);
    for (let i = 0; i < 9; i++) {
      const w = size * (0.24 - i * 0.02);
      ctx.fillStyle = `rgba(218, 240, 255, ${0.42 - i * 0.04})`;
      ctx.fillRect(size * 0.5 - w / 2, size * (0.7 + i * 0.028), w, size * 0.008);
    }
  } else if (spec.motif === 'lantern') {
    // Hanging brass lantern
    ctx.strokeStyle = '#d4a35a';
    ctx.lineWidth = size * 0.012;
    ctx.beginPath();
    ctx.moveTo(size * 0.5, 0);
    ctx.lineTo(size * 0.5, size * 0.34);
    ctx.stroke();

    const halo = ctx.createRadialGradient(
      size * 0.5,
      size * 0.52,
      size * 0.04,
      size * 0.5,
      size * 0.52,
      size * 0.38
    );
    halo.addColorStop(0, 'rgba(255, 214, 132, 0.92)');
    halo.addColorStop(0.5, 'rgba(255, 165, 80, 0.28)');
    halo.addColorStop(1, 'rgba(255, 165, 80, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = '#241416';
    ctx.fillRect(size * 0.39, size * 0.35, size * 0.22, size * 0.04);
    ctx.fillRect(size * 0.38, size * 0.68, size * 0.24, size * 0.045);

    ctx.fillStyle = '#ffe9b8';
    ctx.fillRect(size * 0.42, size * 0.39, size * 0.16, size * 0.29);
    ctx.strokeStyle = '#331c1d';
    ctx.lineWidth = size * 0.01;
    ctx.strokeRect(size * 0.42, size * 0.39, size * 0.16, size * 0.29);
  } else if (spec.motif === 'pine-ridge') {
    // Layered snowy pine silhouettes
    const trees = [
      { x: 0.22, y: 0.88, h: 0.42, color: '#0c2b23' },
      { x: 0.5, y: 0.9, h: 0.56, color: '#08211b' },
      { x: 0.78, y: 0.88, h: 0.45, color: '#0f332a' },
    ];
    for (const t of trees) {
      ctx.fillStyle = t.color;
      for (let tier = 0; tier < 3; tier++) {
        const ty = size * (t.y - t.h * (0.35 + tier * 0.25));
        const halfW = size * (0.19 - tier * 0.045);
        ctx.beginPath();
        ctx.moveTo(size * t.x, ty - size * 0.16);
        ctx.lineTo(size * t.x - halfW, ty + size * 0.06);
        ctx.lineTo(size * t.x + halfW, ty + size * 0.06);
        ctx.closePath();
        ctx.fill();
      }
    }
    // Golden fairy sparkles along center pine
    for (let i = 0; i < 16; i++) {
      const p = i / 15;
      const sx = size * (0.5 + Math.sin(i * 1.4) * (0.14 * p));
      const sy = size * (0.36 + p * 0.44);
      ctx.fillStyle = '#ffe3a2';
      ctx.beginPath();
      ctx.arc(sx, sy, size * 0.011, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (spec.motif === 'starlight') {
    // Sculpted 8-point North Star
    ctx.translate(size * 0.5, size * 0.44);
    ctx.fillStyle = '#fff0c4';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      const len = i % 2 === 0 ? size * 0.24 : size * 0.13;
      ctx.beginPath();
      ctx.moveTo(0, -len);
      ctx.lineTo(size * 0.02, 0);
      ctx.lineTo(0, len * 0.2);
      ctx.lineTo(-size * 0.02, 0);
      ctx.closePath();
      ctx.fill();
    }
  } else if (spec.motif === 'fireplace') {
    // Hearth arch
    ctx.fillStyle = '#19090b';
    ctx.fillRect(size * 0.16, size * 0.34, size * 0.68, size * 0.66);
    ctx.fillStyle = '#2c1215';
    ctx.fillRect(size * 0.1, size * 0.3, size * 0.8, size * 0.06);

    const fireGlow = ctx.createRadialGradient(
      size * 0.5,
      size * 0.74,
      size * 0.04,
      size * 0.5,
      size * 0.72,
      size * 0.34
    );
    fireGlow.addColorStop(0, '#fff2c2');
    fireGlow.addColorStop(0.35, '#ff9c47');
    fireGlow.addColorStop(0.75, 'rgba(180, 44, 32, 0.35)');
    fireGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fireGlow;
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.74, size * 0.28, Math.PI, 0);
    ctx.lineTo(size * 0.78, size);
    ctx.lineTo(size * 0.22, size);
    ctx.closePath();
    ctx.fill();
  } else if (spec.motif === 'window') {
    // Frosted window panes looking out at golden snow
    for (let i = 0; i < 20; i++) {
      const bx = rand() * size;
      const by = rand() * size;
      ctx.fillStyle = `rgba(255, 224, 156, ${0.15 + rand() * 0.35})`;
      ctx.beginPath();
      ctx.arc(bx, by, size * (0.02 + rand() * 0.045), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#14262b';
    ctx.lineWidth = size * 0.045;
    ctx.strokeRect(size * 0.06, size * 0.06, size * 0.88, size * 0.88);
    ctx.lineWidth = size * 0.026;
    ctx.beginPath();
    ctx.moveTo(size * 0.5, size * 0.06);
    ctx.lineTo(size * 0.5, size * 0.94);
    ctx.moveTo(size * 0.06, size * 0.52);
    ctx.lineTo(size * 0.94, size * 0.52);
    ctx.stroke();
  } else {
    // Snowglobe
    const cx = size * 0.5;
    const cy = size * 0.46;
    const r = size * 0.29;
    ctx.strokeStyle = 'rgba(235, 246, 248, 0.55)';
    ctx.lineWidth = size * 0.012;
    ctx.fillStyle = 'rgba(180, 225, 232, 0.12)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Mini pine inside globe
    ctx.fillStyle = '#154d3e';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.58);
    ctx.lineTo(cx - r * 0.42, cy + r * 0.46);
    ctx.lineTo(cx + r * 0.42, cy + r * 0.46);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffe4a6';
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.62, size * 0.02, 0, Math.PI * 2);
    ctx.fill();

    // Wooden base
    ctx.fillStyle = '#4a2b20';
    ctx.fillRect(cx - r * 0.62, cy + r * 0.82, r * 1.24, size * 0.12);
    ctx.fillStyle = '#d4a35c';
    ctx.fillRect(cx - r * 0.55, cy + r * 0.86, r * 1.1, size * 0.018);
  }
  ctx.restore();

  // Subtle film grain / vignette border
  const vig = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.34,
    size * 0.5,
    size * 0.5,
    size * 0.72
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(2, 6, 8, 0.45)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, size, size);
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Failed to render default artwork blob'));
        }
      },
      'image/jpeg',
      quality
    );
  });
}

export async function generateDefaultPhotos(): Promise<PhotoRecord[]> {
  const baseTime = Date.now() - DEFAULT_ARTWORKS.length * 1000;

  const jobs = DEFAULT_ARTWORKS.map(async (spec, i): Promise<PhotoRecord | null> => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    drawArtwork(ctx, 640, spec);
    const blob = await canvasToBlob(canvas, 0.88);

    return {
      id: spec.id,
      caption: spec.caption,
      date: spec.date,
      thumbBlob: blob,
      fullBlob: blob,
      isDefault: true,
      createdAt: baseTime + i * 1000,
    };
  });

  const settled = await Promise.all(jobs);
  return settled.filter((item): item is PhotoRecord => item !== null);
}
