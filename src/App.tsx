import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getCassetteSkin } from './audio/cassetteSkins';
import { AlunAudioEngine } from './audio/engine';
import { BootSequence } from './components/BootSequence';
import { CassetteShellSvg } from './components/CassetteArtwork';
import { useI18n } from './i18n/I18nContext';
import {
  AlunMark,
  HeartIcon,
  MoreVerticalIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  RepeatIcon,
  SearchIcon,
  ShuffleIcon,
  ThemeMoonIcon,
  ThemeSunIcon,
  VolumeIcon,
} from './components/Icons';
import { CatalogDetailModal } from './components/CatalogDetailModal';
import { LyricShareModal } from './components/LyricShareModal';
import { RightPanel } from './components/RightPanel';
import { SongActionSheet } from './components/SongActionSheet';
import { StageLyricsDeck } from './components/StageLyricsDeck';
import { StageVideoDeck } from './components/StageVideoDeck';
import { ThreeCassetteInspectorModal } from './components/ThreeCassetteInspectorModal';
import { ThreeWalkmanStage } from './components/ThreeWalkmanStage';
import { VisualizerDeck } from './components/VisualizerDeck';
import { WrappedModal } from './components/WrappedModal';
import {
  buildWrappedSummary,
  isDecember26,
  loadListeningHistory,
  recordListeningDelta,
  saveListeningHistory,
} from './services/history';
import {
  findActiveLyricIndex,
  formatTime,
  parseLrc,
  plainTextToLyrics,
  serializeLrc,
} from './services/lrc';
import {
  checkAppUpdates,
  deletePcLocalFile,
  downloadTrackOffline,
  fetchAlbumDetail,
  fetchArtistDetail,
  fetchMultiProviderLyrics,
  fetchPcLocalLibrary,
  fetchTrackRadio,
  importPlaylistCatalog,
  importPlaylistFile,
  openPcDownloadFolder,
  prewarmTrackStream,
  searchCatalogTracks,
} from './services/online';
import { generateRoomCode, RoomSyncClient, type SyncTransportMode } from './services/roomSync';
import {
  deleteAudioBlob,
  getAudioBlob,
  loadAllLyricsMap,
  loadAmbientMix,
  loadAudioSourceSwaps,
  loadBlockedArtists,
  loadContentFilter,
  loadCustomSkins,
  loadDislikedIds,
  loadEffects,
  loadFavoriteArtists,
  loadImportedPlaylists,
  loadLikedTracks,
  loadLocalTracksMeta,
  loadLyricsOffsets,
  loadMixtapes,
  loadSpeedDial,
  loadTheme,
  loadTrackLyrics,
  loadTrackOverrides,
  loadVolume,
  loadYoutubeRack,
  mergeLyricsMap,
  saveAmbientMix,
  saveAudioBlob,
  saveAudioSourceSwap,
  saveBlockedArtists,
  saveContentFilter,
  saveCustomSkins,
  saveDislikedIds,
  saveEffects,
  saveFavoriteArtists,
  saveImportedPlaylists,
  saveLikedTracks,
  saveLocalTracksMeta,
  saveLyricsOffset,
  saveMixtapes,
  saveSpeedDial,
  saveTheme,
  saveTrackLyrics,
  saveTrackOverrides,
  saveVolume,
  saveYoutubeRack,
} from './services/storage';
import type {
  AlbumDetail,
  AmbientMixState,
  AppUpdateInfo,
  ArtistDetail,
  AudioEffects,
  CassetteSkinId,
  ContentFilterSettings,
  CustomCassetteSkin,
  ImportedPlaylist,
  ListeningEvent,
  LyricLine,
  LyricsCandidate,
  MixtapeCollection,
  PanelTab,
  RackViewMode,
  RepeatMode,
  SearchResultState,
  SpeedDialItem,
  SyncRoomState,
  ThemeMode,
  Track,
} from './types/music';

const DEFAULT_EFFECTS: AudioEffects = {
  eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  vinylWarmth: 0.18,
  vinylCrackle: 0,
  stereoWidth: 0.28,
  playbackRate: 1,
  crossfadeSec: 2,
  normalize: true,
};

const LOCAL_PALETTES = [
  { base: '#23272E', mid: '#3A4352', accent: '#D86A3B' },
  { base: '#1D2D48', mid: '#324B74', accent: '#C98A4B' },
  { base: '#B82328', mid: '#7C1519', accent: '#F2EFE9' },
];

const LOCAL_SKINS: CassetteSkinId[] = [
  'bubblegum',
  'sky-mint',
  'mustard-tape',
  'craftsman-red',
  'cherry-bomb',
  'midnight-navy',
  'kraft-paper',
  'walkman-a60',
];

function hydrateSavedLyrics(track: Track): Track {
  const savedRaw = loadTrackLyrics(track.id);
  if (!savedRaw) return track;
  const parsed = parseLrc(savedRaw);
  const lyrics = parsed.length > 0 ? parsed : plainTextToLyrics(savedRaw);
  return { ...track, lyrics };
}

function readFileDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const tempUrl = URL.createObjectURL(file);
    const probe = new Audio();
    probe.preload = 'metadata';
    const done = (dur: number) => {
      URL.revokeObjectURL(tempUrl);
      resolve(Number.isFinite(dur) && dur > 0 ? dur : 180);
    };
    probe.onloadedmetadata = () => done(probe.duration);
    probe.onerror = () => done(180);
    probe.src = tempUrl;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function App() {
  const { locale, setLocale, t } = useI18n();
  const isDesktopApp = Boolean(window.alunDesktop?.isDesktop);
  const [showBoot, setShowBoot] = useState(true);
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [walkmanView, setWalkmanView] = useState<'3d' | '2d' | 'video'>('3d');
  const [stageLyricsOpen, setStageLyricsOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [doorEjecting, setDoorEjecting] = useState(false);

  const [localTracks, setLocalTracks] = useState<Track[]>(() =>
    loadLocalTracksMeta().map(hydrateSavedLyrics)
  );
  const [pcFolderTracks, setPcFolderTracks] = useState<Track[]>([]);
  const [downloadFolderPath, setDownloadFolderPath] = useState('');
  const [youtubeRack, setYoutubeRack] = useState<Track[]>(() =>
    loadYoutubeRack().map(hydrateSavedLyrics)
  );
  const [importedPlaylists, setImportedPlaylists] = useState<ImportedPlaylist[]>(() =>
    loadImportedPlaylists()
  );
  const [activeQueue, setActiveQueue] = useState<{ title: string; tracks: Track[] } | null>(null);
  const [externalTrack, setExternalTrack] = useState<Track | null>(null);

  const normalizeKey = (artist: string, title: string) =>
    `${artist}::${title}`.toLowerCase().replace(/[^a-z0-9]+/g, '');

  const savedTracks = useMemo(
    () => [...youtubeRack, ...localTracks],
    [youtubeRack, localTracks]
  );

  const downloadedKeys = useMemo(
    () => new Set(pcFolderTracks.map((tr) => normalizeKey(tr.artist, tr.title))),
    [pcFolderTracks]
  );

  const library = useMemo(() => {
    const seen = new Set(savedTracks.map((tr) => normalizeKey(tr.artist, tr.title)));
    const extraDownloads = pcFolderTracks.filter(
      (tr) => !seen.has(normalizeKey(tr.artist, tr.title))
    );
    return [...savedTracks, ...extraDownloads];
  }, [savedTracks, pcFolderTracks]);

  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [updateChecking, setUpdateChecking] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const [currentTrackId, setCurrentTrackId] = useState<string | null>(
    () => youtubeRack[0]?.id ?? localTracks[0]?.id ?? null
  );

  const currentTrack = useMemo(() => {
    if (!currentTrackId) return null;
    if (externalTrack && externalTrack.id === currentTrackId) return externalTrack;
    return library.find((t) => t.id === currentTrackId) ?? library[0] ?? null;
  }, [externalTrack, currentTrackId, library]);

  const currentTrackIdx = useMemo(() => {
    if (!currentTrack) return 0;
    return Math.max(0, library.findIndex((t) => t.id === currentTrack.id));
  }, [library, currentTrack]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [durationSec, setDurationSec] = useState(currentTrack?.durationSec ?? 0);
  const [volume, setVolume] = useState(() => loadVolume());
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('all');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<PanelTab>('rack');
  const [rackView, setRackView] = useState<RackViewMode>('spine');
  const [forceLandscapeMobile, setForceLandscapeMobile] = useState(false);

  const [effects, setEffects] = useState<AudioEffects>(() => loadEffects() ?? DEFAULT_EFFECTS);
  const [ambientMix, setAmbientMix] = useState<AmbientMixState>(() => loadAmbientMix());
  const [mixtapes, setMixtapes] = useState<MixtapeCollection[]>(() => loadMixtapes());
  const [customSkins, setCustomSkins] = useState<CustomCassetteSkin[]>(() => loadCustomSkins());
  const [favoriteArtists, setFavoriteArtists] = useState<string[]>(() => loadFavoriteArtists());
  const [likedTracks, setLikedTracks] = useState<Track[]>(() => loadLikedTracks());
  const [dislikedIds, setDislikedIds] = useState<string[]>(() => loadDislikedIds());
  const [blockedArtists, setBlockedArtists] = useState<string[]>(() => loadBlockedArtists());
  const [speedDial, setSpeedDial] = useState<SpeedDialItem[]>(() => loadSpeedDial());
  const [contentFilter, setContentFilter] = useState<ContentFilterSettings>(() => loadContentFilter());
  const [trackOverrides, setTrackOverrides] = useState<Record<string, { title: string; artist: string }>>(
    () => loadTrackOverrides()
  );
  const [actionSheetTrack, setActionSheetTrack] = useState<Track | null>(null);
  const [shareModalTrack, setShareModalTrack] = useState<Track | null>(null);
  const [lyricsOffsets, setLyricsOffsets] = useState<Record<string, number>>(() =>
    loadLyricsOffsets()
  );
  const [lyricsCandidatesMap, setLyricsCandidatesMap] = useState<
    Record<string, LyricsCandidate[]>
  >({});
  const [audioSourceSwaps, setAudioSourceSwaps] = useState<
    Record<string, { youtubeId: string; durationSec?: number }>
  >(() => loadAudioSourceSwaps());
  const [batchDownloading, setBatchDownloading] = useState(false);
  const [catalogDetail, setCatalogDetail] = useState<{
    loading: boolean;
    error: string | null;
    artist: ArtistDetail | null;
    album: AlbumDetail | null;
  }>({ loading: false, error: null, artist: null, album: null });
  const [listeningHistory, setListeningHistory] = useState<ListeningEvent[]>(() =>
    loadListeningHistory()
  );
  const [wrappedOpen, setWrappedOpen] = useState(false);

  const historyTracks = useMemo(() => {
    return [...listeningHistory]
      .sort((a, b) => b.lastPlayedAt - a.lastPlayedAt)
      .slice(0, 30)
      .map((ev) => {
        const existing = library.find((tr) => tr.id === ev.trackId);
        if (existing) return existing;
        const vid = ev.trackId.startsWith('yt-') ? ev.trackId.replace(/^yt-/, '') : undefined;
        return {
          id: ev.trackId,
          youtubeId: vid,
          title: ev.title,
          artist: ev.artist,
          album: ev.album || 'Riwayat',
          durationSec: 210,
          source: vid ? ('youtube' as const) : ('local' as const),
          coverUrl: ev.coverUrl,
          cassetteSkin: ev.skin || 'walkman-a60',
          palette: LOCAL_PALETTES[0],
          lyrics: [],
        } as Track;
      });
  }, [listeningHistory, library]);
  const wrappedSummary = useMemo(
    () => buildWrappedSummary(listeningHistory),
    [listeningHistory]
  );

  const detectedArtists = useMemo(() => {
    const names = [
      ...wrappedSummary.topArtists.map((a) => a.artist),
      ...library.map((t) => t.artist),
    ].filter((n) => Boolean(n && !/^mixtape|^artis|^koleksi/i.test(n)));
    return Array.from(new Set(names)).slice(0, 10);
  }, [wrappedSummary.topArtists, library]);

  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);

  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadStatusMsg, setDownloadStatusMsg] = useState<string | null>(null);
  const [playlistImporting, setPlaylistImporting] = useState(false);
  const [playlistStatusMsg, setPlaylistStatusMsg] = useState<string | null>(null);

  const [searchState, setSearchState] = useState<SearchResultState>({
    status: 'idle',
    query: '',
    items: [],
  });
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsStatusMessage, setLyricsStatusMessage] = useState<string | null>(null);

  const [roomState, setRoomState] = useState<SyncRoomState | null>(null);
  const [syncMode, setSyncMode] = useState<SyncTransportMode>('disconnected');

  const engineRef = useRef<AlunAudioEngine | null>(null);
  const syncRef = useRef<RoomSyncClient | null>(null);
  const applyingRemoteRef = useRef(false);
  const prewarmedNextIdsRef = useRef<Set<string>>(new Set());
  const playbackList = activeQueue ? activeQueue.tracks : library;
  const libraryRef = useRef(playbackList);
  const currentTrackRef = useRef(currentTrack);
  const shuffleRef = useRef(shuffle);
  const repeatRef = useRef(repeat);
  const isPlayingRef = useRef(isPlaying);
  const currentTimeRef = useRef(currentTimeSec);
  const searchAbortRef = useRef<AbortController | null>(null);
  const lyricsAbortRef = useRef<AbortController | null>(null);
  const autoFetchedIdsRef = useRef<Set<string>>(new Set());
  const loadSeqRef = useRef(0);

  libraryRef.current = playbackList;
  currentTrackRef.current = currentTrack;
  shuffleRef.current = shuffle;
  repeatRef.current = repeat;
  isPlayingRef.current = isPlaying;
  currentTimeRef.current = currentTimeSec;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveTheme(theme);
  }, [theme]);

  // Sync downloaded tracks from Music/ALUN folder on launch
  const syncPcLibrary = useCallback(async () => {
    try {
      const res = await fetchPcLocalLibrary();
      setDownloadFolderPath(res.folder);
      setPcFolderTracks(res.tracks.map(hydrateSavedLyrics));
    } catch {
      // Backend might be offline in pure static preview
    }
  }, []);

  useEffect(() => {
    void syncPcLibrary();
  }, [syncPcLibrary]);

  const handleCheckUpdates = useCallback(async () => {
    setUpdateChecking(true);
    setUpdateError(null);
    try {
      const info = await checkAppUpdates();
      setUpdateInfo(info);
    } catch (err) {
      setUpdateError(err instanceof Error ? err.message : t.settingsPanel.updateCheckError);
    } finally {
      setUpdateChecking(false);
    }
  }, [t.settingsPanel.updateCheckError]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void checkAppUpdates()
        .then((info) => setUpdateInfo(info))
        .catch(() => {});
    }, 2600);
    return () => window.clearTimeout(id);
  }, []);

  // Dec 26 automatic Rewind greeting (strictly only on Dec 26 when real listening data exists)
  useEffect(() => {
    if (isDecember26() && wrappedSummary.hasData) {
      const key = `alun.rewound.${new Date().getFullYear()}`;
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, '1');
        const id = window.setTimeout(() => setWrappedOpen(true), 1900);
        return () => window.clearTimeout(id);
      }
    }
    return undefined;
  }, [wrappedSummary.hasData]);

  // Record real playback listening delta every 5 seconds while playing
  useEffect(() => {
    if (!isPlaying || !currentTrack) return;
    const id = window.setInterval(() => {
      if (!currentTrackRef.current) return;
      setListeningHistory((prev) => {
        const updated = recordListeningDelta(prev, currentTrackRef.current!, 5, false);
        saveListeningHistory(updated);
        return updated;
      });
    }, 5000);
    return () => window.clearInterval(id);
  }, [isPlaying, currentTrack?.id]);

  // Sync presence with desktop Electron wrapper (Discord RPC, Tray, Taskbar & Floating Mini-Widget)
  const roundedPosSec = Math.floor(currentTimeSec);
  useEffect(() => {
    if (!window.alunDesktop?.updatePresence) return;
    window.alunDesktop.updatePresence({
      title: currentTrack?.title ?? '',
      artist: currentTrack?.artist ?? '',
      coverUrl: currentTrack?.coverUrl,
      isPlaying,
      currentTimeSec: roundedPosSec,
      durationSec: durationSec > 0 ? durationSec : currentTrack?.durationSec ?? 0,
      theme,
      locale,
    });
  }, [
    currentTrack?.id,
    currentTrack?.title,
    currentTrack?.artist,
    currentTrack?.coverUrl,
    currentTrack?.durationSec,
    isPlaying,
    roundedPosSec,
    durationSec,
    theme,
    locale,
  ]);

  // Pre-warm next track stream cache in the background for seamless gap-free skipping
  useEffect(() => {
    if (!isPlaying || !currentTrack || playbackList.length < 2) return;
    const idx = playbackList.findIndex((t) => t.id === currentTrack.id);
    const nextTrack = playbackList[(Math.max(0, idx) + 1) % playbackList.length];
    if (!nextTrack || nextTrack.source !== 'youtube') return;
    const nextVid = nextTrack.youtubeId ?? nextTrack.id.replace(/^yt-/, '');
    const id = window.setTimeout(() => prewarmTrackStream(nextVid), 2400);
    return () => window.clearTimeout(id);
  }, [isPlaying, currentTrack?.id, playbackList]);

  const publishRoomUpdate = useCallback(
    (track: Track | null, playing: boolean, positionSec: number, lastEvent: string) => {
      if (applyingRemoteRef.current || !syncRef.current || !track) return;
      syncRef.current.publish({
        trackId: track.id,
        trackTitle: track.title,
        trackArtist: track.artist,
        isPlaying: playing,
        positionSec,
        updatedAt: Date.now(),
        lastEvent,
      });
    },
    []
  );

  const loadAndPlayTrack = useCallback(
    async (track: Track | null, autoplay = true, emitSync = true, seekToSec = 0) => {
      const seq = ++loadSeqRef.current;
      setErrorBanner(null);
      setLyricsStatusMessage(null);
      setCurrentTrackId(track?.id ?? null);
      setDurationSec(track?.durationSec ?? 0);
      setCurrentTimeSec(seekToSec);
      setIsBuffering(Boolean(track && autoplay && track.source === 'youtube'));

      if (track) {
        setDoorEjecting(true);
        window.setTimeout(() => setDoorEjecting(false), 420);
      }

      if (!track) {
        setIsBuffering(false);
        await engineRef.current?.loadTrack(null, undefined, false);
        setIsPlaying(false);
        return;
      }

      const swap = track.source === 'youtube' ? audioSourceSwaps[track.id] : undefined;
      const effectiveTrack: Track =
        swap && swap.youtubeId
          ? {
              ...track,
              youtubeId: swap.youtubeId,
              durationSec: swap.durationSec || track.durationSec,
            }
          : track;

      if (effectiveTrack.source === 'youtube') {
        setExternalTrack(hydrateSavedLyrics(effectiveTrack));
      }

      const engine = engineRef.current;
      if (!engine) return;

      let resolvedUrl: string | undefined;
      if (effectiveTrack.source === 'local') {
        if (effectiveTrack.streamUrl) {
          resolvedUrl = effectiveTrack.streamUrl;
        } else if (effectiveTrack.localFileKey) {
          try {
            const blob = await getAudioBlob(effectiveTrack.localFileKey);
            if (seq !== loadSeqRef.current) return;
            if (!blob) {
              setErrorBanner('File audio lokal tidak ditemukan di penyimpanan browser.');
              setIsBuffering(false);
              setIsPlaying(false);
              return;
            }
            resolvedUrl = URL.createObjectURL(blob);
          } catch {
            if (seq !== loadSeqRef.current) return;
            setErrorBanner('Gagal membaca file audio lokal dari IndexedDB.');
            setIsBuffering(false);
            setIsPlaying(false);
            return;
          }
        }
      }

      if (seq !== loadSeqRef.current) return;
      await engine.loadTrack(effectiveTrack, resolvedUrl, autoplay);
      if (seq !== loadSeqRef.current) return;
      if (seekToSec > 0) {
        engine.seek(seekToSec);
      }
      setIsPlaying(autoplay);
      if (autoplay) {
        setListeningHistory((prev) => {
          const updated = recordListeningDelta(prev, effectiveTrack, 0, true);
          saveListeningHistory(updated);
          return updated;
        });
      }
      if (emitSync) {
        publishRoomUpdate(
          effectiveTrack,
          autoplay,
          seekToSec,
          autoplay ? 'Memutar kaset baru' : 'Mengganti kaset'
        );
      }
    },
    [audioSourceSwaps, publishRoomUpdate]
  );

  const handleTrackStep = useCallback(
    (direction: 1 | -1) => {
      const list = libraryRef.current;
      if (list.length === 0) return;
      const curIdx = currentTrackRef.current
        ? list.findIndex((t) => t.id === currentTrackRef.current?.id)
        : -1;
      let nextTrack: Track;
      if (shuffleRef.current && list.length > 1) {
        let pick = curIdx;
        while (pick === curIdx) {
          pick = Math.floor(Math.random() * list.length);
        }
        nextTrack = list[pick];
      } else {
        const base = curIdx === -1 ? 0 : curIdx;
        const nextIdx = (base + direction + list.length) % list.length;
        nextTrack = list[nextIdx];
      }
      void loadAndPlayTrack(nextTrack, true);
    },
    [loadAndPlayTrack]
  );

  useEffect(() => {
    const engine = new AlunAudioEngine({
      onTimeUpdate: (sec, dur) => {
        setCurrentTimeSec(sec);
        if (dur > 0 && Number.isFinite(dur)) setDurationSec(dur);
      },
      onPlayStateChange: (playing) => {
        setIsPlaying(playing);
        if (playing) setIsBuffering(false);
      },
      onBufferingChange: (buffering) => {
        setIsBuffering(buffering);
      },
      onEnded: () => {
        if (repeatRef.current === 'one') {
          engineRef.current?.seek(0);
          void engineRef.current?.play();
          setIsPlaying(true);
          return;
        }
        const list = libraryRef.current;
        const idx = currentTrackRef.current
          ? list.findIndex((t) => t.id === currentTrackRef.current?.id)
          : -1;
        const isLast = idx === list.length - 1;
        if (repeatRef.current === 'off' && isLast) {
          setIsPlaying(false);
          return;
        }
        handleTrackStep(1);
      },
      onError: (msg) => {
        setIsPlaying(false);
        setErrorBanner(msg);
      },
      onEmbedBlocked: (blockedTrack) => {
        // Strict Track Identity: NEVER auto-swap to an unrelated YouTube video.
        setIsPlaying(false);
        setIsBuffering(false);
        setErrorBanner(
          locale === 'id'
            ? `"${blockedTrack.title}" dibatasi YouTube Embed & stream langsung. Buka menu (⋮) → "Salah Lagu? Pilih Sumber Audio" atau Unduh MP3.`
            : `"${blockedTrack.title}" is restricted on embed & direct stream. Open menu (⋮) → "Wrong audio? Switch source" or Download MP3.`
        );
      },
    });

    engine.applyEffects(effects);
    engine.setAmbientMix(ambientMix);
    engine.setVolume(volume, muted);
    engineRef.current = engine;
    if (currentTrackRef.current) {
      void engine.loadTrack(currentTrackRef.current, undefined, false);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const sync = new RoomSyncClient({
      onModeChange: (mode) => setSyncMode(mode),
      onState: (next) => {
        setRoomState(next);
        const trackMatch = libraryRef.current.find((t) => t.id === next.trackId);
        if (!trackMatch) return;

        applyingRemoteRef.current = true;
        const trackChanged = currentTrackRef.current?.id !== trackMatch.id;
        const drifted = Math.abs(currentTimeRef.current - next.positionSec) > 2.2;

        if (trackChanged) {
          void loadAndPlayTrack(trackMatch, next.isPlaying, false, next.positionSec).finally(
            () => {
              applyingRemoteRef.current = false;
            }
          );
        } else {
          if (drifted) {
            engineRef.current?.seek(next.positionSec);
            setCurrentTimeSec(next.positionSec);
          }
          if (next.isPlaying && !isPlayingRef.current) {
            void engineRef.current?.play();
            setIsPlaying(true);
          } else if (!next.isPlaying && isPlayingRef.current) {
            engineRef.current?.pause();
            setIsPlaying(false);
          }
          applyingRemoteRef.current = false;
        }
      },
    });
    syncRef.current = sync;
    return () => {
      sync.leave();
      syncRef.current = null;
    };
  }, [loadAndPlayTrack]);

  useEffect(() => {
    engineRef.current?.setVolume(volume, muted);
    saveVolume(volume);
  }, [volume, muted]);

  useEffect(() => {
    engineRef.current?.applyEffects(effects);
    saveEffects(effects);
  }, [effects]);

  useEffect(() => {
    engineRef.current?.setAmbientMix(ambientMix);
    saveAmbientMix(ambientMix);
  }, [ambientMix]);

  useEffect(() => {
    saveLocalTracksMeta(localTracks);
  }, [localTracks]);

  useEffect(() => {
    saveYoutubeRack(youtubeRack);
  }, [youtubeRack]);

  useEffect(() => {
    saveImportedPlaylists(importedPlaylists);
  }, [importedPlaylists]);

  useEffect(() => {
    saveMixtapes(mixtapes);
  }, [mixtapes]);

  useEffect(() => {
    saveCustomSkins(customSkins);
  }, [customSkins]);

  useEffect(() => {
    saveFavoriteArtists(favoriteArtists);
  }, [favoriteArtists]);

  useEffect(() => {
    saveLikedTracks(likedTracks);
  }, [likedTracks]);

  useEffect(() => {
    saveDislikedIds(dislikedIds);
  }, [dislikedIds]);

  useEffect(() => {
    saveBlockedArtists(blockedArtists);
  }, [blockedArtists]);

  useEffect(() => {
    saveSpeedDial(speedDial);
  }, [speedDial]);

  useEffect(() => {
    saveContentFilter(contentFilter);
  }, [contentFilter]);

  useEffect(() => {
    saveTrackOverrides(trackOverrides);
  }, [trackOverrides]);

  useEffect(() => {
    if (sleepRemainingSec === null) return;
    const id = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          engineRef.current?.pause();
          setIsPlaying(false);
          setErrorBanner('Sleep timer selesai. Pemutaran dihentikan otomatis.');
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [sleepRemainingSec]);

  const handleExportJsonBackup = () => {
    const bundle = {
      format: 'alun-backup-v2',
      exportedAt: new Date().toISOString(),
      youtubeRack,
      localTracksMeta: localTracks,
      importedPlaylists,
      mixtapes,
      customSkins,
      favoriteArtists,
      listeningHistory,
      lyricsMap: loadAllLyricsMap(),
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alun-backup-${new Date().toISOString().slice(0, 10)}.alun.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJsonBackup = async (file: File) => {
    const text = await file.text();
    const parsed = JSON.parse(text) as {
      youtubeRack?: Track[];
      importedPlaylists?: ImportedPlaylist[];
      mixtapes?: MixtapeCollection[];
      customSkins?: CustomCassetteSkin[];
      favoriteArtists?: string[];
      listeningHistory?: ListeningEvent[];
      lyricsMap?: Record<string, string>;
    };
    if (Array.isArray(parsed.youtubeRack)) {
      setYoutubeRack((prev) => {
        const seen = new Set(prev.map((t) => t.id));
        return [...parsed.youtubeRack!.filter((t) => !seen.has(t.id)), ...prev];
      });
    }
    if (Array.isArray(parsed.importedPlaylists)) {
      setImportedPlaylists((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...parsed.importedPlaylists!.filter((p) => !seen.has(p.id)), ...prev];
      });
    }
    if (Array.isArray(parsed.mixtapes)) {
      setMixtapes((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        return [...parsed.mixtapes!.filter((m) => !seen.has(m.id)), ...prev];
      });
    }
    if (Array.isArray(parsed.customSkins)) {
      setCustomSkins((prev) => {
        const seen = new Set(prev.map((s) => s.id));
        return [...parsed.customSkins!.filter((s) => !seen.has(s.id)), ...prev];
      });
    }
    if (Array.isArray(parsed.favoriteArtists)) {
      setFavoriteArtists((prev) => Array.from(new Set([...prev, ...parsed.favoriteArtists!])));
    }
    if (Array.isArray(parsed.listeningHistory)) {
      setListeningHistory((prev) => {
        const merged = [...prev];
        for (const ev of parsed.listeningHistory!) {
          if (!merged.some((x) => x.trackId === ev.trackId)) {
            merged.push(ev);
          }
        }
        saveListeningHistory(merged);
        return merged;
      });
    }
    if (parsed.lyricsMap && typeof parsed.lyricsMap === 'object') {
      mergeLyricsMap(parsed.lyricsMap);
    }
  };

  const openDrawerTab = useCallback((tab: PanelTab) => {
    setActiveTab(tab);
    setDrawerOpen(true);
  }, []);

  const togglePlay = useCallback(async () => {
    if (!currentTrack) {
      openDrawerTab('search');
      return;
    }
    const engine = engineRef.current;
    if (!engine) return;
    if (isPlaying) {
      engine.pause();
      setIsPlaying(false);
      publishRoomUpdate(currentTrack, false, currentTimeSec, 'Pemutaran dijeda');
    } else {
      setErrorBanner(null);
      await engine.play();
      setIsPlaying(true);
      publishRoomUpdate(currentTrack, true, currentTimeSec, 'Pemutaran dilanjutkan');
    }
  }, [currentTimeSec, currentTrack, isPlaying, openDrawerTab, publishRoomUpdate]);

  // Listen for desktop Electron hardware media keys (Play/Pause, Next, Previous)
  useEffect(() => {
    if (!window.alunDesktop?.onMediaKey) return;
    return window.alunDesktop.onMediaKey((action) => {
      if (action === 'play-pause') void togglePlay();
      else if (action === 'next') handleTrackStep(1);
      else if (action === 'prev') handleTrackStep(-1);
    });
  }, [togglePlay, handleTrackStep]);

  const handleStop = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.pause();
    engine.seek(0);
    setIsPlaying(false);
    setCurrentTimeSec(0);
    publishRoomUpdate(currentTrack, false, 0, 'Pemutaran dihentikan');
  }, [currentTrack, publishRoomUpdate]);

  const handleSeek = useCallback(
    (sec: number) => {
      if (!currentTrack) return;
      engineRef.current?.seek(sec);
      setCurrentTimeSec(sec);
      publishRoomUpdate(currentTrack, isPlaying, sec, `Loncat ke ${formatTime(sec)}`);
    },
    [currentTrack, isPlaying, publishRoomUpdate]
  );

  const enterLandscapeFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setForceLandscapeMobile((prev) => !prev);
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (wrappedOpen) {
          setWrappedOpen(false);
          return;
        }
        if (inspectorOpen) {
          setInspectorOpen(false);
          return;
        }
        if (drawerOpen) {
          setDrawerOpen(false);
          return;
        }
      }
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openDrawerTab('search');
        window.setTimeout(() => document.getElementById('catalog-search')?.focus(), 40);
        return;
      }

      if (inField || inspectorOpen || wrappedOpen) return;

      if (e.code === 'Space') {
        e.preventDefault();
        void togglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSeek(Math.min(durationSec, currentTimeSec + 5));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSeek(Math.max(0, currentTimeSec - 5));
      } else if (e.key.toLowerCase() === 'j') {
        handleTrackStep(-1);
      } else if (e.key.toLowerCase() === 'k') {
        handleTrackStep(1);
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((prev) => !prev);
      } else if (e.key.toLowerCase() === 'l') {
        openDrawerTab('lyrics');
      } else if (e.key.toLowerCase() === 'e') {
        openDrawerTab('dsp');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentTimeSec,
    drawerOpen,
    durationSec,
    handleSeek,
    handleTrackStep,
    inspectorOpen,
    openDrawerTab,
    togglePlay,
    wrappedOpen,
  ]);

  const handleImportFiles = async (fileList: FileList) => {
    const accepted = Array.from(fileList).filter(
      (f) => f.type.startsWith('audio/') || /\.(mp3|flac|wav|m4a|ogg|opus|aac)$/i.test(f.name)
    );
    if (accepted.length === 0) {
      setErrorBanner('Format file tidak didukung. Pilih MP3, FLAC, WAV, M4A, OGG, atau OPUS.');
      return;
    }

    const imported: Track[] = [];
    for (let i = 0; i < accepted.length; i += 1) {
      const file = accepted[i];
      const key = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const duration = await readFileDuration(file);
      try {
        await saveAudioBlob(key, file);
      } catch {
        setErrorBanner('Penyimpanan IndexedDB penuh. Beberapa file tidak dapat disimpan permanen.');
      }

      const rawName = file.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ');
      const parts = rawName.split(' - ');
      const artist = parts.length > 1 ? parts[0].trim() : 'Mixtape Lokal';
      const title = parts.length > 1 ? parts.slice(1).join(' - ').trim() : rawName.trim();

      imported.push({
        id: key,
        title: title || 'Tanpa Judul',
        artist,
        album: 'Kaset Impor',
        durationSec: duration,
        source: 'local',
        cassetteSkin: LOCAL_SKINS[(localTracks.length + i) % LOCAL_SKINS.length],
        sideLabel: (localTracks.length + i) % 2 === 0 ? 'SIDE A' : 'SIDE B',
        localFileKey: key,
        mimeType: file.type || 'audio/mpeg',
        fileSizeBytes: file.size,
        palette: LOCAL_PALETTES[(localTracks.length + i) % LOCAL_PALETTES.length],
        lyrics: [],
        note: `Kaset lokal ${(file.size / (1024 * 1024)).toFixed(2)} MB disimpan di perangkat Anda.`,
      });
    }

    setLocalTracks((prev) => [...imported, ...prev]);
    setErrorBanner(null);
    if (imported[0]) {
      await loadAndPlayTrack(imported[0], true);
    }
  };

  const handleSaveYoutubeToRack = (track: Track) => {
    setYoutubeRack((prev) => (prev.some((t) => t.id === track.id) ? prev : [track, ...prev]));
  };

  const handleDownloadTrack = async (track: Track, format: 'mp3' | 'm4a') => {
    const videoId = track.youtubeId || track.id.replace(/^yt-/, '');
    if (!videoId) return;
    setDownloadingId(track.id);
    setDownloadStatusMsg(`Mengunduh "${track.title}" (${format.toUpperCase()}) ke folder Music/ALUN...`);
    try {
      const lrcRaw = track.lyrics.length > 0 ? serializeLrc(track.lyrics) : '';
      const res = await downloadTrackOffline({
        videoId,
        title: track.title,
        artist: track.artist,
        format,
        lrcText: lrcRaw,
      });
      setDownloadStatusMsg(`Tersimpan offline: ${res.fileName} (${(res.sizeBytes / (1024 * 1024)).toFixed(1)} MB)`);
      await syncPcLibrary();
    } catch (err) {
      setDownloadStatusMsg(
        `Gagal mengunduh "${track.title}": ${err instanceof Error ? err.message : 'Kesalahan server.'}`
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleImportPlaylist = async (payload: { url?: string; text?: string }) => {
    setPlaylistImporting(true);
    setPlaylistStatusMsg(t.common.loading);
    try {
      const res = await importPlaylistCatalog(payload);
      if (res.tracks.length === 0) {
        setPlaylistStatusMsg(t.searchPanel.emptyMsg);
        return;
      }

      const sourceKind: ImportedPlaylist['sourceKind'] = res.sourceKind || 'text-list';

      const newPlaylist: ImportedPlaylist = {
        id: `pl-${Date.now()}`,
        title: res.playlistTitle,
        sourceKind,
        sourceUrl: res.sourceUrl,
        tracks: res.tracks,
        createdAt: Date.now(),
      };

      setImportedPlaylists((prev) => {
        const filtered = newPlaylist.sourceUrl
          ? prev.filter((p) => p.sourceUrl !== newPlaylist.sourceUrl)
          : prev;
        return [newPlaylist, ...filtered];
      });

      setPlaylistStatusMsg(
        locale === 'id'
          ? `Berhasil mengimpor "${res.playlistTitle}" (${res.tracks.length} lagu). Tekan ▶ Putar Semua untuk memutarnya.`
          : `Imported "${res.playlistTitle}" (${res.tracks.length} tracks). Press ▶ Play All to start listening.`
      );
    } catch (err) {
      setPlaylistStatusMsg(err instanceof Error ? err.message : 'Playlist import failed.');
    } finally {
      setPlaylistImporting(false);
    }
  };

  const handleImportPlaylistFile = async (file: File) => {
    setPlaylistImporting(true);
    setPlaylistStatusMsg(t.common.loading);
    try {
      const imported = await importPlaylistFile(file);
      if (imported.length === 0) {
        setPlaylistStatusMsg(t.searchPanel.emptyMsg);
        return;
      }

      const now = Date.now();
      const created: ImportedPlaylist[] = imported.map((res, idx) => ({
        id: `pl-${now}-${idx}`,
        title: res.playlistTitle,
        sourceKind: res.sourceKind || 'text-list',
        sourceUrl: res.sourceUrl,
        tracks: res.tracks,
        createdAt: now - idx,
      }));

      setImportedPlaylists((prev) => {
        const titleSet = new Set(created.map((c) => c.title.toLowerCase()));
        const kept = prev.filter((p) => !titleSet.has(p.title.toLowerCase()));
        return [...created, ...kept];
      });

      const totalSongs = created.reduce((acc, p) => acc + p.tracks.length, 0);
      setPlaylistStatusMsg(
        locale === 'id'
          ? `Berhasil mengimpor ${created.length} playlist (${totalSongs} lagu) dari "${file.name}".`
          : `Imported ${created.length} playlist(s) (${totalSongs} tracks) from "${file.name}".`
      );
    } catch (err) {
      setPlaylistStatusMsg(err instanceof Error ? err.message : 'Playlist file import failed.');
    } finally {
      setPlaylistImporting(false);
    }
  };

  const handlePlayQueueAll = (title: string, tracks: Track[], startIndex = 0) => {
    if (tracks.length === 0) return;
    setActiveQueue({ title, tracks });
    const startTrack = tracks[Math.max(0, Math.min(startIndex, tracks.length - 1))];
    void loadAndPlayTrack(startTrack, true);
  };

  const handleSavePlaylistAsMixtape = (playlist: ImportedPlaylist) => {
    setYoutubeRack((prev) => {
      const seen = new Set(prev.map((tr) => tr.id));
      const adds = playlist.tracks.filter((tr) => !seen.has(tr.id));
      return [...adds, ...prev];
    });
    const created: MixtapeCollection = {
      id: `mix-${Date.now()}`,
      title: playlist.title,
      tapeLength: 60,
      skinId: 'midnight-navy',
      sideA: playlist.tracks.slice(0, Math.ceil(playlist.tracks.length / 2)).map((tr) => tr.id),
      sideB: playlist.tracks.slice(Math.ceil(playlist.tracks.length / 2)).map((tr) => tr.id),
      createdAt: Date.now(),
    };
    setMixtapes((prev) => [created, ...prev]);
    openDrawerTab('mixtape');
  };

  const handleDeleteDownloadedTrack = async (track: Track) => {
    if (!track.downloadedFileName) return;
    try {
      await deletePcLocalFile(track.downloadedFileName);
      setDownloadStatusMsg(
        locale === 'id'
          ? `File "${track.downloadedFileName}" dihapus dari Music/ALUN.`
          : `Deleted "${track.downloadedFileName}" from Music/ALUN.`
      );
      await syncPcLibrary();
      if (currentTrackId === track.id) {
        await loadAndPlayTrack(savedTracks[0] ?? null, false);
      }
    } catch (err) {
      setDownloadStatusMsg(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const patchTrackEverywhere = (trackId: string, updater: (t: Track) => Track) => {
    setYoutubeRack((prev) => prev.map((t) => (t.id === trackId ? updater(t) : t)));
    setPcFolderTracks((prev) => prev.map((t) => (t.id === trackId ? updater(t) : t)));
    setLocalTracks((prev) => prev.map((t) => (t.id === trackId ? updater(t) : t)));
    if (externalTrack && externalTrack.id === trackId) {
      setExternalTrack((prev) => (prev ? updater(prev) : prev));
    }
  };

  const handleChangeTrackSkin = (trackId: string, skin: CassetteSkinId) => {
    patchTrackEverywhere(trackId, (t) => ({
      ...t,
      cassetteSkin: skin,
      customSkinId: undefined,
      customSkinImage: undefined,
    }));
  };

  const handleApplyCustomSkinToTrack = (trackId: string, skin: CustomCassetteSkin) => {
    patchTrackEverywhere(trackId, (t) => ({
      ...t,
      customSkinId: skin.id,
      customSkinImage: skin.imageDataUrl,
    }));
  };

  const handleUploadCustomSkinFile = async (file: File) => {
    const dataUrl = await readFileAsDataUrl(file);
    const created: CustomCassetteSkin = {
      id: `cskin-${Date.now()}`,
      name: file.name.replace(/\.[^/.]+$/, ''),
      imageDataUrl: dataUrl,
      createdAt: Date.now(),
    };
    setCustomSkins((prev) => [created, ...prev]);
    if (currentTrack) {
      handleApplyCustomSkinToTrack(currentTrack.id, created);
    }
  };

  const handleDeleteTrack = async (trackId: string) => {
    const localTarget = localTracks.find((t) => t.id === trackId);
    if (localTarget?.localFileKey) {
      await deleteAudioBlob(localTarget.localFileKey).catch(() => undefined);
    }
    const nextLocal = localTracks.filter((t) => t.id !== trackId);
    const nextYt = youtubeRack.filter((t) => t.id !== trackId);
    setLocalTracks(nextLocal);
    setYoutubeRack(nextYt);

    if (currentTrackId === trackId) {
      const fallback = nextYt[0] ?? pcFolderTracks[0] ?? nextLocal[0] ?? null;
      await loadAndPlayTrack(fallback, false);
    }
  };

  const handleSearchYoutube = async (query: string) => {
    const clean = query.trim();
    if (!clean) return;
    searchAbortRef.current?.abort();
    const ctrl = new AbortController();
    searchAbortRef.current = ctrl;

    setSearchState({ status: 'loading', query: clean, items: [] });
    try {
      const rawItems = await searchCatalogTracks(clean, ctrl.signal);
      const blockedSet = new Set(blockedArtists.map((b) => b.toLowerCase()));
      const dislikedSet = new Set(dislikedIds);
      const items = rawItems
        .filter((tr) => {
          if (dislikedSet.has(tr.id)) return false;
          if (blockedSet.has(tr.artist.toLowerCase())) return false;
          if (contentFilter.hideVariants && tr.isOfficial === false) return false;
          return true;
        })
        .map((tr) => {
          const ov = trackOverrides[tr.id];
          return ov ? { ...tr, title: ov.title, artist: ov.artist } : tr;
        });
      setSearchState({
        status: items.length > 0 ? 'success' : 'empty',
        query: clean,
        items,
      });
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setSearchState({
        status: 'error',
        query: clean,
        items: [],
        errorMessage: err instanceof Error ? err.message : 'Koneksi gagal.',
      });
    }
  };

  // --- Metrolist Actions, Queue, Speed Dial, Radio & Batch Handlers ---
  const handleToggleLike = (track: Track) => {
    setLikedTracks((prev) =>
      prev.some((t) => t.id === track.id)
        ? prev.filter((t) => t.id !== track.id)
        : [track, ...prev]
    );
  };

  const handleToggleDislike = (track: Track) => {
    setDislikedIds((prev) =>
      prev.includes(track.id) ? prev.filter((id) => id !== track.id) : [...prev, track.id]
    );
    setLikedTracks((prev) => prev.filter((t) => t.id !== track.id));
  };

  const handleToggleBlockArtist = (artistName: string) => {
    const clean = artistName.trim();
    if (!clean) return;
    setBlockedArtists((prev) =>
      prev.some((a) => a.toLowerCase() === clean.toLowerCase())
        ? prev.filter((a) => a.toLowerCase() !== clean.toLowerCase())
        : [...prev, clean]
    );
  };

  const handleTogglePinSpeedDial = (track: Track) => {
    const pinId = `pin-tr-${track.id}`;
    setSpeedDial((prev) => {
      if (prev.some((p) => p.id === pinId)) {
        return prev.filter((p) => p.id !== pinId);
      }
      const next: SpeedDialItem = {
        id: pinId,
        kind: 'track',
        title: track.title,
        subtitle: track.artist,
        coverUrl: track.coverUrl,
        track,
        pinnedAt: Date.now(),
      };
      return [next, ...prev].slice(0, 12);
    });
  };

  const handleToggleLibraryRack = (track: Track) => {
    const inSaved = savedTracks.some((t) => t.id === track.id);
    if (inSaved) {
      void handleDeleteTrack(track.id);
    } else {
      handleSaveYoutubeToRack(track);
    }
  };

  const handleAddTracksToPlaylist = (
    tracks: Track[],
    playlistId: string | null,
    newTitle?: string
  ) => {
    if (tracks.length === 0) return;
    if (playlistId) {
      setImportedPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const seen = new Set(pl.tracks.map((t) => t.id));
          const adds = tracks.filter((t) => !seen.has(t.id));
          return { ...pl, tracks: [...pl.tracks, ...adds] };
        })
      );
      const msg =
        locale === 'id'
          ? `Menambahkan ${tracks.length} lagu ke playlist.`
          : `Added ${tracks.length} track(s) to playlist.`;
      setPlaylistStatusMsg(msg);
      setDownloadStatusMsg(msg);
      return;
    }
    const created: ImportedPlaylist = {
      id: `pl-${Date.now()}`,
      title: newTitle || (locale === 'id' ? 'Playlist Baru' : 'New Playlist'),
      sourceKind: 'text-list',
      tracks: [...tracks],
      createdAt: Date.now(),
    };
    setImportedPlaylists((prev) => [created, ...prev]);
    const msg =
      locale === 'id'
        ? `Playlist "${created.title}" dibuat (${tracks.length} lagu).`
        : `Created playlist "${created.title}" (${tracks.length} tracks).`;
    setPlaylistStatusMsg(msg);
    setDownloadStatusMsg(msg);
  };

  const handleAddSelectedToRack = (tracks: Track[]) => {
    setYoutubeRack((prev) => {
      const seen = new Set(prev.map((t) => t.id));
      const adds = tracks.filter((t) => t.source === 'youtube' && !seen.has(t.id));
      return [...adds, ...prev];
    });
    setDownloadStatusMsg(
      locale === 'id'
        ? `Menyimpan ${tracks.length} lagu ke Rak Kaset.`
        : `Saved ${tracks.length} track(s) to Cassette Rack.`
    );
  };

  const handlePlayNext = (track: Track) => {
    setActiveQueue((prev) => {
      const baseList = prev ? [...prev.tracks] : [...library];
      const filtered = baseList.filter((t) => t.id !== track.id);
      const curIdx = currentTrack ? filtered.findIndex((t) => t.id === currentTrack.id) : -1;
      const insertAt = curIdx >= 0 ? curIdx + 1 : 0;
      filtered.splice(insertAt, 0, track);
      return {
        title: prev?.title || (locale === 'id' ? 'Antrean Putar' : 'Up Next Queue'),
        tracks: filtered,
      };
    });
    if (!currentTrack) {
      void loadAndPlayTrack(track, true);
    }
  };

  const handleAddToQueue = (tracks: Track[]) => {
    if (tracks.length === 0) return;
    setActiveQueue((prev) => {
      const baseList = prev ? [...prev.tracks] : [...library];
      const seen = new Set(baseList.map((t) => t.id));
      const adds = tracks.filter((t) => !seen.has(t.id));
      return {
        title: prev?.title || (locale === 'id' ? 'Antrean Putar' : 'Up Next Queue'),
        tracks: [...baseList, ...adds],
      };
    });
  };

  const handleMoveQueueItem = (fromIdx: number, toIdx: number) => {
    const base = activeQueue ? [...activeQueue.tracks] : [...library];
    if (fromIdx < 0 || toIdx < 0 || fromIdx >= base.length || toIdx >= base.length) return;
    const [moved] = base.splice(fromIdx, 1);
    base.splice(toIdx, 0, moved);
    setActiveQueue({
      title: activeQueue?.title || (locale === 'id' ? 'Antrean Putar' : 'Up Next Queue'),
      tracks: base,
    });
  };

  const handleRemoveQueueItem = (idx: number) => {
    const base = activeQueue ? [...activeQueue.tracks] : [...library];
    if (idx < 0 || idx >= base.length) return;
    base.splice(idx, 1);
    setActiveQueue({
      title: activeQueue?.title || (locale === 'id' ? 'Antrean Putar' : 'Up Next Queue'),
      tracks: base,
    });
  };

  const handleStartRadio = async (seedTrack: Track) => {
    const vid = seedTrack.youtubeId || seedTrack.id.replace(/^yt-/, '');
    setDownloadStatusMsg(
      locale === 'id'
        ? `Meracik Radio dari "${seedTrack.title}"...`
        : `Building Radio from "${seedTrack.title}"...`
    );
    try {
      const radioTracks = await fetchTrackRadio(vid, `${seedTrack.artist} ${seedTrack.title}`);
      const blockedSet = new Set(blockedArtists.map((b) => b.toLowerCase()));
      const dislikedSet = new Set(dislikedIds);
      const filtered = radioTracks.filter(
        (tr) => !dislikedSet.has(tr.id) && !blockedSet.has(tr.artist.toLowerCase())
      );
      const finalQueue = [seedTrack, ...filtered.filter((t) => t.id !== seedTrack.id)];
      handlePlayQueueAll(`Radio · ${seedTrack.title}`, finalQueue, 0);
      setDownloadStatusMsg(null);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Gagal memulai radio.');
    }
  };

  const handleBatchDownload = async (tracks: Track[], format: 'mp3' | 'm4a') => {
    const targets = tracks.filter((tr) => tr.source === 'youtube' || Boolean(tr.youtubeId));
    if (targets.length === 0) return;
    setBatchDownloading(true);
    let doneCount = 0;
    try {
      for (let i = 0; i < targets.length; i += 1) {
        const tr = targets[i];
        const videoId = tr.youtubeId || tr.id.replace(/^yt-/, '');
        if (!videoId) continue;
        setDownloadingId(tr.id);
        setDownloadStatusMsg(
          locale === 'id'
            ? `Mengunduh (${i + 1}/${targets.length}): ${tr.title}...`
            : `Downloading (${i + 1}/${targets.length}): ${tr.title}...`
        );
        try {
          const lrcRaw = tr.lyrics.length > 0 ? serializeLrc(tr.lyrics) : '';
          await downloadTrackOffline({
            videoId,
            title: tr.title,
            artist: tr.artist,
            format,
            lrcText: lrcRaw,
          });
          doneCount += 1;
        } catch {
          // Continue remaining tracks cleanly
        }
      }
      await syncPcLibrary();
      setDownloadStatusMsg(
        locale === 'id'
          ? `Selesai mengunduh ${doneCount}/${targets.length} lagu ke Music/ALUN.`
          : `Finished downloading ${doneCount}/${targets.length} track(s) to Music/ALUN.`
      );
    } finally {
      setDownloadingId(null);
      setBatchDownloading(false);
    }
  };

  const handleEditTrackMetadata = (trackId: string, nextTitle: string, nextArtist: string) => {
    setTrackOverrides((prev) => ({ ...prev, [trackId]: { title: nextTitle, artist: nextArtist } }));
    patchTrackEverywhere(trackId, (t) => ({ ...t, title: nextTitle, artist: nextArtist }));
    setLikedTracks((prev) =>
      prev.map((t) => (t.id === trackId ? { ...t, title: nextTitle, artist: nextArtist } : t))
    );
    setImportedPlaylists((prev) =>
      prev.map((pl) => ({
        ...pl,
        tracks: pl.tracks.map((t) =>
          t.id === trackId ? { ...t, title: nextTitle, artist: nextArtist } : t
        ),
      }))
    );
  };

  const handleOpenArtist = async (name: string, id?: string) => {
    setCatalogDetail({ loading: true, error: null, artist: null, album: null });
    try {
      const artist = await fetchArtistDetail({ id, name });
      setCatalogDetail({ loading: false, error: null, artist, album: null });
    } catch (err) {
      setCatalogDetail({
        loading: false,
        error: err instanceof Error ? err.message : 'Gagal memuat artis.',
        artist: null,
        album: null,
      });
    }
  };

  const handleOpenAlbum = async (opts: { id?: string; name?: string; artist?: string }) => {
    setCatalogDetail({ loading: true, error: null, artist: null, album: null });
    try {
      const album = await fetchAlbumDetail(opts);
      setCatalogDetail({ loading: false, error: null, artist: null, album });
    } catch (err) {
      setCatalogDetail({
        loading: false,
        error: err instanceof Error ? err.message : 'Gagal memuat album.',
        artist: null,
        album: null,
      });
    }
  };

  const updateTrackLyrics = (
    trackId: string,
    rawInput: string,
    opts?: { lines?: LyricLine[]; provider?: string; syncType?: 'word' | 'line' | 'plain' }
  ) => {
    const parsed = parseLrc(rawInput);
    const nextLyrics =
      opts?.lines && opts.lines.length > 0
        ? opts.lines
        : parsed.length > 0
          ? parsed
          : plainTextToLyrics(rawInput);
    saveTrackLyrics(trackId, parsed.length > 0 ? rawInput : serializeLrc(nextLyrics));
    patchTrackEverywhere(trackId, (t) => ({
      ...t,
      lyrics: nextLyrics,
      lyricsProvider: opts?.provider ?? t.lyricsProvider,
      lyricsSyncType: opts?.syncType ?? t.lyricsSyncType,
    }));
    setLyricsStatusMessage(`Tersimpan ${nextLyrics.length} baris lirik.`);
  };

  const applyLyricsCandidate = (trackId: string, cand: LyricsCandidate) => {
    updateTrackLyrics(trackId, cand.raw || serializeLrc(cand.lines), {
      lines: cand.lines,
      provider: cand.provider,
      syncType: cand.syncType,
    });
    const modeTag =
      cand.syncType === 'word'
        ? locale === 'id'
          ? 'karaoke kata-per-kata'
          : 'word-by-word sync'
        : cand.syncType === 'line'
          ? locale === 'id'
            ? 'sinkron baris'
            : 'line synced'
          : locale === 'id'
            ? 'teks biasa'
            : 'plain text';
    setLyricsStatusMessage(
      `${cand.providerLabel} · ${modeTag} (${cand.lines.length} baris).`
    );
  };

  const handleChangeLyricsOffset = (trackId: string, nextOffsetMs: number) => {
    const clamped = Math.max(-10000, Math.min(10000, nextOffsetMs));
    setLyricsOffsets((prev) => ({ ...prev, [trackId]: clamped }));
    saveLyricsOffset(trackId, clamped);
  };

  const handleSwitchAudioSource = (origTrack: Track, newSourceTrack: Track) => {
    if (!newSourceTrack.youtubeId) return;
    saveAudioSourceSwap(origTrack.id, newSourceTrack.youtubeId, newSourceTrack.durationSec);
    setAudioSourceSwaps((prev) => ({
      ...prev,
      [origTrack.id]: {
        youtubeId: newSourceTrack.youtubeId!,
        durationSec: newSourceTrack.durationSec,
      },
    }));
    const updatedTrack: Track = {
      ...origTrack,
      youtubeId: newSourceTrack.youtubeId,
      durationSec: newSourceTrack.durationSec || origTrack.durationSec,
    };
    patchTrackEverywhere(origTrack.id, (tr) => ({
      ...tr,
      youtubeId: newSourceTrack.youtubeId,
      durationSec: newSourceTrack.durationSec || tr.durationSec,
    }));
    void loadAndPlayTrack(updatedTrack, true);
  };

  // Auto-fetch synchronized lyrics immediately whenever a track without lyrics (or missing word-sync candidates) is selected
  useEffect(() => {
    const track = currentTrack;
    if (!track || (track.lyrics.length > 0 && track.lyricsProvider)) return;
    if (autoFetchedIdsRef.current.has(track.id)) return;
    autoFetchedIdsRef.current.add(track.id);

    lyricsAbortRef.current?.abort();
    const ctrl = new AbortController();
    lyricsAbortRef.current = ctrl;

    setLyricsLoading(true);
    setLyricsStatusMessage(
      locale === 'id'
        ? `Menarik lirik multi-sumber "${track.title}"...`
        : `Fetching multi-provider lyrics for "${track.title}"...`
    );

    void fetchMultiProviderLyrics({
      artist: track.artist,
      title: track.title,
      album: track.album,
      durationSec: track.durationSec,
      signal: ctrl.signal,
    })
      .then(({ best, candidates }) => {
        if (ctrl.signal.aborted) return;
        setLyricsCandidatesMap((prev) => ({ ...prev, [track.id]: candidates }));
        if (!best) {
          if (track.lyrics.length === 0) {
            setLyricsStatusMessage(
              `Lirik "${track.title}" belum tersedia. Anda bisa impor .lrc manual.`
            );
          }
          return;
        }
        // Only overwrite user-loaded lyrics if track had none or new candidate has better sync (e.g., word sync)
        if (track.lyrics.length === 0 || best.syncType === 'word') {
          applyLyricsCandidate(track.id, best);
        }
      })
      .catch((err) => {
        if ((err as Error).name === 'AbortError') return;
        setLyricsStatusMessage('Lirik otomatis belum dapat dijangkau saat ini.');
      })
      .finally(() => {
        if (!ctrl.signal.aborted) {
          setLyricsLoading(false);
        }
      });

    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrack?.id]);

  // Metrolist-inspired 15s remaining next-track stream + lyrics prewarm
  useEffect(() => {
    if (!isPlaying || !currentTrack || durationSec <= 20) return;
    if (durationSec - currentTimeSec > 15) return;
    const list = playbackList;
    if (list.length < 2) return;
    const idx = list.findIndex((t) => t.id === currentTrack.id);
    if (idx < 0) return;
    const nextTrack = list[(idx + 1) % list.length];
    if (!nextTrack || nextTrack.id === currentTrack.id) return;
    if (prewarmedNextIdsRef.current.has(nextTrack.id)) return;
    prewarmedNextIdsRef.current.add(nextTrack.id);

    if (nextTrack.youtubeId) {
      const swap = audioSourceSwaps[nextTrack.id];
      prewarmTrackStream(swap?.youtubeId || nextTrack.youtubeId);
    }
    if (nextTrack.lyrics.length === 0) {
      void fetchMultiProviderLyrics({
        artist: nextTrack.artist,
        title: nextTrack.title,
        album: nextTrack.album,
        durationSec: nextTrack.durationSec,
      })
        .then(({ best, candidates }) => {
          if (candidates.length > 0) {
            setLyricsCandidatesMap((prev) => ({ ...prev, [nextTrack.id]: candidates }));
          }
          if (best) {
            saveTrackLyrics(nextTrack.id, best.raw || serializeLrc(best.lines));
            patchTrackEverywhere(nextTrack.id, (t) => ({
              ...t,
              lyrics: best.lines,
              lyricsProvider: best.provider,
              lyricsSyncType: best.syncType,
            }));
          }
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, currentTrack?.id, Math.floor(currentTimeSec), durationSec]);

  const handleFetchLyrics = async () => {
    if (!currentTrack) return;
    setLyricsLoading(true);
    setLyricsStatusMessage(null);
    try {
      const { best, candidates } = await fetchMultiProviderLyrics({
        artist: currentTrack.artist,
        title: currentTrack.title,
        album: currentTrack.album,
        durationSec: currentTrack.durationSec,
      });
      setLyricsCandidatesMap((prev) => ({ ...prev, [currentTrack.id]: candidates }));
      if (!best) {
        setLyricsStatusMessage(
          'Lirik tidak ditemukan di YouLy+, LRCLIB, maupun NetEase. Anda bisa impor file .lrc.'
        );
        return;
      }
      applyLyricsCandidate(currentTrack.id, best);
    } catch {
      setLyricsStatusMessage('Tidak dapat menjangkau server lirik saat ini.');
    } finally {
      setLyricsLoading(false);
    }
  };

  const handleStampLyricLine = (index: number) => {
    if (!currentTrack) return;
    const stamped = currentTrack.lyrics.map((line, i) =>
      i === index ? { ...line, timeMs: Math.round(currentTimeSec * 1000) } : line
    );
    const sorted = [...stamped].sort((a, b) => a.timeMs - b.timeMs);
    updateTrackLyrics(currentTrack.id, serializeLrc(sorted));
  };

  const currentLyricsOffsetMs = currentTrack ? lyricsOffsets[currentTrack.id] ?? 0 : 0;
  const activeLyricIdx = findActiveLyricIndex(
    currentTrack?.lyrics ?? [],
    currentTimeSec + currentLyricsOffsetMs / 1000
  );
  const currentLyric =
    activeLyricIdx >= 0
      ? currentTrack?.lyrics[activeLyricIdx]?.text
      : currentTrack?.lyrics[0]?.text;
  const progressRatio = durationSec > 0 ? currentTimeSec / durationSec : 0.2;

  return (
    <div
      className={`app-shell ${isDragging ? 'drag-active' : ''} ${
        forceLandscapeMobile ? 'force-landscape' : ''
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          void handleImportFiles(e.dataTransfer.files);
        }
      }}
    >
      {showBoot && <BootSequence onDone={() => setShowBoot(false)} />}

      <header className="topbar">
        <div className="brand">
          <AlunMark size={28} />
          <div className="brand-copy">
            <h1 className="brand-title">ALUN</h1>
            <span className="status-inline mono">
              <span className={`status-dot ${isPlaying ? 'accent' : ''}`} aria-hidden="true" />
              <span>
                {currentTrack
                  ? currentTrack.source === 'youtube'
                    ? t.topbar.online
                    : t.topbar.offlinePc
                  : t.topbar.readyLoad}
              </span>
            </span>
          </div>
        </div>

        <div className="topbar-actions">
          {updateInfo?.hasUpdate && (
            <button
              type="button"
              className="btn btn-accent"
              onClick={() => openDrawerTab('settings')}
              title={`v${updateInfo.latestVersion}`}
            >
              <span>
                {t.topbar.updateAvailableChip} v{updateInfo.latestVersion}
              </span>
            </button>
          )}

          <button
            type="button"
            className={`btn ${wrappedSummary.isDecember26 ? 'btn-accent' : ''}`}
            onClick={() => setWrappedOpen(true)}
            title={t.topbar.rewindTitle}
          >
            <span>{t.topbar.rewind}</span>
          </button>

          {roomState && (
            <button
              type="button"
              className="status-chip mono"
              onClick={() => openDrawerTab('settings')}
              aria-label={`Room ${roomState.code} (${roomState.listeners})`}
            >
              <span className="status-dot accent" aria-hidden="true" />
              <span>{roomState.code}</span>
            </button>
          )}

          <button
            type="button"
            className="btn btn-accent"
            onClick={() => {
              openDrawerTab('search');
              window.setTimeout(() => document.getElementById('catalog-search')?.focus(), 40);
            }}
          >
            <SearchIcon size={15} />
            <span>{t.topbar.searchBtn}</span>
          </button>

          <button
            type="button"
            className="btn"
            aria-label={t.topbar.settingsAria}
            onClick={() => openDrawerTab('settings')}
          >
            <span>{t.topbar.settingsBtn}</span>
          </button>

          <button
            type="button"
            className="btn"
            aria-label={t.topbar.fullscreenBtn}
            onClick={() => void enterLandscapeFullscreen()}
          >
            <span>{t.topbar.fullscreenBtn}</span>
          </button>

          <div className="lang-switch" role="group" aria-label={t.topbar.languageToggleAria}>
            <button
              type="button"
              className={`lang-btn ${locale === 'id' ? 'is-active' : ''}`}
              aria-pressed={locale === 'id'}
              onClick={() => setLocale('id')}
              title="Bahasa Indonesia"
            >
              ID
            </button>
            <button
              type="button"
              className={`lang-btn ${locale === 'en' ? 'is-active' : ''}`}
              aria-pressed={locale === 'en'}
              onClick={() => setLocale('en')}
              title="English"
            >
              EN
            </button>
          </div>

          <button
            type="button"
            className="btn"
            aria-label={
              theme === 'dark' ? t.topbar.switchToLight : t.topbar.switchToDark
            }
            onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          >
            {theme === 'dark' ? <ThemeSunIcon size={15} /> : <ThemeMoonIcon size={15} />}
            <span>{theme === 'dark' ? t.topbar.themeSilver : t.topbar.themeDark}</span>
          </button>
        </div>
      </header>

      {/* LANDSCAPE WALKMAN PLAYER STAGE */}
      <main className="landscape-stage" aria-label="ALUN Walkman 3D Deck">
        {errorBanner && (
          <div className="notice-bar error" role="alert">
            <span>{errorBanner}</span>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ minHeight: 30, padding: '0 8px' }}
              onClick={() => setErrorBanner(null)}
            >
              {t.common.close}
            </button>
          </div>
        )}

        <div className="walkman-landscape-unit">
          {/* LEFT SIDE: Clean Editorial Info & Controls */}
          <section className="walkman-left-col" aria-label={t.stage.playBtn}>
            <div className="walkman-track-head">
              {currentTrack?.coverUrl && (
                <img
                  src={currentTrack.coverUrl}
                  alt={currentTrack.title}
                  className="mini-sleeve"
                  width={52}
                  height={52}
                />
              )}
              <div style={{ minWidth: 0, flex: 1 }}>
                <span className="mono source-pill">
                  {currentTrack
                    ? `${currentTrack.sideLabel ?? 'SIDE A'} · ${
                        isBuffering
                          ? t.stage.buffering
                          : isPlaying
                            ? t.stage.playing
                            : t.stage.paused
                      }`
                    : t.stage.emptyRackBadge}
                </span>
                <h2 className="landscape-title">
                  {currentTrack ? currentTrack.title : t.stage.emptyTitle}
                </h2>
                <p className="landscape-artist">
                  {currentTrack ? currentTrack.artist : t.stage.emptyArtist}
                </p>
              </div>
              {currentTrack && (
                <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexShrink: 0 }}>
                  <button
                    type="button"
                    className={`btn btn-ghost btn-icon ${
                      likedTracks.some((lk) => lk.id === currentTrack.id) ? 'is-liked' : ''
                    }`}
                    aria-label={locale === 'id' ? 'Sukai lagu' : 'Like song'}
                    onClick={() => handleToggleLike(currentTrack)}
                  >
                    <HeartIcon
                      size={16}
                      filled={likedTracks.some((lk) => lk.id === currentTrack.id)}
                    />
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    aria-label={locale === 'id' ? 'Opsi lagu' : 'Track actions'}
                    onClick={() => setActionSheetTrack(currentTrack)}
                  >
                    <MoreVerticalIcon size={16} />
                  </button>
                </div>
              )}
            </div>

            <div className="landscape-progress">
              <label htmlFor="seek-bar" className="sr-only">
                {t.stage.seekAria}
              </label>
              <input
                id="seek-bar"
                type="range"
                min={0}
                max={Math.max(1, durationSec)}
                step={0.1}
                disabled={!currentTrack}
                value={Math.min(currentTimeSec, durationSec)}
                className="range-input"
                onChange={(e) => handleSeek(Number(e.target.value))}
              />
              <div className="lcd-time mono">
                <span>{formatTime(currentTimeSec)}</span>
                <span>{formatTime(durationSec)}</span>
              </div>
            </div>

            <div className="transport-row">
              <div className="landscape-buttons" role="group" aria-label="Walkman Transport">
                <button
                  type="button"
                  className="round-btn"
                  aria-label={t.stage.prevBtn}
                  disabled={library.length === 0}
                  onClick={() => handleTrackStep(-1)}
                >
                  <PrevIcon size={15} />
                </button>
                <button
                  type="button"
                  className={`round-btn primary ${isPlaying ? 'is-pressed' : ''}`}
                  aria-label={isPlaying ? t.stage.pauseBtn : t.stage.playBtn}
                  onClick={() => void togglePlay()}
                >
                  {isPlaying ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
                </button>
                <button
                  type="button"
                  className="round-btn"
                  aria-label={t.stage.nextBtn}
                  disabled={library.length === 0}
                  onClick={() => handleTrackStep(1)}
                >
                  <NextIcon size={15} />
                </button>
                <button
                  type="button"
                  className="round-btn"
                  aria-label={t.stage.stopBtn}
                  disabled={!currentTrack}
                  onClick={handleStop}
                >
                  <span className="stop-square" aria-hidden="true" />
                </button>
              </div>

              <div className="walkman-sub-controls">
                <button
                  type="button"
                  className={`btn btn-icon ${shuffle ? 'btn-active' : ''}`}
                  style={{ minWidth: 36, minHeight: 36 }}
                  aria-label={t.stage.shuffleBtn}
                  aria-pressed={shuffle}
                  onClick={() => setShuffle((prev) => !prev)}
                >
                  <ShuffleIcon size={14} />
                </button>
                <button
                  type="button"
                  className={`btn btn-icon ${repeat !== 'off' ? 'btn-active' : ''}`}
                  style={{ minWidth: 36, minHeight: 36 }}
                  aria-label={`${t.stage.repeatBtn}: ${repeat}`}
                  onClick={() =>
                    setRepeat((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'))
                  }
                >
                  <RepeatIcon size={14} one={repeat === 'one'} />
                </button>
                <div className="walkman-vol">
                  <button
                    type="button"
                    className="btn btn-icon"
                    style={{ minWidth: 36, minHeight: 36 }}
                    aria-label={muted ? t.stage.unmuteBtn : t.stage.muteBtn}
                    onClick={() => setMuted((prev) => !prev)}
                  >
                    <VolumeIcon size={15} muted={muted || volume === 0} />
                  </button>
                  <label htmlFor="volume-bar" className="sr-only">
                    {t.stage.volumeAria}
                  </label>
                  <input
                    id="volume-bar"
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={muted ? 0 : volume}
                    className="range-input"
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setVolume(next);
                      if (next > 0 && muted) setMuted(false);
                    }}
                  />
                </div>
              </div>
            </div>

            <VisualizerDeck engineRef={engineRef} isPlaying={isPlaying} track={currentTrack} />

            {activeQueue && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '6px 10px',
                  borderRadius: 6,
                  border: '1px solid var(--accent)',
                  background: 'var(--accent-soft)',
                  fontSize: '0.76rem',
                }}
              >
                <span className="mono" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {t.stage.activePlaylistPrefix} <strong>{activeQueue.title}</strong> ({activeQueue.tracks.length})
                </span>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ minHeight: 24, padding: '0 6px', fontSize: '0.72rem' }}
                  onClick={() => setActiveQueue(null)}
                >
                  {t.stage.clearQueueBtn}
                </button>
              </div>
            )}

            <div className="left-bottom-dock">
              <button
                type="button"
                className="btn btn-accent"
                onClick={() => openDrawerTab('rack')}
              >
                {t.stage.rackBtn} ({savedTracks.length})
              </button>
              <button type="button" className="btn" onClick={() => openDrawerTab('playlist')}>
                {t.stage.playlistBtn} ({importedPlaylists.length})
              </button>
              <button type="button" className="btn" onClick={() => openDrawerTab('queue')}>
                {t.stage.queueBtn} ({playbackList.length})
              </button>
              <button type="button" className="btn" onClick={() => openDrawerTab('mixtape')}>
                {t.stage.mixtapeBtn}
              </button>
              <button type="button" className="btn" onClick={() => openDrawerTab('lyrics')}>
                {t.stage.lyricsBtn}
              </button>
              <button type="button" className="btn" onClick={() => openDrawerTab('dsp')}>
                {t.stage.dspBtn}
              </button>
            </div>
          </section>

          {/* CENTER-RIGHT: 3D WALKMAN CASSETTE DECK, VIDEO & STAGE LYRICS */}
          <section className="walkman-door-landscape" aria-label={t.walkman3d.aria}>
            <div className="walkman-badge-row">
              <span className="walkman-wordmark">ALUN · WALK-MAN</span>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <button
                  type="button"
                  className={`chip-btn ${stageLyricsOpen ? 'active' : ''}`}
                  onClick={() => setStageLyricsOpen((v) => !v)}
                  disabled={!currentTrack}
                >
                  {stageLyricsOpen ? t.stage.stageLyricsHide : t.stage.stageLyricsShow}
                </button>
                <div className="segmented-toggle" role="group" aria-label="Deck View">
                  <button
                    type="button"
                    className={`chip-btn ${walkmanView === '3d' ? 'active' : ''}`}
                    onClick={() => setWalkmanView('3d')}
                  >
                    {t.stage.deck3d}
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${walkmanView === '2d' ? 'active' : ''}`}
                    onClick={() => setWalkmanView('2d')}
                  >
                    {t.stage.deck2d}
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${walkmanView === 'video' ? 'active' : ''}`}
                    onClick={() => {
                      if (isPlaying) {
                        engineRef.current?.pause();
                        setIsPlaying(false);
                      }
                      setStageLyricsOpen(false);
                      setWalkmanView('video');
                    }}
                  >
                    {t.stage.deckVideo}
                  </button>
                </div>
              </div>
            </div>

            {stageLyricsOpen && currentTrack ? (
              <StageLyricsDeck
                track={currentTrack}
                isPlaying={isPlaying}
                currentTimeSec={currentTimeSec}
                durationSec={durationSec}
                activeLyricIdx={activeLyricIdx}
                lyricsLoading={lyricsLoading}
                lyricsStatusMessage={lyricsStatusMessage}
                lyricsOffsetMs={currentLyricsOffsetMs}
                lyricsCandidates={lyricsCandidatesMap[currentTrack.id] ?? []}
                engineRef={engineRef}
                onSeek={handleSeek}
                onChangeOffset={(nextMs) => handleChangeLyricsOffset(currentTrack.id, nextMs)}
                onSelectProvider={(cand) => applyLyricsCandidate(currentTrack.id, cand)}
                onOpenShareModal={() => setShareModalTrack(currentTrack)}
                onFetchLyrics={() => void handleFetchLyrics()}
                onOpenLyricsPanel={() => openDrawerTab('lyrics')}
              />
            ) : walkmanView === 'video' ? (
              <StageVideoDeck
                track={currentTrack}
                startSec={currentTimeSec}
                autoplay={Boolean(currentTrack)}
                onSwitchTo3d={() => setWalkmanView('3d')}
              />
            ) : walkmanView === '3d' ? (
              <ThreeWalkmanStage
                track={currentTrack}
                trackIndex={currentTrackIdx}
                isPlaying={isPlaying}
                progress={progressRatio}
                theme={theme}
                doorEjecting={doorEjecting}
                hasTracks={library.length > 0}
                onTogglePlay={() => {
                  engineRef.current?.playSwitchClick(isPlaying ? 'release' : 'press');
                  void togglePlay();
                }}
                onStop={() => {
                  engineRef.current?.playSwitchClick('release');
                  handleStop();
                }}
                onPrevTrack={() => {
                  engineRef.current?.playSwitchClick('press');
                  handleTrackStep(-1);
                }}
                onNextTrack={() => {
                  engineRef.current?.playSwitchClick('press');
                  handleTrackStep(1);
                }}
                onInspect3D={() => {
                  engineRef.current?.playSwitchClick('eject');
                  setInspectorOpen(true);
                }}
              />
            ) : (
              <div className="walkman-window-large">
                <CassetteShellSvg
                  track={currentTrack}
                  index={currentTrackIdx}
                  isPlaying={isPlaying}
                  progress={progressRatio}
                />
              </div>
            )}

            <div className="landscape-lyric-strip">
              <span className="mono" style={{ fontSize: '0.68rem', color: '#a9b2bf', flexShrink: 0 }}>
                {currentTrack?.lyrics.length ? t.stage.lyricsLabel : t.stage.infoLabel}
              </span>
              <p className="landscape-lyric-text">
                {currentLyric ??
                  (currentTrack
                    ? lyricsLoading
                      ? t.stage.lyricsFetching
                      : t.stage.stageHint
                    : t.stage.stageEmptyHint)}
              </p>
            </div>
          </section>

          {/* FAR RIGHT EDGE: ARCHITECTURAL CASSETTE CADDY RACK */}
          <nav className="edge-spine-strip" aria-label={t.rackPanel.heading}>
            <div className="edge-spine-tray-head mono">
              <span>TAPE RACK</span>
              <span>{String(library.length).padStart(2, '0')}</span>
            </div>
            <div className="edge-spine-slots">
              {library.slice(0, 6).map((track, idx) => {
                const skin = getCassetteSkin(track.cassetteSkin, idx);
                const isActive = track.id === currentTrack?.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    className={`edge-spine-tab ${isActive ? 'is-active' : ''}`}
                    style={{
                      background: skin.spineBg,
                      color: skin.spineInk,
                      borderColor: isActive ? 'var(--accent)' : skin.shellEdge,
                      ['--stripe-a' as string]: skin.stripeA,
                      ['--stripe-b' as string]: skin.stripeB,
                    }}
                    title={`${track.title} — ${track.artist}`}
                    aria-label={`${t.stage.playBtn} ${track.title}`}
                    onClick={() => void loadAndPlayTrack(track, true)}
                  >
                    <span className="edge-spine-ribbon" aria-hidden="true" />
                    <span className="edge-spine-body">
                      <span className="edge-spine-top">
                        <span className="edge-spine-num mono">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="edge-spine-grade mono">{skin.grade}</span>
                      </span>
                      <span className="edge-spine-name">{track.title}</span>
                      <span className="edge-spine-artist">{track.artist}</span>
                    </span>
                    {track.coverUrl ? (
                      <img
                        src={track.coverUrl}
                        alt=""
                        className="edge-spine-thumb"
                        width={26}
                        height={26}
                      />
                    ) : (
                      <span className="edge-spine-spool" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
              {library.length === 0 && (
                <div className="edge-spine-empty mono">{t.common.empty}</div>
              )}
            </div>
            <button
              type="button"
              className="edge-spine-more mono"
              aria-label={library.length === 0 ? t.topbar.searchBtn : t.stage.rackBtn}
              onClick={() => openDrawerTab(library.length === 0 ? 'search' : 'rack')}
            >
              {library.length === 0
                ? t.stage.moreSearch
                : `${t.stage.moreRack} (${library.length})`}
            </button>
          </nav>
        </div>
      </main>

      <RightPanel
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        activeTab={activeTab}
        onSwitchTab={(nextTab) => setActiveTab(nextTab)}
        rackView={rackView}
        onRackViewChange={setRackView}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        library={library}
        savedTracks={savedTracks}
        pcFolderTracks={pcFolderTracks}
        downloadedKeys={downloadedKeys}
        importedPlaylists={importedPlaylists}
        likedTracks={likedTracks}
        historyTracks={historyTracks}
        blockedArtists={blockedArtists}
        speedDial={speedDial}
        contentFilter={contentFilter}
        activeQueue={activeQueue}
        playbackList={playbackList}
        batchDownloading={batchDownloading}
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        currentTimeSec={currentTimeSec}
        searchState={searchState}
        effects={effects}
        ambientMix={ambientMix}
        mixtapes={mixtapes}
        customSkins={customSkins}
        favoriteArtists={favoriteArtists}
        detectedArtists={detectedArtists}
        stageLyricsOpen={stageLyricsOpen}
        downloadingId={downloadingId}
        downloadStatusMsg={downloadStatusMsg}
        playlistImporting={playlistImporting}
        playlistStatusMsg={playlistStatusMsg}
        downloadFolderPath={downloadFolderPath}
        sleepRemainingSec={sleepRemainingSec}
        roomState={roomState}
        syncMode={syncMode}
        lyricsLoading={lyricsLoading}
        lyricsStatusMessage={lyricsStatusMessage}
        isDesktopApp={isDesktopApp}
        updateInfo={updateInfo}
        updateChecking={updateChecking}
        updateError={updateError}
        onCheckUpdates={() => void handleCheckUpdates()}
        onSelectTrack={(track) => {
          setActiveQueue(null);
          void loadAndPlayTrack(track, true);
        }}
        onPlayQueueAll={handlePlayQueueAll}
        onSaveYoutubeToRack={handleSaveYoutubeToRack}
        onDownloadTrack={(track, fmt) => void handleDownloadTrack(track, fmt)}
        onOpenTrackMenu={(track) => setActionSheetTrack(track)}
        onToggleLike={handleToggleLike}
        onAddSelectedToPlaylist={handleAddTracksToPlaylist}
        onAddSelectedToRack={handleAddSelectedToRack}
        onAddSelectedToQueue={handleAddToQueue}
        onDownloadSelected={(tracks, fmt) => void handleBatchDownload(tracks, fmt)}
        onMoveQueueItem={handleMoveQueueItem}
        onRemoveQueueItem={handleRemoveQueueItem}
        onClearQueue={() => setActiveQueue(null)}
        onSaveQueueAsPlaylist={(title) => handleAddTracksToPlaylist(playbackList, null, title)}
        onRemoveSpeedDial={(id) => setSpeedDial((prev) => prev.filter((p) => p.id !== id))}
        onStartRadio={(tr) => void handleStartRadio(tr)}
        onOpenArtistByName={(name, id) => void handleOpenArtist(name, id)}
        onToggleBlockArtist={handleToggleBlockArtist}
        onUpdateContentFilter={setContentFilter}
        onSyncPcLibrary={() => void syncPcLibrary()}
        onOpenPcFolder={() => void openPcDownloadFolder()}
        onImportPlaylist={(p) => void handleImportPlaylist(p)}
        onImportPlaylistFile={(file) => void handleImportPlaylistFile(file)}
        onDeletePlaylist={(id) =>
          setImportedPlaylists((prev) => prev.filter((pl) => pl.id !== id))
        }
        onSavePlaylistAsMixtape={handleSavePlaylistAsMixtape}
        onChangeTrackSkin={handleChangeTrackSkin}
        onApplyCustomSkinToTrack={handleApplyCustomSkinToTrack}
        onUploadCustomSkinFile={handleUploadCustomSkinFile}
        onInspectTrack3D={(track) => {
          void loadAndPlayTrack(track, false);
          setInspectorOpen(true);
        }}
        onDeleteTrack={(id) => void handleDeleteTrack(id)}
        onDeleteDownloadedTrack={(tr) => void handleDeleteDownloadedTrack(tr)}
        onImportFiles={(files) => void handleImportFiles(files)}
        onSearchYoutube={(q) => void handleSearchYoutube(q)}
        onClearSearch={() => setSearchState({ status: 'idle', query: '', items: [] })}
        onSeek={handleSeek}
        onFetchLyrics={() => void handleFetchLyrics()}
        onSaveLyricsText={(raw) => {
          if (currentTrack) updateTrackLyrics(currentTrack.id, raw);
        }}
        onStampLyricLine={handleStampLyricLine}
        onToggleStageLyrics={() => setStageLyricsOpen((v) => !v)}
        onUpdateEffects={setEffects}
        onUpdateAmbientMix={setAmbientMix}
        onSetSleepTimer={(mins) => setSleepRemainingSec(mins === null ? null : mins * 60)}
        onCreateMixtape={(m) => setMixtapes((prev) => [m, ...prev])}
        onUpdateMixtape={(m) =>
          setMixtapes((prev) => prev.map((x) => (x.id === m.id ? m : x)))
        }
        onDeleteMixtape={(id) => setMixtapes((prev) => prev.filter((x) => x.id !== id))}
        onCreateRoom={() => {
          if (!currentTrack) return;
          const code = generateRoomCode();
          syncRef.current?.join(code, {
            trackId: currentTrack.id,
            trackTitle: currentTrack.title,
            trackArtist: currentTrack.artist,
            isPlaying,
            positionSec: currentTimeSec,
            updatedAt: Date.now(),
            lastEvent: `Ruang ${code} dibuat`,
          });
        }}
        onJoinRoom={(code) => {
          syncRef.current?.join(code, {
            trackId: currentTrack?.id ?? '',
            trackTitle: currentTrack?.title ?? 'Belum ada lagu',
            trackArtist: currentTrack?.artist ?? 'ALUN',
            isPlaying,
            positionSec: currentTimeSec,
            updatedAt: Date.now(),
            lastEvent: `Bergabung ke ruang ${code.toUpperCase()}`,
          });
        }}
        onLeaveRoom={() => {
          syncRef.current?.leave();
          setRoomState(null);
        }}
        onToggleMiniDesklet={() => window.alunDesktop?.toggleMiniDesklet()}
        onReplayBootIntro={() => {
          setDrawerOpen(false);
          setShowBoot(true);
        }}
        onOpenWrapped={() => {
          setDrawerOpen(false);
          setWrappedOpen(true);
        }}
        onAddFavoriteArtist={(artist) =>
          setFavoriteArtists((prev) => (prev.includes(artist) ? prev : [artist, ...prev]))
        }
        onRemoveFavoriteArtist={(artist) =>
          setFavoriteArtists((prev) => prev.filter((a) => a !== artist))
        }
        onExportJsonBackup={handleExportJsonBackup}
        onImportJsonBackup={handleImportJsonBackup}
      />

      <ThreeCassetteInspectorModal
        open={inspectorOpen}
        track={currentTrack}
        trackIndex={currentTrackIdx}
        isPlaying={isPlaying}
        progress={progressRatio}
        customSkins={customSkins}
        onClose={() => setInspectorOpen(false)}
        onChangeTrackSkin={handleChangeTrackSkin}
        onApplyCustomSkinToTrack={handleApplyCustomSkinToTrack}
        onUploadCustomSkinFile={handleUploadCustomSkinFile}
      />

      <WrappedModal
        open={wrappedOpen}
        summary={wrappedSummary}
        onClose={() => setWrappedOpen(false)}
        onResetHistory={() => {
          setListeningHistory([]);
          saveListeningHistory([]);
        }}
      />

      <SongActionSheet
        track={actionSheetTrack}
        onClose={() => setActionSheetTrack(null)}
        isLiked={Boolean(actionSheetTrack && likedTracks.some((t) => t.id === actionSheetTrack.id))}
        isDisliked={Boolean(actionSheetTrack && dislikedIds.includes(actionSheetTrack.id))}
        isInRack={Boolean(actionSheetTrack && savedTracks.some((t) => t.id === actionSheetTrack.id))}
        isDownloaded={Boolean(
          actionSheetTrack &&
            (actionSheetTrack.downloadedFileName ||
              downloadedKeys.has(normalizeKey(actionSheetTrack.artist, actionSheetTrack.title)))
        )}
        isPinnedSpeedDial={Boolean(
          actionSheetTrack && speedDial.some((p) => p.id === `pin-tr-${actionSheetTrack.id}`)
        )}
        isArtistBlocked={Boolean(
          actionSheetTrack &&
            blockedArtists.some((a) => a.toLowerCase() === actionSheetTrack.artist.toLowerCase())
        )}
        playlists={importedPlaylists}
        onToggleLike={handleToggleLike}
        onStartRadio={(tr) => void handleStartRadio(tr)}
        onAddToPlaylist={(tr, plId, title) => handleAddTracksToPlaylist([tr], plId, title)}
        onPlayNext={handlePlayNext}
        onAddToQueue={(tr) => handleAddToQueue([tr])}
        onTogglePinSpeedDial={handleTogglePinSpeedDial}
        onToggleLibraryRack={handleToggleLibraryRack}
        onToggleDislike={handleToggleDislike}
        onToggleBlockArtist={handleToggleBlockArtist}
        onDownloadOrDeleteOffline={(tr) => {
          if (tr.downloadedFileName) {
            void handleDeleteDownloadedTrack(tr);
          } else {
            void handleDownloadTrack(tr, 'mp3');
          }
        }}
        onEditMetadata={handleEditTrackMetadata}
        onViewArtist={(tr) => void handleOpenArtist(tr.artist, tr.artistId)}
        onViewAlbum={(tr) =>
          void handleOpenAlbum({ id: tr.albumId, name: tr.album, artist: tr.artist })
        }
        onOpenShareModal={(tr) => setShareModalTrack(tr)}
        onSwitchAudioSource={handleSwitchAudioSource}
      />

      <LyricShareModal
        track={shareModalTrack}
        activeLyricIdx={
          shareModalTrack && shareModalTrack.id === currentTrack?.id ? activeLyricIdx : 0
        }
        currentTimeSec={currentTimeSec}
        engineRef={engineRef}
        onClose={() => setShareModalTrack(null)}
      />

      <CatalogDetailModal
        loading={catalogDetail.loading}
        error={catalogDetail.error}
        artistDetail={catalogDetail.artist}
        albumDetail={catalogDetail.album}
        isArtistBlocked={(name) =>
          blockedArtists.some((a) => a.toLowerCase() === name.toLowerCase())
        }
        onClose={() => setCatalogDetail({ loading: false, error: null, artist: null, album: null })}
        onPlayQueue={handlePlayQueueAll}
        onStartRadio={(tr) => void handleStartRadio(tr)}
        onOpenAlbum={(albumId, name, artist) =>
          void handleOpenAlbum({ id: albumId, name, artist })
        }
        onOpenArtist={(artistId, name) => void handleOpenArtist(name, artistId)}
        onToggleBlockArtist={handleToggleBlockArtist}
        onOpenTrackMenu={(tr) => setActionSheetTrack(tr)}
      />
    </div>
  );
}

export default App;
