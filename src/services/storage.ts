import type {
  AmbientMixState,
  AudioEffects,
  CustomCassetteSkin,
  ImportedPlaylist,
  MixtapeCollection,
  ThemeMode,
  Track,
} from '../types/music';

const DB_NAME = 'alun-audio-vault';
const DB_VERSION = 1;
const STORE_FILES = 'files';

const KEY_LOCAL_TRACKS = 'alun.localTracks.v1';
const KEY_YT_RACK = 'alun.ytRack.v1';
const KEY_PLAYLISTS = 'alun.playlists.v1';
const KEY_EFFECTS = 'alun.effects.v1';
const KEY_THEME = 'alun.theme.v1';
const KEY_VOLUME = 'alun.volume.v1';
const KEY_LYRICS_MAP = 'alun.lyrics.v1';
const KEY_MIXTAPES = 'alun.mixtapes.v1';
const KEY_CUSTOM_SKINS = 'alun.customSkins.v1';
const KEY_AMBIENT_MIX = 'alun.ambientMix.v1';
const KEY_FAV_ARTISTS = 'alun.favoriteArtists.v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        db.createObjectStore(STORE_FILES);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveAudioBlob(key: string, file: File): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readwrite');
    tx.objectStore(STORE_FILES).put(file, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAudioBlob(key: string): Promise<Blob | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readonly');
    const req = tx.objectStore(STORE_FILES).get(key);
    req.onsuccess = () => resolve((req.result as Blob) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteAudioBlob(key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readwrite');
    tx.objectStore(STORE_FILES).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function saveLocalTracksMeta(tracks: Track[]) {
  try {
    localStorage.setItem(KEY_LOCAL_TRACKS, JSON.stringify(tracks));
  } catch {
    // Storage quota full
  }
}

export function loadLocalTracksMeta(): Track[] {
  try {
    const raw = localStorage.getItem(KEY_LOCAL_TRACKS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveYoutubeRack(tracks: Track[]) {
  try {
    localStorage.setItem(KEY_YT_RACK, JSON.stringify(tracks));
  } catch {
    // Ignore storage quota
  }
}

export function loadYoutubeRack(): Track[] {
  try {
    const raw = localStorage.getItem(KEY_YT_RACK);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveEffects(effects: AudioEffects) {
  try {
    localStorage.setItem(KEY_EFFECTS, JSON.stringify(effects));
  } catch {
    // Ignore storage error
  }
}

export function loadEffects(): AudioEffects | null {
  try {
    const raw = localStorage.getItem(KEY_EFFECTS);
    return raw ? (JSON.parse(raw) as AudioEffects) : null;
  } catch {
    return null;
  }
}

export function saveTheme(theme: ThemeMode) {
  try {
    localStorage.setItem(KEY_THEME, theme);
  } catch {
    // Ignore
  }
}

export function loadTheme(): ThemeMode {
  try {
    const raw = localStorage.getItem(KEY_THEME);
    return raw === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveVolume(volume: number) {
  try {
    localStorage.setItem(KEY_VOLUME, String(volume));
  } catch {
    // Ignore
  }
}

export function loadVolume(): number {
  try {
    const raw = localStorage.getItem(KEY_VOLUME);
    const parsed = raw ? Number.parseFloat(raw) : 0.78;
    return Number.isFinite(parsed) ? Math.max(0, Math.min(1, parsed)) : 0.78;
  } catch {
    return 0.78;
  }
}

export function saveTrackLyrics(trackId: string, lrcRaw: string) {
  try {
    const map = JSON.parse(localStorage.getItem(KEY_LYRICS_MAP) || '{}') as Record<string, string>;
    map[trackId] = lrcRaw;
    localStorage.setItem(KEY_LYRICS_MAP, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

export function loadTrackLyrics(trackId: string): string | null {
  try {
    const map = JSON.parse(localStorage.getItem(KEY_LYRICS_MAP) || '{}') as Record<string, string>;
    return map[trackId] ?? null;
  } catch {
    return null;
  }
}

export function saveMixtapes(mixtapes: MixtapeCollection[]) {
  try {
    localStorage.setItem(KEY_MIXTAPES, JSON.stringify(mixtapes));
  } catch {
    // Ignore storage quota
  }
}

export function loadMixtapes(): MixtapeCollection[] {
  try {
    const raw = localStorage.getItem(KEY_MIXTAPES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomSkins(skins: CustomCassetteSkin[]) {
  try {
    localStorage.setItem(KEY_CUSTOM_SKINS, JSON.stringify(skins));
  } catch {
    // Ignore quota
  }
}

export function loadCustomSkins(): CustomCassetteSkin[] {
  try {
    const raw = localStorage.getItem(KEY_CUSTOM_SKINS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAmbientMix(ambient: AmbientMixState) {
  try {
    localStorage.setItem(KEY_AMBIENT_MIX, JSON.stringify(ambient));
  } catch {
    // Ignore
  }
}

export function loadAmbientMix(): AmbientMixState {
  try {
    const raw = localStorage.getItem(KEY_AMBIENT_MIX);
    if (!raw) return { rain: 0, roomHum: 0, vinylCrackle: 0 };
    const parsed = JSON.parse(raw) as Partial<AmbientMixState>;
    return {
      rain: Number.isFinite(parsed.rain) ? Math.max(0, Math.min(1, parsed.rain!)) : 0,
      roomHum: Number.isFinite(parsed.roomHum) ? Math.max(0, Math.min(1, parsed.roomHum!)) : 0,
      vinylCrackle: Number.isFinite(parsed.vinylCrackle)
        ? Math.max(0, Math.min(1, parsed.vinylCrackle!))
        : 0,
    };
  } catch {
    return { rain: 0, roomHum: 0, vinylCrackle: 0 };
  }
}

export function loadAllLyricsMap(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(KEY_LYRICS_MAP) || '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

export function mergeLyricsMap(incoming: Record<string, string>) {
  try {
    const prev = loadAllLyricsMap();
    localStorage.setItem(KEY_LYRICS_MAP, JSON.stringify({ ...prev, ...incoming }));
  } catch {
    // Ignore
  }
}

export function saveFavoriteArtists(artists: string[]) {
  try {
    localStorage.setItem(KEY_FAV_ARTISTS, JSON.stringify(artists));
  } catch {
    // Ignore
  }
}

export function saveImportedPlaylists(playlists: ImportedPlaylist[]) {
  try {
    localStorage.setItem(KEY_PLAYLISTS, JSON.stringify(playlists));
  } catch {
    // Ignore quota
  }
}

export function loadImportedPlaylists(): ImportedPlaylist[] {
  try {
    const raw = localStorage.getItem(KEY_PLAYLISTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function loadFavoriteArtists(): string[] {
  try {
    const raw = localStorage.getItem(KEY_FAV_ARTISTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
