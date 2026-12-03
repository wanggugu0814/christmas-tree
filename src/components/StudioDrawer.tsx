import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Music,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { THEME_LIST } from '../data/themes';
import type { GreetingSettings, PhotoViewItem, ThemeId, TrackRecord } from '../types';
import { buildShareUrl } from '../utils/urlParams';

export type StudioTab = 'photos' | 'music';

interface StudioDrawerProps {
  open: boolean;
  activeTab: StudioTab;
  photos: PhotoViewItem[];
  tracks: TrackRecord[];
  currentTrackId: string;
  isPlaying: boolean;
  volume: number;
  reactiveEnabled: boolean;
  greeting: GreetingSettings;
  themeId: ThemeId;
  accentHex: string;
  uploadingPhotos: boolean;
  uploadingAudio: boolean;
  memoryFallback: boolean;
  onClose: () => void;
  onTabChange: (tab: StudioTab) => void;
  onUploadPhotos: (files: FileList | File[]) => Promise<void>;
  onSelectPhoto: (id: string) => void;
  onDeletePhoto: (id: string) => Promise<void>;
  onRestoreDefaultPhotos: () => Promise<void>;
  onSelectTrack: (track: TrackRecord) => void;
  onTogglePlay: () => void;
  onUploadAudio: (files: FileList | File[]) => Promise<void>;
  onDeleteTrack: (id: string) => Promise<void>;
  onVolumeChange: (val: number) => void;
  onReactiveChange: (enabled: boolean) => void;
  onGreetingChange: (next: GreetingSettings) => void;
  onThemeChange: (id: ThemeId) => void;
}

export function StudioDrawer({
  open,
  activeTab,
  photos,
  tracks,
  currentTrackId,
  isPlaying,
  volume,
  reactiveEnabled,
  greeting,
  themeId,
  accentHex,
  uploadingPhotos,
  uploadingAudio,
  memoryFallback,
  onClose,
  onTabChange,
  onUploadPhotos,
  onSelectPhoto,
  onDeletePhoto,
  onRestoreDefaultPhotos,
  onSelectTrack,
  onTogglePlay,
  onUploadAudio,
  onDeleteTrack,
  onVolumeChange,
  onReactiveChange,
  onGreetingChange,
  onThemeChange,
}: StudioDrawerProps) {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopyLink = async () => {
    const shareUrl = buildShareUrl(greeting);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      window.prompt('复制下方专属祝福链接：', shareUrl);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/40"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="照片与音乐工坊"
        className="glass-drawer w-full max-w-[420px] h-full flex flex-col text-[#f6f1e6]"
        style={{
          paddingTop: 'env(safe-area-inset-top)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-white/10">
          <h2 className="font-display font-semibold text-xl tracking-[-0.015em]">
            冬夜工坊
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭工坊"
            className="btn-transition w-8 h-8 rounded-full flex items-center justify-center text-[#f6f1e6]/75 hover:bg-white/10 hover:text-[#f6f1e6] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Connected Tab Switch */}
        <div className="px-6 pt-4 pb-3">
          <div
            role="tablist"
            className="grid grid-cols-2 rounded-full p-1 bg-white/[0.06]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'photos'}
              onClick={() => onTabChange('photos')}
              className="btn-transition rounded-full py-1.5 font-medium cursor-pointer"
              style={{
                fontSize: 'var(--text-sm)',
                backgroundColor: activeTab === 'photos' ? accentHex : 'transparent',
                color: activeTab === 'photos' ? '#121614' : 'rgba(246, 241, 230, 0.78)',
              }}
            >
              照片记忆 ({photos.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'music'}
              onClick={() => onTabChange('music')}
              className="btn-transition rounded-full py-1.5 font-medium cursor-pointer"
              style={{
                fontSize: 'var(--text-sm)',
                backgroundColor: activeTab === 'music' ? accentHex : 'transparent',
                color: activeTab === 'music' ? '#121614' : 'rgba(246, 241, 230, 0.78)',
              }}
            >
              音乐与祝福
            </button>
          </div>
        </div>

        {memoryFallback && (
          <p
            className="mx-6 mb-2 text-[#f1cc83]/85 leading-snug"
            style={{ fontSize: 'var(--text-sm)' }}
          >
            当前处于受限存储环境，上传内容仅在本次浏览有效。
          </p>
        )}

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto scrollbar-thin px-6 pb-8">
          {activeTab === 'photos' ? (
            <div className="flex flex-col gap-5 pt-2">
              {/* Upload Zone */}
              <div
                onClick={() => photoInputRef.current?.click()}
                className="btn-transition rounded-xl border border-dashed border-[#f1cc83]/35 bg-white/[0.03] hover:bg-white/[0.06] px-4 py-6 text-center cursor-pointer"
              >
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      void onUploadPhotos(e.target.files);
                      e.target.value = '';
                    }
                  }}
                />
                <Upload className="w-5 h-5 mx-auto mb-2" style={{ color: accentHex }} />
                <p className="font-medium text-[#f6f1e6]" style={{ fontSize: 'var(--text-body)' }}>
                  {uploadingPhotos ? '正在压缩并挂上松枝…' : '选择或拖入本地照片'}
                </p>
                <p className="text-[#f6f1e6]/60 mt-1" style={{ fontSize: 'var(--text-sm)' }}>
                  自动生成拍立得相框并保存在本地浏览器（树身展示前 24 张）
                </p>
              </div>

              {/* Photo List */}
              <div className="divide-y divide-white/10">
                {photos.map((photo) => (
                  <div
                    key={photo.id}
                    className="flex items-center gap-3.5 py-3 group"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectPhoto(photo.id);
                      }}
                      className="flex items-center gap-3.5 flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <img
                        src={photo.thumbUrl}
                        alt={photo.caption}
                        className="w-12 h-12 rounded object-cover border border-white/15 shrink-0"
                      />
                      <div className="min-w-0">
                        <p
                          className="font-medium text-[#f6f1e6] truncate group-hover:text-[#ffe1a3]"
                          style={{ fontSize: 'var(--text-body)' }}
                        >
                          {photo.caption}
                        </p>
                        <p
                          className="text-[#f6f1e6]/58 truncate mt-0.5"
                          style={{ fontSize: 'var(--text-sm)' }}
                        >
                          {photo.date || '点击聚焦查看'}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => void onDeletePhoto(photo.id)}
                      aria-label={`删除 ${photo.caption}`}
                      className="btn-transition p-2 rounded-full text-[#f6f1e6]/45 hover:text-[#ff9c9c] hover:bg-white/8 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {photos.length === 0 && (
                <div className="text-center py-6">
                  <p className="text-[#f6f1e6]/65 mb-3" style={{ fontSize: 'var(--text-body)' }}>
                    树上还没有照片挂件
                  </p>
                  <button
                    type="button"
                    onClick={() => void onRestoreDefaultPhotos()}
                    className="btn-transition inline-flex items-center gap-1.5 rounded-full px-4 py-2 border border-white/20 text-[#f6f1e6] hover:bg-white/10 cursor-pointer"
                    style={{ fontSize: 'var(--text-sm)' }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>恢复内置冬日插画</span>
                  </button>
                </div>
              )}

              {photos.length > 0 && (
                <button
                  type="button"
                  onClick={() => void onRestoreDefaultPhotos()}
                  className="btn-transition self-start inline-flex items-center gap-1.5 text-[#f6f1e6]/60 hover:text-[#f6f1e6] cursor-pointer pt-1"
                  style={{ fontSize: 'var(--text-sm)' }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>补回默认冬日插画</span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-6 pt-2">
              {/* Audio Controls */}
              <section className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-medium text-[#f6f1e6]" style={{ fontSize: 'var(--text-heading)' }}>
                    音乐与灯光律动
                  </h3>
                  <button
                    type="button"
                    disabled={uploadingAudio}
                    onClick={() => audioInputRef.current?.click()}
                    className="btn-transition inline-flex items-center gap-1.5 text-[#f1cc83] hover:opacity-85 disabled:opacity-50 cursor-pointer"
                    style={{ fontSize: 'var(--text-sm)' }}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingAudio ? '导入中…' : '上传音乐'}</span>
                  </button>
                  <input
                    ref={audioInputRef}
                    type="file"
                    accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.opus,.webm"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.length) {
                        void onUploadAudio(e.target.files);
                        e.target.value = '';
                      }
                    }}
                  />
                </div>

                {/* Custom Music Upload Zone */}
                <button
                  type="button"
                  disabled={uploadingAudio}
                  onClick={() => audioInputRef.current?.click()}
                  className="btn-transition w-full rounded-xl border border-dashed border-[#f1cc83]/35 bg-white/[0.03] hover:bg-white/[0.06] disabled:opacity-60 px-4 py-4 text-center cursor-pointer"
                >
                  <Upload className="w-4 h-4 mx-auto mb-1.5" style={{ color: accentHex }} />
                  <p className="font-medium text-[#f6f1e6]" style={{ fontSize: 'var(--text-body)' }}>
                    {uploadingAudio ? '正在导入本地音频…' : '上传自定义音乐（可多选或拖拽）'}
                  </p>
                  <p className="text-[#f6f1e6]/60 mt-1" style={{ fontSize: 'var(--text-sm)' }}>
                    支持 MP3 / WAV / M4A / OGG / FLAC（单曲 ≤ 25 MB），保存在本地浏览器
                  </p>
                </button>

                {/* Volume & Reactive Toggle */}
                <div className="flex flex-col gap-3 py-3 border-y border-white/10">
                  <label className="flex items-center gap-3">
                    <Volume2 className="w-4 h-4 text-[#f6f1e6]/70 shrink-0" />
                    <span className="text-[#f6f1e6]/80 w-10 shrink-0" style={{ fontSize: 'var(--text-sm)' }}>
                      音量
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={volume}
                      onChange={(e) => onVolumeChange(Number(e.target.value))}
                      className="flex-1 accent-[#f1cc83] cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-[#f6f1e6]/82" style={{ fontSize: 'var(--text-body)' }}>
                      灯光随旋律节拍呼吸
                    </span>
                    <input
                      type="checkbox"
                      checked={reactiveEnabled}
                      onChange={(e) => onReactiveChange(e.target.checked)}
                      className="w-4 h-4 accent-[#f1cc83] cursor-pointer"
                    />
                  </label>
                </div>

                {/* Track List */}
                <div className="divide-y divide-white/10">
                  {tracks.map((track) => {
                    const active = track.id === currentTrackId;
                    return (
                      <div key={track.id} className="flex items-center gap-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => (active ? onTogglePlay() : onSelectTrack(track))}
                          className="btn-transition w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                          style={{
                            backgroundColor:
                              active && isPlaying ? accentHex : 'rgba(255,255,255,0.08)',
                            color: active && isPlaying ? '#121614' : '#f6f1e6',
                          }}
                          aria-label={active && isPlaying ? '暂停' : `播放 ${track.title}`}
                        >
                          {active && isPlaying ? (
                            <Pause className="w-3.5 h-3.5 fill-current" />
                          ) : (
                            <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onSelectTrack(track)}
                          className="flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <p
                            className="truncate font-medium"
                            style={{
                              fontSize: 'var(--text-body)',
                              color: active ? accentHex : '#f6f1e6',
                            }}
                          >
                            {track.title}
                          </p>
                          <p
                            className="truncate text-[#f6f1e6]/56"
                            style={{ fontSize: 'var(--text-sm)' }}
                          >
                            {track.subtitle}
                          </p>
                        </button>

                        {track.source === 'custom' ? (
                          <button
                            type="button"
                            onClick={() => void onDeleteTrack(track.id)}
                            aria-label={`移除 ${track.title}`}
                            className="btn-transition p-1.5 rounded-full text-[#f6f1e6]/45 hover:text-[#ff9c9c] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ) : (
                          <Music className="w-4 h-4 text-[#f6f1e6]/30 shrink-0" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Mobile Theme Selector */}
              <section className="sm:hidden flex flex-col gap-2.5 pt-2 border-t border-white/10">
                <h3 className="font-medium text-[#f6f1e6]" style={{ fontSize: 'var(--text-heading)' }}>
                  光影皮肤
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {THEME_LIST.map((t) => {
                    const active = t.id === themeId;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onThemeChange(t.id)}
                        className="btn-transition rounded-lg py-2 px-2 text-center border cursor-pointer"
                        style={{
                          fontSize: 'var(--text-sm)',
                          borderColor: active ? t.accentHex : 'rgba(255,255,255,0.14)',
                          backgroundColor: active ? 'rgba(255,255,255,0.08)' : 'transparent',
                        }}
                      >
                        {t.name}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Greeting Customization */}
              <section className="flex flex-col gap-3 pt-2 border-t border-white/10">
                <h3 className="font-medium text-[#f6f1e6]" style={{ fontSize: 'var(--text-heading)' }}>
                  定制祝福文案
                </h3>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[#f6f1e6]/70" style={{ fontSize: 'var(--text-sm)' }}>
                    顶部主标题
                  </span>
                  <input
                    type="text"
                    maxLength={48}
                    value={greeting.title}
                    onChange={(e) => onGreetingChange({ ...greeting, title: e.target.value })}
                    className="rounded-lg px-3 py-2 bg-white/[0.06] border border-white/15 text-[#f6f1e6] focus:outline-none focus:border-[#f1cc83]"
                    style={{ fontSize: 'var(--text-body)' }}
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[#f6f1e6]/70" style={{ fontSize: 'var(--text-sm)' }}>
                    副标题与明信片寄语
                  </span>
                  <textarea
                    rows={2}
                    maxLength={96}
                    placeholder="可选：留空则仅展示主标题"
                    value={greeting.note}
                    onChange={(e) => onGreetingChange({ ...greeting, note: e.target.value })}
                    className="rounded-lg px-3 py-2 bg-white/[0.06] border border-white/15 text-[#f6f1e6] placeholder:text-[#f6f1e6]/35 resize-none focus:outline-none focus:border-[#f1cc83]"
                    style={{ fontSize: 'var(--text-body)' }}
                  />
                </label>

                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="btn-transition self-start inline-flex items-center gap-2 rounded-full px-4 py-2 border border-[#f1cc83]/40 text-[#f1cc83] hover:bg-[#f1cc83]/10 cursor-pointer"
                  style={{ fontSize: 'var(--text-sm)' }}
                >
                  {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedLink ? '已复制专属祝福链接' : '复制定制祝福链接'}</span>
                </button>
              </section>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
