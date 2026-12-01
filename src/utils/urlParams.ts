import type { GreetingSettings } from '../types';

export const DEFAULT_GREETING: GreetingSettings = {
  title: '冬夜松林 · Merry Christmas',
  note: '把珍藏的瞬间挂上松枝，让星光与旋律伴你入冬',
};

export function parseGreetingFromUrl(): Partial<GreetingSettings> {
  if (typeof window === 'undefined') return {};
  const params = new URLSearchParams(window.location.search);
  const title = params.get('title')?.trim();
  const note = params.get('note')?.trim();
  const out: Partial<GreetingSettings> = {};
  if (title) out.title = title.slice(0, 48);
  if (note) out.note = note.slice(0, 96);
  return out;
}

export function buildShareUrl(greeting: GreetingSettings): string {
  const url = new URL(window.location.href);
  url.searchParams.set('title', greeting.title.trim() || DEFAULT_GREETING.title);
  url.searchParams.set('note', greeting.note.trim() || DEFAULT_GREETING.note);
  return url.toString();
}
