import React, { useEffect, useRef, useState } from 'react';
import { CASSETTE_SKINS } from '../audio/cassetteSkins';
import { EQ_LABELS, EQ_PRESETS } from '../audio/tapeTracks';
import { useI18n } from '../i18n/I18nContext';
import { formatTime } from '../services/lrc';
import { fetchSystemCapabilities, type SystemCapabilities } from '../services/online';
import type { SyncTransportMode } from '../services/roomSync';
import type {
  AmbientMixState,
  AppUpdateInfo,
  AudioEffects,
  CassetteSkinId,
  ContentFilterSettings,
  CustomCassetteSkin,
  ImportedPlaylist,
  MixtapeCollection,
  PanelTab,
  RackFilterTab,
  RackViewMode,
  SearchResultState,
  SpeedDialItem,
  SyncRoomState,
  ThemeMode,
  Track,
} from '../types/music';
import { BackupVaultCard } from './BackupVaultCard';
import { CassetteShellSvg, CassetteSpineRow } from './CassetteArtwork';
import {
  BlockIcon,
  HeartIcon,
  MoreVerticalIcon,
  PinIcon,
  PlayIcon,
  SearchIcon,
  ThemeMoonIcon,
  ThemeSunIcon,
  TrashIcon,
  UploadIcon,
} from './Icons';
import { JCardLyricsPanel } from './JCardLyricsPanel';
import { MixtapeBuilderTab } from './MixtapeBuilderTab';
import { RecommendationsSection } from './RecommendationsSection';
import { SelectionActionBar } from './SelectionActionBar';
import { ThreeCassetteRack } from './ThreeCassetteRack';

interface RightPanelProps {
  open: boolean;
  onClose: () => void;
  activeTab: PanelTab;
  onSwitchTab: (tab: PanelTab) => void;
  rackView: RackViewMode;
  onRackViewChange: (mode: RackViewMode) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  library: Track[];
  savedTracks: Track[];
  pcFolderTracks: Track[];
  downloadedKeys: Set<string>;
  importedPlaylists: ImportedPlaylist[];
  likedTracks: Track[];
  historyTracks: Track[];
  blockedArtists: string[];
  speedDial: SpeedDialItem[];
  contentFilter: ContentFilterSettings;
  activeQueue: { title: string; tracks: Track[] } | null;
  playbackList: Track[];
  batchDownloading: boolean;
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTimeSec: number;
  searchState: SearchResultState;
  effects: AudioEffects;
  ambientMix: AmbientMixState;
  mixtapes: MixtapeCollection[];
  customSkins: CustomCassetteSkin[];
  favoriteArtists: string[];
  detectedArtists: string[];
  stageLyricsOpen: boolean;
  downloadingId: string | null;
  downloadStatusMsg: string | null;
  playlistImporting: boolean;
  playlistStatusMsg: string | null;
  downloadFolderPath: string;
  sleepRemainingSec: number | null;
  roomState: SyncRoomState | null;
  syncMode: SyncTransportMode;
  lyricsLoading: boolean;
  lyricsStatusMessage: string | null;
  isDesktopApp: boolean;
  updateInfo: AppUpdateInfo | null;
  updateChecking: boolean;
  updateError: string | null;
  onCheckUpdates: () => void;
  onSelectTrack: (track: Track) => void;
  onPlayQueueAll: (title: string, tracks: Track[], startIndex?: number) => void;
  onSaveYoutubeToRack: (track: Track) => void;
  onDownloadTrack: (track: Track, format: 'mp3' | 'm4a') => void;
  onOpenTrackMenu: (track: Track) => void;
  onToggleLike: (track: Track) => void;
  onAddSelectedToPlaylist: (tracks: Track[], playlistId: string | null, newTitle?: string) => void;
  onAddSelectedToRack: (tracks: Track[]) => void;
  onAddSelectedToQueue: (tracks: Track[]) => void;
  onDownloadSelected: (tracks: Track[], format: 'mp3' | 'm4a') => void;
  onMoveQueueItem: (fromIdx: number, toIdx: number) => void;
  onRemoveQueueItem: (idx: number) => void;
  onClearQueue: () => void;
  onSaveQueueAsPlaylist: (title: string) => void;
  onRemoveSpeedDial: (id: string) => void;
  onStartRadio: (track: Track) => void;
  onOpenArtistByName: (name: string, id?: string) => void;
  onToggleBlockArtist: (artist: string) => void;
  onUpdateContentFilter: (next: ContentFilterSettings) => void;
  onSyncPcLibrary: () => void;
  onOpenPcFolder: () => void;
  onImportPlaylist: (payload: { url?: string; text?: string }) => void;
  onImportPlaylistFile: (file: File) => void;
  onDeletePlaylist: (id: string) => void;
  onSavePlaylistAsMixtape: (playlist: ImportedPlaylist) => void;
  onChangeTrackSkin: (trackId: string, skin: CassetteSkinId) => void;
  onApplyCustomSkinToTrack: (trackId: string, skin: CustomCassetteSkin) => void;
  onUploadCustomSkinFile: (file: File) => Promise<void>;
  onInspectTrack3D: (track: Track) => void;
  onDeleteTrack: (trackId: string) => void;
  onDeleteDownloadedTrack: (track: Track) => void;
  onImportFiles: (files: FileList) => void;
  onSearchYoutube: (query: string) => void;
  onClearSearch: () => void;
  onSeek: (sec: number) => void;
  onFetchLyrics: () => void;
  onSaveLyricsText: (rawLrc: string) => void;
  onStampLyricLine: (index: number) => void;
  onToggleStageLyrics: () => void;
  onUpdateEffects: (next: AudioEffects) => void;
  onUpdateAmbientMix: (next: AmbientMixState) => void;
  onSetSleepTimer: (minutes: number | null) => void;
  onCreateMixtape: (m: MixtapeCollection) => void;
  onUpdateMixtape: (m: MixtapeCollection) => void;
  onDeleteMixtape: (id: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onToggleMiniDesklet: () => void;
  onReplayBootIntro: () => void;
  onOpenWrapped: () => void;
  onAddFavoriteArtist: (artist: string) => void;
  onRemoveFavoriteArtist: (artist: string) => void;
  onExportJsonBackup: () => void;
  onImportJsonBackup: (file: File) => Promise<void>;
}

type ImportSourceMode =
  | 'youtube'
  | 'spotify'
  | 'apple'
  | 'deezer'
  | 'tidal'
  | 'amazon'
  | 'metrolist'
  | 'file';

const QUICK_MOODS = ['Payung Teduh', 'Khruangbin', 'City Pop', 'Hindia', 'NIKI'];

function getPlaylistBadgeLabel(sourceKind: string): string {
  if (sourceKind === 'metrolist-backup') return 'METROLIST';
  if (sourceKind.startsWith('spotify')) return 'SPOTIFY';
  if (sourceKind.startsWith('apple')) return 'APPLE MUSIC';
  if (sourceKind.startsWith('deezer')) return 'DEEZER';
  if (sourceKind.startsWith('tidal')) return 'TIDAL';
  if (sourceKind.startsWith('amazon')) return 'AMAZON';
  if (sourceKind === 'youtube-playlist') return 'YOUTUBE';
  if (sourceKind.startsWith('file-')) return sourceKind.replace('file-', '').toUpperCase();
  return 'LIST';
}

function normalizeSongKey(artist: string, title: string): string {
  return `${artist}::${title}`.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

export const RightPanel: React.FC<RightPanelProps> = ({
  open,
  onClose,
  activeTab,
  onSwitchTab,
  rackView,
  onRackViewChange,
  theme,
  onToggleTheme,
  library,
  savedTracks,
  pcFolderTracks,
  downloadedKeys,
  importedPlaylists,
  likedTracks,
  historyTracks,
  blockedArtists,
  speedDial,
  contentFilter,
  activeQueue,
  playbackList,
  batchDownloading,
  currentTrack,
  isPlaying,
  currentTimeSec,
  searchState,
  effects,
  ambientMix,
  mixtapes,
  customSkins,
  favoriteArtists,
  detectedArtists,
  stageLyricsOpen,
  downloadingId,
  downloadStatusMsg,
  playlistImporting,
  playlistStatusMsg,
  downloadFolderPath,
  sleepRemainingSec,
  roomState,
  syncMode,
  lyricsLoading,
  lyricsStatusMessage,
  isDesktopApp,
  updateInfo,
  updateChecking,
  updateError,
  onCheckUpdates,
  onSelectTrack,
  onPlayQueueAll,
  onSaveYoutubeToRack,
  onDownloadTrack,
  onOpenTrackMenu,
  onToggleLike,
  onAddSelectedToPlaylist,
  onAddSelectedToRack,
  onAddSelectedToQueue,
  onDownloadSelected,
  onMoveQueueItem,
  onRemoveQueueItem,
  onClearQueue,
  onSaveQueueAsPlaylist,
  onRemoveSpeedDial,
  onStartRadio,
  onOpenArtistByName,
  onToggleBlockArtist,
  onUpdateContentFilter,
  onSyncPcLibrary,
  onOpenPcFolder,
  onImportPlaylist,
  onImportPlaylistFile,
  onDeletePlaylist,
  onSavePlaylistAsMixtape,
  onChangeTrackSkin,
  onApplyCustomSkinToTrack,
  onUploadCustomSkinFile,
  onInspectTrack3D,
  onDeleteTrack,
  onDeleteDownloadedTrack,
  onImportFiles,
  onSearchYoutube,
  onClearSearch,
  onSeek,
  onFetchLyrics,
  onSaveLyricsText,
  onStampLyricLine,
  onToggleStageLyrics,
  onUpdateEffects,
  onUpdateAmbientMix,
  onSetSleepTimer,
  onCreateMixtape,
  onUpdateMixtape,
  onDeleteMixtape,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onToggleMiniDesklet,
  onReplayBootIntro,
  onOpenWrapped,
  onAddFavoriteArtist,
  onRemoveFavoriteArtist,
  onExportJsonBackup,
  onImportJsonBackup,
}) => {
  const { locale, setLocale, t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const customSkinInputRef = useRef<HTMLInputElement | null>(null);
  const metrolistInputRef = useRef<HTMLInputElement | null>(null);
  const playlistFileInputRef = useRef<HTMLInputElement | null>(null);
  const [searchInput, setSearchInput] = useState(searchState.query);
  const [importSource, setImportSource] = useState<ImportSourceMode>('metrolist');
  const [playlistUrlInput, setPlaylistUrlInput] = useState('');
  const [bulkTextInput, setBulkTextInput] = useState('');
  const [dropActive, setDropActive] = useState(false);
  const [expandedPlaylists, setExpandedPlaylists] = useState<Record<string, boolean>>({});
  const [downloadFormat, setDownloadFormat] = useState<'mp3' | 'm4a'>('mp3');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [capabilities, setCapabilities] = useState<SystemCapabilities | null>(null);
  const [rackSection, setRackSection] = useState<RackFilterTab>('saved');
  const [copiedPlaylistId, setCopiedPlaylistId] = useState<string | null>(null);
  const [clipboardNotice, setClipboardNotice] = useState<string | null>(null);
  const [selectedSearchIds, setSelectedSearchIds] = useState<Set<string>>(() => new Set());
  const [selectedRackIds, setSelectedRackIds] = useState<Set<string>>(() => new Set());
  const [selectedPlaylistIds, setSelectedPlaylistIds] = useState<Record<string, Set<string>>>({});
  const [queueSaveTitle, setQueueSaveTitle] = useState('');

  const visibleRackTracks = rackSection === 'saved' ? savedTracks : pcFolderTracks;

  const toggleIdInSet = (prev: Set<string>, id: string): Set<string> => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };

  const detectUrlMode = (val: string): ImportSourceMode | null => {
    const low = val.toLowerCase();
    if (low.includes('spotify.com') || low.includes('spotify.link')) return 'spotify';
    if (low.includes('music.apple.com')) return 'apple';
    if (low.includes('deezer.com') || low.includes('deezer.page.link')) return 'deezer';
    if (low.includes('tidal.com')) return 'tidal';
    if (low.includes('music.amazon.')) return 'amazon';
    if (low.includes('youtube.com') || low.includes('youtu.be')) return 'youtube';
    return null;
  };

  const handlePasteClipboardUrl = async () => {
    setClipboardNotice(null);
    try {
      const clip = (await navigator.clipboard.readText()).trim();
      if (!clip) {
        setClipboardNotice(t.playlistPanel.clipboardError);
        return;
      }
      setPlaylistUrlInput(clip);
      const matchedMode = detectUrlMode(clip);
      if (matchedMode) setImportSource(matchedMode);
    } catch {
      setClipboardNotice(t.playlistPanel.clipboardError);
    }
  };

  const handleCopyPlaylistUrl = async (pl: ImportedPlaylist) => {
    if (!pl.sourceUrl) return;
    try {
      await navigator.clipboard.writeText(pl.sourceUrl);
      setCopiedPlaylistId(pl.id);
      window.setTimeout(() => setCopiedPlaylistId((cur) => (cur === pl.id ? null : cur)), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  useEffect(() => {
    if (!open || activeTab !== 'settings') return;
    let cancelled = false;
    void fetchSystemCapabilities().then((caps) => {
      if (!cancelled && caps) setCapabilities(caps);
    });
    return () => {
      cancelled = true;
    };
  }, [open, activeTab]);

  if (!open) return null;

  const meta = t.panels[activeTab];

  const handleEqChange = (bandIndex: number, value: number) => {
    const bands = [...effects.eqBands];
    bands[bandIndex] = value;
    onUpdateEffects({ ...effects, eqBands: bands });
  };

  const handlePreset = (bands: number[]) => {
    onUpdateEffects({ ...effects, eqBands: [...bands] });
  };

  return (
    <div className="drawer-backdrop" role="presentation" onClick={onClose}>
      <aside
        className="drawer-pane"
        role="dialog"
        aria-modal="true"
        aria-label={meta.title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-head standalone-drawer-head">
          <div className="standalone-head-copy">
            <span className="panel-eyebrow">{meta.eyebrow}</span>
            <h2 className="standalone-head-title">{meta.title}</h2>
          </div>
          <button
            type="button"
            className="btn drawer-close-btn"
            aria-label={`${t.common.close} ${meta.title}`}
            onClick={onClose}
          >
            {t.common.closeEsc}
          </button>
        </div>

        {/* PANEL 1: DEDICATED SONG SEARCH, PLAYLIST IMPORT & RECOMMENDATIONS */}
        {activeTab === 'search' && (
          <div className="panel-body">
            <div className="section-heading">
              <h2>{t.searchPanel.heading}</h2>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                  {t.searchPanel.downloadFormat}
                </span>
                <button
                  type="button"
                  className={`btn ${downloadFormat === 'mp3' ? 'btn-active' : ''}`}
                  style={{ minHeight: 28, padding: '0 8px', fontSize: '0.72rem' }}
                  onClick={() => setDownloadFormat('mp3')}
                >
                  MP3 320
                </button>
                <button
                  type="button"
                  className={`btn ${downloadFormat === 'm4a' ? 'btn-active' : ''}`}
                  style={{ minHeight: 28, padding: '0 8px', fontSize: '0.72rem' }}
                  onClick={() => setDownloadFormat('m4a')}
                >
                  M4A
                </button>
                {searchState.status !== 'idle' && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ minHeight: 28, padding: '0 8px', fontSize: '0.72rem' }}
                    onClick={() => {
                      setSearchInput('');
                      onClearSearch();
                    }}
                  >
                    {t.common.reset}
                  </button>
                )}
              </div>
            </div>

            <form
              className="search-form"
              onSubmit={(e) => {
                e.preventDefault();
                onSearchYoutube(searchInput);
              }}
            >
              <label htmlFor="catalog-search" className="sr-only">
                {t.searchPanel.searchLabel}
              </label>
              <input
                id="catalog-search"
                type="search"
                className="text-input"
                placeholder={t.searchPanel.placeholder}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
              <button type="submit" className="btn btn-accent">
                <SearchIcon size={15} />
                <span>{t.common.search}</span>
              </button>
            </form>

            <div className="preset-row" aria-label={t.searchPanel.heading}>
              {QUICK_MOODS.map((mood) => (
                <button
                  key={mood}
                  type="button"
                  className="btn"
                  style={{ minHeight: 30, padding: '0 10px', fontSize: '0.76rem' }}
                  onClick={() => {
                    setSearchInput(mood);
                    onSearchYoutube(mood);
                  }}
                >
                  {mood}
                </button>
              ))}
            </div>

            {downloadStatusMsg && (
              <div className="empty-box" role="status" style={{ padding: '9px 12px' }}>
                {downloadStatusMsg}
              </div>
            )}

            {searchState.status === 'loading' && (
              <div className="empty-box" role="status">
                {t.searchPanel.loadingMsg} ({searchState.query})
              </div>
            )}

            {searchState.status === 'error' && (
              <div className="empty-box" role="alert" style={{ borderColor: 'var(--danger)' }}>
                {t.searchPanel.errorPrefix} {searchState.errorMessage}
              </div>
            )}

            {searchState.status === 'empty' && (
              <div className="empty-box">
                {t.searchPanel.emptyMsg} ({searchState.query})
              </div>
            )}

            {/* SPEED DIAL & KOLEKSI CEPAT METROLIST */}
            {(speedDial.length > 0 || likedTracks.length > 0 || historyTracks.length > 0) && (
              <div className="speed-dial-box">
                <div className="section-heading">
                  <h2>{locale === 'id' ? 'Speed Dial & Koleksi Cepat' : 'Speed Dial & Quick Picks'}</h2>
                </div>
                <div className="speed-dial-grid">
                  {likedTracks.length > 0 && (
                    <div className="speed-dial-card is-auto">
                      <button
                        type="button"
                        className="speed-dial-trigger"
                        onClick={() =>
                          onPlayQueueAll(
                            locale === 'id' ? 'Lagu Disukai' : 'Liked Songs',
                            likedTracks,
                            0
                          )
                        }
                      >
                        <span className="speed-dial-badge is-heart">
                          <HeartIcon size={15} filled />
                        </span>
                        <span className="speed-dial-text">
                          <strong>{locale === 'id' ? 'Lagu Disukai' : 'Liked Songs'}</strong>
                          <small>{likedTracks.length} {t.playlistPanel.tracksCountLabel}</small>
                        </span>
                      </button>
                    </div>
                  )}
                  {historyTracks.length > 0 && (
                    <div className="speed-dial-card is-auto">
                      <button
                        type="button"
                        className="speed-dial-trigger"
                        onClick={() =>
                          onPlayQueueAll(
                            locale === 'id' ? 'Riwayat Putar' : 'Listening History',
                            historyTracks,
                            0
                          )
                        }
                      >
                        <span className="speed-dial-badge mono">HIST</span>
                        <span className="speed-dial-text">
                          <strong>{locale === 'id' ? 'Riwayat Putar' : 'Play History'}</strong>
                          <small>{historyTracks.length} {t.playlistPanel.tracksCountLabel}</small>
                        </span>
                      </button>
                    </div>
                  )}
                  {speedDial.map((pin) => (
                    <div key={pin.id} className="speed-dial-card">
                      <button
                        type="button"
                        className="speed-dial-trigger"
                        onClick={() => {
                          if (pin.track) onSelectTrack(pin.track);
                          else if (pin.artistName) onOpenArtistByName(pin.artistName, pin.artistId);
                        }}
                      >
                        {pin.coverUrl ? (
                          <img src={pin.coverUrl} alt="" className="speed-dial-cover" width={36} height={36} />
                        ) : (
                          <span className="speed-dial-badge">
                            <PinIcon size={14} />
                          </span>
                        )}
                        <span className="speed-dial-text">
                          <strong>{pin.title}</strong>
                          <small>{pin.subtitle}</small>
                        </span>
                      </button>
                      <button
                        type="button"
                        className="speed-dial-unpin"
                        aria-label={`Unpin ${pin.title}`}
                        onClick={() => onRemoveSpeedDial(pin.id)}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {searchState.status === 'success' && searchState.items.length > 0 && (
              <>
                <SelectionActionBar
                  tracks={searchState.items}
                  selectedIds={selectedSearchIds}
                  playlists={importedPlaylists}
                  batchDownloading={batchDownloading}
                  onSelectAll={() =>
                    setSelectedSearchIds(new Set(searchState.items.map((x) => x.id)))
                  }
                  onClearSelection={() => setSelectedSearchIds(new Set())}
                  onAddSelectedToRack={onAddSelectedToRack}
                  onAddSelectedToQueue={onAddSelectedToQueue}
                  onAddSelectedToPlaylist={onAddSelectedToPlaylist}
                  onDownloadSelected={(tracks) => onDownloadSelected(tracks, downloadFormat)}
                />
                <ul className="track-list" aria-label={t.searchPanel.heading}>
                  {searchState.items.map((item) => {
                    const inRack = library.some((tr) => tr.id === item.id);
                    const isDownloading = downloadingId === item.id;
                    const isChecked = selectedSearchIds.has(item.id);
                    const isLiked = likedTracks.some((lk) => lk.id === item.id);
                    return (
                      <li
                        key={item.id}
                        className={`track-row ${currentTrack?.id === item.id ? 'active' : ''}`}
                      >
                        <input
                          type="checkbox"
                          className="track-select-box"
                          checked={isChecked}
                          aria-label={`Select ${item.title}`}
                          onChange={() =>
                            setSelectedSearchIds((prev) => toggleIdInSet(prev, item.id))
                          }
                        />
                        <button
                          type="button"
                          className="track-row-select"
                          onClick={() => onSelectTrack(item)}
                        >
                          <span className="swatch" style={{ background: item.palette.mid }}>
                            {item.coverUrl ? (
                              <img src={item.coverUrl} alt="" width={36} height={36} />
                            ) : (
                              item.title.slice(0, 1)
                            )}
                          </span>
                          <span style={{ minWidth: 0 }}>
                            <div className="track-row-title">
                              {item.title}{' '}
                              {item.isOfficial && <span className="official-badge">OFFICIAL</span>}
                            </div>
                            <div className="track-row-sub">
                              {item.artist} · {item.album}
                            </div>
                          </span>
                        </button>
                        <span className="track-row-meta mono">{formatTime(item.durationSec)}</span>
                        <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                          <button
                            type="button"
                            className={`btn btn-ghost btn-icon ${isLiked ? 'is-liked' : ''}`}
                            aria-label={`Like ${item.title}`}
                            onClick={() => onToggleLike(item)}
                          >
                            <HeartIcon size={14} filled={isLiked} />
                          </button>
                          <button
                            type="button"
                            className="btn"
                            style={{ minHeight: 32, padding: '0 8px', fontSize: '0.72rem' }}
                            disabled={isDownloading}
                            onClick={() => onDownloadTrack(item, downloadFormat)}
                          >
                            {isDownloading ? t.common.downloading : t.common.download}
                          </button>
                          <button
                            type="button"
                            className={`btn ${inRack ? 'btn-active' : ''}`}
                            style={{ minHeight: 32, padding: '0 8px', fontSize: '0.72rem' }}
                            disabled={inRack}
                            onClick={() => onSaveYoutubeToRack(item)}
                          >
                            {inRack ? t.common.inRack : t.common.addToRack}
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            aria-label={`Menu ${item.title}`}
                            onClick={() => onOpenTrackMenu(item)}
                          >
                            <MoreVerticalIcon size={15} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}

            <RecommendationsSection
              library={library}
              favoriteArtists={favoriteArtists}
              detectedArtists={detectedArtists}
              downloadingId={downloadingId}
              downloadFormat={downloadFormat}
              onAddFavoriteArtist={onAddFavoriteArtist}
              onRemoveFavoriteArtist={onRemoveFavoriteArtist}
              onSelectTrack={onSelectTrack}
              onSaveToRack={onSaveYoutubeToRack}
              onDownloadTrack={onDownloadTrack}
            />

              <div className="playlist-import-box">
                <div className="section-heading">
                  <h2>{t.searchPanel.playlistHeading}</h2>
                  <button
                    type="button"
                    className="btn btn-accent"
                    style={{ minHeight: 30, padding: '0 10px', fontSize: '0.76rem' }}
                    onClick={() => onSwitchTab('playlist')}
                  >
                    {t.playlistPanel.openShortcut}
                  </button>
                </div>
              </div>
          </div>
        )}

        {/* PANEL 1B: MULTI-SOURCE PLAYLIST HUB (METROLIST, STREAMING LINKS & FILES) */}
        {activeTab === 'playlist' && (() => {
          const sourceOptions: Array<{
            id: ImportSourceMode;
            badge: string;
            label: string;
            sub: string;
            placeholder?: string;
          }> = [
            {
              id: 'metrolist',
              badge: 'ZIP/DB',
              label: 'Metrolist Backup',
              sub: locale === 'id' ? 'Impor .zip / song.db' : 'Import .zip / song.db',
            },
            {
              id: 'youtube',
              badge: 'YT',
              label: 'YouTube Music',
              sub: locale === 'id' ? 'Link playlist publik' : 'Public playlist link',
              placeholder: 'https://music.youtube.com/playlist?list=...',
            },
            {
              id: 'spotify',
              badge: 'SP',
              label: 'Spotify',
              sub: locale === 'id' ? 'Tempel tautan Spotify' : 'Paste Spotify link',
              placeholder: 'https://open.spotify.com/playlist/...',
            },
            {
              id: 'apple',
              badge: 'AP',
              label: 'Apple Music',
              sub: locale === 'id' ? 'Tempel tautan Apple' : 'Paste Apple Music link',
              placeholder: 'https://music.apple.com/.../playlist/...',
            },
            {
              id: 'deezer',
              badge: 'DZ',
              label: 'Deezer',
              sub: locale === 'id' ? 'Tempel tautan Deezer' : 'Paste Deezer link',
              placeholder: 'https://www.deezer.com/playlist/...',
            },
            {
              id: 'tidal',
              badge: 'TD',
              label: 'Tidal',
              sub: locale === 'id' ? 'Tempel tautan Tidal' : 'Paste Tidal link',
              placeholder: 'https://tidal.com/browse/playlist/...',
            },
            {
              id: 'amazon',
              badge: 'AZ',
              label: 'Amazon Music',
              sub: locale === 'id' ? 'Link / fallback CSV' : 'Link / CSV fallback',
              placeholder: 'https://music.amazon.com/playlists/...',
            },
            {
              id: 'file',
              badge: 'FILE',
              label: locale === 'id' ? 'File atau teks' : 'File or text',
              sub: 'CSV, TSV, M3U, M3U8, JSON',
            },
          ];
          const activeMeta = sourceOptions.find((s) => s.id === importSource) ?? sourceOptions[0];
          const isLinkSource = importSource !== 'metrolist' && importSource !== 'file';

          return (
            <div className="panel-body">
              <input
                ref={metrolistInputRef}
                type="file"
                accept=".zip,.db,application/zip,application/x-sqlite3"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) onImportPlaylistFile(file);
                }}
              />
              <input
                ref={playlistFileInputRef}
                type="file"
                accept=".csv,.tsv,.m3u,.m3u8,.json,.txt,.zip,.db"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) onImportPlaylistFile(file);
                }}
              />

              <div className="playlist-import-box">
                <div className="section-heading">
                  <h2>{t.playlistPanel.pasteSectionTitle}</h2>
                  {isLinkSource && (
                    <button
                      type="button"
                      className="btn"
                      style={{ minHeight: 28, padding: '0 10px', fontSize: '0.74rem' }}
                      onClick={() => void handlePasteClipboardUrl()}
                    >
                      {t.playlistPanel.pasteFromClipboard}
                    </button>
                  )}
                </div>

                <div
                  className="playlist-source-grid"
                  role="radiogroup"
                  aria-label={t.playlistPanel.sourcePickerLabel}
                >
                  {sourceOptions.map((opt) => {
                    const selected = opt.id === importSource;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        className={`playlist-source-card ${selected ? 'is-selected' : ''}`}
                        onClick={() => {
                          setImportSource(opt.id);
                          setClipboardNotice(null);
                        }}
                      >
                        <span className="playlist-source-top">
                          <span className="playlist-source-code mono">{opt.badge}</span>
                          <span className="playlist-source-name">{opt.label}</span>
                        </span>
                        <span className="playlist-source-sub">{opt.sub}</span>
                      </button>
                    );
                  })}
                </div>

                {importSource === 'metrolist' && (
                  <div
                    className={`playlist-dropzone ${dropActive ? 'is-drop' : ''}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDropActive(true);
                    }}
                    onDragLeave={() => setDropActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDropActive(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) onImportPlaylistFile(file);
                    }}
                  >
                    <p className="panel-muted" style={{ margin: 0 }}>
                      {t.playlistPanel.metrolistHint}
                    </p>
                    <button
                      type="button"
                      className="btn btn-accent"
                      disabled={playlistImporting}
                      onClick={() => metrolistInputRef.current?.click()}
                    >
                      {playlistImporting ? t.searchPanel.importingBtn : t.playlistPanel.metrolistChooseBtn}
                    </button>
                  </div>
                )}

                {importSource === 'file' && (
                  <div
                    className={`playlist-dropzone ${dropActive ? 'is-drop' : ''}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDropActive(true);
                    }}
                    onDragLeave={() => setDropActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDropActive(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) onImportPlaylistFile(file);
                    }}
                  >
                    <div className="section-heading" style={{ gap: 8 }}>
                      <p className="panel-muted" style={{ margin: 0, flex: 1 }}>
                        {t.playlistPanel.fileHint}
                      </p>
                      <button
                        type="button"
                        className="btn btn-accent"
                        disabled={playlistImporting}
                        onClick={() => playlistFileInputRef.current?.click()}
                      >
                        {playlistImporting ? t.searchPanel.importingBtn : t.playlistPanel.fileChooseBtn}
                      </button>
                    </div>
                    <textarea
                      className="text-area"
                      rows={3}
                      value={bulkTextInput}
                      onChange={(e) => setBulkTextInput(e.target.value)}
                      placeholder={t.searchPanel.bulkPlaceholder}
                    />
                    <button
                      type="button"
                      className="btn"
                      disabled={playlistImporting || !bulkTextInput.trim()}
                      onClick={() => onImportPlaylist({ text: bulkTextInput })}
                    >
                      {playlistImporting ? t.searchPanel.bulkMatchingBtn : t.searchPanel.bulkBtn}
                    </button>
                  </div>
                )}

                {isLinkSource && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <form
                      className="search-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (playlistUrlInput.trim()) {
                          onImportPlaylist({ url: playlistUrlInput.trim() });
                        }
                      }}
                    >
                      <input
                        id="playlist-url-input"
                        type="url"
                        className="text-input"
                        placeholder={activeMeta.placeholder || t.searchPanel.playlistPlaceholder}
                        value={playlistUrlInput}
                        onChange={(e) => {
                          const v = e.target.value;
                          setPlaylistUrlInput(v);
                          const matchedMode = detectUrlMode(v);
                          if (matchedMode) setImportSource(matchedMode);
                        }}
                        aria-label={`${activeMeta.label} ${t.searchPanel.playlistAria}`}
                      />
                      <button
                        type="submit"
                        className="btn btn-accent"
                        disabled={playlistImporting || !playlistUrlInput.trim()}
                      >
                        {playlistImporting ? t.searchPanel.importingBtn : t.searchPanel.importBtn}
                      </button>
                    </form>
                    {importSource === 'amazon' && (
                      <p className="panel-muted" style={{ margin: 0 }}>
                        {t.playlistPanel.amazonHint}
                      </p>
                    )}
                  </div>
                )}

                {clipboardNotice && <p className="panel-muted">{clipboardNotice}</p>}
                {playlistStatusMsg && (
                  <div className="empty-box" role="status" style={{ padding: '9px 12px', marginTop: 2 }}>
                    {playlistStatusMsg}
                  </div>
                )}
              </div>

              <div className="section-heading">
                <h2>
                  {t.playlistPanel.savedListHeading} ({importedPlaylists.length})
                </h2>
              </div>

              {importedPlaylists.length === 0 ? (
                <div className="empty-box">{t.playlistPanel.emptyPlaylists}</div>
              ) : (
                <div className="playlist-saved-list">
                  {importedPlaylists.map((pl) => {
                    const sourceBadge = getPlaylistBadgeLabel(pl.sourceKind);
                    const isCopied = copiedPlaylistId === pl.id;
                    const isExpanded = Boolean(expandedPlaylists[pl.id]);
                    const visibleItems = isExpanded ? pl.tracks : pl.tracks.slice(0, 8);
                    return (
                      <article key={pl.id} className="playlist-card">
                        <div className="playlist-card-head">
                          <div className="playlist-card-meta">
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <span className="official-badge" style={{ marginLeft: 0 }}>
                                {sourceBadge}
                              </span>
                              <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                                {pl.tracks.length} {t.playlistPanel.tracksCountLabel}
                              </span>
                            </div>
                            <h3 className="playlist-card-title">{pl.title}</h3>
                            {pl.sourceUrl && (
                              <span
                                className="mono"
                                style={{
                                  fontSize: '0.7rem',
                                  color: 'var(--ink-muted)',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                                title={pl.sourceUrl}
                              >
                                {pl.sourceUrl}
                              </span>
                            )}
                          </div>

                          <div className="playlist-card-actions">
                            <button
                              type="button"
                              className="btn btn-accent"
                              style={{ minHeight: 34, padding: '0 12px', fontSize: '0.78rem' }}
                              disabled={pl.tracks.length === 0}
                              onClick={() => onPlayQueueAll(pl.title, pl.tracks, 0)}
                            >
                              {t.playlistPanel.playAllBtn}
                            </button>
                            {pl.sourceUrl && (
                              <button
                                type="button"
                                className={`btn ${isCopied ? 'btn-active' : ''}`}
                                style={{ minHeight: 34, padding: '0 10px', fontSize: '0.75rem' }}
                                onClick={() => void handleCopyPlaylistUrl(pl)}
                              >
                                {isCopied ? t.playlistPanel.copiedBadge : t.playlistPanel.copyLinkBtn}
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn"
                              style={{ minHeight: 34, padding: '0 10px', fontSize: '0.75rem' }}
                              onClick={() => onSavePlaylistAsMixtape(pl)}
                            >
                              {t.playlistPanel.saveToMixtapeBtn}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon"
                              aria-label={`${t.common.delete} ${pl.title}`}
                              onClick={() => onDeletePlaylist(pl.id)}
                            >
                              <TrashIcon size={15} />
                            </button>
                          </div>
                        </div>

                        {pl.tracks.length > 0 && (() => {
                          const plSelected = selectedPlaylistIds[pl.id] ?? new Set<string>();
                          return (
                            <>
                              <SelectionActionBar
                                tracks={pl.tracks}
                                selectedIds={plSelected}
                                playlists={importedPlaylists}
                                batchDownloading={batchDownloading}
                                onSelectAll={() =>
                                  setSelectedPlaylistIds((prev) => ({
                                    ...prev,
                                    [pl.id]: new Set(pl.tracks.map((tr) => tr.id)),
                                  }))
                                }
                                onClearSelection={() =>
                                  setSelectedPlaylistIds((prev) => ({ ...prev, [pl.id]: new Set() }))
                                }
                                onAddSelectedToRack={onAddSelectedToRack}
                                onAddSelectedToQueue={onAddSelectedToQueue}
                                onAddSelectedToPlaylist={onAddSelectedToPlaylist}
                                onDownloadSelected={(tracks) => onDownloadSelected(tracks, downloadFormat)}
                              />
                              <ul className="track-list" aria-label={pl.title}>
                                {visibleItems.map((item, idx) => (
                                  <li
                                    key={`${pl.id}-${item.id}-${idx}`}
                                    className={`track-row ${currentTrack?.id === item.id ? 'active' : ''}`}
                                  >
                                    <input
                                      type="checkbox"
                                      className="track-select-box"
                                      checked={plSelected.has(item.id)}
                                      aria-label={`Select ${item.title}`}
                                      onChange={() =>
                                        setSelectedPlaylistIds((prev) => ({
                                          ...prev,
                                          [pl.id]: toggleIdInSet(prev[pl.id] ?? new Set(), item.id),
                                        }))
                                      }
                                    />
                                    <button
                                      type="button"
                                      className="track-row-select"
                                      onClick={() => onPlayQueueAll(pl.title, pl.tracks, idx)}
                                    >
                                      <span className="swatch" style={{ background: item.palette.mid }}>
                                        {item.coverUrl ? (
                                          <img src={item.coverUrl} alt="" width={36} height={36} />
                                        ) : (
                                          String(idx + 1)
                                        )}
                                      </span>
                                      <span style={{ minWidth: 0 }}>
                                        <div className="track-row-title">{item.title}</div>
                                        <div className="track-row-sub">
                                          {item.artist} · {item.album}
                                        </div>
                                      </span>
                                    </button>
                                    <span className="track-row-meta mono">{formatTime(item.durationSec)}</span>
                                    <button
                                      type="button"
                                      className="btn btn-ghost btn-icon"
                                      aria-label={`Menu ${item.title}`}
                                      onClick={() => onOpenTrackMenu(item)}
                                    >
                                      <MoreVerticalIcon size={15} />
                                    </button>
                                  </li>
                                ))}
                              </ul>
                              {pl.tracks.length > 8 && (
                                <button
                                  type="button"
                                  className="btn btn-ghost playlist-expand-btn"
                                  onClick={() =>
                                    setExpandedPlaylists((prev) => ({ ...prev, [pl.id]: !isExpanded }))
                                  }
                                >
                                  {isExpanded
                                    ? `${t.playlistPanel.showLessTracks} (${pl.tracks.length})`
                                    : `${t.playlistPanel.showAllTracks} (${pl.tracks.length})`}
                                </button>
                              )}
                            </>
                          );
                        })()}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/* PANEL 1C: ACTIVE QUEUE MANAGER (UP NEXT) */}
        {activeTab === 'queue' && (
          <div className="panel-body">
            <div className="section-heading">
              <h2>
                {activeQueue
                  ? `${activeQueue.title} (${playbackList.length})`
                  : `${locale === 'id' ? 'Antrean Rak Aktif' : 'Active Rack Queue'} (${playbackList.length})`}
              </h2>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {playbackList.length > 0 && currentTrack && (
                  <button
                    type="button"
                    className="btn"
                    style={{ minHeight: 32, padding: '0 10px', fontSize: '0.75rem' }}
                    onClick={() => onStartRadio(currentTrack)}
                  >
                    {locale === 'id' ? 'Mulai Radio Lagu Ini' : 'Start Radio'}
                  </button>
                )}
                {activeQueue && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ minHeight: 32, padding: '0 10px', fontSize: '0.75rem' }}
                    onClick={onClearQueue}
                  >
                    {t.stage.clearQueueBtn}
                  </button>
                )}
              </div>
            </div>

            {playbackList.length > 0 && (
              <form
                className="search-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const title = queueSaveTitle.trim() || activeQueue?.title || 'Antrean Mixtape';
                  onSaveQueueAsPlaylist(title);
                  setQueueSaveTitle('');
                }}
              >
                <input
                  type="text"
                  className="text-input"
                  style={{ minHeight: 36, fontSize: '0.82rem' }}
                  placeholder={
                    locale === 'id'
                      ? 'Simpan antrean ini sebagai playlist baru...'
                      : 'Save this queue as a new playlist...'
                  }
                  value={queueSaveTitle}
                  onChange={(e) => setQueueSaveTitle(e.target.value)}
                />
                <button type="submit" className="btn btn-accent" style={{ minHeight: 36, fontSize: '0.76rem' }}>
                  {locale === 'id' ? '+ Simpan Playlist' : '+ Save Playlist'}
                </button>
              </form>
            )}

            {playbackList.length === 0 ? (
              <div className="empty-box">
                {locale === 'id'
                  ? 'Antrean masih kosong. Putar lagu dari Cari Lagu, Playlist, atau Rak.'
                  : 'Queue is empty. Play a track from Search, Playlists, or Rack.'}
              </div>
            ) : (
              <ul className="track-list" aria-label="Up Next Queue">
                {playbackList.map((item, idx) => {
                  const isActive = currentTrack?.id === item.id;
                  return (
                    <li key={`q-${item.id}-${idx}`} className={`track-row ${isActive ? 'active' : ''}`}>
                      <button
                        type="button"
                        className="track-row-select"
                        onClick={() =>
                          onPlayQueueAll(
                            activeQueue?.title || (locale === 'id' ? 'Antrean' : 'Queue'),
                            playbackList,
                            idx
                          )
                        }
                      >
                        <span className="swatch" style={{ background: item.palette.mid }}>
                          {isActive ? <PlayIcon size={13} /> : String(idx + 1)}
                        </span>
                        <span style={{ minWidth: 0 }}>
                          <div className="track-row-title">{item.title}</div>
                          <div className="track-row-sub">
                            {item.artist} · {item.album}
                          </div>
                        </span>
                      </button>
                      <div style={{ display: 'flex', gap: 3, alignItems: 'center' }}>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          style={{ minHeight: 28, padding: '0 6px', fontSize: '0.72rem' }}
                          disabled={idx === 0}
                          aria-label="Move up"
                          onClick={() => onMoveQueueItem(idx, idx - 1)}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          style={{ minHeight: 28, padding: '0 6px', fontSize: '0.72rem' }}
                          disabled={idx === playbackList.length - 1}
                          aria-label="Move down"
                          onClick={() => onMoveQueueItem(idx, idx + 1)}
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          style={{ minHeight: 28, padding: '0 6px', fontSize: '0.72rem' }}
                          aria-label="Remove from queue"
                          onClick={() => onRemoveQueueItem(idx)}
                        >
                          ×
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          aria-label={`Menu ${item.title}`}
                          onClick={() => onOpenTrackMenu(item)}
                        >
                          <MoreVerticalIcon size={15} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {/* PANEL 2: SEPARATED SAVED RACK VS PC DOWNLOADS (NO DUPLICATES) */}
        {activeTab === 'rack' && (
          <div className="panel-body">
            <div className="section-heading">
              <div className="segmented-toggle" role="tablist" aria-label={t.rackPanel.heading}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={rackSection === 'saved'}
                  className={`btn ${rackSection === 'saved' ? 'btn-active' : ''}`}
                  style={{ minHeight: 36, padding: '0 12px', fontSize: '0.8rem' }}
                  onClick={() => setRackSection('saved')}
                >
                  {t.rackPanel.savedTab} ({savedTracks.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={rackSection === 'downloaded'}
                  className={`btn ${rackSection === 'downloaded' ? 'btn-active' : ''}`}
                  style={{ minHeight: 36, padding: '0 12px', fontSize: '0.8rem' }}
                  onClick={() => setRackSection('downloaded')}
                >
                  {t.rackPanel.downloadedTab} ({pcFolderTracks.length})
                </button>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {visibleRackTracks.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-accent"
                    style={{ minHeight: 34, padding: '0 10px', fontSize: '0.76rem' }}
                    onClick={() =>
                      onPlayQueueAll(
                        rackSection === 'saved' ? t.rackPanel.savedTab : t.rackPanel.downloadedTab,
                        visibleRackTracks,
                        0
                      )
                    }
                  >
                    {t.rackPanel.playAllBtn}
                  </button>
                )}
                <div className="segmented-toggle" role="group" aria-label={t.rackPanel.heading}>
                  {(
                    [
                      ['spine', t.rackPanel.viewSpine],
                      ['grid', t.rackPanel.viewGrid],
                      ['3d', t.rackPanel.view3d],
                    ] as [RackViewMode, string][]
                  ).map(([mode, lbl]) => (
                    <button
                      key={mode}
                      type="button"
                      className={`btn ${rackView === mode ? 'btn-active' : ''}`}
                      style={{ minHeight: 34, padding: '0 10px', fontSize: '0.76rem' }}
                      onClick={() => onRackViewChange(mode)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                {rackSection === 'downloaded' ? (
                  <>
                    <button
                      type="button"
                      className="btn"
                      style={{ minHeight: 34, padding: '0 10px', fontSize: '0.76rem' }}
                      onClick={onSyncPcLibrary}
                    >
                      {t.rackPanel.scanFolder}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      style={{ minHeight: 34, padding: '0 10px', fontSize: '0.76rem' }}
                      onClick={onOpenPcFolder}
                    >
                      {t.rackPanel.openFolder}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="btn"
                    style={{ minHeight: 34, padding: '0 10px', fontSize: '0.76rem' }}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <UploadIcon size={14} />
                    <span>{t.rackPanel.importFile}</span>
                  </button>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*,.mp3,.flac,.wav,.m4a,.ogg,.opus"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      onImportFiles(e.target.files);
                      e.target.value = '';
                    }
                  }}
                />
              </div>
            </div>

            <p className="panel-muted" style={{ marginTop: -2 }}>
              {rackSection === 'saved' ? t.rackPanel.savedNote : t.rackPanel.downloadedNote}
            </p>

            {downloadStatusMsg && (
              <div className="empty-box" role="status" style={{ padding: '9px 12px' }}>
                {downloadStatusMsg}
              </div>
            )}

            {currentTrack && (
              <div className="skin-picker-bar">
                <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                  {t.rackPanel.activeShellLabel}
                </span>
                <div className="skin-swatches" role="group" aria-label={t.rackPanel.activeShellLabel}>
                  {CASSETTE_SKINS.map((skin) => {
                    const selected =
                      (currentTrack.cassetteSkin ?? 'walkman-a60') === skin.id &&
                      !currentTrack.customSkinImage;
                    return (
                      <button
                        key={skin.id}
                        type="button"
                        className={`skin-swatch-btn ${selected ? 'selected' : ''}`}
                        title={skin.name}
                        aria-label={skin.name}
                        aria-pressed={selected}
                        style={{
                          background: `linear-gradient(135deg, ${skin.shellBg} 60%, ${skin.stripeA} 60%, ${skin.stripeB} 100%)`,
                        }}
                        onClick={() => onChangeTrackSkin(currentTrack.id, skin.id)}
                      />
                    );
                  })}
                  {customSkins.map((cs) => (
                    <button
                      key={cs.id}
                      type="button"
                      className={`skin-swatch-btn ${currentTrack.customSkinId === cs.id ? 'selected' : ''}`}
                      title={cs.name}
                      style={{
                        backgroundImage: `url(${cs.imageDataUrl})`,
                        backgroundSize: 'cover',
                      }}
                      onClick={() => onApplyCustomSkinToTrack(currentTrack.id, cs)}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  className="btn"
                  style={{ minHeight: 28, padding: '0 8px', fontSize: '0.72rem' }}
                  onClick={() => customSkinInputRef.current?.click()}
                >
                  {t.rackPanel.customSkinBtn}
                </button>
                <input
                  ref={customSkinInputRef}
                  type="file"
                  accept=".svg,.png,.jpg,.jpeg,.webp"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      await onUploadCustomSkinFile(file);
                      e.target.value = '';
                    }
                  }}
                />
              </div>
            )}

            {visibleRackTracks.length > 0 && rackView !== '3d' && (
              <SelectionActionBar
                tracks={visibleRackTracks}
                selectedIds={selectedRackIds}
                playlists={importedPlaylists}
                batchDownloading={batchDownloading}
                onSelectAll={() => setSelectedRackIds(new Set(visibleRackTracks.map((x) => x.id)))}
                onClearSelection={() => setSelectedRackIds(new Set())}
                onAddSelectedToQueue={onAddSelectedToQueue}
                onAddSelectedToPlaylist={onAddSelectedToPlaylist}
                onDownloadSelected={
                  rackSection === 'saved'
                    ? (tracks) => onDownloadSelected(tracks, downloadFormat)
                    : undefined
                }
              />
            )}

            {visibleRackTracks.length === 0 ? (
              <div className="empty-box">
                {rackSection === 'saved'
                  ? t.rackPanel.emptyHtmlPrefix
                  : t.rackPanel.emptyDownloadedHint}
              </div>
            ) : rackView === '3d' ? (
              <ThreeCassetteRack
                tracks={visibleRackTracks}
                currentTrackId={currentTrack?.id ?? null}
                isPlaying={isPlaying}
                onSelectTrack={onSelectTrack}
                onInspectTrack={onInspectTrack3D}
              />
            ) : rackView === 'spine' ? (
              <ul className="cassette-rack-list" aria-label={t.rackPanel.heading}>
                {visibleRackTracks.map((track, idx) => {
                  const isActive = currentTrack?.id === track.id;
                  const isDownloadedAlso =
                    rackSection === 'saved' &&
                    downloadedKeys.has(normalizeSongKey(track.artist, track.title));
                  return (
                    <li key={track.id} className="cassette-rack-item">
                      <input
                        type="checkbox"
                        className="track-select-box"
                        checked={selectedRackIds.has(track.id)}
                        aria-label={`Select ${track.title}`}
                        onChange={() =>
                          setSelectedRackIds((prev) => toggleIdInSet(prev, track.id))
                        }
                      />
                      <button
                        type="button"
                        className={`cassette-spine-trigger ${isActive ? 'is-active' : ''}`}
                        onClick={() => onSelectTrack(track)}
                      >
                        <CassetteSpineRow
                          track={track}
                          index={idx}
                          active={isActive}
                          durationLabel={formatTime(track.durationSec)}
                        />
                      </button>
                      {isDownloadedAlso && (
                        <span className="offline-tag">{t.rackPanel.offlineBadge}</span>
                      )}
                      {rackSection === 'saved' && track.source === 'youtube' && !isDownloadedAlso && (
                        <button
                          type="button"
                          className="btn btn-ghost"
                          style={{ minHeight: 32, padding: '0 8px', fontSize: '0.72rem' }}
                          disabled={downloadingId === track.id}
                          onClick={() => onDownloadTrack(track, downloadFormat)}
                          title={t.rackPanel.downloadTitle}
                        >
                          {downloadingId === track.id ? '...' : 'DL'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        aria-label={`Menu ${track.title}`}
                        onClick={() => onOpenTrackMenu(track)}
                      >
                        <MoreVerticalIcon size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        aria-label={
                          rackSection === 'downloaded'
                            ? `${t.rackPanel.deletePcTitle}: ${track.title}`
                            : `${t.common.delete} ${track.title}`
                        }
                        title={rackSection === 'downloaded' ? t.rackPanel.deletePcTitle : t.common.delete}
                        onClick={() =>
                          rackSection === 'downloaded'
                            ? onDeleteDownloadedTrack(track)
                            : onDeleteTrack(track.id)
                        }
                      >
                        <TrashIcon />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="cassette-grid" role="list" aria-label={t.rackPanel.heading}>
                {visibleRackTracks.map((track, idx) => {
                  const isActive = currentTrack?.id === track.id;
                  return (
                    <div
                      key={track.id}
                      role="listitem"
                      className={`cassette-tile ${isActive ? 'is-active' : ''}`}
                    >
                      <button
                        type="button"
                        className="cassette-tile-btn"
                        onClick={() => onSelectTrack(track)}
                      >
                        <CassetteShellSvg
                          track={track}
                          index={idx}
                          isPlaying={isActive && isPlaying}
                          progress={
                            isActive && track.durationSec > 0
                              ? currentTimeSec / track.durationSec
                              : 0.3
                          }
                          compact
                        />
                      </button>
                      <button
                        type="button"
                        className="tile-delete-btn"
                        aria-label={`${t.common.delete} ${track.title}`}
                        onClick={() =>
                          rackSection === 'downloaded'
                            ? onDeleteDownloadedTrack(track)
                            : onDeleteTrack(track.id)
                        }
                      >
                        <TrashIcon size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* PANEL 3: DEDICATED MIXTAPE BUILDER */}
        {activeTab === 'mixtape' && (
          <div className="panel-body">
            <MixtapeBuilderTab
              library={library}
              mixtapes={mixtapes}
              onCreateMixtape={onCreateMixtape}
              onUpdateMixtape={onUpdateMixtape}
              onDeleteMixtape={onDeleteMixtape}
              onPlayTrack={onSelectTrack}
              onPlayAllTracks={(title, list) => onPlayQueueAll(title, list, 0)}
            />
          </div>
        )}

        {/* PANEL 4: DEDICATED LYRICS BOOKLET */}
        {activeTab === 'lyrics' && (
          <div className="panel-body">
            <JCardLyricsPanel
              currentTrack={currentTrack}
              currentTimeSec={currentTimeSec}
              lyricsLoading={lyricsLoading}
              lyricsStatusMessage={lyricsStatusMessage}
              stageLyricsOpen={stageLyricsOpen}
              onToggleStageLyrics={onToggleStageLyrics}
              onSeek={onSeek}
              onFetchLyrics={onFetchLyrics}
              onSaveLyricsText={onSaveLyricsText}
              onStampLyricLine={onStampLyricLine}
            />
          </div>
        )}

        {/* PANEL 5: DEDICATED AUDIO DSP & AMBIENT STUDIO MIXER */}
        {activeTab === 'dsp' && (
          <div className="panel-body">
            {currentTrack?.source === 'youtube' && (
              <div className="rust-note">
                {t.dspPanel.streamNotice}
              </div>
            )}

            <div className="section-heading">
              <h2>{t.dspPanel.ambientTitle}</h2>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ minHeight: 30 }}
                onClick={() => onUpdateAmbientMix({ rain: 0, roomHum: 0, vinylCrackle: 0 })}
              >
                {t.dspPanel.muteAll}
              </button>
            </div>
            <div className="control-grid">
              <div className="control-box">
                <label htmlFor="amb-rain" className="control-label">
                  <span>{t.dspPanel.rain}</span>
                  <span className="mono">{Math.round(ambientMix.rain * 100)}%</span>
                </label>
                <input
                  id="amb-rain"
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={ambientMix.rain}
                  className="range-input"
                  onChange={(e) =>
                    onUpdateAmbientMix({ ...ambientMix, rain: Number(e.target.value) })
                  }
                />
              </div>
              <div className="control-box">
                <label htmlFor="amb-hum" className="control-label">
                  <span>{t.dspPanel.roomHum}</span>
                  <span className="mono">{Math.round(ambientMix.roomHum * 100)}%</span>
                </label>
                <input
                  id="amb-hum"
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={ambientMix.roomHum}
                  className="range-input"
                  onChange={(e) =>
                    onUpdateAmbientMix({ ...ambientMix, roomHum: Number(e.target.value) })
                  }
                />
              </div>
              <div className="control-box">
                <label htmlFor="amb-vinyl" className="control-label">
                  <span>{t.dspPanel.vinylCrackle}</span>
                  <span className="mono">{Math.round(ambientMix.vinylCrackle * 100)}%</span>
                </label>
                <input
                  id="amb-vinyl"
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={ambientMix.vinylCrackle}
                  className="range-input"
                  onChange={(e) =>
                    onUpdateAmbientMix({ ...ambientMix, vinylCrackle: Number(e.target.value) })
                  }
                />
              </div>
            </div>

            <div className="section-heading">
              <h2>{t.dspPanel.eqTitle}</h2>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ minHeight: 32 }}
                onClick={() => handlePreset(EQ_PRESETS[0].bands)}
              >
                {t.dspPanel.resetFlat}
              </button>
            </div>

            <div className="preset-row" role="group" aria-label="Preset equalizer">
              {EQ_PRESETS.map((preset) => {
                const isSelected = preset.bands.every((b, idx) => b === effects.eqBands[idx]);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`btn ${isSelected ? 'btn-active' : ''}`}
                    style={{ minHeight: 34, padding: '0 10px', fontSize: '0.8rem' }}
                    onClick={() => handlePreset(preset.bands)}
                  >
                    {preset.name}
                  </button>
                );
              })}
            </div>

            <div className="eq-grid">
              {EQ_LABELS.map((label, idx) => {
                const val = effects.eqBands[idx] ?? 0;
                return (
                  <div className="eq-band" key={label}>
                    <span className="eq-val mono">{val > 0 ? `+${val}` : val}</span>
                    <div className="eq-slider-wrap">
                      <label htmlFor={`eq-${label}`} className="sr-only">
                        Equalizer {label} Hertz
                      </label>
                      <input
                        id={`eq-${label}`}
                        type="range"
                        min={-12}
                        max={12}
                        step={1}
                        value={val}
                        className="eq-slider"
                        onChange={(e) => handleEqChange(idx, Number(e.target.value))}
                      />
                    </div>
                    <span className="eq-lbl mono">{label}</span>
                  </div>
                );
              })}
            </div>

            <div className="control-grid">
              <div className="control-box">
                <label htmlFor="warmth-slider" className="control-label">
                  <span>{t.dspPanel.warmth}</span>
                  <span className="mono">{Math.round(effects.vinylWarmth * 100)}%</span>
                </label>
                <input
                  id="warmth-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={effects.vinylWarmth}
                  className="range-input"
                  onChange={(e) =>
                    onUpdateEffects({ ...effects, vinylWarmth: Number(e.target.value) })
                  }
                />
              </div>

              <div className="control-box">
                <label htmlFor="room-slider" className="control-label">
                  <span>{t.dspPanel.stereoWidth}</span>
                  <span className="mono">{Math.round(effects.stereoWidth * 100)}%</span>
                </label>
                <input
                  id="room-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={effects.stereoWidth}
                  className="range-input"
                  onChange={(e) =>
                    onUpdateEffects({ ...effects, stereoWidth: Number(e.target.value) })
                  }
                />
              </div>

              <div className="control-box">
                <label htmlFor="rate-slider" className="control-label">
                  <span>{t.dspPanel.playbackRate}</span>
                  <span className="mono">{effects.playbackRate.toFixed(2)}x</span>
                </label>
                <input
                  id="rate-slider"
                  type="range"
                  min={0.75}
                  max={1.5}
                  step={0.05}
                  value={effects.playbackRate}
                  className="range-input"
                  onChange={(e) =>
                    onUpdateEffects({ ...effects, playbackRate: Number(e.target.value) })
                  }
                />
              </div>
            </div>

            <label className="toggle-row" htmlFor="normalize-toggle">
              <span>
                <strong>{t.dspPanel.normalizeTitle}</strong>
                <span className="drop-hint" style={{ display: 'block' }}>
                  {t.dspPanel.normalizeDesc}
                </span>
              </span>
              <input
                id="normalize-toggle"
                type="checkbox"
                checked={effects.normalize}
                onChange={(e) => onUpdateEffects({ ...effects, normalize: e.target.checked })}
              />
            </label>

            <div className="control-box">
              <div className="control-label">
                <span>{t.dspPanel.sleepTitle}</span>
                <span className="mono">
                  {sleepRemainingSec !== null ? formatTime(sleepRemainingSec) : t.dspPanel.sleepOff}
                </span>
              </div>
              <div className="preset-row">
                {[null, 5, 15, 30, 60].map((mins) => (
                  <button
                    key={String(mins)}
                    type="button"
                    className={`btn ${mins === null && sleepRemainingSec === null ? 'btn-active' : ''}`}
                    style={{ minHeight: 34, padding: '0 10px', fontSize: '0.8rem' }}
                    onClick={() => onSetSleepTimer(mins)}
                  >
                    {mins === null ? t.dspPanel.sleepDisable : `${mins} ${t.dspPanel.minutesSuffix}`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* PANEL 6: DEDICATED SETTINGS, DESKTOP ENGINE & BACKUP */}
        {activeTab === 'settings' && (
          <div className="panel-body">
            <div className="section-heading">
              <h2>{t.settingsPanel.desktopHeading}</h2>
              <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                {isDesktopApp ? t.settingsPanel.electronActive : t.settingsPanel.localBrowserMode}
              </span>
            </div>

            <div className="room-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.88rem', fontWeight: 500 }}>{t.settingsPanel.languageTitle}</span>
                <div className="lang-switch" role="group" aria-label={t.topbar.languageToggleAria}>
                  <button
                    type="button"
                    className={`lang-btn ${locale === 'id' ? 'is-active' : ''}`}
                    aria-pressed={locale === 'id'}
                    onClick={() => setLocale('id')}
                  >
                    ID · Indonesia
                  </button>
                  <button
                    type="button"
                    className={`lang-btn ${locale === 'en' ? 'is-active' : ''}`}
                    aria-pressed={locale === 'en'}
                    onClick={() => setLocale('en')}
                  >
                    EN · English
                  </button>
                </div>
              </div>

              <p style={{ margin: 0, fontSize: '0.88rem' }}>
                {t.settingsPanel.downloadFolderLabel}{' '}
                <code className="mono">{downloadFolderPath || 'Music\\ALUN'}</code>
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn" onClick={onToggleTheme}>
                  {theme === 'dark' ? <ThemeSunIcon size={15} /> : <ThemeMoonIcon size={15} />}
                  <span>
                    {t.settingsPanel.themeBtnPrefix}{' '}
                    {theme === 'dark'
                      ? t.settingsPanel.themeSilverName
                      : t.settingsPanel.themeDarkName}
                  </span>
                </button>
                <button type="button" className="btn" onClick={onOpenPcFolder}>
                  {t.settingsPanel.openFolderBtn}
                </button>
                <button type="button" className="btn" onClick={onSyncPcLibrary}>
                  {t.settingsPanel.rescanFolderBtn}
                </button>
                <button type="button" className="btn" onClick={onReplayBootIntro}>
                  {t.settingsPanel.replayIntroBtn}
                </button>
                <button type="button" className="btn btn-accent" onClick={onOpenWrapped}>
                  {t.settingsPanel.openRewindBtn}
                </button>
                {isDesktopApp && (
                  <button type="button" className="btn" onClick={onToggleMiniDesklet}>
                    {t.settingsPanel.miniDeskletBtn}
                  </button>
                )}
              </div>
            </div>

            <div className="account-backup-stack">
              <div className="section-heading" style={{ marginTop: 4 }}>
                <h2>{t.settingsPanel.updatesHeading}</h2>
                {updateInfo && (
                  <span
                    className={`capability-badge ${updateInfo.hasUpdate ? 'is-warn' : 'is-ok'}`}
                  >
                    {updateInfo.hasUpdate
                      ? `${t.settingsPanel.updateReadyBadge}: v${updateInfo.latestVersion}`
                      : t.settingsPanel.upToDateBadge}
                  </span>
                )}
              </div>
              <div className="room-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', fontSize: '0.86rem' }}>
                  <span>
                    {t.settingsPanel.currentVersionLabel}{' '}
                    <strong className="mono">
                      v{updateInfo?.currentVersion || capabilities?.version || '0.7.0'}
                    </strong>
                  </span>
                  {updateInfo && (
                    <span>
                      {t.settingsPanel.latestVersionLabel}{' '}
                      <strong className="mono">v{updateInfo.latestVersion}</strong>
                    </span>
                  )}
                </div>
                {updateError && (
                  <p className="panel-muted" style={{ color: 'var(--danger)' }}>
                    {updateError}
                  </p>
                )}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-accent"
                    disabled={updateChecking}
                    onClick={onCheckUpdates}
                  >
                    {updateChecking
                      ? t.settingsPanel.checkingUpdateBtn
                      : t.settingsPanel.checkUpdateBtn}
                  </button>
                  {updateInfo?.installerUrl && updateInfo.hasUpdate && (
                    <a
                      href={updateInfo.installerUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-accent"
                      style={{ textDecoration: 'none' }}
                    >
                      {t.settingsPanel.downloadInstallerBtn}
                    </a>
                  )}
                  {updateInfo?.portableUrl && updateInfo.hasUpdate && (
                    <a
                      href={updateInfo.portableUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn"
                      style={{ textDecoration: 'none' }}
                    >
                      {t.settingsPanel.downloadPortableBtn}
                    </a>
                  )}
                  <a
                    href={updateInfo?.releaseUrl || 'https://github.com/senryudamn/alun-walkman/releases'}
                    target="_blank"
                    rel="noreferrer"
                    className="btn"
                    style={{ textDecoration: 'none' }}
                  >
                    {t.settingsPanel.openReleasePageBtn}
                  </a>
                </div>
              </div>
            </div>

            {capabilities && (
              <div className="account-backup-stack">
                <div className="section-heading" style={{ marginTop: 4 }}>
                  <h2>{t.settingsPanel.toolsHeading}</h2>
                </div>
                <div className="capability-grid">
                  <div className="capability-item">
                    <span>
                      {capabilities.ffmpegAvailable
                        ? t.settingsPanel.ffmpegReady
                        : t.settingsPanel.ffmpegMissing}
                    </span>
                    <span
                      className={`capability-badge ${capabilities.ffmpegAvailable ? 'is-ok' : 'is-warn'}`}
                    >
                      {capabilities.ffmpegAvailable ? 'READY' : 'MISSING'}
                    </span>
                  </div>
                  <div className="capability-item">
                    <span>
                      {capabilities.ytdlpAvailable
                        ? t.settingsPanel.ytdlpReady
                        : t.settingsPanel.ytdlpMissing}
                    </span>
                    <span
                      className={`capability-badge ${capabilities.ytdlpAvailable ? 'is-ok' : 'is-warn'}`}
                    >
                      {capabilities.ytdlpAvailable ? 'READY' : 'OPTIONAL'}
                    </span>
                  </div>
                  {!capabilities.ytdlpAvailable && (
                    <p className="panel-muted mono" style={{ fontSize: '0.76rem' }}>
                      {t.settingsPanel.ytdlpHint}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="account-backup-stack" style={{ marginTop: 6 }}>
              <div className="section-heading">
                <h2>{locale === 'id' ? 'Filter Konten & Artis Diblokir' : 'Content Filters & Blocked Artists'}</h2>
              </div>
              <div className="room-card">
                <label className="toggle-row" htmlFor="filter-variants-toggle">
                  <span>
                    <strong>
                      {locale === 'id'
                        ? 'Prioritaskan rilis studio (sembunyikan cover/remix)'
                        : 'Prefer official studio tracks (hide cover/remix)'}
                    </strong>
                  </span>
                  <input
                    id="filter-variants-toggle"
                    type="checkbox"
                    checked={contentFilter.hideVariants}
                    onChange={(e) =>
                      onUpdateContentFilter({ ...contentFilter, hideVariants: e.target.checked })
                    }
                  />
                </label>
                <label className="toggle-row" htmlFor="filter-explicit-toggle">
                  <span>
                    <strong>
                      {locale === 'id'
                        ? 'Sembunyikan label eksplisit (SFW Mode)'
                        : 'Hide explicit tracks (SFW Mode)'}
                    </strong>
                  </span>
                  <input
                    id="filter-explicit-toggle"
                    type="checkbox"
                    checked={contentFilter.hideExplicit}
                    onChange={(e) =>
                      onUpdateContentFilter({ ...contentFilter, hideExplicit: e.target.checked })
                    }
                  />
                </label>
                <div>
                  <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', marginBottom: 6 }}>
                    {locale === 'id'
                      ? `ARTIS DIBLOKIR (${blockedArtists.length})`
                      : `BLOCKED ARTISTS (${blockedArtists.length})`}
                  </div>
                  {blockedArtists.length === 0 ? (
                    <p className="panel-muted" style={{ margin: 0 }}>
                      {locale === 'id'
                        ? 'Belum ada artis yang diblokir. Gunakan menu ⋮ lagu untuk memblokir artis.'
                        : 'No blocked artists yet. Use a track ⋮ menu to block an artist.'}
                    </p>
                  ) : (
                    <div className="selection-playlist-chips">
                      {blockedArtists.map((art) => (
                        <button
                          key={art}
                          type="button"
                          className="btn"
                          style={{ minHeight: 30, padding: '0 10px', fontSize: '0.74rem' }}
                          onClick={() => onToggleBlockArtist(art)}
                          title={locale === 'id' ? 'Klik untuk membuka blokir' : 'Click to unblock'}
                        >
                          <BlockIcon size={13} />
                          <span>{art} ×</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <BackupVaultCard
              onExportJsonBackup={onExportJsonBackup}
              onImportJsonBackup={onImportJsonBackup}
              onSyncPcLibrary={onSyncPcLibrary}
            />

            <div className="section-heading" style={{ marginTop: 10 }}>
              <h2>{t.settingsPanel.roomTitle}</h2>
              <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                {syncMode === 'websocket'
                  ? t.settingsPanel.wsActive
                  : syncMode === 'local-tab'
                    ? t.settingsPanel.tabMode
                    : t.settingsPanel.disconnected}
              </span>
            </div>

            {!roomState ? (
              <div className="room-card">
                <p style={{ margin: 0, fontSize: '0.9rem' }}>{t.settingsPanel.roomDesc}</p>
                <button type="button" className="btn btn-accent" onClick={onCreateRoom}>
                  {t.settingsPanel.createRoomBtn}
                </button>
                <form
                  className="search-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (joinCodeInput.trim()) onJoinRoom(joinCodeInput.trim());
                  }}
                >
                  <label htmlFor="room-code-input" className="sr-only">
                    {t.settingsPanel.joinPlaceholder}
                  </label>
                  <input
                    id="room-code-input"
                    className="text-input mono"
                    placeholder={t.settingsPanel.joinPlaceholder}
                    maxLength={6}
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  />
                  <button type="submit" className="btn">
                    {t.settingsPanel.joinBtn}
                  </button>
                </form>
              </div>
            ) : (
              <div className="room-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="drop-hint">{t.settingsPanel.activeCodeLabel}</span>
                  <span className="mono" style={{ fontSize: '0.82rem' }}>
                    {roomState.listeners} {t.settingsPanel.listenersSuffix}
                  </span>
                </div>
                <p className="room-code-display">{roomState.code}</p>
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
                  {t.settingsPanel.syncingLabel} <strong>{roomState.trackTitle}</strong> (
                  {roomState.trackArtist}){roomState.lastEvent ? ` · ${roomState.lastEvent}` : ''}
                </p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => void navigator.clipboard?.writeText(roomState.code)}
                  >
                    {t.settingsPanel.copyCodeBtn}
                  </button>
                  <button type="button" className="btn" onClick={onLeaveRoom}>
                    {t.settingsPanel.leaveRoomBtn}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
};
