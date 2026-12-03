export interface LandmarkPoint {
  x: number;
  y: number;
  z?: number;
}

export type GesturePose =
  | 'none'
  | 'palm'
  | 'turn-left'
  | 'turn-right'
  | 'fist'
  | 'swipe-left'
  | 'swipe-right';

export type GestureAction =
  | { type: 'open-photo' }
  | { type: 'swipe-prev' }
  | { type: 'swipe-next' }
  | { type: 'close-lightbox' };

export interface GestureFrameInput {
  landmarks: LandmarkPoint[] | null;
  nowMs: number;
  lightboxOpen: boolean;
  hasHoveredPhoto: boolean;
}

export interface GestureFrameOutput {
  hasHand: boolean;
  pose: GesturePose;
  /** True when fingers begin curling away from open palm (freezes target photo before fist completes) */
  freezeHover: boolean;
  /** Smoothed mirrored palm coordinates in [0, 1] */
  palmX: number;
  palmY: number;
  /** Normalized horizontal joystick rate [-1, 1] (0 inside center deadzone) */
  orbitRateX: number;
  /** Hold progress in [0, 1] for fist confirmation bar */
  holdProgress: number;
  actions: GestureAction[];
}

const FIST_CONFIRM_MS = 180;
const GLOBAL_ACTION_COOLDOWN_MS = 750;
const FIST_MAX_PALM_SPEED = 0.85;

const DEADZONE_MIN = 0.38;
const DEADZONE_MAX = 0.62;

const SWIPE_WINDOW_MS = 140;
const SWIPE_VELOCITY_THRESHOLD = 0.85;
const SWIPE_SAME_DIR_COOLDOWN_MS = 420;
const SWIPE_REVERSE_COOLDOWN_MS = 950;

function dist2D(a: LandmarkPoint, b: LandmarkPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function isFingerExtended(
  wrist: LandmarkPoint,
  pip: LandmarkPoint,
  tip: LandmarkPoint,
  ratio = 1.08
): boolean {
  return dist2D(wrist, tip) > dist2D(wrist, pip) * ratio;
}

function computeJoystickRate(palmX: number): number {
  if (palmX >= DEADZONE_MIN && palmX <= DEADZONE_MAX) return 0;
  if (palmX < DEADZONE_MIN) {
    const t = clamp01((DEADZONE_MIN - palmX) / DEADZONE_MIN);
    return -Math.pow(t, 1.25);
  }
  const t = clamp01((palmX - DEADZONE_MAX) / (1 - DEADZONE_MAX));
  return Math.pow(t, 1.25);
}

/**
 * Minimal, zero-conflict single-hand gesture classifier focused on photo browsing:
 * - Overview: Open palm left/right zone -> turntable orbit (center = stop), Fist (180ms) -> open photo
 * - Lightbox: Open palm swipe left/right -> prev / next photo, Fist (180ms) -> close photo
 */
export class GestureClassifier {
  private smoothedPalmX = 0.5;
  private smoothedPalmY = 0.5;
  private hasSmoothedPalm = false;

  private fistStartMs = 0;
  private fistTriggered = false;
  private requireFistRelease = false;
  private prevLightboxOpen = false;
  private actionLockUntilMs = 0;

  private palmHistory: { x: number; y: number; t: number }[] = [];
  private lastSwipeMs = -Infinity;
  private lastSwipeDir: -1 | 0 | 1 = 0;
  private pausedSinceLastSwipe = false;

  private stickyPose: GesturePose = 'none';
  private stickyPoseUntilMs = 0;

  public reset(): void {
    this.hasSmoothedPalm = false;
    this.fistStartMs = 0;
    this.fistTriggered = false;
    this.requireFistRelease = false;
    this.prevLightboxOpen = false;
    this.actionLockUntilMs = 0;
    this.palmHistory.length = 0;
    this.lastSwipeDir = 0;
    this.pausedSinceLastSwipe = false;
    this.stickyPose = 'none';
    this.stickyPoseUntilMs = 0;
  }

  public update(input: GestureFrameInput): GestureFrameOutput {
    const { landmarks, nowMs, lightboxOpen, hasHoveredPhoto } = input;
    const actions: GestureAction[] = [];

    if (lightboxOpen !== this.prevLightboxOpen) {
      this.requireFistRelease = true;
      this.fistTriggered = false;
      this.fistStartMs = 0;
      this.palmHistory.length = 0;
      this.actionLockUntilMs = Math.max(this.actionLockUntilMs, nowMs + GLOBAL_ACTION_COOLDOWN_MS);
      this.prevLightboxOpen = lightboxOpen;
    }

    if (!landmarks || landmarks.length < 21) {
      this.hasSmoothedPalm = false;
      this.fistStartMs = 0;
      this.fistTriggered = false;
      this.requireFistRelease = false;
      this.palmHistory.length = 0;
      return {
        hasHand: false,
        pose: 'none',
        freezeHover: false,
        palmX: this.smoothedPalmX,
        palmY: this.smoothedPalmY,
        orbitRateX: 0,
        holdProgress: 0,
        actions,
      };
    }

    const wrist = landmarks[0];
    const indexPip = landmarks[6];
    const indexTip = landmarks[8];
    const middleMcp = landmarks[9];
    const middlePip = landmarks[10];
    const middleTip = landmarks[12];
    const ringPip = landmarks[14];
    const ringTip = landmarks[16];
    const pinkyPip = landmarks[18];
    const pinkyTip = landmarks[20];

    const palmSize = Math.max(0.04, dist2D(wrist, middleMcp));

    const indexUp = isFingerExtended(wrist, indexPip, indexTip, 1.08);
    const middleUp = isFingerExtended(wrist, middlePip, middleTip, 1.08);
    const ringUp = isFingerExtended(wrist, ringPip, ringTip, 1.06);
    const pinkyUp = isFingerExtended(wrist, pinkyPip, pinkyTip, 1.06);
    const extendedCount =
      Number(indexUp) + Number(middleUp) + Number(ringUp) + Number(pinkyUp);

    const isFist =
      extendedCount === 0 &&
      dist2D(middleMcp, indexTip) < palmSize * 1.12 &&
      dist2D(middleMcp, middleTip) < palmSize * 1.12;

    const isOpenPalm = extendedCount >= 3;

    if (!isFist) {
      this.requireFistRelease = false;
      this.fistTriggered = false;
      this.fistStartMs = 0;
    }

    const rawPalmX = 1 - middleMcp.x;
    const rawPalmY = middleMcp.y;

    if (!this.hasSmoothedPalm) {
      this.smoothedPalmX = rawPalmX;
      this.smoothedPalmY = rawPalmY;
      this.hasSmoothedPalm = true;
    } else {
      this.smoothedPalmX += (rawPalmX - this.smoothedPalmX) * 0.36;
      this.smoothedPalmY += (rawPalmY - this.smoothedPalmY) * 0.36;
    }

    this.palmHistory.push({ x: rawPalmX, y: rawPalmY, t: nowMs });
    while (this.palmHistory.length > 0 && nowMs - this.palmHistory[0].t > SWIPE_WINDOW_MS) {
      this.palmHistory.shift();
    }

    let palmVx = 0;
    let palmVy = 0;
    if (this.palmHistory.length >= 2) {
      const oldest = this.palmHistory[0];
      const dtSec = (nowMs - oldest.t) * 0.001;
      if (dtSec >= 0.04) {
        palmVx = (rawPalmX - oldest.x) / dtSec;
        palmVy = (rawPalmY - oldest.y) / dtSec;
      }
    }
    const palmSpeed = Math.hypot(palmVx, palmVy);

    if (Math.abs(palmVx) < 0.25 && nowMs - this.lastSwipeMs > 120) {
      this.pausedSinceLastSwipe = true;
    }

    const inActionCooldown = nowMs < this.actionLockUntilMs;
    let orbitRateX = 0;
    let holdProgress = 0;
    let pose: GesturePose = isOpenPalm ? 'palm' : 'none';

    // 1. Fist hold (180ms, steady hand) -> open C-spot photo (overview) or close photo (lightbox)
    if (isFist && palmSpeed < FIST_MAX_PALM_SPEED) {
      pose = 'fist';
      if (!inActionCooldown && !this.requireFistRelease) {
        if (this.fistStartMs === 0) {
          this.fistStartMs = nowMs;
        }
        const held = nowMs - this.fistStartMs;
        const canAct = lightboxOpen || hasHoveredPhoto;
        holdProgress = canAct ? clamp01(held / FIST_CONFIRM_MS) : 0;

        if (canAct && !this.fistTriggered && held >= FIST_CONFIRM_MS) {
          this.fistTriggered = true;
          this.requireFistRelease = true;
          this.actionLockUntilMs = nowMs + GLOBAL_ACTION_COOLDOWN_MS;
          this.palmHistory.length = 0;
          actions.push(lightboxOpen ? { type: 'close-lightbox' } : { type: 'open-photo' });
        }
      }
    }

    // 2. Overview: Open Palm horizontal joystick rotation
    if (!lightboxOpen && isOpenPalm) {
      orbitRateX = computeJoystickRate(this.smoothedPalmX);
      if (orbitRateX < -0.05) {
        pose = 'turn-left';
      } else if (orbitRateX > 0.05) {
        pose = 'turn-right';
      } else {
        pose = 'palm';
      }
    }

    // 3. Lightbox: Open Palm horizontal swipe (prev / next photo)
    if (lightboxOpen && isOpenPalm && !inActionCooldown && this.palmHistory.length >= 2) {
      const dir: -1 | 0 | 1 = palmVx > 0 ? 1 : palmVx < 0 ? -1 : 0;
      if (
        dir !== 0 &&
        Math.abs(palmVx) > SWIPE_VELOCITY_THRESHOLD &&
        Math.abs(palmVx) > Math.abs(palmVy) * 1.4
      ) {
        const elapsedSinceSwipe = nowMs - this.lastSwipeMs;
        const isReverseStroke = this.lastSwipeDir !== 0 && dir !== this.lastSwipeDir;
        const allowed = isReverseStroke
          ? (this.pausedSinceLastSwipe && elapsedSinceSwipe > SWIPE_SAME_DIR_COOLDOWN_MS) ||
            elapsedSinceSwipe > SWIPE_REVERSE_COOLDOWN_MS
          : elapsedSinceSwipe > SWIPE_SAME_DIR_COOLDOWN_MS;

        if (allowed) {
          this.lastSwipeMs = nowMs;
          this.lastSwipeDir = dir;
          this.pausedSinceLastSwipe = false;
          this.palmHistory.length = 0;
          this.actionLockUntilMs = nowMs + GLOBAL_ACTION_COOLDOWN_MS;

          if (dir > 0) {
            pose = 'swipe-right';
            this.stickyPose = 'swipe-right';
            this.stickyPoseUntilMs = nowMs + 340;
            actions.push({ type: 'swipe-next' });
          } else {
            pose = 'swipe-left';
            this.stickyPose = 'swipe-left';
            this.stickyPoseUntilMs = nowMs + 340;
            actions.push({ type: 'swipe-prev' });
          }
        }
      }
    }

    if (nowMs < this.stickyPoseUntilMs) {
      pose = this.stickyPose;
    }

    return {
      hasHand: true,
      pose,
      freezeHover: !lightboxOpen && !isOpenPalm,
      palmX: this.smoothedPalmX,
      palmY: this.smoothedPalmY,
      orbitRateX,
      holdProgress,
      actions,
    };
  }
}
