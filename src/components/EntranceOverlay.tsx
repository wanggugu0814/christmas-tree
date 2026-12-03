import { Sparkles } from 'lucide-react';
import type { GreetingSettings } from '../types';

interface EntranceOverlayProps {
  visible: boolean;
  greeting: GreetingSettings;
  accentHex: string;
  onEnter: () => void;
}

export function EntranceOverlay({
  visible,
  greeting,
  accentHex,
  onEnter,
}: EntranceOverlayProps) {
  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col items-center justify-end pb-14 sm:pb-16 px-6 text-center select-none"
      style={{
        background:
          'linear-gradient(180deg, rgba(4, 11, 10, 0.06) 0%, rgba(4, 11, 10, 0.12) 48%, rgba(4, 11, 10, 0.72) 82%, rgba(4, 11, 10, 0.9) 100%)',
      }}
    >
      <div className="max-w-3xl mx-auto flex flex-col items-center gap-3.5">
        <h1
          className="font-christmas-title font-normal tracking-[0.02em] leading-[1.16] px-2"
          style={{
            fontSize: 'clamp(2.55rem, 6vw, 4.75rem)',
          }}
        >
          {greeting.title.trim() || 'Merry Christmas'}
        </h1>

        {greeting.note.trim() && (
          <p
            className="max-w-md leading-relaxed text-[#f6f1e6]/82"
            style={{ fontSize: 'var(--text-body)' }}
          >
            {greeting.note}
          </p>
        )}

        <button
          type="button"
          onClick={onEnter}
          className="btn-transition mt-2 inline-flex items-center gap-2.5 rounded-full px-7 py-3.5 font-medium cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ffe1a3]"
          style={{
            fontSize: 'var(--text-body)',
            backgroundColor: accentHex,
            color: '#121614',
            boxShadow: `0 12px 34px ${accentHex}40`,
          }}
        >
          <Sparkles className="w-4 h-4" strokeWidth={2} />
          <span>点亮圣诞树</span>
        </button>
      </div>
    </div>
  );
}
