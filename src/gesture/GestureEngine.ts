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
  onLoadingStage?: (stage: string) => void;
  onPoseChange: (pose: GesturePose, hasHand: boolean, holdProgress: number) => void;
  onAction: (action: GestureAction) => void;
  getHoveredPhotoId: () => string | null;
}

function isMobileOrTabletDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod|Android|Mobile|Tablet|HarmonyOS/i.test(ua)) {
    return true;
  }
  // iPadOS 13+ reports Macintosh UA with multi-touch support
  return /Macintosh/i.test(ua) && (navigator.maxTouchPoints ?? 0) > 1;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(message));
    }, timeoutMs);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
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
  private lastDetectWallMs = -1;
  private sessionToken = 0;
  private disposed = false;
  private readonly isMobile = isMobileOrTabletDevice();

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
    const token = ++this.sessionToken;

    try {
      this.callbacks.onLoadingStage?.('请求摄像头…');
      const stream = await this.acquireCameraStream();

      if (this.disposed || token !== this.sessionToken) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      this.stream = stream;

      // Mount an effectively invisible 1x1 inline video in DOM so iOS/iPadOS WebKit actually decodes frames
      const video = document.createElement('video');
      video.playsInline = true;
      video.muted = true;
      video.autoplay = true;
      video.setAttribute('playsinline', '');
      video.setAttribute('webkit-playsinline', '');
      video.setAttribute('muted', '');
      video.style.position = 'fixed';
      video.style.top = '0';
      video.style.left = '0';
      video.style.width = '1px';
      video.style.height = '1px';
      video.style.opacity = '0.001';
      video.style.pointerEvents = 'none';
      video.style.zIndex = '-1';
      document.body.appendChild(video);
      video.srcObject = stream;
      this.hiddenVideo = video;

      this.callbacks.onLoadingStage?.(this.landmarker ? '启动镜头中…' : '加载手势模型…');

      const videoReadyPromise = this.waitForVideoReady(video);
      const landmarkerPromise = this.landmarker
        ? Promise.resolve(this.landmarker)
        : this.createHandLandmarker();

      const [, landmarker] = await Promise.all([videoReadyPromise, landmarkerPromise]);

      if (this.disposed || token !== this.sessionToken) {
        if (!this.landmarker && landmarker) {
          this.landmarker = landmarker;
        }
        this.cleanupStreamAndVideo();
        return;
      }

      this.landmarker = landmarker;
      this.classifier.reset();
      this.lastVideoTime = -1;
      this.lastDetectWallMs = -1;
      this.setStatus('active');
      this.loop(performance.now());
    } catch (err) {
      if (token !== this.sessionToken) return;
      this.cleanupStreamAndVideo();
      this.setStatus('error', this.formatCameraError(err));
    }
  }

  public stop(): void {
    this.sessionToken++;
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

  private async acquireCameraStream(): Promise<MediaStream> {
    const primaryConstraints: MediaStreamConstraints = this.isMobile
      ? {
          video: {
            facingMode: 'user',
            width: { ideal: 320 },
            height: { ideal: 240 },
          },
          audio: false,
        }
      : {
          video: {
            facingMode: 'user',
            width: { ideal: 480 },
            height: { ideal: 360 },
            frameRate: { ideal: 30, max: 60 },
          },
          audio: false,
        };

    try {
      return await withTimeout(
        navigator.mediaDevices.getUserMedia(primaryConstraints),
        12000,
        '摄像头授权超时，请检查浏览器权限后重试'
      );
    } catch (err) {
      if (
        err instanceof DOMException &&
        (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')
      ) {
        throw err;
      }
      // Fallback for mobile sensors that reject explicit resolution constraints
      try {
        return await withTimeout(
          navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }),
          10000,
          '摄像头启动超时，请重试'
        );
      } catch {
        return await withTimeout(
          navigator.mediaDevices.getUserMedia({ video: true, audio: false }),
          10000,
          '摄像头启动超时，请重试'
        );
      }
    }
  }

  private async waitForVideoReady(video: HTMLVideoElement): Promise<void> {
    const readyPromise = new Promise<void>((resolve) => {
      const checkReady = () => {
        if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
          cleanup();
          resolve();
        }
      };
      const cleanup = () => {
        video.removeEventListener('loadeddata', checkReady);
        video.removeEventListener('canplay', checkReady);
        video.removeEventListener('playing', checkReady);
      };
      video.addEventListener('loadeddata', checkReady);
      video.addEventListener('canplay', checkReady);
      video.addEventListener('playing', checkReady);
      checkReady();
    });

    await withTimeout(
      (async () => {
        try {
          await video.play();
        } catch (err) {
          // On some mobile WebViews autoplay already started the stream; proceed if frames arrive
          if (video.readyState < 2) {
            throw err;
          }
        }
        await readyPromise;
      })(),
      8000,
      '摄像头画面唤醒超时，请检查浏览器是否允许自动播放'
    );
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

    // On iOS/iPadOS/Android, MediaPipe WebGL2 GPU delegate frequently hangs when sharing GPU with Three.js.
    // Use reliable WASM XNNPACK CPU delegate directly on mobile/tablet; desktop tries GPU with timeout fallback.
    if (!this.isMobile) {
      try {
        return await withTimeout(
          HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: '/models/hand_landmarker.task',
              delegate: 'GPU',
            },
            ...commonOptions,
          }),
          8000,
          'GPU 手势加速超时'
        );
      } catch {
        // Fall through cleanly to CPU delegate
      }
    }

    return await withTimeout(
      HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: '/models/hand_landmarker.task',
          delegate: 'CPU',
        },
        ...commonOptions,
      }),
      35000,
      '手势模型加载超时，请确认网络畅通后重试'
    );
  }

  private loop = (nowMs: number): void => {
    if (this.disposed || this.status !== 'active') return;
    this.rafId = requestAnimationFrame(this.loop);

    // Throttle mobile/tablet CPU inference to ~22fps so Three.js 3D rendering stays silky smooth
    if (this.isMobile && this.lastDetectWallMs >= 0 && nowMs - this.lastDetectWallMs < 45) {
      return;
    }

    const video = this.hiddenVideo;
    if (
      !video ||
      video.readyState < 2 ||
      video.videoWidth === 0 ||
      video.videoHeight === 0 ||
      !this.landmarker
    ) {
      return;
    }
    if (video.currentTime === this.lastVideoTime) return;

    this.lastVideoTime = video.currentTime;
    this.lastDetectWallMs = nowMs;
    const timestamp = Math.max(Math.round(nowMs), this.lastDetectTimestamp + 1);
    this.lastDetectTimestamp = timestamp;

    let landmarks: LandmarkPoint[] | null = null;
    try {
      const result = this.landmarker.detectForVideo(video, timestamp);
      landmarks = result.landmarks?.[0] ?? null;
    } catch {
      return;
    }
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
      if (this.hiddenVideo.parentNode) {
        this.hiddenVideo.parentNode.removeChild(this.hiddenVideo);
      }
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
        return '未获得摄像头权限，请在浏览器设置中允许访问';
      }
      if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        return '未检测到可用摄像头设备';
      }
      if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        return '摄像头正被其他应用占用';
      }
    }
    if (err instanceof Error && err.message && /[\u4e00-\u9fa5]/.test(err.message)) {
      return err.message;
    }
    return '手势模型或摄像头初始化失败，请重试';
  }
}
