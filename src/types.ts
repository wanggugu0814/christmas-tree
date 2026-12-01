export type ThemeId = 'pine-gold' | 'aurora-frost' | 'velvet-hearth';

export type TreeMode = 'tree' | 'galaxy';

export interface ThemePalette {
  id: ThemeId;
  name: string;
  subtitle: string;
  swatch: [string, string];
  bgTop: string;
  bgBottom: string;
  fogColor: string;
  needleColors: [string, string, string, string];
  ornamentColors: [string, string, string, string];
  lightColors: [string, string, string];
  starColor: string;
  ribbonColor: string;
  snowColor: string;
  floorGlowColor: string;
  accentHex: string;
  glassTint: string;
}

export interface PhotoRecord {
  id: string;
  caption: string;
  date: string;
  thumbBlob: Blob;
  fullBlob: Blob;
  isDefault?: boolean;
  createdAt: number;
}

export interface PhotoViewItem {
  id: string;
  caption: string;
  date: string;
  thumbUrl: string;
  isDefault?: boolean;
  createdAt: number;
}

export interface TrackRecord {
  id: string;
  title: string;
  subtitle: string;
  source: 'builtin' | 'custom';
  builtinId?: BuiltinSongId;
  blob?: Blob;
  createdAt: number;
}

export type BuiltinSongId = 'silent-night' | 'jingle-bells' | 'merry-christmas';

export interface AudioMetrics {
  bass: number;
  mid: number;
  treble: number;
  energy: number;
  beatPulse: number;
  isPlaying: boolean;
}

export interface GreetingSettings {
  title: string;
  note: string;
}
