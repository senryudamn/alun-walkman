import React, { useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import type { ImportedPlaylist, Track } from '../types/music';
import { PlaylistAddIcon, QueueAddIcon } from './Icons';

interface SelectionActionBarProps {
  tracks: Track[];
  selectedIds: Set<string>;
  playlists: ImportedPlaylist[];
  batchDownloading: boolean;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onAddSelectedToRack?: (selected: Track[]) => void;
  onAddSelectedToQueue: (selected: Track[]) => void;
  onAddSelectedToPlaylist: (selected: Track[], playlistId: string | null, newTitle?: string) => void;
  onDownloadSelected?: (selected: Track[]) => void;
}

export const SelectionActionBar: React.FC<SelectionActionBarProps> = ({
  tracks,
  selectedIds,
  playlists,
  batchDownloading,
  onSelectAll,
  onClearSelection,
  onAddSelectedToRack,
  onAddSelectedToQueue,
  onAddSelectedToPlaylist,
  onDownloadSelected,
}) => {
  const { locale } = useI18n();
  const [showPlaylistPicker, setShowPlaylistPicker] = useState(false);
  const [newPlaylistTitle, setNewPlaylistTitle] = useState('');

  if (tracks.length === 0) return null;

  const selectedTracks = tracks.filter((t) => selectedIds.has(t.id));
  const selectedCount = selectedTracks.length;
  const allSelected = selectedCount > 0 && selectedCount === tracks.length;
  const downloadableCount = selectedTracks.filter((t) => t.source === 'youtube' || Boolean(t.youtubeId)).length;

  return (
    <div className="selection-toolbar" role="region" aria-label={locale === 'id' ? 'Seleksi massal lagu' : 'Bulk track selection'}>
      <div className="selection-toolbar-top">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn ${allSelected ? 'btn-active' : ''}`}
            style={{ minHeight: 30, padding: '0 10px', fontSize: '0.74rem' }}
            onClick={() => (allSelected ? onClearSelection() : onSelectAll())}
          >
            {allSelected
              ? locale === 'id'
                ? 'Batal Pilih Semua'
                : 'Unselect All'
              : locale === 'id'
                ? `Pilih Semua (${tracks.length})`
                : `Select All (${tracks.length})`}
          </button>
          {selectedCount > 0 && (
            <span className="mono selection-count-badge">
              {selectedCount} {locale === 'id' ? 'dipilih' : 'selected'}
            </span>
          )}
        </div>

        {selectedCount > 0 && (
          <div className="selection-toolbar-actions">
            <button
              type="button"
              className="btn btn-accent"
              style={{ minHeight: 30, padding: '0 10px', fontSize: '0.74rem' }}
              onClick={() => setShowPlaylistPicker((v) => !v)}
            >
              <PlaylistAddIcon size={14} />
              <span>{locale === 'id' ? '+ Ke Playlist' : '+ To Playlist'}</span>
            </button>
            {onAddSelectedToRack && (
              <button
                type="button"
                className="btn"
                style={{ minHeight: 30, padding: '0 10px', fontSize: '0.74rem' }}
                onClick={() => {
                  onAddSelectedToRack(selectedTracks);
                  onClearSelection();
                }}
              >
                {locale === 'id' ? '+ Ke Rak' : '+ To Rack'}
              </button>
            )}
            <button
              type="button"
              className="btn"
              style={{ minHeight: 30, padding: '0 10px', fontSize: '0.74rem' }}
              onClick={() => {
                onAddSelectedToQueue(selectedTracks);
                onClearSelection();
              }}
            >
              <QueueAddIcon size={14} />
              <span>{locale === 'id' ? '+ Antrean' : '+ Queue'}</span>
            </button>
            {onDownloadSelected && downloadableCount > 0 && (
              <button
                type="button"
                className="btn"
                style={{ minHeight: 30, padding: '0 10px', fontSize: '0.74rem' }}
                disabled={batchDownloading}
                onClick={() => {
                  onDownloadSelected(selectedTracks);
                  onClearSelection();
                }}
              >
                {batchDownloading
                  ? locale === 'id'
                    ? 'Mengunduh...'
                    : 'Downloading...'
                  : locale === 'id'
                    ? `Unduh (${downloadableCount})`
                    : `Download (${downloadableCount})`}
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost"
              style={{ minHeight: 30, padding: '0 8px', fontSize: '0.72rem' }}
              onClick={() => {
                setShowPlaylistPicker(false);
                onClearSelection();
              }}
            >
              {locale === 'id' ? 'Batal' : 'Clear'}
            </button>
          </div>
        )}
      </div>

      {selectedCount > 0 && showPlaylistPicker && (
        <div className="selection-playlist-popover">
          <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
            {locale === 'id'
              ? `Masukkan ${selectedCount} lagu ke playlist:`
              : `Add ${selectedCount} track(s) to playlist:`}
          </div>
          {playlists.length > 0 && (
            <div className="selection-playlist-chips">
              {playlists.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  className="btn"
                  style={{ minHeight: 28, padding: '0 10px', fontSize: '0.74rem' }}
                  onClick={() => {
                    onAddSelectedToPlaylist(selectedTracks, pl.id);
                    setShowPlaylistPicker(false);
                    onClearSelection();
                  }}
                >
                  {pl.title} ({pl.tracks.length})
                </button>
              ))}
            </div>
          )}
          <form
            className="search-form"
            onSubmit={(e) => {
              e.preventDefault();
              const clean = newPlaylistTitle.trim();
              if (!clean) return;
              onAddSelectedToPlaylist(selectedTracks, null, clean);
              setNewPlaylistTitle('');
              setShowPlaylistPicker(false);
              onClearSelection();
            }}
          >
            <input
              type="text"
              className="text-input"
              style={{ minHeight: 34, fontSize: '0.8rem' }}
              placeholder={locale === 'id' ? 'Atau buat nama playlist baru...' : 'Or create a new playlist...'}
              value={newPlaylistTitle}
              onChange={(e) => setNewPlaylistTitle(e.target.value)}
            />
            <button
              type="submit"
              className="btn btn-accent"
              style={{ minHeight: 34, padding: '0 12px', fontSize: '0.76rem' }}
              disabled={!newPlaylistTitle.trim()}
            >
              {locale === 'id' ? '+ Buat & Simpan' : '+ Create & Add'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
