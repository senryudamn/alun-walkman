import React, { useEffect, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { formatTime } from '../services/lrc';
import { findFallbackCandidates } from '../services/online';
import type { ImportedPlaylist, Track } from '../types/music';
import {
  AlbumIcon,
  ArtistIcon,
  BlockIcon,
  EditIcon,
  HeartIcon,
  PinIcon,
  PlaylistAddIcon,
  PlayNextIcon,
  QueueAddIcon,
  RadioIcon,
  ShareIcon,
  ThumbDownIcon,
  TrashIcon,
  UploadIcon,
} from './Icons';

interface SongActionSheetProps {
  track: Track | null;
  onClose: () => void;
  isLiked: boolean;
  isDisliked: boolean;
  isInRack: boolean;
  isDownloaded: boolean;
  isPinnedSpeedDial: boolean;
  isArtistBlocked: boolean;
  playlists: ImportedPlaylist[];
  onToggleLike: (track: Track) => void;
  onStartRadio: (track: Track) => void;
  onAddToPlaylist: (track: Track, playlistId: string | null, newTitle?: string) => void;
  onPlayNext: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onTogglePinSpeedDial: (track: Track) => void;
  onToggleLibraryRack: (track: Track) => void;
  onToggleDislike: (track: Track) => void;
  onToggleBlockArtist: (artist: string) => void;
  onDownloadOrDeleteOffline: (track: Track) => void;
  onEditMetadata: (trackId: string, nextTitle: string, nextArtist: string) => void;
  onViewArtist: (track: Track) => void;
  onViewAlbum: (track: Track) => void;
  onOpenShareModal: (track: Track) => void;
  onSwitchAudioSource: (track: Track, newSourceTrack: Track) => void;
}

export const SongActionSheet: React.FC<SongActionSheetProps> = ({
  track,
  onClose,
  isLiked,
  isDisliked,
  isInRack,
  isDownloaded,
  isPinnedSpeedDial,
  isArtistBlocked,
  playlists,
  onToggleLike,
  onStartRadio,
  onAddToPlaylist,
  onPlayNext,
  onAddToQueue,
  onTogglePinSpeedDial,
  onToggleLibraryRack,
  onToggleDislike,
  onToggleBlockArtist,
  onDownloadOrDeleteOffline,
  onEditMetadata,
  onViewArtist,
  onViewAlbum,
  onOpenShareModal,
  onSwitchAudioSource,
}) => {
  const { locale } = useI18n();
  const [subMode, setSubMode] = useState<'none' | 'playlist' | 'edit' | 'details' | 'sources'>('none');
  const [newPlTitle, setNewPlTitle] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editArtist, setEditArtist] = useState('');
  const [altSources, setAltSources] = useState<Track[]>([]);
  const [altLoading, setAltLoading] = useState(false);
  const [altError, setAltError] = useState<string | null>(null);

  useEffect(() => {
    setSubMode('none');
    setNewPlTitle('');
    setEditTitle(track?.title || '');
    setEditArtist(track?.artist || '');
    setAltSources([]);
    setAltLoading(false);
    setAltError(null);
  }, [track?.id, track?.title, track?.artist]);

  useEffect(() => {
    if (!track) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [track, onClose]);

  if (!track) return null;

  const isId = locale === 'id';

  const handleLoadAltSources = async () => {
    if (subMode === 'sources') {
      setSubMode('none');
      return;
    }
    setSubMode('sources');
    setAltLoading(true);
    setAltError(null);
    try {
      const exclude = track.youtubeId ? [track.youtubeId] : [];
      const list = await findFallbackCandidates(
        track.title,
        track.artist,
        exclude,
        track.durationSec || 0
      );
      setAltSources(list);
    } catch (err) {
      setAltError(err instanceof Error ? err.message : 'Gagal memuat alternatif audio.');
    } finally {
      setAltLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="song-sheet-card"
        role="dialog"
        aria-modal="true"
        aria-label={`${track.title} — ${track.artist}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="song-sheet-handle" aria-hidden="true" />

        {/* Header: Art, Title, Artist & Like Button */}
        <div className="song-sheet-head">
          <div className="song-sheet-thumb" style={{ background: track.palette.mid }}>
            {track.coverUrl ? (
              <img src={track.coverUrl} alt="" width={50} height={50} />
            ) : (
              <span className="mono">{track.title.slice(0, 1)}</span>
            )}
          </div>
          <div className="song-sheet-meta">
            <h3 className="song-sheet-title">{track.title}</h3>
            <p className="song-sheet-artist">
              {track.artist} · {formatTime(track.durationSec)}
            </p>
          </div>
          <button
            type="button"
            className={`song-sheet-heart ${isLiked ? 'is-liked' : ''}`}
            aria-label={isId ? 'Sukai lagu' : 'Like song'}
            aria-pressed={isLiked}
            onClick={() => onToggleLike(track)}
          >
            <HeartIcon size={18} filled={isLiked} />
          </button>
        </div>

        {/* Row 1: 3 Primary Action Tiles (Start Radio, Add to Playlist, Share) */}
        <div className="song-sheet-tri-grid">
          <button
            type="button"
            className="song-sheet-tri-btn"
            onClick={() => {
              onStartRadio(track);
              onClose();
            }}
          >
            <RadioIcon size={18} />
            <span>{isId ? 'Mulai radio' : 'Start radio'}</span>
          </button>

          <button
            type="button"
            className={`song-sheet-tri-btn ${subMode === 'playlist' ? 'is-open' : ''}`}
            onClick={() => setSubMode((m) => (m === 'playlist' ? 'none' : 'playlist'))}
          >
            <PlaylistAddIcon size={18} />
            <span>{isId ? 'Tambah ke playlist' : 'Add to playlist'}</span>
          </button>

          <button
            type="button"
            className="song-sheet-tri-btn"
            onClick={() => {
              onOpenShareModal(track);
              onClose();
            }}
          >
            <ShareIcon size={18} />
            <span>{isId ? 'Bagikan Lirik' : 'Share Lyric Card'}</span>
          </button>
        </div>

        {subMode === 'playlist' && (
          <div className="song-sheet-subbox">
            {playlists.length > 0 && (
              <div className="selection-playlist-chips">
                {playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    className="btn"
                    style={{ minHeight: 30, padding: '0 10px', fontSize: '0.75rem' }}
                    onClick={() => {
                      onAddToPlaylist(track, pl.id);
                      onClose();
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
                if (!newPlTitle.trim()) return;
                onAddToPlaylist(track, null, newPlTitle.trim());
                onClose();
              }}
            >
              <input
                type="text"
                className="text-input"
                style={{ minHeight: 34, fontSize: '0.8rem' }}
                placeholder={isId ? 'Buat playlist baru...' : 'New playlist name...'}
                value={newPlTitle}
                onChange={(e) => setNewPlTitle(e.target.value)}
              />
              <button
                type="submit"
                className="btn btn-accent"
                style={{ minHeight: 34, padding: '0 12px', fontSize: '0.76rem' }}
                disabled={!newPlTitle.trim()}
              >
                + {isId ? 'Buat' : 'Create'}
              </button>
            </form>
          </div>
        )}

        {/* Row 2: Queue Actions (Play Next / Add to Queue) */}
        <div className="song-sheet-duo-grid">
          <button
            type="button"
            className="song-sheet-duo-btn"
            onClick={() => {
              onPlayNext(track);
              onClose();
            }}
          >
            <PlayNextIcon size={16} />
            <span>{isId ? 'Putar berikutnya' : 'Play next'}</span>
          </button>
          <button
            type="button"
            className="song-sheet-duo-btn"
            onClick={() => {
              onAddToQueue(track);
              onClose();
            }}
          >
            <QueueAddIcon size={16} />
            <span>{isId ? 'Tambah ke antrean' : 'Add to queue'}</span>
          </button>
        </div>

        {/* Row 3+: Vertical Metrolist Action List */}
        <div className="song-sheet-list">
          <button
            type="button"
            className="song-sheet-row"
            onClick={() => {
              onTogglePinSpeedDial(track);
              onClose();
            }}
          >
            <PinIcon size={16} />
            <span>
              {isPinnedSpeedDial
                ? isId
                  ? 'Lepas dari Speed dial'
                  : 'Unpin from Speed dial'
                : isId
                  ? 'Pin ke Speed dial'
                  : 'Pin to Speed dial'}
            </span>
          </button>

          <button
            type="button"
            className="song-sheet-row"
            onClick={() => {
              onToggleLibraryRack(track);
              onClose();
            }}
          >
            <UploadIcon size={16} />
            <span>
              {isInRack
                ? isId
                  ? 'Hapus dari Rak Tersimpan'
                  : 'Remove from library'
                : isId
                  ? 'Simpan ke Rak Kaset'
                  : 'Add to library'}
            </span>
          </button>

          <button
            type="button"
            className="song-sheet-row"
            onClick={() => {
              onToggleDislike(track);
              onClose();
            }}
          >
            <ThumbDownIcon size={16} />
            <span>
              {isDisliked
                ? isId
                  ? 'Batalkan Tidak Sukai lagu'
                  : 'Remove dislike'
                : isId
                  ? 'Tidak sukai lagu'
                  : 'Dislike song'}
            </span>
          </button>

          <button
            type="button"
            className="song-sheet-row"
            onClick={() => {
              onToggleBlockArtist(track.artist);
              onClose();
            }}
          >
            <BlockIcon size={16} />
            <span>
              {isArtistBlocked
                ? isId
                  ? `Buka blokir ${track.artist}`
                  : `Unblock ${track.artist}`
                : isId
                  ? `Blokir artis (${track.artist})`
                  : `Block artist (${track.artist})`}
            </span>
          </button>

          {(track.source === 'youtube' || isDownloaded) && (
            <button
              type="button"
              className="song-sheet-row"
              onClick={() => {
                onDownloadOrDeleteOffline(track);
                onClose();
              }}
            >
              {isDownloaded ? <TrashIcon size={16} /> : <UploadIcon size={16} />}
              <span>
                {isDownloaded
                  ? isId
                    ? 'Hapus unduhan'
                    : 'Delete download'
                  : isId
                    ? 'Unduh ke Music/ALUN'
                    : 'Download offline'}
              </span>
            </button>
          )}

          <button
            type="button"
            className="song-sheet-row"
            onClick={() => setSubMode((m) => (m === 'edit' ? 'none' : 'edit'))}
          >
            <EditIcon size={16} />
            <span className="song-sheet-row-col">
              <span>{isId ? 'Ubah' : 'Edit'}</span>
              <small>{isId ? 'Edit judul lagu dan artis' : 'Edit song title and artist'}</small>
            </span>
          </button>

          {subMode === 'edit' && (
            <form
              className="song-sheet-subbox"
              onSubmit={(e) => {
                e.preventDefault();
                if (!editTitle.trim() || !editArtist.trim()) return;
                onEditMetadata(track.id, editTitle.trim(), editArtist.trim());
                onClose();
              }}
            >
              <input
                type="text"
                className="text-input"
                style={{ minHeight: 34, fontSize: '0.82rem' }}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder={isId ? 'Judul lagu' : 'Song title'}
              />
              <input
                type="text"
                className="text-input"
                style={{ minHeight: 34, fontSize: '0.82rem' }}
                value={editArtist}
                onChange={(e) => setEditArtist(e.target.value)}
                placeholder={isId ? 'Nama artis' : 'Artist name'}
              />
              <button
                type="submit"
                className="btn btn-accent"
                style={{ minHeight: 34, fontSize: '0.78rem' }}
              >
                {isId ? 'Simpan Perubahan' : 'Save Changes'}
              </button>
            </form>
          )}

          <button
            type="button"
            className="song-sheet-row song-sheet-row-group"
            onClick={() => {
              onViewArtist(track);
              onClose();
            }}
          >
            <ArtistIcon size={16} />
            <span className="song-sheet-row-col">
              <span>{isId ? 'Lihat artis' : 'View artist'}</span>
              <small>{track.artist}</small>
            </span>
          </button>

          <button
            type="button"
            className="song-sheet-row"
            onClick={() => {
              onViewAlbum(track);
              onClose();
            }}
          >
            <AlbumIcon size={16} />
            <span className="song-sheet-row-col">
              <span>{isId ? 'Lihat album' : 'View album'}</span>
              <small>{track.album}</small>
            </span>
          </button>

          <button
            type="button"
            className="song-sheet-row"
            onClick={() => setSubMode((m) => (m === 'details' ? 'none' : 'details'))}
          >
            <span className="mono" style={{ fontSize: '0.72rem', width: 16, textAlign: 'center' }}>
              i
            </span>
            <span className="song-sheet-row-col">
              <span>{isId ? 'Detail teknis lagu' : 'Song details'}</span>
              <small>{track.source.toUpperCase()} · {track.youtubeId || track.downloadedFileName || track.id}</small>
            </span>
          </button>

          {track.source === 'youtube' && (
            <button
              type="button"
              className="song-sheet-row"
              onClick={() => void handleLoadAltSources()}
            >
              <RadioIcon size={16} />
              <span className="song-sheet-row-col">
                <span>
                  {isId ? 'Salah lagu? Pilih sumber audio lain' : 'Wrong audio? Switch source'}
                </span>
                <small>
                  {isId
                    ? `Cari versi resmi berdurasi ±${formatTime(track.durationSec)}`
                    : `Find verified alternatives around ${formatTime(track.durationSec)}`}
                </small>
              </span>
            </button>
          )}

          {subMode === 'sources' && (
            <div className="song-sheet-subbox">
              {altLoading && (
                <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                  {isId ? 'Mencari sumber audio resmi yang cocok...' : 'Searching matching official sources...'}
                </div>
              )}
              {altError && (
                <div style={{ fontSize: '0.76rem', color: 'var(--danger)' }}>{altError}</div>
              )}
              {!altLoading && !altError && altSources.length === 0 && (
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                  {isId
                    ? 'Tidak ada sumber alternatif dengan durasi yang cocok (±8 dtk).'
                    : 'No matching duration alternatives found (±8s).'}
                </div>
              )}
              {!altLoading && altSources.length > 0 && (
                <div className="song-sheet-source-list">
                  {altSources.map((cand) => (
                    <button
                      key={cand.id}
                      type="button"
                      className="song-sheet-source-item"
                      onClick={() => {
                        onSwitchAudioSource(track, cand);
                        onClose();
                      }}
                    >
                      <span className="song-sheet-source-title">{cand.title}</span>
                      <span className="mono song-sheet-source-meta">
                        {cand.artist} · {formatTime(cand.durationSec)} · {cand.youtubeId}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {subMode === 'details' && (
            <div className="song-sheet-subbox mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
              <div>ID: {track.youtubeId || track.id}</div>
              <div>SOURCE: {track.source} ({track.mimeType || 'MP3 192k / YT Stream'})</div>
              {track.downloadedFilePath && <div>PATH: {track.downloadedFilePath}</div>}
              {track.fileSizeBytes ? <div>SIZE: {(track.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB</div> : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
