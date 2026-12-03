import { useEffect } from 'react';
import { Download, RefreshCw, X } from 'lucide-react';
import type { GeneratedPostcard } from '../utils/postcard';

interface PostcardModalProps {
  postcard: GeneratedPostcard | null;
  accentHex: string;
  regenerating: boolean;
  onClose: () => void;
  onDownload: () => void;
  onRegenerate: () => void;
}

export function PostcardModal({
  postcard,
  accentHex,
  regenerating,
  onClose,
  onDownload,
  onRegenerate,
}: PostcardModalProps) {
  useEffect(() => {
    if (!postcard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [postcard, onClose]);

  if (!postcard) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="圣诞明信片预览"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/72 backdrop-blur-md"
      style={{
        paddingTop: 'max(1rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
      }}
      onClick={onClose}
    >
      <div
        className={`glass-panel relative flex flex-col items-center gap-4 w-full ${
          postcard.orientation === 'landscape' ? 'max-w-[680px]' : 'max-w-[440px]'
        } max-h-[92dvh] rounded-2xl p-4 sm:p-5 text-[#f6f1e6] shadow-[0_28px_80px_rgba(0,0,0,0.72)]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-full flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              className="font-display font-semibold text-lg tracking-[-0.015em] text-[#f8f3e8]"
            >
              冬夜圣诞明信片
            </h2>
            <p className="text-[#f6f1e6]/65 mt-0.5" style={{ fontSize: 'var(--text-sm)' }}>
              手机或微信内可长按明信片保存到相册
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭明信片预览"
            className="btn-transition w-8 h-8 rounded-full flex items-center justify-center text-[#f6f1e6]/75 hover:bg-white/10 hover:text-[#f6f1e6] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative w-full flex-1 min-h-0 flex items-center justify-center overflow-hidden">
          <img
            src={postcard.dataUrl}
            alt="高清圣诞明信片预览"
            className="max-h-[64dvh] w-auto max-w-full rounded-[6px] shadow-[0_18px_48px_rgba(0,0,0,0.62)] border border-[#f1cc83]/25 select-auto"
            style={{ WebkitTouchCallout: 'default' }}
          />
        </div>

        <div className="w-full flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onRegenerate}
            disabled={regenerating}
            className="btn-transition inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2.5 border border-white/18 text-[#f6f1e6]/88 hover:bg-white/10 disabled:opacity-50 cursor-pointer shrink-0"
            style={{ fontSize: 'var(--text-sm)' }}
          >
            <RefreshCw className={`w-4 h-4 ${regenerating ? 'animate-spin' : ''}`} />
            <span>重拍</span>
          </button>

          <button
            type="button"
            onClick={onDownload}
            className="btn-transition flex-1 inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 font-medium shadow-lg hover:brightness-105 cursor-pointer"
            style={{
              fontSize: 'var(--text-body)',
              backgroundColor: accentHex,
              color: '#121614',
            }}
          >
            <Download className="w-4 h-4" />
            <span>下载高清 PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
}
