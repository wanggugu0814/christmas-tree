import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Hand, Loader2, X } from 'lucide-react';
import type { GesturePose } from '../gesture/gestureClassifier';
import type { GestureEngine, GestureEngineStatus } from '../gesture/GestureEngine';

interface GestureOverlayProps {
  engine: GestureEngine | null;
  status: GestureEngineStatus;
  loadingStage?: string;
  pose: GesturePose;
  hasHand: boolean;
  holdProgress: number;
  hoveredCaption: string | null;
  lightboxOpen: boolean;
  hiddenByModal: boolean;
  accentHex: string;
  onStop: () => void;
}

const POSE_LABELS: Record<GesturePose, string> = {
  none: '已识别手部',
  palm: '中间停稳',
  'turn-left': '向左旋转',
  'turn-right': '向右旋转',
  fist: '握拳打开',
  'swipe-left': '上一张',
  'swipe-right': '下一张',
};

export function GestureOverlay({
  engine,
  status,
  loadingStage,
  pose,
  hasHand,
  holdProgress,
  hoveredCaption,
  lightboxOpen,
  hiddenByModal,
  accentHex,
  onStop,
}: GestureOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [minimized, setMinimized] = useState(false);

  const visible = status === 'loading' || status === 'active';

  useEffect(() => {
    if (!engine || !visible || hiddenByModal) {
      engine?.attachPreviewCanvas(null);
      return;
    }
    engine.attachPreviewCanvas(canvasRef.current);
    return () => {
      engine.attachPreviewCanvas(null);
    };
  }, [engine, visible, hiddenByModal, minimized]);

  if (!visible || hiddenByModal) {
    return null;
  }

  const badgeText =
    status === 'loading'
      ? loadingStage || '唤醒手势中…'
      : !hasHand
        ? '请举起单手'
        : pose === 'fist' && lightboxOpen
          ? '握拳退出'
          : POSE_LABELS[pose];

  const hintText = lightboxOpen
    ? '挥手翻页 · 握拳退出'
    : '手放左右转树 · 握拳打开照片';

  return (
    <aside
      aria-label="手势识别状态"
      className="fixed bottom-20 left-4 sm:bottom-6 sm:left-6 z-[45] pointer-events-auto"
    >
      <div className="glass-panel rounded-2xl overflow-hidden shadow-[0_18px_48px_rgba(0,0,0,0.48)] w-[184px] sm:w-[204px]">
        <div className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 border-b border-white/10">
          <div className="flex items-center gap-1.5 min-w-0">
            {status === 'loading' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" style={{ color: accentHex }} />
            ) : (
              <Hand
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: hasHand ? accentHex : '#f6f1e6' }}
              />
            )}
            <span className="text-[11px] font-medium text-[#f6f1e6]/90 truncate">
              {badgeText}
            </span>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setMinimized((v) => !v)}
              aria-label={minimized ? '展开手势骨架区' : '收起手势骨架区'}
              className="btn-transition p-1 rounded-full text-[#f6f1e6]/65 hover:text-[#f6f1e6] hover:bg-white/10 cursor-pointer"
            >
              {minimized ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onStop}
              aria-label="关闭手势控制"
              className="btn-transition p-1 rounded-full text-[#f6f1e6]/65 hover:text-[#f6f1e6] hover:bg-white/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {!minimized && (
          <>
            <div className="relative h-[88px] w-full bg-[#040b0a]/65 overflow-hidden flex items-center justify-center">
              {!hasHand && status === 'active' && (
                <span className="text-[10px] text-[#f6f1e6]/40 tracking-wide select-none pointer-events-none">
                  骨架感应区（不显示画面）
                </span>
              )}
              <canvas
                ref={canvasRef}
                width={204}
                height={88}
                className="absolute inset-0 w-full h-full pointer-events-none"
              />
              {holdProgress > 0.05 && (
                <div className="absolute inset-x-0 bottom-0 h-1 bg-white/15">
                  <div
                    className="h-full transition-[width] duration-75"
                    style={{
                      width: `${Math.round(holdProgress * 100)}%`,
                      backgroundColor: accentHex,
                    }}
                  />
                </div>
              )}
            </div>

            {!lightboxOpen && hasHand && hoveredCaption && (
              <p
                className="px-2.5 pt-1.5 text-[10px] font-medium truncate"
                style={{ color: accentHex }}
              >
                已锁定：{hoveredCaption}
              </p>
            )}

            <p className="px-2.5 py-1.5 text-[10px] leading-tight text-[#f6f1e6]/65 whitespace-nowrap">
              {hintText}
            </p>
          </>
        )}
      </div>
    </aside>
  );
}
