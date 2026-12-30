export type TrackSource = 'tape' | 'local' | 'youtube';

export type CassetteSkinId =
  | 'walkman-a60'
  | 'bubblegum'
  | 'cherry-bomb'
  | 'midnight-navy'
  | 'kraft-paper'
  | 'sky-mint'
  | 'mustard-tape'
  | 'craftsman-red';

export type RackViewMode = 'spine' | 'grid' | '3d';

export interface LyricWord {
  timeMs: number;
  durationMs: number;
  text: string;
}

export interface LyricLine {
  timeMs: number;
  durationMs?: number;
  text: string;
  words?: LyricWord[];
}

export interface LyricsCandidate {
  provider: string;
  providerLabel: string;
  syncType: 'word' | 'line' | 'plain';
  lines: LyricLine[];
  raw?: string;
}

export interface SynthRecipe {
  bpm: number;
  keyNotes: number[];
  bassNotes: number[];
  waveform: OscillatorType;
  filterCutoff: number;
  reverbMix: number;
  moodColor: string;
  accentColor: string;
  pattern: 'ambient' | 'pulse' | 'waltz' | 'nocturne';
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  artistId?: string;
  album: string;
  albumId?: string;
  year?: number;
  durationSec: number;
  source: TrackSource;
  youtubeId?: string;
  cassetteSkin?: CassetteSkinId;
  customSkinId?: string;
  customSkinImage?: string;
  sideLabel?: string;
  isOfficial?: boolean;
  coverUrl?: string;
  streamUrl?: string;
  localFileKey?: string;
  downloadedFileName?: string;
  downloadedFilePath?: string;
  mimeType?: string;
  fileSizeBytes?: number;
  sampleRate?: number;
  palette: {
    base: string;
    mid: string;
    accent: string;
  };
  lyrics: LyricLine[];
  lyricsProvider?: string;
  lyricsSyncType?: 'word' | 'line' | 'plain';
  lyricsOffsetMs?: number;
  synth?: SynthRecipe;
  note?: string;
}

export interface EqPreset {
  id: string;
  name: string;
  bands: number[];
}

export interface AudioEffects {
  eqBands: number[];
  vinylWarmth: number;
  vinylCrackle: number;
  stereoWidth: number;
  playbackRate: number;
  crossfadeSec: number;
  normalize: boolean;
}

export type PanelTab =
  | 'search'
  | 'playlist'
  | 'queue'
  | 'rack'
  | 'mixtape'
  | 'lyrics'
  | 'dsp'
  | 'settings';
export type RackFilterTab = 'saved' | 'downloaded';
export type ThemeMode = 'dark' | 'light';
export type RepeatMode = 'off' | 'all' | 'one';

export interface SpeedDialItem {
  id: string;
  kind: 'track' | 'playlist' | 'artist';
  title: string;
  subtitle: string;
  coverUrl?: string;
  track?: Track;
  playlistId?: string;
  artistName?: string;
  artistId?: string;
  pinnedAt: number;
}

export interface ContentFilterSettings {
  hideVariants: boolean;
  hideExplicit: boolean;
}

export interface ArtistDetail {
  artistId: string;
  name: string;
  avatarUrl?: string;
  topSongs: Track[];
  albums: Array<{
    albumId: string;
    name: string;
    year: string;
    coverUrl?: string;
    type: string;
  }>;
  similarArtists: Array<{
    artistId: string;
    name: string;
    avatarUrl?: string;
  }>;
}

export interface AlbumDetail {
  albumId: string;
  playlistId?: string;
  name: string;
  artist: string;
  artistId?: string;
  year: string;
  coverUrl?: string;
  songs: Track[];
}

export type PlaylistSourceKind =
  | 'youtube-playlist'
  | 'spotify-playlist'
  | 'spotify-album'
  | 'spotify-track'
  | 'apple-playlist'
  | 'apple-album'
  | 'apple-song'
  | 'deezer-playlist'
  | 'deezer-album'
  | 'deezer-track'
  | 'tidal-playlist'
  | 'tidal-album'
  | 'tidal-track'
  | 'amazon-playlist'
  | 'amazon-album'
  | 'metrolist-backup'
  | 'file-csv'
  | 'file-tsv'
  | 'file-m3u'
  | 'file-json'
  | 'text-list';

export interface ImportedPlaylist {
  id: string;
  title: string;
  sourceKind: PlaylistSourceKind | string;
  sourceUrl?: string;
  tracks: Track[];
  createdAt: number;
}

export interface AppUpdateInfo {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  releaseUrl: string;
  installerUrl?: string;
  portableUrl?: string;
  releaseNotes?: string;
  publishedAt?: string;
  checkedAt: number;
}

export type MixtapeLength = 45 | 60 | 90;

export interface MixtapeCollection {
  id: string;
  title: string;
  tapeLength: MixtapeLength;
  skinId: CassetteSkinId;
  sideA: string[];
  sideB: string[];
  createdAt: number;
}

export interface AmbientMixState {
  rain: number;
  roomHum: number;
  vinylCrackle: number;
}

export interface CustomCassetteSkin {
  id: string;
  name: string;
  imageDataUrl: string;
  createdAt: number;
}

export interface ListeningEvent {
  trackId: string;
  title: string;
  artist: string;
  album: string;
  coverUrl?: string;
  skin?: CassetteSkinId;
  listenedSec: number;
  plays: number;
  lastPlayedAt: number;
  hourCounts: Record<number, number>;
}

export interface SyncRoomState {
  code: string;
  trackId: string;
  trackTitle: string;
  trackArtist: string;
  isPlaying: boolean;
  positionSec: number;
  updatedAt: number;
  listeners: number;
  lastEvent?: string;
}

export interface SearchResultState {
  status: 'idle' | 'loading' | 'success' | 'empty' | 'error';
  query: string;
  items: Track[];
  errorMessage?: string;
}

export interface DesktopWidgetState {
  title: string;
  artist: string;
  coverUrl?: string;
  isPlaying: boolean;
  currentTimeSec?: number;
  durationSec: number;
  theme?: ThemeMode;
  locale?: 'id' | 'en';
}

declare global {
  interface Window {
    alunDesktop?: {
      isDesktop: boolean;
      ensureBackend?: () => Promise<boolean>;
      toggleMiniDesklet: () => void;
      setLocale?: (locale: 'id' | 'en') => void;
      updatePresence: (payload: DesktopWidgetState) => void;
      getWidgetState?: () => Promise<DesktopWidgetState>;
      sendWidgetAction?: (action: 'play-pause' | 'next' | 'prev' | 'restore' | 'close') => void;
      onWidgetState?: (handler: (state: DesktopWidgetState) => void) => () => void;
      onMediaKey: (handler: (action: 'play-pause' | 'next' | 'prev') => void) => () => void;
    };
  }
}
