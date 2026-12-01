import { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Pencil, Trash2, X } from 'lucide-react';
import { treeStorage } from '../storage/db';
import type { PhotoViewItem } from '../types';

interface PhotoLightboxProps {
  photos: PhotoViewItem[];
  selectedId: string | null;
  onClose: () => void;
  onSelectId: (id: string) => void;
  onUpdateMeta: (id: string, caption: string, date: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function PhotoLightbox({
  photos,
  selectedId,
  onClose,
  onSelectId,
  onUpdateMeta,
  onDelete,
}: PhotoLightboxProps) {
  const [fullUrl, setFullUrl] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [captionDraft, setCaptionDraft] = useState('');
  const [dateDraft, setDateDraft] = useState('');

  const currentIndex = selectedId ? photos.findIndex((p) => p.id === selectedId) : -1;
  const current = currentIndex >= 0 ? photos[currentIndex] : null;

  useEffect(() => {
    if (!current) {
      setFullUrl(null);
      return;
    }

    setEditing(false);
    setCaptionDraft(current.caption);
    setDateDraft(current.date);

    let revoked = false;
    let objectUrl: string | null = null;

    void treeStorage.getPhotoById(current.id).then((record) => {
      if (revoked) return;
      if (record?.fullBlob) {
        objectUrl = URL.createObjectURL(record.fullBlob);
        setFullUrl(objectUrl);
      } else {
        setFullUrl(current.thumbUrl);
      }
    });

    return () => {
      revoked = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [current?.id]);

  useEffect(() => {
    if (!current) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (editing) return;
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && photos.length > 1) {
        const prev = photos[(currentIndex - 1 + photos.length) % photos.length];
        onSelectId(prev.id);
      } else if (e.key === 'ArrowRight' && photos.length > 1) {
        const next = photos[(currentIndex + 1) % photos.length];
        onSelectId(next.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [current, currentIndex, editing, onClose, onSelectId, photos]);

  if (!current) return null;

  const handlePrev = () => {
    if (photos.length <= 1) return;
    const prev = photos[(currentIndex - 1 + photos.length) % photos.length];
    onSelectId(prev.id);
  };

  const handleNext = () => {
    if (photos.length <= 1) return;
    const next = photos[(currentIndex + 1) % photos.length];
    onSelectId(next.id);
  };

  const handleSave = async () => {
    await onUpdateMeta(current.id, captionDraft.trim() || '冬日记忆', dateDraft.trim());
    setEditing(false);
  };

  const handleRemove = async () => {
    const nextPhoto = photos.length > 1 ? photos[(currentIndex + 1) % photos.length] : null;
    await onDelete(current.id);
    if (nextPhoto && nextPhoto.id !== current.id) {
      onSelectId(nextPhoto.id);
    } else {
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="照片回忆详情"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-8 bg-black/62 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="relative flex items-center gap-3 sm:gap-6 max-w-full"
        onClick={(e) => e.stopPropagation()}
      >
        {photos.length > 1 && (
          <button
            type="button"
            onClick={handlePrev}
            aria-label="上一张照片"
            className="glass-panel btn-transition hidden sm:flex w-11 h-11 rounded-full items-center justify-center text-[#f6f1e6]/85 hover:text-[#f6f1e6] cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {/* Authentic warm-ivory archival Polaroid frame */}
        <div
          className="relative w-[min(90vw,410px)] rounded-[4px] p-4 pb-5 shadow-[0_28px_80px_rgba(0,0,0,0.68)]"
          style={{
            background: 'linear-gradient(155deg, #f5efe3 0%, #e7decb 100%)',
            border: '1px solid rgba(182, 146, 86, 0.42)',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭灯箱"
            className="btn-transition absolute -top-3.5 -right-3.5 w-9 h-9 rounded-full bg-[#131d1a] border border-[#f1cc83]/35 text-[#f6f1e6] flex items-center justify-center shadow-lg hover:scale-105 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="aspect-square w-full overflow-hidden bg-[#131816] border border-black/15">
            <img
              src={fullUrl ?? current.thumbUrl}
              alt={current.caption}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="mt-4 px-1">
            {editing ? (
              <div className="flex flex-col gap-2.5">
                <input
                  type="text"
                  value={captionDraft}
                  maxLength={60}
                  onChange={(e) => setCaptionDraft(e.target.value)}
                  placeholder="写下这张照片的故事"
                  className="w-full rounded px-2.5 py-1.5 bg-white/75 border border-[#b69256]/45 text-[#1f1b17] focus:outline-none focus:border-[#8f6d34]"
                  style={{ fontSize: 'var(--text-body)' }}
                />
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={dateDraft}
                    maxLength={32}
                    onChange={(e) => setDateDraft(e.target.value)}
                    placeholder="日期或地点，如 Dec 25 · 雪夜"
                    className="flex-1 rounded px-2.5 py-1.5 bg-white/75 border border-[#b69256]/45 text-[#5b4e40] focus:outline-none focus:border-[#8f6d34]"
                    style={{ fontSize: 'var(--text-sm)' }}
                  />
                  <button
                    type="button"
                    onClick={() => void handleSave()}
                    className="btn-transition inline-flex items-center gap-1 rounded px-3 py-1.5 bg-[#192c25] text-[#f6f1e6] cursor-pointer"
                    style={{ fontSize: 'var(--text-sm)' }}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>保存</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p
                    className="font-medium text-[#211d18] leading-snug break-words"
                    style={{ fontSize: 'var(--text-heading)' }}
                  >
                    {current.caption}
                  </p>
                  <p
                    className="font-display italic text-[#6d5f4e] mt-0.5"
                    style={{ fontSize: 'var(--text-body)' }}
                  >
                    {current.date || 'Winter Memory'}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    title="编辑标题与日期"
                    className="btn-transition p-2 rounded-full text-[#5c5042] hover:bg-black/8 cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRemove()}
                    title="从圣诞树取下"
                    className="btn-transition p-2 rounded-full text-[#8c3434] hover:bg-black/8 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            <div className="mt-3 pt-2.5 border-t border-black/10 flex items-center justify-between text-[#756756]">
              <span style={{ fontSize: 'var(--text-sm)' }}>
                {currentIndex + 1} / {photos.length}
              </span>
              {photos.length > 1 && (
                <div className="flex sm:hidden items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="p-1.5 rounded-full hover:bg-black/8 cursor-pointer"
                    aria-label="上一张"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="p-1.5 rounded-full hover:bg-black/8 cursor-pointer"
                    aria-label="下一张"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {photos.length > 1 && (
          <button
            type="button"
            onClick={handleNext}
            aria-label="下一张照片"
            className="glass-panel btn-transition hidden sm:flex w-11 h-11 rounded-full items-center justify-center text-[#f6f1e6]/85 hover:text-[#f6f1e6] cursor-pointer shrink-0"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
}
