import React from 'react';
import { useI18n } from '../i18n/I18nContext';
import { formatTime } from '../services/lrc';
import type { AlbumDetail, ArtistDetail, Track } from '../types/music';
import { BlockIcon, MoreVerticalIcon, PlayIcon, RadioIcon } from './Icons';

interface CatalogDetailModalProps {
  loading: boolean;
  error: string | null;
  artistDetail: ArtistDetail | null;
  albumDetail: AlbumDetail | null;
  isArtistBlocked: (name: string) => boolean;
  onClose: () => void;
  onPlayQueue: (title: string, tracks: Track[], startIndex?: number) => void;
  onStartRadio: (track: Track) => void;
  onOpenAlbum: (albumId: string, name: string, artist: string) => void;
  onOpenArtist: (artistId: string, name: string) => void;
  onToggleBlockArtist: (artist: string) => void;
  onOpenTrackMenu: (track: Track) => void;
}

export const CatalogDetailModal: React.FC<CatalogDetailModalProps> = ({
  loading,
  error,
  artistDetail,
  albumDetail,
  isArtistBlocked,
  onClose,
  onPlayQueue,
  onStartRadio,
  onOpenAlbum,
  onOpenArtist,
  onToggleBlockArtist,
  onOpenTrackMenu,
}) => {
  const { locale } = useI18n();
  const isId = locale === 'id';

  if (!loading && !error && !artistDetail && !albumDetail) return null;

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card catalog-detail-card"
        role="dialog"
        aria-modal="true"
        aria-label={artistDetail?.name || albumDetail?.name || 'Catalog Detail'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <p className="panel-eyebrow">
              {artistDetail
                ? isId
                  ? 'PROFIL ARTIS KATALOG'
                  : 'CATALOG ARTIST'
                : isId
                  ? 'RILIS ALBUM / SINGLE'
                  : 'ALBUM / SINGLE RELEASE'}
            </p>
            <h2 className="modal-title">
              {loading
                ? isId
                  ? 'Memuat detail...'
                  : 'Loading detail...'
                : artistDetail?.name || albumDetail?.name || (isId ? 'Gagal Memuat' : 'Load Failed')}
            </h2>
          </div>
          <button type="button" className="btn" onClick={onClose}>
            {isId ? 'Tutup (Esc)' : 'Close (Esc)'}
          </button>
        </div>

        {loading && (
          <div className="empty-box">{isId ? 'Mengambil data dari katalog...' : 'Fetching catalog data...'}</div>
        )}

        {error && !loading && (
          <div className="empty-box" role="alert" style={{ borderColor: 'var(--danger)' }}>
            {error}
          </div>
        )}

        {!loading && artistDetail && (
          <div className="catalog-detail-body">
            <div className="catalog-hero-bar">
              {artistDetail.avatarUrl && (
                <img
                  src={artistDetail.avatarUrl}
                  alt={artistDetail.name}
                  className="catalog-hero-img is-round"
                  width={76}
                  height={76}
                />
              )}
              <div className="catalog-hero-actions">
                {artistDetail.topSongs.length > 0 && (
                  <>
                    <button
                      type="button"
                      className="btn btn-accent"
                      onClick={() => onPlayQueue(artistDetail.name, artistDetail.topSongs, 0)}
                    >
                      <PlayIcon size={15} />
                      <span>{isId ? 'Putar Lagu Populer' : 'Play Top Songs'}</span>
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => onStartRadio(artistDetail.topSongs[0])}
                    >
                      <RadioIcon size={15} />
                      <span>{isId ? 'Radio Artis' : 'Artist Radio'}</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className={`btn ${isArtistBlocked(artistDetail.name) ? 'btn-active' : ''}`}
                  onClick={() => onToggleBlockArtist(artistDetail.name)}
                >
                  <BlockIcon size={15} />
                  <span>
                    {isArtistBlocked(artistDetail.name)
                      ? isId
                        ? 'Buka Blokir'
                        : 'Unblock'
                      : isId
                        ? 'Blokir Artis'
                        : 'Block Artist'}
                  </span>
                </button>
              </div>
            </div>

            {artistDetail.topSongs.length > 0 && (
              <>
                <h3 className="catalog-subhead">{isId ? 'Lagu Populer' : 'Top Songs'}</h3>
                <ul className="track-list">
                  {artistDetail.topSongs.slice(0, 12).map((song, idx) => (
                    <li key={`${song.id}-${idx}`} className="track-row">
                      <button
                        type="button"
                        className="track-row-select"
                        onClick={() => onPlayQueue(artistDetail.name, artistDetail.topSongs, idx)}
                      >
                        <span className="swatch" style={{ background: song.palette.mid }}>
                          {song.coverUrl ? (
                            <img src={song.coverUrl} alt="" width={36} height={36} />
                          ) : (
                            String(idx + 1)
                          )}
                        </span>
                        <span style={{ minWidth: 0 }}>
                          <div className="track-row-title">{song.title}</div>
                          <div className="track-row-sub">{song.album}</div>
                        </span>
                      </button>
                      <span className="track-row-meta mono">{formatTime(song.durationSec)}</span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        aria-label={`Menu ${song.title}`}
                        onClick={() => onOpenTrackMenu(song)}
                      >
                        <MoreVerticalIcon size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {artistDetail.albums.length > 0 && (
              <>
                <h3 className="catalog-subhead">{isId ? 'Album & Single' : 'Albums & Singles'}</h3>
                <div className="catalog-album-grid">
                  {artistDetail.albums.map((alb) => (
                    <button
                      key={alb.albumId}
                      type="button"
                      className="catalog-album-card"
                      onClick={() => onOpenAlbum(alb.albumId, alb.name, artistDetail.name)}
                    >
                      {alb.coverUrl && (
                        <img src={alb.coverUrl} alt="" className="catalog-album-art" />
                      )}
                      <div className="catalog-album-name">{alb.name}</div>
                      <div className="catalog-album-meta mono">
                        {alb.type} {alb.year ? `· ${alb.year}` : ''}
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}

            {artistDetail.similarArtists.length > 0 && (
              <>
                <h3 className="catalog-subhead">{isId ? 'Artis Terkait' : 'Similar Artists'}</h3>
                <div className="selection-playlist-chips">
                  {artistDetail.similarArtists.map((sim) => (
                    <button
                      key={sim.artistId}
                      type="button"
                      className="btn"
                      style={{ minHeight: 32, fontSize: '0.76rem' }}
                      onClick={() => onOpenArtist(sim.artistId, sim.name)}
                    >
                      {sim.name}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {!loading && albumDetail && (
          <div className="catalog-detail-body">
            <div className="catalog-hero-bar">
              {albumDetail.coverUrl && (
                <img
                  src={albumDetail.coverUrl}
                  alt={albumDetail.name}
                  className="catalog-hero-img"
                  width={84}
                  height={84}
                />
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>{albumDetail.artist}</div>
                <div className="panel-muted">
                  {albumDetail.year ? `${albumDetail.year} · ` : ''}
                  {albumDetail.songs.length} {isId ? 'lagu' : 'tracks'}
                </div>
                <div className="catalog-hero-actions" style={{ marginTop: 8 }}>
                  <button
                    type="button"
                    className="btn btn-accent"
                    disabled={albumDetail.songs.length === 0}
                    onClick={() => onPlayQueue(albumDetail.name, albumDetail.songs, 0)}
                  >
                    <PlayIcon size={15} />
                    <span>{isId ? 'Putar Album' : 'Play Album'}</span>
                  </button>
                  {albumDetail.songs[0] && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => onStartRadio(albumDetail.songs[0])}
                    >
                      <RadioIcon size={15} />
                      <span>{isId ? 'Mulai Radio' : 'Start Radio'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <ul className="track-list">
              {albumDetail.songs.map((song, idx) => (
                <li key={`${song.id}-${idx}`} className="track-row">
                  <button
                    type="button"
                    className="track-row-select"
                    onClick={() => onPlayQueue(albumDetail.name, albumDetail.songs, idx)}
                  >
                    <span className="mono" style={{ width: 22, textAlign: 'center', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span style={{ minWidth: 0 }}>
                      <div className="track-row-title">{song.title}</div>
                      <div className="track-row-sub">{song.artist}</div>
                    </span>
                  </button>
                  <span className="track-row-meta mono">{formatTime(song.durationSec)}</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    aria-label={`Menu ${song.title}`}
                    onClick={() => onOpenTrackMenu(song)}
                  >
                    <MoreVerticalIcon size={15} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};
