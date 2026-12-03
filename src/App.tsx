import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { AudioEngine } from './audio/AudioEngine';
import { BottomDock } from './components/BottomDock';
import { EntranceOverlay } from './components/EntranceOverlay';
import { GestureOverlay } from './components/GestureOverlay';
import { PhotoLightbox } from './components/PhotoLightbox';
import { PostcardModal } from './components/PostcardModal';
import { StudioDrawer, type StudioTab } from './components/StudioDrawer';
import { TopBar } from './components/TopBar';
import { generateDefaultPhotos } from './data/defaultPhotos';
import { BUILTIN_TRACKS } from './data/songs';
import { THEMES } from './data/themes';
import type { GestureAction, GesturePose } from './gesture/gestureClassifier';
import { GestureEngine, type GestureEngineStatus } from './gesture/GestureEngine';
import { TreeScene } from './scene/TreeScene';
import { treeStorage } from './storage/db';
import { compressUploadedImage } from './storage/imageCompressor';
import type {
  GreetingSettings,
  PhotoRecord,
  PhotoViewItem,
  ThemeId,
  TrackRecord,
  TreeMode,
} from './types';
import {
  downloadPostcard,
  generateChristmasPostcard,
  type GeneratedPostcard,
} from './utils/postcard';
import {
  DEFAULT_GREETING,
  LEGACY_DEFAULT_NOTE,
  LEGACY_DEFAULT_TITLE,
  parseGreetingFromUrl,
} from './utils/urlParams';

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|bmp|avif|heic|heif)$/i;
const AUDIO_EXT_RE = /\.(mp3|wav|ogg|m4a|aac|flac|opus|webm)$/i;

function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') || IMAGE_EXT_RE.test(file.name);
}

function isAudioFile(file: File): boolean {
  return file.type.startsWith('audio/') || AUDIO_EXT_RE.test(file.name);
}

function inferAudioMime(file: File): string {
  if (file.type && file.type.startsWith('audio/')) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.ogg')) return 'audio/ogg';
  if (lower.endsWith('.m4a')) return 'audio/mp4';
  if (lower.endsWith('.aac')) return 'audio/aac';
  if (lower.endsWith('.flac')) return 'audio/flac';
  if (lower.endsWith('.opus')) return 'audio/opus';
  if (lower.endsWith('.webm')) return 'audio/webm';
  return 'audio/mpeg';
}

function formatTodayLabel(): string {
  const now = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[now.getMonth()]} ${String(now.getDate()).padStart(2, '0')} · ${now.getFullYear()}`;
}

export function App() {
  const stageRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<AudioEngine | null>(null);
  const sceneRef = useRef<TreeScene | null>(null);
  const gestureRef = useRef<GestureEngine | null>(null);
  const gestureActionHandlerRef = useRef<(action: GestureAction) => void>(() => {});
  const thumbUrlsRef = useRef<Map<string, string>>(new Map());
  const toastTimerRef = useRef<number | null>(null);

  const [entered, setEntered] = useState(false);
  const [mode, setMode] = useState<TreeMode>('tree');
  const [themeId, setThemeId] = useState<ThemeId>('pine-gold');
  const [pureView, setPureView] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<StudioTab>('photos');

  const [photos, setPhotos] = useState<PhotoViewItem[]>([]);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const [customTracks, setCustomTracks] = useState<TrackRecord[]>([]);
  const [currentTrackId, setCurrentTrackId] = useState<string>(BUILTIN_TRACKS[0].id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.72);
  const [reactiveEnabled, setReactiveEnabled] = useState(true);

  const [greeting, setGreeting] = useState<GreetingSettings>(() => ({
    ...DEFAULT_GREETING,
    ...parseGreetingFromUrl(),
  }));
  const [exporting, setExporting] = useState(false);
  const [postcardPreview, setPostcardPreview] = useState<GeneratedPostcard | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [memoryFallback, setMemoryFallback] = useState(false);
  const [gestureStatus, setGestureStatus] = useState<GestureEngineStatus>('idle');
  const [gestureLoadingStage, setGestureLoadingStage] = useState<string>('唤醒手势中…');
  const [gesturePose, setGesturePose] = useState<GesturePose>('none');
  const [gestureHasHand, setGestureHasHand] = useState(false);
  const [gestureHoldProgress, setGestureHoldProgress] = useState(0);
  const [gestureHoverPhotoId, setGestureHoverPhotoId] = useState<string | null>(null);

  const allTracks = useMemo(() => [...BUILTIN_TRACKS, ...customTracks], [customTracks]);
  const currentTrack = useMemo(
    () => allTracks.find((t) => t.id === currentTrackId) ?? BUILTIN_TRACKS[0],
    [allTracks, currentTrackId]
  );
  const activeTheme = THEMES[themeId];

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  const toViewItems = useCallback((records: PhotoRecord[]): PhotoViewItem[] => {
    const nextIds = new Set(records.map((r) => r.id));
    for (const [id, url] of thumbUrlsRef.current.entries()) {
      if (!nextIds.has(id)) {
        URL.revokeObjectURL(url);
        thumbUrlsRef.current.delete(id);
      }
    }

    return records.map((rec) => {
      let thumbUrl = thumbUrlsRef.current.get(rec.id);
      if (!thumbUrl) {
        thumbUrl = URL.createObjectURL(rec.thumbBlob);
        thumbUrlsRef.current.set(rec.id, thumbUrl);
      }
      return {
        id: rec.id,
        caption: rec.caption,
        date: rec.date,
        thumbUrl,
        isDefault: rec.isDefault,
        createdAt: rec.createdAt,
      };
    });
  }, []);

  // Initialize Three.js engine & Audio engine once
  useEffect(() => {
    if (!stageRef.current) return;
    const audio = new AudioEngine({
      onPlaybackFeedback: ({ isPlaying: nextPlaying, reason }) => {
        setIsPlaying(nextPlaying);
        if (reason === 'blocked') {
          showToast('已就绪，请轻点顶部播放按钮开始播放');
        } else if (reason === 'error') {
          showToast('该音频格式暂不支持播放，请换一首 MP3 / WAV / M4A');
        }
      },
    });
    audioRef.current = audio;

    const scene = new TreeScene(stageRef.current, audio, 'pine-gold', {
      onPhotoSelect: (photoId) => {
        setSelectedPhotoId(photoId);
      },
      onPhotoHoverChange: (photoId) => {
        setGestureHoverPhotoId(photoId);
      },
    });
    sceneRef.current = scene;

    const gesture = new GestureEngine({
      onStatusChange: (nextStatus, errorMessage) => {
        setGestureStatus(nextStatus);
        if (nextStatus === 'active') {
          scene.setGestureSampler(() => gesture.consumeSceneSample());
          showToast('手势已开启：手放左右转树，握拳打开照片');
        } else {
          scene.setGestureSampler(null);
          if (nextStatus === 'error' && errorMessage) {
            showToast(errorMessage);
          }
        }
      },
      onLoadingStage: (stage) => {
        setGestureLoadingStage(stage);
      },
      onPoseChange: (nextPose, hasHand, holdProgress) => {
        setGesturePose(nextPose);
        setGestureHasHand(hasHand);
        setGestureHoldProgress(holdProgress);
      },
      onAction: (action) => {
        gestureActionHandlerRef.current(action);
      },
      getHoveredPhotoId: () => scene.getHoveredPhotoId(),
    });
    gestureRef.current = gesture;

    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      gesture.dispose();
      gestureRef.current = null;
      scene.dispose();
      audio.dispose();
      sceneRef.current = null;
      audioRef.current = null;
      for (const url of thumbUrlsRef.current.values()) {
        URL.revokeObjectURL(url);
      }
      thumbUrlsRef.current.clear();
    };
  }, [showToast]);

  // Load persisted photos, tracks, theme & greeting from IndexedDB
  useEffect(() => {
    let cancelled = false;

    const hydrate = async () => {
      try {
        const [savedPhotos, savedTracks, savedTheme, savedGreeting, seededFlag] = await Promise.all([
          treeStorage.getAllPhotos(),
          treeStorage.getAllCustomTracks(),
          treeStorage.loadTheme(),
          treeStorage.loadGreeting(),
          treeStorage.getMeta<boolean>('seededDefaultPhotos'),
        ]);

        if (cancelled) return;

        let effectivePhotos = savedPhotos;
        if (effectivePhotos.length === 0 && !seededFlag) {
          const defaults = await generateDefaultPhotos();
          if (defaults.length > 0) {
            for (const rec of defaults) {
              await treeStorage.putPhoto(rec);
            }
            await treeStorage.setMeta('seededDefaultPhotos', true);
            effectivePhotos = defaults;
          }
        }

        if (cancelled) return;
        setPhotos(toViewItems(effectivePhotos));
        setCustomTracks(savedTracks);

        if (savedTheme && THEMES[savedTheme]) {
          setThemeId(savedTheme);
          sceneRef.current?.setTheme(savedTheme);
        }

        const urlGreeting = parseGreetingFromUrl();
        if (savedGreeting || Object.keys(urlGreeting).length > 0) {
          const migratedSaved: Partial<GreetingSettings> = savedGreeting
            ? {
                title:
                  savedGreeting.title === LEGACY_DEFAULT_TITLE
                    ? DEFAULT_GREETING.title
                    : savedGreeting.title,
                note:
                  savedGreeting.note === LEGACY_DEFAULT_NOTE
                    ? DEFAULT_GREETING.note
                    : savedGreeting.note,
              }
            : {};
          setGreeting({
            ...DEFAULT_GREETING,
            ...migratedSaved,
            ...urlGreeting,
          });
        }

        setMemoryFallback(treeStorage.isMemoryFallback());
      } catch (err) {
        console.error('Hydration failed, falling back to default artworks:', err);
        if (!cancelled) {
          const defaults = await generateDefaultPhotos().catch(() => []);
          setPhotos(toViewItems(defaults));
        }
      }
    };

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [toViewItems]);

  // Sync Polaroids into the 3D scene whenever photo list changes
  useEffect(() => {
    void sceneRef.current?.updatePhotos(photos);
  }, [photos]);

  // Keyboard shortcut: 'H' toggles pure viewing mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!entered || selectedPhotoId || studioOpen || postcardPreview) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'h' || e.key === 'H') {
        setPureView((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entered, selectedPhotoId, studioOpen, postcardPreview]);

  // Synchronously unlock Web Audio on entrance click
  const handleEnter = () => {
    setEntered(true);
    sceneRef.current?.triggerEntrance();
    if (audioRef.current) {
      audioRef.current.playTrack(currentTrack);
      setIsPlaying(true);
    }
  };

  const handleTogglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.resume(currentTrack);
      setIsPlaying(true);
    }
  };

  const handleSelectTrack = (track: TrackRecord) => {
    setCurrentTrackId(track.id);
    if (audioRef.current) {
      audioRef.current.playTrack(track);
      setIsPlaying(true);
    }
  };

  const handleVolumeChange = (nextVolume: number) => {
    setVolume(nextVolume);
    audioRef.current?.setVolume(nextVolume);
  };

  const handleReactiveChange = (enabled: boolean) => {
    setReactiveEnabled(enabled);
    audioRef.current?.setReactiveEnabled(enabled);
  };

  const handleModeChange = (nextMode: TreeMode) => {
    setMode(nextMode);
    sceneRef.current?.setMode(nextMode);
  };

  const handleThemeChange = (nextTheme: ThemeId) => {
    setThemeId(nextTheme);
    sceneRef.current?.setTheme(nextTheme);
    void treeStorage.saveTheme(nextTheme);
  };

  const handleUploadPhotos = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter(isImageFile);
    if (files.length === 0) {
      showToast('请拖入或选择图片文件');
      return;
    }

    setUploadingPhotos(true);
    try {
      const today = formatTodayLabel();
      let added = 0;

      for (const file of files) {
        const { thumbBlob, fullBlob } = await compressUploadedImage(file);
        const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 28) || '冬日记忆';
        const record: PhotoRecord = {
          id: crypto.randomUUID ? crypto.randomUUID() : `photo-${Date.now()}-${Math.random()}`,
          caption: cleanName,
          date: today,
          thumbBlob,
          fullBlob,
          createdAt: Date.now() + added,
        };
        await treeStorage.putPhoto(record);
        added++;
      }

      const latest = await treeStorage.getAllPhotos();
      setPhotos(toViewItems(latest));
      setMemoryFallback(treeStorage.isMemoryFallback());
      showToast(`已将 ${added} 张照片挂上圣诞树`);
    } catch {
      showToast('部分图片处理失败，请重试');
    } finally {
      setUploadingPhotos(false);
    }
  };

  const handleUpdatePhotoMeta = async (id: string, caption: string, date: string) => {
    const existing = await treeStorage.getPhotoById(id);
    if (!existing) return;
    await treeStorage.putPhoto({ ...existing, caption, date });
    const latest = await treeStorage.getAllPhotos();
    setPhotos(toViewItems(latest));
    showToast('已更新拍立得配文');
  };

  const handleDeletePhoto = async (id: string) => {
    await treeStorage.deletePhoto(id);
    const latest = await treeStorage.getAllPhotos();
    setPhotos(toViewItems(latest));
  };

  const handleRestoreDefaultPhotos = async () => {
    const defaults = await generateDefaultPhotos();
    for (const rec of defaults) {
      await treeStorage.putPhoto(rec);
    }
    const latest = await treeStorage.getAllPhotos();
    setPhotos(toViewItems(latest));
    showToast('已补回内置冬日拍立得');
  };

  const handleUploadAudio = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter(isAudioFile);
    if (files.length === 0) {
      showToast('请选择 MP3 / WAV / M4A / OGG / FLAC 音频文件');
      return;
    }

    // Unlock Web Audio synchronously before async storage writes (critical for mobile browsers)
    audioRef.current?.unlockSync();
    setUploadingAudio(true);

    try {
      let lastAdded: TrackRecord | null = null;
      let skippedLarge = 0;

      for (const file of files) {
        if (file.size > 25 * 1024 * 1024) {
          skippedLarge++;
          continue;
        }
        const cleanTitle = file.name.replace(/\.[^.]+$/, '').slice(0, 36) || '自定义圣诞配乐';
        const mime = inferAudioMime(file);
        const normalizedBlob =
          file.type && file.type.startsWith('audio/')
            ? file
            : new Blob([await file.arrayBuffer()], { type: mime });

        const track: TrackRecord = {
          id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title: cleanTitle,
          subtitle: '本地上传音乐',
          source: 'custom',
          blob: normalizedBlob,
          createdAt: Date.now(),
        };
        await treeStorage.putCustomTrack(track);
        lastAdded = track;
      }

      const latestTracks = await treeStorage.getAllCustomTracks();
      setCustomTracks(latestTracks);
      setMemoryFallback(treeStorage.isMemoryFallback());

      if (lastAdded) {
        handleSelectTrack(lastAdded);
        showToast(
          skippedLarge > 0
            ? `已切换至「${lastAdded.title}」（跳过 ${skippedLarge} 首超 25 MB 文件）`
            : `已切换至「${lastAdded.title}」`
        );
      } else if (skippedLarge > 0) {
        showToast('音频文件超过 25 MB 上限，请选择更小的文件');
      }
    } catch {
      showToast('音乐导入失败，请重试');
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleDeleteTrack = async (id: string) => {
    await treeStorage.deleteCustomTrack(id);
    const latestTracks = await treeStorage.getAllCustomTracks();
    setCustomTracks(latestTracks);

    if (currentTrackId === id) {
      const fallback = BUILTIN_TRACKS[0];
      setCurrentTrackId(fallback.id);
      if (isPlaying) {
        audioRef.current?.playTrack(fallback);
      }
    }
  };

  const handleGreetingChange = (next: GreetingSettings) => {
    setGreeting(next);
    void treeStorage.saveGreeting(next);
  };

  const handleExportPostcard = async () => {
    if (!sceneRef.current) return;
    setExporting(true);
    try {
      const dataUrl = sceneRef.current.captureSnapshot();
      const orientation = mode === 'galaxy' ? 'landscape' : 'portrait';
      const generated = await generateChristmasPostcard(dataUrl, greeting, activeTheme, orientation);
      setPostcardPreview(generated);
    } catch {
      showToast('明信片生成失败，请重试');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadPostcard = () => {
    if (!postcardPreview) return;
    downloadPostcard(postcardPreview.dataUrl, postcardPreview.filename);
    showToast('已开始下载高清圣诞明信片');
  };

  const handleSelectPhotoFromDrawer = (id: string) => {
    sceneRef.current?.focusPhoto(id);
    setSelectedPhotoId(id);
  };

  const handleCloseLightbox = () => {
    setSelectedPhotoId(null);
    sceneRef.current?.unfocusPhoto();
  };

  const handleSelectInLightbox = (id: string) => {
    setSelectedPhotoId(id);
    sceneRef.current?.focusPhoto(id);
  };

  gestureActionHandlerRef.current = (action: GestureAction) => {
    if (studioOpen || postcardPreview) return;

    if (action.type === 'open-photo') {
      const hitId = sceneRef.current?.selectHoveredPhoto();
      if (hitId) {
        setSelectedPhotoId(hitId);
      }
      return;
    }

    if (action.type === 'swipe-prev' || action.type === 'swipe-next') {
      if (!selectedPhotoId || photos.length <= 1) return;
      const idx = photos.findIndex((p) => p.id === selectedPhotoId);
      if (idx < 0) return;
      const nextIdx =
        action.type === 'swipe-next'
          ? (idx + 1) % photos.length
          : (idx - 1 + photos.length) % photos.length;
      handleSelectInLightbox(photos[nextIdx].id);
      return;
    }

    if (action.type === 'close-lightbox') {
      if (selectedPhotoId) {
        handleCloseLightbox();
      }
    }
  };

  useEffect(() => {
    gestureRef.current?.setLightboxOpen(selectedPhotoId !== null);
  }, [selectedPhotoId]);

  useEffect(() => {
    gestureRef.current?.setAccentHex(activeTheme.accentHex);
  }, [activeTheme.accentHex]);

  const handleToggleGesture = () => {
    const gesture = gestureRef.current;
    if (!gesture) return;
    if (gestureStatus === 'active' || gestureStatus === 'loading') {
      gesture.stop();
    } else {
      void gesture.start();
    }
  };

  // Page-wide drag-and-drop for effortless photo adding
  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!entered) return;
    if (Array.from(e.dataTransfer.types).includes('Files')) {
      e.preventDefault();
      setDragActive(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.currentTarget === e.target) {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (!entered || !e.dataTransfer.files?.length) return;
    const files = Array.from(e.dataTransfer.files);
    const images = files.filter(isImageFile);
    const audios = files.filter(isAudioFile);
    if (images.length > 0) void handleUploadPhotos(images);
    if (audios.length > 0) void handleUploadAudio(audios);
    if (images.length === 0 && audios.length === 0) {
      showToast('请拖入图片或常见音频文件（MP3 / WAV / M4A / OGG）');
    }
  };

  const gestureHoverCaption = useMemo(
    () => (gestureHoverPhotoId ? photos.find((p) => p.id === gestureHoverPhotoId)?.caption ?? null : null),
    [gestureHoverPhotoId, photos]
  );

  return (
    <div
      className="relative w-full h-full overflow-hidden"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Full-bleed 3D WebGL Conservatory Stage */}
      <div ref={stageRef} className="webgl-stage" />

      {/* Entrance Lighting Ritual */}
      <EntranceOverlay
        visible={!entered}
        greeting={greeting}
        accentHex={activeTheme.accentHex}
        onEnter={handleEnter}
      />

      {/* Minimal Floating Chrome after Entrance */}
      {entered && (
        <>
          {!studioOpen && (
            <TopBar
              greeting={greeting}
              currentTrack={currentTrack}
              isPlaying={isPlaying}
              pureView={pureView}
              accentHex={activeTheme.accentHex}
              onTogglePlay={handleTogglePlay}
              onOpenMusicTab={() => {
                setStudioTab('music');
                setStudioOpen(true);
              }}
              onTogglePureView={() => setPureView((prev) => !prev)}
            />
          )}

          {!pureView && (
            <BottomDock
              mode={mode}
              themeId={themeId}
              photoCount={photos.length}
              exporting={exporting}
              gestureStatus={gestureStatus}
              accentHex={activeTheme.accentHex}
              onModeChange={handleModeChange}
              onThemeChange={handleThemeChange}
              onOpenStudio={() => {
                setStudioTab('photos');
                setStudioOpen(true);
              }}
              onToggleGesture={handleToggleGesture}
              onExportPostcard={() => void handleExportPostcard()}
            />
          )}
        </>
      )}

      {/* Camera Hand Gesture Skeleton HUD */}
      <GestureOverlay
        engine={gestureRef.current}
        status={gestureStatus}
        loadingStage={gestureLoadingStage}
        pose={gesturePose}
        hasHand={gestureHasHand}
        holdProgress={gestureHoldProgress}
        hoveredCaption={gestureHoverCaption}
        lightboxOpen={selectedPhotoId !== null}
        hiddenByModal={!entered || pureView || studioOpen || postcardPreview !== null}
        accentHex={activeTheme.accentHex}
        onStop={() => gestureRef.current?.stop()}
      />

      {/* High-Res Tactile Polaroid Memory Lightbox */}
      <PhotoLightbox
        photos={photos}
        selectedId={selectedPhotoId}
        onClose={handleCloseLightbox}
        onSelectId={handleSelectInLightbox}
        onUpdateMeta={handleUpdatePhotoMeta}
        onDelete={handleDeletePhoto}
      />

      {/* Photos & Music Studio Drawer */}
      <StudioDrawer
        open={studioOpen}
        activeTab={studioTab}
        photos={photos}
        tracks={allTracks}
        currentTrackId={currentTrack.id}
        isPlaying={isPlaying}
        volume={volume}
        reactiveEnabled={reactiveEnabled}
        greeting={greeting}
        themeId={themeId}
        accentHex={activeTheme.accentHex}
        uploadingPhotos={uploadingPhotos}
        uploadingAudio={uploadingAudio}
        memoryFallback={memoryFallback}
        onClose={() => setStudioOpen(false)}
        onTabChange={setStudioTab}
        onUploadPhotos={handleUploadPhotos}
        onSelectPhoto={handleSelectPhotoFromDrawer}
        onDeletePhoto={handleDeletePhoto}
        onRestoreDefaultPhotos={handleRestoreDefaultPhotos}
        onSelectTrack={handleSelectTrack}
        onTogglePlay={handleTogglePlay}
        onUploadAudio={handleUploadAudio}
        onDeleteTrack={handleDeleteTrack}
        onVolumeChange={handleVolumeChange}
        onReactiveChange={handleReactiveChange}
        onGreetingChange={handleGreetingChange}
        onThemeChange={handleThemeChange}
      />

      {/* High-Res Postcard Preview Modal (supports long-press save on mobile/WeChat) */}
      <PostcardModal
        postcard={postcardPreview}
        accentHex={activeTheme.accentHex}
        regenerating={exporting}
        onClose={() => setPostcardPreview(null)}
        onDownload={handleDownloadPostcard}
        onRegenerate={() => void handleExportPostcard()}
      />

      {/* Drag & Drop Veil */}
      {dragActive && (
        <div className="fixed inset-4 z-50 rounded-2xl border-2 border-dashed border-[#f1cc83]/80 bg-[#040b0a]/72 backdrop-blur-md flex flex-col items-center justify-center gap-3 pointer-events-none">
          <Upload className="w-8 h-8 text-[#f1cc83]" />
          <p className="font-display text-2xl text-[#f8f3e8]">
            松开即可挂上照片或切换音乐
          </p>
        </div>
      )}

      {/* Subtle Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="glass-panel fixed top-20 left-1/2 -translate-x-1/2 z-50 rounded-full px-4 py-2 text-[#f8f3e8] shadow-xl pointer-events-none"
          style={{ fontSize: 'var(--text-sm)' }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
