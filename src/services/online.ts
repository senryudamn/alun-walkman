import { SKIN_ORDER } from '../audio/cassetteSkins';
import type { AlbumDetail, AppUpdateInfo, ArtistDetail, LyricLine, LyricsCandidate, Track } from '../types/music';
import { parseLrc, plainTextToLyrics } from './lrc';

interface YtSearchItem {
  videoId: string;
  title: string;
  artist: string;
  artistId?: string;
  album: string;
  albumId?: string;
  durationSec: number;
  coverUrl?: string;
  isOfficial?: boolean;
}

const COVER_PALETTES = [
  { base: '#23272E', mid: '#3A4352', accent: '#D86A3B' },
  { base: '#1D2D48', mid: '#324B74', accent: '#C98A4B' },
  { base: '#B82328', mid: '#7C1519', accent: '#F2EFE9' },
  { base: '#2C231F', mid: '#4E3C33', accent: '#D86A3B' },
];

const KEY_SERVER_BASE = 'alun.serverBase.v1';

export function getApiBaseUrl(): string {
  try {
    const saved = localStorage.getItem(KEY_SERVER_BASE)?.trim() || '';
    if (saved) return saved.replace(/\/+$/, '');
    if (typeof window !== 'undefined' && window.location?.protocol === 'file:') {
      return 'http://127.0.0.1:8787';
    }
    return '';
  } catch {
    return '';
  }
}

export function setApiBaseUrl(url: string) {
  try {
    const clean = url.trim().replace(/\/+$/, '');
    if (clean) localStorage.setItem(KEY_SERVER_BASE, clean);
    else localStorage.removeItem(KEY_SERVER_BASE);
  } catch {
    // Ignore
  }
}

async function fetchBackend(path: string, init?: RequestInit): Promise<Response> {
  const base = getApiBaseUrl();
  const url = `${base}${path}`;
  try {
    return await fetch(url, init);
  } catch (err) {
    if (init?.signal?.aborted) throw err;
    const ensurer = (
      window as unknown as { alunDesktop?: { ensureBackend?: () => Promise<boolean> } }
    ).alunDesktop?.ensureBackend;
    if (ensurer) {
      const alive = await ensurer().catch(() => false);
      if (alive) {
        try {
          return await fetch(url, init);
        } catch {
          // Fall through to structured error
        }
      }
    }
    throw new Error(
      'Server lokal ALUN (127.0.0.1:8787) tidak merespons. Pastikan aplikasi desktop berjalan normal atau mulai ulang ALUN.'
    );
  }
}

function mapServerItemToTrack(item: YtSearchItem, idx: number, base: string): Track {
  const thumbUrl = item.coverUrl
    ? item.coverUrl.startsWith('http')
      ? item.coverUrl
      : `${base}${item.coverUrl}`
    : undefined;
  return {
    id: `yt-${item.videoId}`,
    youtubeId: item.videoId,
    title: item.title,
    artist: item.artist || 'Artis Katalog',
    artistId: item.artistId,
    album: item.album || 'Rilis Studio',
    albumId: item.albumId,
    durationSec: item.durationSec > 0 ? item.durationSec : 210,
    source: 'youtube',
    isOfficial: item.isOfficial ?? true,
    cassetteSkin: SKIN_ORDER[idx % SKIN_ORDER.length],
    sideLabel: idx % 2 === 0 ? 'SIDE A' : 'SIDE B',
    coverUrl: thumbUrl,
    streamUrl: `${base}/api/yt/stream?id=${encodeURIComponent(item.videoId)}`,
    palette: COVER_PALETTES[idx % COVER_PALETTES.length],
    lyrics: [],
    note: 'Streaming katalog digital melalui dek ALUN.',
  };
}

export async function searchCatalogTracks(query: string, signal?: AbortSignal): Promise<Track[]> {
  const clean = query.trim();
  if (!clean) return [];

  const base = getApiBaseUrl();
  const res = await fetchBackend(`/api/yt/search?q=${encodeURIComponent(clean)}`, { signal });
  if (!res.ok) {
    let msg = `Layanan katalog merespons status ${res.status}.`;
    try {
      const errBody = (await res.json()) as { error?: string };
      if (errBody.error) msg = errBody.error;
    } catch {
      // Ignore parse failure
    }
    throw new Error(msg);
  }

  const data = (await res.json()) as { items?: YtSearchItem[] };
  const items = Array.isArray(data.items) ? data.items : [];

  return items
    .filter((item) => Boolean(item.videoId && item.title))
    .map((item, idx) => mapServerItemToTrack(item, idx, base));
}

export async function findFallbackCandidates(
  title: string,
  artist: string,
  excludeVideoIds: string[],
  expectedDurationSec = 0
): Promise<Track[]> {
  const q = `${artist} ${title}`.trim();
  if (!q) return [];

  const base = getApiBaseUrl();
  const params = new URLSearchParams({ q });
  if (excludeVideoIds.length > 0) {
    params.set('exclude', excludeVideoIds.join(','));
  }
  if (expectedDurationSec > 0) {
    params.set('durationSec', String(Math.round(expectedDurationSec)));
  }

  const res = await fetchBackend(`/api/yt/fallback?${params.toString()}`);
  if (!res.ok) return [];

  const data = (await res.json()) as { items?: YtSearchItem[] };
  const items = Array.isArray(data.items) ? data.items : [];
  return items
    .filter((item) => Boolean(item.videoId))
    .map((item, idx) => mapServerItemToTrack(item, idx, base));
}

export async function fetchMultiProviderLyrics(params: {
  artist: string;
  title: string;
  album?: string;
  durationSec?: number;
  signal?: AbortSignal;
}): Promise<{ best: LyricsCandidate | null; candidates: LyricsCandidate[] }> {
  if (!params.title.trim()) return { best: null, candidates: [] };
  try {
    const res = await fetchBackend('/api/lyrics/fetch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        artist: params.artist,
        title: params.title,
        album: params.album || '',
        durationSec: params.durationSec || 0,
      }),
      signal: params.signal,
    });
    if (res.ok) {
      const body = (await res.json()) as {
        best?: LyricsCandidate | null;
        candidates?: LyricsCandidate[];
      };
      const candidates = Array.isArray(body.candidates) ? body.candidates : [];
      if (candidates.length > 0 || body.best) {
        return {
          best: body.best ?? candidates[0] ?? null,
          candidates,
        };
      }
    }
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
  }

  const lrclibFallback = await fetchSyncedLyrics(params.artist, params.title, params.signal).catch(
    () => null
  );
  if (lrclibFallback) {
    const cand: LyricsCandidate = {
      provider: 'lrclib',
      providerLabel: lrclibFallback.synced ? 'LRCLIB (Line)' : 'LRCLIB (Plain)',
      syncType: lrclibFallback.synced ? 'line' : 'plain',
      lines: lrclibFallback.lines,
      raw: lrclibFallback.raw,
    };
    return { best: cand, candidates: [cand] };
  }
  return { best: null, candidates: [] };
}

interface LrcLibResponse {
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
}

export async function fetchSyncedLyrics(
  artist: string,
  title: string,
  signal?: AbortSignal
): Promise<{ lines: LyricLine[]; synced: boolean; raw: string } | null> {
  if (!artist.trim() || !title.trim()) return null;

  const url = `https://lrclib.net/api/get?artist_name=${encodeURIComponent(
    artist.trim()
  )}&track_name=${encodeURIComponent(title.trim())}`;

  const res = await fetch(url, { signal });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`LRCLIB merespons status ${res.status}.`);
  }

  const data = (await res.json()) as LrcLibResponse;
  if (data.syncedLyrics) {
    const parsed = parseLrc(data.syncedLyrics);
    if (parsed.length > 0) {
      return { lines: parsed, synced: true, raw: data.syncedLyrics };
    }
  }
  if (data.plainLyrics) {
    const fallback = plainTextToLyrics(data.plainLyrics);
    if (fallback.length > 0) {
      return { lines: fallback, synced: false, raw: data.plainLyrics };
    }
  }
  return null;
}

export interface PlaylistImportResult {
  playlistTitle: string;
  sourceKind: string;
  sourceUrl?: string;
  requestedCount: number;
  tracks: Track[];
}

export async function importPlaylistCatalog(payload: {
  url?: string;
  text?: string;
  title?: string;
}): Promise<PlaylistImportResult> {
  const base = getApiBaseUrl();
  const res = await fetchBackend('/api/playlist/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = (await res.json()) as {
    error?: string;
    playlistTitle?: string;
    sourceKind?: string;
    sourceUrl?: string;
    requestedCount?: number;
    items?: YtSearchItem[];
  };
  if (!res.ok) {
    throw new Error(body.error || `Gagal mengimpor playlist (${res.status}).`);
  }
  const items = Array.isArray(body.items) ? body.items : [];
  return {
    playlistTitle: body.playlistTitle || 'Mixtape Impor',
    sourceKind: body.sourceKind || 'playlist',
    sourceUrl: body.sourceUrl || payload.url?.trim() || undefined,
    requestedCount: body.requestedCount ?? items.length,
    tracks: items.filter((i) => Boolean(i.videoId)).map((i, idx) => mapServerItemToTrack(i, idx, base)),
  };
}

export async function importPlaylistFile(file: File): Promise<PlaylistImportResult[]> {
  const base = getApiBaseUrl();
  const buffer = await file.arrayBuffer();
  const res = await fetchBackend('/api/playlist/import-file', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-Alun-Filename': encodeURIComponent(file.name || 'playlist.txt'),
    },
    body: buffer,
  });
  const body = (await res.json()) as {
    error?: string;
    playlists?: Array<{
      playlistTitle?: string;
      sourceKind?: string;
      sourceUrl?: string;
      requestedCount?: number;
      items?: YtSearchItem[];
    }>;
  };
  if (!res.ok) {
    throw new Error(body.error || `Gagal membaca file playlist (${res.status}).`);
  }
  const list = Array.isArray(body.playlists) ? body.playlists : [];
  return list
    .map((pl) => {
      const items = Array.isArray(pl.items) ? pl.items : [];
      return {
        playlistTitle: pl.playlistTitle || file.name,
        sourceKind: pl.sourceKind || 'text-list',
        sourceUrl: pl.sourceUrl,
        requestedCount: pl.requestedCount ?? items.length,
        tracks: items.filter((i) => Boolean(i.videoId)).map((i, idx) => mapServerItemToTrack(i, idx, base)),
      };
    })
    .filter((pl) => pl.tracks.length > 0);
}

export interface DownloadTrackResult {
  ok: boolean;
  fileName: string;
  filePath: string;
  folder: string;
  sizeBytes: number;
  mimeType: string;
  streamUrl: string;
}

export async function downloadTrackOffline(params: {
  videoId: string;
  title: string;
  artist: string;
  format: 'mp3' | 'm4a';
  lrcText?: string;
}): Promise<DownloadTrackResult> {
  const base = getApiBaseUrl();
  const res = await fetchBackend('/api/track/download', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const body = (await res.json()) as DownloadTrackResult & { error?: string };
  if (!res.ok) {
    throw new Error(body.error || `Gagal mengunduh lagu (${res.status}).`);
  }
  return {
    ...body,
    streamUrl: `${base}${body.streamUrl}`,
  };
}

interface PcLocalFileRow {
  fileName: string;
  filePath: string;
  title: string;
  artist: string;
  sizeBytes: number;
  mimeType: string;
  streamUrl: string;
  lrcText?: string;
  modifiedMs: number;
}

export async function fetchPcLocalLibrary(): Promise<{ folder: string; tracks: Track[] }> {
  const base = getApiBaseUrl();
  const res = await fetchBackend('/api/local-library/list', { cache: 'no-store' });
  if (!res.ok) return { folder: '', tracks: [] };
  const body = (await res.json()) as { folder?: string; items?: PcLocalFileRow[] };
  const rows = Array.isArray(body.items) ? body.items : [];
  const tracks: Track[] = rows.map((row, idx) => {
    const parsedLrc = row.lrcText ? parseLrc(row.lrcText) : [];
    const lyrics = parsedLrc.length > 0 ? parsedLrc : row.lrcText ? plainTextToLyrics(row.lrcText) : [];
    return {
      id: `pc-${row.fileName}`,
      title: row.title,
      artist: row.artist,
      album: 'Unduhan PC (Music/ALUN)',
      durationSec: 210,
      source: 'local',
      cassetteSkin: SKIN_ORDER[idx % SKIN_ORDER.length],
      sideLabel: idx % 2 === 0 ? 'SIDE A' : 'SIDE B',
      streamUrl: `${base}${row.streamUrl}`,
      mimeType: row.mimeType,
      fileSizeBytes: row.sizeBytes,
      downloadedFileName: row.fileName,
      downloadedFilePath: row.filePath,
      palette: COVER_PALETTES[idx % COVER_PALETTES.length],
      lyrics,
      note: `File offline tersimpan di ${row.filePath}`,
    };
  });
  return { folder: body.folder || '', tracks };
}

export async function openPcDownloadFolder(): Promise<void> {
  await fetchBackend('/api/local-library/open-folder', { method: 'POST' });
}

export async function deletePcLocalFile(fileName: string): Promise<void> {
  const res = await fetchBackend(
    `/api/local-library/file?name=${encodeURIComponent(fileName)}`,
    { method: 'DELETE' }
  );
  if (!res.ok) {
    throw new Error(`Gagal menghapus file offline (${res.status}).`);
  }
}

export async function checkAppUpdates(): Promise<AppUpdateInfo> {
  const res = await fetchBackend('/api/app/update-check', { cache: 'no-store' });
  const body = (await res.json()) as AppUpdateInfo & { error?: string };
  if (!res.ok) {
    throw new Error(body.error || 'Gagal memeriksa update GitHub.');
  }
  return body;
}

export interface RecommendationPreset {
  id: string;
  label: string;
  subtitle?: string;
  query: string;
  color: string;
}

export interface RecommendationsResponse {
  mode: string;
  value: string;
  genres: RecommendationPreset[];
  conditions: RecommendationPreset[];
  tracks: Track[];
}

export async function fetchMusicRecommendations(
  mode: 'genre' | 'mood' | 'artist' | 'personalized',
  value: string,
  favoriteArtists: string[] = []
): Promise<RecommendationsResponse> {
  const base = getApiBaseUrl();
  const params = new URLSearchParams({ mode, value });
  if (favoriteArtists.length > 0) {
    params.set('favorites', favoriteArtists.join('|'));
  }
  const res = await fetchBackend(`/api/recommendations?${params.toString()}`);
  const body = (await res.json()) as {
    error?: string;
    mode?: string;
    value?: string;
    genres?: RecommendationPreset[];
    conditions?: RecommendationPreset[];
    items?: YtSearchItem[];
  };
  if (!res.ok) {
    throw new Error(body.error || 'Gagal memuat saran musik.');
  }
  const items = Array.isArray(body.items) ? body.items : [];
  return {
    mode: body.mode || mode,
    value: body.value || value,
    genres: body.genres || [],
    conditions: body.conditions || [],
    tracks: items.filter((i) => Boolean(i.videoId)).map((i, idx) => mapServerItemToTrack(i, idx, base)),
  };
}

export function prewarmTrackStream(videoId?: string): void {
  if (!videoId) return;
  const base = getApiBaseUrl();
  void fetch(`${base}/api/yt/prewarm?id=${encodeURIComponent(videoId)}`).catch(() => {});
}

export async function fetchTrackRadio(videoId: string, fallbackQuery: string): Promise<Track[]> {
  const base = getApiBaseUrl();
  const params = new URLSearchParams({ id: videoId, q: fallbackQuery });
  const res = await fetchBackend(`/api/yt/radio?${params.toString()}`);
  const body = (await res.json()) as { error?: string; items?: YtSearchItem[] };
  if (!res.ok) {
    throw new Error(body.error || 'Gagal memulai radio lagu.');
  }
  const items = Array.isArray(body.items) ? body.items : [];
  return items.filter((i) => Boolean(i.videoId)).map((i, idx) => mapServerItemToTrack(i, idx, base));
}

export async function fetchArtistDetail(params: {
  id?: string;
  name?: string;
}): Promise<ArtistDetail> {
  const base = getApiBaseUrl();
  const q = new URLSearchParams();
  if (params.id) q.set('id', params.id);
  if (params.name) q.set('name', params.name);
  const res = await fetchBackend(`/api/yt/artist?${q.toString()}`);
  const body = (await res.json()) as {
    error?: string;
    artistId?: string;
    name?: string;
    avatarUrl?: string;
    topSongs?: YtSearchItem[];
    albums?: ArtistDetail['albums'];
    similarArtists?: ArtistDetail['similarArtists'];
  };
  if (!res.ok) {
    throw new Error(body.error || 'Gagal memuat detail artis.');
  }
  const resolveImg = (u?: string) => (u ? (u.startsWith('http') ? u : `${base}${u}`) : undefined);
  return {
    artistId: body.artistId || '',
    name: body.name || params.name || 'Artis',
    avatarUrl: resolveImg(body.avatarUrl),
    topSongs: (Array.isArray(body.topSongs) ? body.topSongs : [])
      .filter((i) => Boolean(i.videoId))
      .map((i, idx) => mapServerItemToTrack(i, idx, base)),
    albums: (Array.isArray(body.albums) ? body.albums : []).map((a) => ({
      ...a,
      coverUrl: resolveImg(a.coverUrl),
    })),
    similarArtists: (Array.isArray(body.similarArtists) ? body.similarArtists : []).map((s) => ({
      ...s,
      avatarUrl: resolveImg(s.avatarUrl),
    })),
  };
}

export async function fetchAlbumDetail(params: {
  id?: string;
  name?: string;
  artist?: string;
}): Promise<AlbumDetail> {
  const base = getApiBaseUrl();
  const q = new URLSearchParams();
  if (params.id) q.set('id', params.id);
  if (params.name) q.set('name', params.name);
  if (params.artist) q.set('artist', params.artist);
  const res = await fetchBackend(`/api/yt/album?${q.toString()}`);
  const body = (await res.json()) as {
    error?: string;
    albumId?: string;
    playlistId?: string;
    name?: string;
    artist?: string;
    artistId?: string;
    year?: string;
    coverUrl?: string;
    songs?: YtSearchItem[];
  };
  if (!res.ok) {
    throw new Error(body.error || 'Gagal memuat detail album.');
  }
  const resolveImg = (u?: string) => (u ? (u.startsWith('http') ? u : `${base}${u}`) : undefined);
  return {
    albumId: body.albumId || '',
    playlistId: body.playlistId,
    name: body.name || params.name || 'Album',
    artist: body.artist || params.artist || 'Artis',
    artistId: body.artistId,
    year: body.year || '',
    coverUrl: resolveImg(body.coverUrl),
    songs: (Array.isArray(body.songs) ? body.songs : [])
      .filter((i) => Boolean(i.videoId))
      .map((i, idx) => mapServerItemToTrack(i, idx, base)),
  };
}

export async function romanizeLyricsBatch(
  lines: string[],
  targetLang: 'id' | 'en'
): Promise<{ romanized: string[]; translated: string[] }> {
  const res = await fetchBackend('/api/lyrics/romanize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lines, targetLang }),
  });
  const body = (await res.json()) as {
    error?: string;
    romanized?: string[];
    translated?: string[];
  };
  if (!res.ok) {
    throw new Error(body.error || 'Gagal meromanisasi lirik.');
  }
  return {
    romanized: Array.isArray(body.romanized) ? body.romanized : [],
    translated: Array.isArray(body.translated) ? body.translated : [],
  };
}

export function getAudioBackupZipDownloadUrl(): string {
  return `${getApiBaseUrl()}/api/backup/export-zip`;
}

export interface SystemCapabilities {
  version?: string;
  ffmpegAvailable: boolean;
  ffmpegBundled: boolean;
  ytdlpAvailable: boolean;
  ytdlpBundled?: boolean;
  downloadDir: string;
}

export async function fetchSystemCapabilities(): Promise<SystemCapabilities | null> {
  try {
    const res = await fetchBackend('/api/system/capabilities', { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as SystemCapabilities;
  } catch {
    return null;
  }
}

export async function uploadAudioBackupZip(
  file: File
): Promise<{ ok: boolean; restoredCount: number; folder: string }> {
  const buf = await file.arrayBuffer();
  const res = await fetchBackend('/api/backup/import-zip', {
    method: 'POST',
    headers: { 'Content-Type': 'application/zip' },
    body: buf,
  });
  const body = (await res.json()) as { ok: boolean; restoredCount: number; folder: string; error?: string };
  if (!res.ok) {
    throw new Error(body.error || 'Gagal mengimpor arsip ZIP audio.');
  }
  return body;
}
