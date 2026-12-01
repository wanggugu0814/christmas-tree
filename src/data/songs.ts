import type { BuiltinSongId, TrackRecord } from '../types';

export interface MusicNote {
  /** MIDI note number (60 = C4) */
  midi: number;
  /** Beat position from loop start */
  beat: number;
  /** Note length in beats */
  duration: number;
  /** Velocity 0..1 */
  velocity: number;
}

export interface BuiltinSongData {
  id: BuiltinSongId;
  title: string;
  subtitle: string;
  bpm: number;
  loopBeats: number;
  notes: MusicNote[];
}

const C3 = 48, D3 = 50, E3 = 52, F3 = 53, G3 = 55, A3 = 57, B3 = 59;
const C4 = 60, D4 = 62, E4 = 64, Fs4 = 66, G4 = 67, A4 = 69, B4 = 71;
const C5 = 72, D5 = 74, E5 = 76, F5 = 77, G5 = 79;

export const BUILTIN_SONGS: Record<BuiltinSongId, BuiltinSongData> = {
  'silent-night': {
    id: 'silent-night',
    title: '平安夜 · Silent Night',
    subtitle: '内置八音盒编配',
    bpm: 84,
    loopBeats: 36,
    notes: [
      // Phrase 1: Silent night, holy night
      { midi: G4, beat: 0, duration: 1.5, velocity: 0.72 },
      { midi: C3, beat: 0, duration: 3, velocity: 0.35 },
      { midi: G3, beat: 1, duration: 2, velocity: 0.28 },
      { midi: A4, beat: 1.5, duration: 0.5, velocity: 0.62 },
      { midi: G4, beat: 2, duration: 1, velocity: 0.65 },
      { midi: E4, beat: 3, duration: 3, velocity: 0.7 },
      { midi: C3, beat: 3, duration: 3, velocity: 0.34 },
      { midi: E3, beat: 4, duration: 2, velocity: 0.26 },
      { midi: G4, beat: 6, duration: 1.5, velocity: 0.72 },
      { midi: C3, beat: 6, duration: 3, velocity: 0.35 },
      { midi: G3, beat: 7, duration: 2, velocity: 0.28 },
      { midi: A4, beat: 7.5, duration: 0.5, velocity: 0.62 },
      { midi: G4, beat: 8, duration: 1, velocity: 0.65 },
      { midi: E4, beat: 9, duration: 3, velocity: 0.7 },
      { midi: C3, beat: 9, duration: 3, velocity: 0.34 },
      { midi: G3, beat: 10, duration: 2, velocity: 0.26 },
      // Phrase 2: All is calm, all is bright
      { midi: D5, beat: 12, duration: 2, velocity: 0.76 },
      { midi: G3, beat: 12, duration: 3, velocity: 0.34 },
      { midi: B3, beat: 13, duration: 2, velocity: 0.28 },
      { midi: D5, beat: 14, duration: 1, velocity: 0.68 },
      { midi: B4, beat: 15, duration: 3, velocity: 0.72 },
      { midi: G3, beat: 15, duration: 3, velocity: 0.32 },
      { midi: C5, beat: 18, duration: 2, velocity: 0.78 },
      { midi: C3, beat: 18, duration: 3, velocity: 0.36 },
      { midi: G3, beat: 19, duration: 2, velocity: 0.28 },
      { midi: C5, beat: 20, duration: 1, velocity: 0.68 },
      { midi: G4, beat: 21, duration: 3, velocity: 0.7 },
      { midi: C3, beat: 21, duration: 3, velocity: 0.34 },
      // Phrase 3: Round yon virgin
      { midi: A4, beat: 24, duration: 2, velocity: 0.75 },
      { midi: F3, beat: 24, duration: 3, velocity: 0.35 },
      { midi: C4, beat: 25, duration: 2, velocity: 0.28 },
      { midi: A4, beat: 26, duration: 1, velocity: 0.66 },
      { midi: C5, beat: 27, duration: 1.5, velocity: 0.76 },
      { midi: F3, beat: 27, duration: 3, velocity: 0.33 },
      { midi: B4, beat: 28.5, duration: 0.5, velocity: 0.64 },
      { midi: A4, beat: 29, duration: 1, velocity: 0.68 },
      { midi: G4, beat: 30, duration: 1.5, velocity: 0.74 },
      { midi: C3, beat: 30, duration: 3, velocity: 0.36 },
      { midi: A4, beat: 31.5, duration: 0.5, velocity: 0.62 },
      { midi: G4, beat: 32, duration: 1, velocity: 0.64 },
      { midi: E4, beat: 33, duration: 3, velocity: 0.7 },
      { midi: C3, beat: 33, duration: 3, velocity: 0.34 },
      { midi: G3, beat: 34, duration: 2, velocity: 0.26 },
    ],
  },
  'jingle-bells': {
    id: 'jingle-bells',
    title: '铃儿响叮当 · Jingle Bells',
    subtitle: '内置钢片琴编配',
    bpm: 132,
    loopBeats: 32,
    notes: [
      // Bar 1-2
      { midi: E5, beat: 0, duration: 1, velocity: 0.76 },
      { midi: C3, beat: 0, duration: 2, velocity: 0.36 },
      { midi: G3, beat: 1, duration: 1, velocity: 0.26 },
      { midi: E5, beat: 1, duration: 1, velocity: 0.72 },
      { midi: E5, beat: 2, duration: 2, velocity: 0.8 },
      { midi: C4, beat: 2, duration: 2, velocity: 0.3 },
      // Bar 3-4
      { midi: E5, beat: 4, duration: 1, velocity: 0.76 },
      { midi: C3, beat: 4, duration: 2, velocity: 0.36 },
      { midi: E5, beat: 5, duration: 1, velocity: 0.72 },
      { midi: E5, beat: 6, duration: 2, velocity: 0.8 },
      { midi: G3, beat: 6, duration: 2, velocity: 0.3 },
      // Bar 5-6
      { midi: E5, beat: 8, duration: 1, velocity: 0.78 },
      { midi: C3, beat: 8, duration: 2, velocity: 0.36 },
      { midi: G5, beat: 9, duration: 1, velocity: 0.82 },
      { midi: C5, beat: 10, duration: 1.5, velocity: 0.76 },
      { midi: G3, beat: 10, duration: 2, velocity: 0.32 },
      { midi: D5, beat: 11.5, duration: 0.5, velocity: 0.7 },
      { midi: E5, beat: 12, duration: 4, velocity: 0.82 },
      { midi: C3, beat: 12, duration: 2, velocity: 0.36 },
      { midi: E3, beat: 14, duration: 2, velocity: 0.3 },
      // Bar 9-10
      { midi: F5, beat: 16, duration: 1, velocity: 0.78 },
      { midi: F3, beat: 16, duration: 2, velocity: 0.36 },
      { midi: F5, beat: 17, duration: 1, velocity: 0.74 },
      { midi: F5, beat: 18, duration: 1.5, velocity: 0.76 },
      { midi: C4, beat: 18, duration: 2, velocity: 0.3 },
      { midi: F5, beat: 19.5, duration: 0.5, velocity: 0.7 },
      // Bar 11-12
      { midi: F5, beat: 20, duration: 1, velocity: 0.75 },
      { midi: C3, beat: 20, duration: 2, velocity: 0.36 },
      { midi: E5, beat: 21, duration: 1, velocity: 0.76 },
      { midi: E5, beat: 22, duration: 1, velocity: 0.74 },
      { midi: G3, beat: 22, duration: 2, velocity: 0.3 },
      { midi: E5, beat: 23, duration: 0.5, velocity: 0.68 },
      { midi: E5, beat: 23.5, duration: 0.5, velocity: 0.68 },
      // Bar 13-16
      { midi: G5, beat: 24, duration: 1, velocity: 0.82 },
      { midi: G3, beat: 24, duration: 2, velocity: 0.36 },
      { midi: G5, beat: 25, duration: 1, velocity: 0.78 },
      { midi: F5, beat: 26, duration: 1, velocity: 0.74 },
      { midi: B3, beat: 26, duration: 2, velocity: 0.3 },
      { midi: D5, beat: 27, duration: 1, velocity: 0.74 },
      { midi: C5, beat: 28, duration: 3.5, velocity: 0.84 },
      { midi: C3, beat: 28, duration: 3, velocity: 0.38 },
      { midi: G3, beat: 29.5, duration: 2, velocity: 0.28 },
    ],
  },
  'merry-christmas': {
    id: 'merry-christmas',
    title: '圣诞颂歌 · We Wish You',
    subtitle: '内置温润音乐盒',
    bpm: 118,
    loopBeats: 24,
    notes: [
      // Pickup + Bar 1-2
      { midi: D4, beat: 0, duration: 1, velocity: 0.68 },
      { midi: G4, beat: 1, duration: 1, velocity: 0.76 },
      { midi: G3, beat: 1, duration: 3, velocity: 0.35 },
      { midi: G4, beat: 2, duration: 0.5, velocity: 0.68 },
      { midi: A4, beat: 2.5, duration: 0.5, velocity: 0.7 },
      { midi: G4, beat: 3, duration: 0.5, velocity: 0.7 },
      { midi: Fs4, beat: 3.5, duration: 0.5, velocity: 0.66 },
      // Bar 3-4
      { midi: E4, beat: 4, duration: 1, velocity: 0.74 },
      { midi: C3, beat: 4, duration: 3, velocity: 0.36 },
      { midi: E4, beat: 5, duration: 1, velocity: 0.7 },
      { midi: E4, beat: 6, duration: 1, velocity: 0.72 },
      // Bar 5-6
      { midi: A4, beat: 7, duration: 1, velocity: 0.78 },
      { midi: A3, beat: 7, duration: 3, velocity: 0.34 },
      { midi: A4, beat: 8, duration: 0.5, velocity: 0.7 },
      { midi: B4, beat: 8.5, duration: 0.5, velocity: 0.72 },
      { midi: A4, beat: 9, duration: 0.5, velocity: 0.72 },
      { midi: G4, beat: 9.5, duration: 0.5, velocity: 0.68 },
      // Bar 7-8
      { midi: Fs4, beat: 10, duration: 1, velocity: 0.74 },
      { midi: D3, beat: 10, duration: 3, velocity: 0.35 },
      { midi: D4, beat: 11, duration: 1, velocity: 0.7 },
      { midi: D4, beat: 12, duration: 1, velocity: 0.7 },
      // Bar 9-10
      { midi: B4, beat: 13, duration: 1, velocity: 0.8 },
      { midi: E3, beat: 13, duration: 3, velocity: 0.35 },
      { midi: B4, beat: 14, duration: 0.5, velocity: 0.72 },
      { midi: C5, beat: 14.5, duration: 0.5, velocity: 0.74 },
      { midi: B4, beat: 15, duration: 0.5, velocity: 0.72 },
      { midi: A4, beat: 15.5, duration: 0.5, velocity: 0.7 },
      // Bar 11-12
      { midi: G4, beat: 16, duration: 1, velocity: 0.76 },
      { midi: C3, beat: 16, duration: 3, velocity: 0.35 },
      { midi: E4, beat: 17, duration: 1, velocity: 0.7 },
      { midi: D4, beat: 18, duration: 0.5, velocity: 0.68 },
      { midi: D4, beat: 18.5, duration: 0.5, velocity: 0.68 },
      // Cadence
      { midi: E4, beat: 19, duration: 1, velocity: 0.74 },
      { midi: A3, beat: 19, duration: 2, velocity: 0.33 },
      { midi: A4, beat: 20, duration: 1, velocity: 0.76 },
      { midi: Fs4, beat: 21, duration: 1, velocity: 0.74 },
      { midi: D3, beat: 21, duration: 2, velocity: 0.34 },
      { midi: G4, beat: 22, duration: 2, velocity: 0.8 },
      { midi: G3, beat: 22, duration: 2, velocity: 0.38 },
      { midi: B3, beat: 22.5, duration: 1.5, velocity: 0.28 },
    ],
  },
};

export const BUILTIN_TRACKS: TrackRecord[] = (
  Object.values(BUILTIN_SONGS) as BuiltinSongData[]
).map((song, idx) => ({
  id: `builtin-${song.id}`,
  title: song.title,
  subtitle: song.subtitle,
  source: 'builtin',
  builtinId: song.id,
  createdAt: idx,
}));
