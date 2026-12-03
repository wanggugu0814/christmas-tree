import type { GreetingSettings } from '../types';

export const DEFAULT_GREETING: GreetingSettings = {
  title: 'Merry Christmas',
  note: '',
};

export const LEGACY_DEFAULT_TITLE = '冬夜松林 · Merry Christmas';
export const LEGACY_DEFAULT_NOTE = '把珍藏的瞬间挂上松枝，让星光与旋律伴你入冬';

export function parseGreetingFromUrl(): Partial<GreetingSettings> {
  if (typeof window === 'undefined') return {};
  const params = new URLSearchParams(window.location.search);
  const title = params.get('title')?.trim();
  const note = params.get('note')?.trim();
  const out: Partial<GreetingSettings> = {};
  if (title) out.title = title.slice(0, 48);
  if (note !== undefined) out.note = note.slice(0, 96);
  return out;
}

export function buildShareUrl(greeting: GreetingSettings): string {
  const url = new URL(window.location.href);
  url.searchParams.set('title', greeting.title.trim() || DEFAULT_GREETING.title);
  const trimmedNote = greeting.note.trim();
  if (trimmedNote) {
    url.searchParams.set('note', trimmedNote);
  } else {
    url.searchParams.delete('note');
  }
  return url.toString();
}
