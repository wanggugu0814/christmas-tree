import { Camera, Hand, Images, Sparkles, Trees } from 'lucide-react';
import { THEME_LIST } from '../data/themes';
import type { GestureEngineStatus } from '../gesture/GestureEngine';
import type { ThemeId, TreeMode } from '../types';

interface BottomDockProps {
  mode: TreeMode;
  themeId: ThemeId;
  photoCount: number;
  exporting: boolean;
  gestureStatus: GestureEngineStatus;
  accentHex: string;
  onModeChange: (mode: TreeMode) => void;
  onThemeChange: (themeId: ThemeId) => void;
  onOpenStudio: () => void;
  onToggleGesture: () => void;
  onExportPostcard: () => void;
}

export function BottomDock({
  mode,
  themeId,
  photoCount,
  exporting,
  gestureStatus,
  accentHex,
  onModeChange,
  onThemeChange,
  onOpenStudio,
  onToggleGesture,
  onExportPostcard,
}: BottomDockProps) {
  const gestureActive = gestureStatus === 'active' || gestureStatus === 'loading';
  return (
    <nav
      aria-label="圣诞树场景控制"
      className="fixed bottom-0 inset-x-0 z-20 flex justify-center px-4 pointer-events-none"
      style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
    >
      <div className="glass-panel pointer-events-auto flex items-center gap-2 sm:gap-3 rounded-full px-2.5 sm:px-3.5 py-2 shadow-[0_16px_48px_rgba(0,0,0,0.45)] max-w-full">
        {/* Connected segmented control for Tree / Galaxy mode */}
        <div
          role="tablist"
          aria-label="圣诞树形态"
          className="flex items-center rounded-full p-0.5 bg-white/[0.06] shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'tree'}
            onClick={() => onModeChange('tree')}
            className="btn-transition inline-flex items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-1.5 font-medium whitespace-nowrap cursor-pointer"
            style={{
              fontSize: 'var(--text-sm)',
              backgroundColor: mode === 'tree' ? accentHex : 'transparent',
              color: mode === 'tree' ? '#121614' : 'rgba(246, 241, 230, 0.78)',
            }}
          >
            <Trees className="w-3.5 h-3.5 shrink-0" />
            <span>圣诞树</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'galaxy'}
            onClick={() => onModeChange('galaxy')}
            className="btn-transition inline-flex items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-1.5 font-medium whitespace-nowrap cursor-pointer"
            style={{
              fontSize: 'var(--text-sm)',
              backgroundColor: mode === 'galaxy' ? accentHex : 'transparent',
              color: mode === 'galaxy' ? '#121614' : 'rgba(246, 241, 230, 0.78)',
            }}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>星河</span>
          </button>
        </div>

        <span className="h-5 w-px bg-white/15 shrink-0" aria-hidden="true" />

        {/* Studio Drawer Trigger (Photos & Music) */}
        <button
          type="button"
          onClick={onOpenStudio}
          className="btn-transition inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1.5 text-[#f6f1e6]/90 hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
          style={{ fontSize: 'var(--text-sm)' }}
        >
          <Images className="w-4 h-4 shrink-0" style={{ color: accentHex }} />
          <span className="sm:hidden">工坊</span>
          <span className="hidden sm:inline">照片与音乐</span>
          <span className="text-[#f6f1e6]/55 ml-0.5">{photoCount}</span>
        </button>

        <span className="hidden sm:inline-block h-5 w-px bg-white/15 shrink-0" aria-hidden="true" />

        {/* Theme Swatch Radio Group */}
        <div role="radiogroup" aria-label="光影皮肤" className="hidden sm:flex items-center gap-2 px-1">
          {THEME_LIST.map((t) => {
            const active = t.id === themeId;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={t.name}
                title={`${t.name} · ${t.subtitle}`}
                onClick={() => onThemeChange(t.id)}
                className="btn-transition w-5 h-5 rounded-full cursor-pointer"
                style={{
                  background: `linear-gradient(135deg, ${t.swatch[0]} 0%, ${t.swatch[1]} 100%)`,
                  boxShadow: active
                    ? `0 0 0 2px #091311, 0 0 0 3.5px ${t.accentHex}`
                    : 'inset 0 0 0 1px rgba(255,255,255,0.28)',
                  transform: active ? 'scale(1.12)' : 'scale(1)',
                }}
              />
            );
          })}
        </div>

        <span className="h-5 w-px bg-white/15 shrink-0" aria-hidden="true" />

        {/* Camera Hand Gesture Toggle */}
        <button
          type="button"
          onClick={onToggleGesture}
          aria-pressed={gestureActive}
          title={gestureActive ? '关闭摄像头手势控制' : '开启摄像头隔空手势控制照片'}
          className="btn-transition inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          style={{
            fontSize: 'var(--text-sm)',
            backgroundColor: gestureActive ? accentHex : 'transparent',
            color: gestureActive ? '#121614' : 'rgba(246, 241, 230, 0.88)',
          }}
        >
          <Hand className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">
            {gestureStatus === 'loading' ? '开启中' : gestureActive ? '手势开' : '手势'}
          </span>
        </button>

        {/* Export Postcard PNG */}
        <button
          type="button"
          onClick={onExportPostcard}
          disabled={exporting}
          title="导出高清圣诞明信片 PNG"
          className="btn-transition inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1.5 text-[#f6f1e6]/88 hover:bg-white/10 disabled:opacity-50 cursor-pointer"
          style={{ fontSize: 'var(--text-sm)' }}
        >
          <Camera className="w-4 h-4" />
          <span className="hidden sm:inline">{exporting ? '生成中' : '明信片'}</span>
        </button>
      </div>
    </nav>
  );
}
