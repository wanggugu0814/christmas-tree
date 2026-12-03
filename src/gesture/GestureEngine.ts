import {
  GestureClassifier,
  type GestureAction,
  type GestureFrameOutput,
  type GesturePose,
  type LandmarkPoint,
} from './gestureClassifier';

export type GestureEngineStatus = 'idle' | 'loading' | 'active' | 'error';

export interface GestureSample {
  hasHand: boolean;
  freezeHover: boolean;
  palmX: number;
  palmY: number;
  /** Normalized horizontal turntable rate in [-1, 1] */
  orbitRateX: number;
}

export interface GestureEngineCallbacks {
  onStatusChange: (status: GestureEngineStatus, errorMessage?: string) => void;
  onPoseChange: (pose: GesturePose, hasHand: boolean, holdProgress: number) => void;
  onAction: (action: GestureAction) => void;
  getHoveredPhotoId: () => string | null;
}

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

/**
 * Self-contained single-hand webcam tracking engine backed by local MediaPipe HandLandmarker.
 * Video stays strictly offscreen; skeleton canvas renders directly without React re-renders.
 */
export class GestureEngine {
  private callbacks: GestureEngineCallbacks;
  private classifier = new GestureClassifier();

  private status: GestureEngineStatus = 'idle';
  private lightboxOpen = false;
  private accentHex = '#f1cc83';

  private stream: MediaStream | null = null;
  private hiddenVideo: HTMLVideoElement | null = null;
  private previewCanvas: HTMLCanvasElement | null = null;

  private landmarker: {
    detectForVideo: (video: HTMLVideoElement, timestampMs: number) => {
      landmarks?: LandmarkPoint[][];
    };
    close: () => void;
  } | null = null;

  private rafId: number | null = null;
  private lastVideoTime = -1;
  private lastDetectTimestamp = -1;
  private disposed = false;

  private lastNotifiedPose: GesturePose = 'none';
  private lastNotifiedHasHand = false;
  private lastNotifiedProgressBucket = -1;

  private latestFrame: GestureFrameOutput = {
    hasHand: false,
    pose: 'none',
    freezeHover: false,
    palmX: 0.5,
    palmY: 0.5,
    orbitRateX: 0,
    holdProgress: 0,
    actions: [],
  };

  constructor(callbacks: GestureEngineCallbacks) {
    this.callbacks = callbacks;
  }

  public setLightboxOpen(open: boolean): void {
    if (this.lightboxOpen === open) return;
    this.lightboxOpen = open;
  }

  public setAccentHex(hex: string): void {
    this.accentHex = hex;
  }

  public attachPreviewCanvas(canvas: HTMLCanvasElement | null): void {
    this.previewCanvas = canvas;
    if (canvas && this.status === 'active') {
      this.drawDeadzoneGuides(canvas.getContext('2d'), canvas.width, canvas.height);
    }
  }

  public async start(): Promise<void> {
    if (this.disposed) return;
    if (this.status === 'loading' || this.status === 'active') return;

    if (!window.isSecureContext) {
      this.setStatus('error', '摄像头需要 HTTPS 或 localhost 安全环境');
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      this.setStatus('error', '当前浏览器不支持摄像头访问');
      return;
    }

    this.setStatus('loading');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 480 },
          height: { ideal: 360 },
          frameRate: { ideal: 30, max: 60 },
        },
        audio: false,
      });

      if (this.disposed) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      this.stream = stream;

      const video = document.createElement('video');
      video.playsInline = true;
      video.muted = true;
      video.srcObject = stream;
      await video.play();
      this.hiddenVideo = video;

      if (!this.landmarker) {
        this.landmarker = await this.createHandLandmarker();
      }

      if (this.disposed) {
        this.stop();
        return;
      }

      this.classifier.reset();
      this.lastVideoTime = -1;
      this.setStatus('active');
      this.loop(performance.now());
    } catch (err) {
      this.cleanupStreamAndVideo();
      this.setStatus('error', this.formatCameraError(err));
    }
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.cleanupStreamAndVideo();
    this.classifier.reset();
    this.latestFrame = {
      hasHand: false,
      pose: 'none',
      freezeHover: false,
      palmX: 0.5,
      palmY: 0.5,
      orbitRateX: 0,
      holdProgress: 0,
      actions: [],
    };
    this.clearPreviewCanvas();
    this.notifyPoseIfNeeded('none', false, 0);
    if (!this.disposed) {
      this.setStatus('idle');
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.stop();
    if (this.landmarker) {
      try {
        this.landmarker.close();
      } catch {
        // Ignore WASM teardown error
      }
      this.landmarker = null;
    }
  }

  /**
   * Consumed every frame inside TreeScene.animate() without touching React state.
   */
  public consumeSceneSample(): GestureSample {
    const active = this.status === 'active' && this.latestFrame.hasHand;
    return {
      hasHand: active,
      freezeHover: active && this.latestFrame.freezeHover,
      palmX: this.latestFrame.palmX,
      palmY: this.latestFrame.palmY,
      orbitRateX: active ? this.latestFrame.orbitRateX : 0,
    };
  }

  private async createHandLandmarker() {
    const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
    const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');

    const commonOptions = {
      runningMode: 'VIDEO' as const,
      numHands: 1,
      minHandDetectionConfidence: 0.45,
      minHandPresenceConfidence: 0.45,
      minTrackingConfidence: 0.42,
    };

    try {
      return await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: '/models/hand_landmarker.task',
          delegate: 'GPU',
        },
        ...commonOptions,
      });
    } catch {
      return await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: '/models/hand_landmarker.task',
          delegate: 'CPU',
        },
        ...commonOptions,
      });
    }
  }

  private loop = (nowMs: number): void => {
    if (this.disposed || this.status !== 'active') return;
    this.rafId = requestAnimationFrame(this.loop);

    const video = this.hiddenVideo;
    if (!video || video.readyState < 2 || !this.landmarker) return;
    if (video.currentTime === this.lastVideoTime) return;

    this.lastVideoTime = video.currentTime;
    const timestamp = Math.max(Math.round(nowMs), this.lastDetectTimestamp + 1);
    this.lastDetectTimestamp = timestamp;

    const result = this.landmarker.detectForVideo(video, timestamp);
    const landmarks = result.landmarks?.[0] ?? null;
    const hasHoveredPhoto = this.callbacks.getHoveredPhotoId() !== null;

    const frame = this.classifier.update({
      landmarks,
      nowMs,
      lightboxOpen: this.lightboxOpen,
      hasHoveredPhoto,
    });

    this.latestFrame = frame;
    this.drawPreviewSkeleton(landmarks, frame);
    this.notifyPoseIfNeeded(frame.pose, frame.hasHand, frame.holdProgress);

    for (const action of frame.actions) {
      this.callbacks.onAction(action);
    }
  };

  private drawDeadzoneGuides(
    ctx: CanvasRenderingContext2D | null,
    w: number,
    h: number
  ): void {
    if (!ctx || this.lightboxOpen) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(246, 241, 230, 0.12)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(w * 0.38, 6);
    ctx.lineTo(w * 0.38, h - 6);
    ctx.moveTo(w * 0.62, 6);
    ctx.lineTo(w * 0.62, h - 6);
    ctx.stroke();
    ctx.restore();
  }

  private drawPreviewSkeleton(
    landmarks: LandmarkPoint[] | null,
    frame: GestureFrameOutput
  ): void {
    const canvas = this.previewCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    this.drawDeadzoneGuides(ctx, w, h);

    if (!landmarks || landmarks.length < 21) return;

    ctx.save();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle =
      frame.pose === 'fist' || frame.pose === 'turn-left' || frame.pose === 'turn-right'
        ? this.accentHex
        : 'rgba(246, 241, 230, 0.6)';

    for (const [a, b] of HAND_CONNECTIONS) {
      const pa = landmarks[a];
      const pb = landmarks[b];
      ctx.beginPath();
      ctx.moveTo((1 - pa.x) * w, pa.y * h);
      ctx.lineTo((1 - pb.x) * w, pb.y * h);
      ctx.stroke();
    }

    for (let i = 0; i < landmarks.length; i++) {
      const pt = landmarks[i];
      const isPalm = i === 9;
      ctx.beginPath();
      ctx.arc((1 - pt.x) * w, pt.y * h, isPalm ? 3.4 : 1.7, 0, Math.PI * 2);
      ctx.fillStyle = isPalm ? this.accentHex : '#f6f1e6';
      ctx.fill();
    }
    ctx.restore();
  }

  private clearPreviewCanvas(): void {
    const canvas = this.previewCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  private notifyPoseIfNeeded(pose: GesturePose, hasHand: boolean, progress: number): void {
    const bucket = Math.round(progress * 10);
    if (
      pose !== this.lastNotifiedPose ||
      hasHand !== this.lastNotifiedHasHand ||
      bucket !== this.lastNotifiedProgressBucket
    ) {
      this.lastNotifiedPose = pose;
      this.lastNotifiedHasHand = hasHand;
      this.lastNotifiedProgressBucket = bucket;
      this.callbacks.onPoseChange(pose, hasHand, progress);
    }
  }

  private setStatus(status: GestureEngineStatus, errorMessage?: string): void {
    this.status = status;
    this.callbacks.onStatusChange(status, errorMessage);
  }

  private cleanupStreamAndVideo(): void {
    if (this.hiddenVideo) {
      this.hiddenVideo.pause();
      this.hiddenVideo.srcObject = null;
      this.hiddenVideo = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
  }

  private formatCameraError(err: unknown): string {
    if (err instanceof DOMException) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        return '未获得摄像头权限，请在浏览器地址栏允许访问';
      }
      if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        return '未检测到可用摄像头设备';
      }
      if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        return '摄像头正被其他应用占用';
      }
    }
    return '手势模型或摄像头初始化失败，请重试';
  }
}
