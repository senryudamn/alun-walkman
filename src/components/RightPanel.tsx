import React, { useEffect, useRef, useState } from 'react';
import { CASSETTE_SKINS } from '../audio/cassetteSkins';
import { EQ_LABELS, EQ_PRESETS } from '../audio/tapeTracks';
import { useI18n } from '../i18n/I18nContext';
import { formatTime } from '../services/lrc';
import { fetchSystemCapabilities, type SystemCapabilities } from '../services/online';
import type { SyncTransportMode } from '../services/roomSync';
import type {
  AmbientMixState,
  AudioEffects,
  CassetteSkinId,
  CustomCassetteSkin,
  MixtapeCollection,
  PanelTab,
  RackViewMode,
  SearchResultState,
  SyncRoomState,
  ThemeMode,
  Track,
} from '../types/music';
import { BackupVaultCard } from './BackupVaultCard';
import { CassetteShellSvg, CassetteSpineRow } from './CassetteArtwork';
import { SearchIcon, ThemeMoonIcon, ThemeSunIcon, TrashIcon, UploadIcon } from './Icons';
import { JCardLyricsPanel } from './JCardLyricsPanel';
import { MixtapeBuilderTab } from './MixtapeBuilderTab';
import { RecommendationsSection } from './RecommendationsSection';
import { ThreeCassetteRack } from './ThreeCassetteRack';

interface RightPanelProps {
  open: boolean;
  onClose: () => void;
  activeTab: PanelTab;
  rackView: RackViewMode;
  onRackViewChange: (mode: RackViewMode) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  library: Track[];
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
  onSelectTrack: (track: Track) => void;
  onSaveYoutubeToRack: (track: Track) => void;
  onDownloadTrack: (track: Track, format: 'mp3' | 'm4a') => void;
  onSyncPcLibrary: () => void;
  onOpenPcFolder: () => void;
  onImportPlaylist: (payload: { url?: string; text?: string }) => void;
  onChangeTrackSkin: (trackId: string, skin: CassetteSkinId) => void;
  onApplyCustomSkinToTrack: (trackId: string, skin: CustomCassetteSkin) => void;
  onUploadCustomSkinFile: (file: File) => Promise<void>;
  onInspectTrack3D: (track: Track) => void;
  onDeleteTrack: (trackId: string) => void;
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

const QUICK_MOODS = ['Payung Teduh', 'Khruangbin', 'City Pop', 'Hindia', 'NIKI'];

export const RightPanel: React.FC<RightPanelProps> = ({
  open,
  onClose,
  activeTab,
  rackView,
  onRackViewChange,
  theme,
  onToggleTheme,
  library,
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
  onSelectTrack,
  onSaveYoutubeToRack,
  onDownloadTrack,
  onSyncPcLibrary,
  onOpenPcFolder,
  onImportPlaylist,
  onChangeTrackSkin,
  onApplyCustomSkinToTrack,
  onUploadCustomSkinFile,
  onInspectTrack3D,
  onDeleteTrack,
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
  const [searchInput, setSearchInput] = useState(searchState.query);
  const [playlistUrlInput, setPlaylistUrlInput] = useState('');
  const [bulkTextInput, setBulkTextInput] = useState('');
  const [showBulkText, setShowBulkText] = useState(false);
  const [downloadFormat, setDownloadFormat] = useState<'mp3' | 'm4a'>('mp3');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [capabilities, setCapabilities] = useState<SystemCapabilities | null>(null);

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

            {searchState.status === 'success' && searchState.items.length > 0 && (
              <ul className="track-list" aria-label={t.searchPanel.heading}>
                {searchState.items.map((item) => {
                  const inRack = library.some((tr) => tr.id === item.id);
                  const isDownloading = downloadingId === item.id;
                  return (
                    <li
                      key={item.id}
                      className={`track-row ${currentTrack?.id === item.id ? 'active' : ''}`}
                    >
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
                      <div style={{ display: 'flex', gap: 5 }}>
                        <button
                          type="button"
                          className="btn"
                          style={{ minHeight: 32, padding: '0 9px', fontSize: '0.73rem' }}
                          disabled={isDownloading}
                          onClick={() => onDownloadTrack(item, downloadFormat)}
                        >
                          {isDownloading ? t.common.downloading : t.common.download}
                        </button>
                        <button
                          type="button"
                          className={`btn ${inRack ? 'btn-active' : ''}`}
                          style={{ minHeight: 32, padding: '0 9px', fontSize: '0.73rem' }}
                          disabled={inRack}
                          onClick={() => onSaveYoutubeToRack(item)}
                        >
                          {inRack ? t.common.inRack : t.common.addToRack}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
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
                    className="btn btn-ghost"
                    style={{ minHeight: 28, padding: '0 8px', fontSize: '0.74rem' }}
                    onClick={() => setShowBulkText((v) => !v)}
                  >
                    {showBulkText ? t.searchPanel.modeLink : t.searchPanel.modeBulk}
                  </button>
                </div>
                {!showBulkText ? (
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
                      type="url"
                      className="text-input"
                      placeholder={t.searchPanel.playlistPlaceholder}
                      value={playlistUrlInput}
                      onChange={(e) => setPlaylistUrlInput(e.target.value)}
                      aria-label={t.searchPanel.playlistAria}
                    />
                    <button
                      type="submit"
                      className="btn btn-accent"
                      disabled={playlistImporting || !playlistUrlInput.trim()}
                    >
                      {playlistImporting ? t.searchPanel.importingBtn : t.searchPanel.importBtn}
                    </button>
                  </form>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <textarea
                      className="text-area"
                      rows={4}
                      value={bulkTextInput}
                      onChange={(e) => setBulkTextInput(e.target.value)}
                      placeholder={t.searchPanel.bulkPlaceholder}
                    />
                    <button
                      type="button"
                      className="btn btn-accent"
                      disabled={playlistImporting || !bulkTextInput.trim()}
                      onClick={() => onImportPlaylist({ text: bulkTextInput })}
                    >
                      {playlistImporting ? t.searchPanel.bulkMatchingBtn : t.searchPanel.bulkBtn}
                    </button>
                  </div>
                )}
                {playlistStatusMsg && <p className="panel-muted">{playlistStatusMsg}</p>}
              </div>
          </div>
        )}

        {/* PANEL 2: DEDICATED CASSETTE RACK */}
        {activeTab === 'rack' && (
          <div className="panel-body">
            <div className="section-heading">
              <h2>
                {t.rackPanel.heading} ({library.length})
              </h2>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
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
                  className="btn btn-accent"
                  style={{ minHeight: 34, padding: '0 10px', fontSize: '0.76rem' }}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <UploadIcon size={14} />
                  <span>{t.rackPanel.importFile}</span>
                </button>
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

            {library.length === 0 ? (
              <div className="empty-box">{t.rackPanel.emptyHtmlPrefix}</div>
            ) : rackView === '3d' ? (
              <ThreeCassetteRack
                tracks={library}
                currentTrackId={currentTrack?.id ?? null}
                isPlaying={isPlaying}
                onSelectTrack={onSelectTrack}
                onInspectTrack={onInspectTrack3D}
              />
            ) : rackView === 'spine' ? (
              <ul className="cassette-rack-list" aria-label={t.rackPanel.heading}>
                {library.map((track, idx) => {
                  const isActive = currentTrack?.id === track.id;
                  return (
                    <li key={track.id} className="cassette-rack-item">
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
                      {track.source === 'youtube' && (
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
                        aria-label={`${t.common.delete} ${track.title}`}
                        onClick={() => onDeleteTrack(track.id)}
                      >
                        <TrashIcon />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="cassette-grid" role="list" aria-label={t.rackPanel.heading}>
                {library.map((track, idx) => {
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
                        onClick={() => onDeleteTrack(track.id)}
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
