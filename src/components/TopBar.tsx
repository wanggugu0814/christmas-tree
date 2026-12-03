import { Eye, EyeOff, Pause, Play } from 'lucide-react';
import type { GreetingSettings, TrackRecord } from '../types';

interface TopBarProps {
  greeting: GreetingSettings;
  currentTrack: TrackRecord;
  isPlaying: boolean;
  pureView: boolean;
  accentHex: string;
  onTogglePlay: () => void;
  onOpenMusicTab: () => void;
  onTogglePureView: () => void;
}

export function TopBar({
  greeting,
  currentTrack,
  isPlaying,
  pureView,
  accentHex,
  onTogglePlay,
  onOpenMusicTab,
  onTogglePureView,
}: TopBarProps) {
  if (pureView) {
    return (
      <header
        className="fixed top-0 right-0 z-20 p-4 sm:p-6"
        style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}
      >
        <button
          type="button"
          onClick={onTogglePureView}
          aria-label="退出纯净观赏模式"
          title="退出纯净模式 (H)"
          className="glass-panel btn-transition inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[#f6f1e6]/85 hover:text-[#f6f1e6] cursor-pointer"
          style={{ fontSize: 'var(--text-sm)' }}
        >
          <Eye className="w-4 h-4" />
          <span>显示界面</span>
        </button>
      </header>
    );
  }

  return (
    <header
      className="fixed top-0 inset-x-0 z-20 flex items-center justify-between gap-4 px-5 sm:px-8 py-4 pointer-events-none"
      style={{ paddingTop: 'max(1.1rem, env(safe-area-inset-top))' }}
    >
      <div className="min-w-0 pointer-events-auto">
        <h2
          className="font-christmas-title font-normal tracking-[0.02em] leading-[1.18] pr-2 truncate"
          style={{
            fontSize: 'clamp(1.75rem, 3.1vw, 2.55rem)',
          }}
        >
          {greeting.title.trim() || 'Merry Christmas'}
        </h2>
        {greeting.note.trim() && (
          <p
            className="hidden md:block text-[#f6f1e6]/68 truncate max-w-md mt-0.5"
            style={{ fontSize: 'var(--text-sm)' }}
          >
            {greeting.note}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2.5 shrink-0 pointer-events-auto">
        <div className="glass-panel flex items-center rounded-full pl-1.5 pr-3.5 py-1.5 gap-2.5">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? '暂停音乐' : '播放音乐'}
            className="btn-transition w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: isPlaying ? accentHex : 'rgba(246, 241, 230, 0.12)',
              color: isPlaying ? '#121614' : '#f6f1e6',
            }}
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenMusicTab}
            className="btn-transition flex items-center gap-2 text-left cursor-pointer hover:opacity-90"
            title="切换曲目或上传本地音乐"
          >
            <span
              className="hidden sm:inline-block max-w-[148px] truncate text-[#f6f1e6]/90"
              style={{ fontSize: 'var(--text-sm)' }}
            >
              {currentTrack.title}
            </span>

            <span className="flex items-end gap-[2.5px] h-3.5 w-3.5" aria-hidden="true">
              <span
                className={`w-[2.5px] rounded-full ${isPlaying ? 'eq-bar' : ''}`}
                style={{
                  height: isPlaying ? '100%' : '40%',
                  backgroundColor: accentHex,
                  animationDelay: '0ms',
                }}
              />
              <span
                className={`w-[2.5px] rounded-full ${isPlaying ? 'eq-bar' : ''}`}
                style={{
                  height: isPlaying ? '100%' : '65%',
                  backgroundColor: accentHex,
                  animationDelay: '220ms',
                }}
              />
              <span
                className={`w-[2.5px] rounded-full ${isPlaying ? 'eq-bar' : ''}`}
                style={{
                  height: isPlaying ? '100%' : '45%',
                  backgroundColor: accentHex,
                  animationDelay: '440ms',
                }}
              />
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={onTogglePureView}
          aria-label="进入纯净观赏模式"
          title="纯净观赏模式 (快捷键 H)"
          className="glass-panel btn-transition w-10 h-10 rounded-full flex items-center justify-center text-[#f6f1e6]/80 hover:text-[#f6f1e6] cursor-pointer"
        >
          <EyeOff className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
