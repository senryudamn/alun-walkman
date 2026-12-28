import React, { useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { formatTime } from '../services/lrc';
import { fetchMusicRecommendations } from '../services/online';
import type { Track } from '../types/music';

interface RecommendationsSectionProps {
  library: Track[];
  favoriteArtists: string[];
  detectedArtists: string[];
  downloadingId: string | null;
  downloadFormat: 'mp3' | 'm4a';
  onAddFavoriteArtist: (artist: string) => void;
  onRemoveFavoriteArtist: (artist: string) => void;
  onSelectTrack: (track: Track) => void;
  onSaveToRack: (track: Track) => void;
  onDownloadTrack: (track: Track, format: 'mp3' | 'm4a') => void;
}

const GENRE_CARDS_BY_LOCALE = {
  id: [
    { id: 'indie-id', label: 'Indie Nusantara', color: '#284B70', code: 'G-01' },
    { id: 'city-pop', label: 'City Pop Klasik', color: '#7D3C5A', code: 'G-02' },
    { id: 'lofi-jazz', label: 'Lo-Fi & Jazz', color: '#2E5A4F', code: 'G-03' },
    { id: 'alt-rock', label: 'Rock Alternatif', color: '#5E3828', code: 'G-04' },
    { id: 'rnb-soul', label: 'R&B & Soul', color: '#39325C', code: 'G-05' },
    { id: 'folk-akustik', label: 'Akustik & Folk', color: '#695232', code: 'G-06' },
    { id: 'synthwave', label: 'Synthwave 80s', color: '#1F3A52', code: 'G-07' },
  ],
  en: [
    { id: 'indie-id', label: 'Indonesian Indie', color: '#284B70', code: 'G-01' },
    { id: 'city-pop', label: 'Classic City Pop', color: '#7D3C5A', code: 'G-02' },
    { id: 'lofi-jazz', label: 'Lo-Fi & Jazz', color: '#2E5A4F', code: 'G-03' },
    { id: 'alt-rock', label: 'Alternative Rock', color: '#5E3828', code: 'G-04' },
    { id: 'rnb-soul', label: 'R&B & Soul', color: '#39325C', code: 'G-05' },
    { id: 'folk-akustik', label: 'Acoustic & Folk', color: '#695232', code: 'G-06' },
    { id: 'synthwave', label: '80s Synthwave', color: '#1F3A52', code: 'G-07' },
  ],
};

const CONDITION_CARDS_BY_LOCALE = {
  id: [
    { id: 'hujan', label: 'Hujan & Santai', desc: 'Akustik hangat & tempo pelan', color: '#233B4D', code: 'M-01' },
    { id: 'fokus', label: 'Fokus Kerja / Belajar', desc: 'Groove instrumental tenang', color: '#2A4236', code: 'M-02' },
    { id: 'malam', label: 'Begadang Larut Malam', desc: 'Dream pop & soul lembut', color: '#1C2233', code: 'M-03' },
    { id: 'perjalanan', label: 'Perjalanan Sore', desc: 'City pop & ritme berkendara', color: '#6E3B2B', code: 'M-04' },
    { id: 'pagi', label: 'Pagi Penuh Energi', desc: 'Upbeat funk & groove segar', color: '#785722', code: 'M-05' },
    { id: 'nostalgia', label: 'Nostalgia Era 90-2000an', desc: 'Hits klasik kaset pita', color: '#4A2B36', code: 'M-06' },
  ],
  en: [
    { id: 'hujan', label: 'Rainy & Slow', desc: 'Warm acoustic & gentle tempo', color: '#233B4D', code: 'M-01' },
    { id: 'fokus', label: 'Deep Work / Study', desc: 'Calm instrumental grooves', color: '#2A4236', code: 'M-02' },
    { id: 'malam', label: 'Late Night Drive', desc: 'Dream pop & velvet soul', color: '#1C2233', code: 'M-03' },
    { id: 'perjalanan', label: 'Sunset Cruise', desc: 'City pop & rhythmic roads', color: '#6E3B2B', code: 'M-04' },
    { id: 'pagi', label: 'Morning Boost', desc: 'Upbeat funk & bright grooves', color: '#785722', code: 'M-05' },
    { id: 'nostalgia', label: '90s–2000s Tape Era', desc: 'Classic cassette staples', color: '#4A2B36', code: 'M-06' },
  ],
};

export const RecommendationsSection: React.FC<RecommendationsSectionProps> = ({
  library,
  favoriteArtists,
  detectedArtists,
  downloadingId,
  downloadFormat,
  onAddFavoriteArtist,
  onRemoveFavoriteArtist,
  onSelectTrack,
  onSaveToRack,
  onDownloadTrack,
}) => {
  const { locale, t } = useI18n();
  const [subMode, setSubMode] = useState<'genre' | 'mood' | 'artist'>('genre');
  const [artistInput, setArtistInput] = useState('');
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);

  const genreCards = GENRE_CARDS_BY_LOCALE[locale];
  const conditionCards = CONDITION_CARDS_BY_LOCALE[locale];
  const mergedArtists = Array.from(new Set([...favoriteArtists, ...detectedArtists]));

  const runRecommendation = async (
    mode: 'genre' | 'mood' | 'artist' | 'personalized',
    value: string,
    label: string
  ) => {
    setActiveLabel(label);
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchMusicRecommendations(mode, value, mergedArtists);
      setTracks(res.tracks);
      if (res.tracks.length === 0) {
        setErrorMsg(`${t.searchPanel.recoEmpty} (${label})`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat saran musik.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="reco-section" aria-label={t.searchPanel.recoHeading}>
      <div className="section-heading">
        <h2>{t.searchPanel.recoHeading}</h2>
        <div className="segmented-toggle" role="group" aria-label={t.searchPanel.recoHeading}>
          <button
            type="button"
            className={`btn ${subMode === 'genre' ? 'btn-active' : ''}`}
            style={{ minHeight: 30, padding: '0 9px', fontSize: '0.74rem' }}
            onClick={() => setSubMode('genre')}
          >
            {t.searchPanel.recoGenre}
          </button>
          <button
            type="button"
            className={`btn ${subMode === 'mood' ? 'btn-active' : ''}`}
            style={{ minHeight: 30, padding: '0 9px', fontSize: '0.74rem' }}
            onClick={() => setSubMode('mood')}
          >
            {t.searchPanel.recoMood}
          </button>
          <button
            type="button"
            className={`btn ${subMode === 'artist' ? 'btn-active' : ''}`}
            style={{ minHeight: 30, padding: '0 9px', fontSize: '0.74rem' }}
            onClick={() => setSubMode('artist')}
          >
            {t.searchPanel.recoArtist}
          </button>
        </div>
      </div>

      {subMode === 'genre' && (
        <div className="vintape-card-grid">
          {genreCards.map((g) => (
            <button
              key={g.id}
              type="button"
              className={`vintape-cassette-card ${activeLabel === g.label ? 'is-selected' : ''}`}
              style={{ borderLeftColor: g.color }}
              onClick={() => void runRecommendation('genre', g.id, g.label)}
            >
              <span className="vintape-code mono" style={{ background: g.color }}>
                {g.code}
              </span>
              <strong>{g.label}</strong>
              <small>{t.searchPanel.recoStudioTag}</small>
            </button>
          ))}
        </div>
      )}

      {subMode === 'mood' && (
        <div className="vintape-card-grid">
          {conditionCards.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`vintape-cassette-card ${activeLabel === c.label ? 'is-selected' : ''}`}
              style={{ borderLeftColor: c.color }}
              onClick={() => void runRecommendation('mood', c.id, c.label)}
            >
              <span className="vintape-code mono" style={{ background: c.color }}>
                {c.code}
              </span>
              <strong>{c.label}</strong>
              <small>{c.desc}</small>
            </button>
          ))}
        </div>
      )}

      {subMode === 'artist' && (
        <div className="fav-artist-box">
          <form
            className="search-form"
            onSubmit={(e) => {
              e.preventDefault();
              const clean = artistInput.trim();
              if (!clean) return;
              onAddFavoriteArtist(clean);
              setArtistInput('');
              void runRecommendation('artist', clean, clean);
            }}
          >
            <input
              type="text"
              className="text-input"
              value={artistInput}
              onChange={(e) => setArtistInput(e.target.value)}
              placeholder={t.searchPanel.recoArtistPlaceholder}
              aria-label={t.searchPanel.recoArtistPlaceholder}
            />
            <button type="submit" className="btn btn-accent">
              {t.searchPanel.recoAddArtistBtn}
            </button>
          </form>

          <div className="fav-pill-wrap">
            {mergedArtists.length > 0 && (
              <button
                type="button"
                className="chip-btn active"
                onClick={() => void runRecommendation('personalized', '', t.searchPanel.recoBlendFavsBtn)}
              >
                {t.searchPanel.recoBlendFavsBtn}
              </button>
            )}
            {mergedArtists.map((artist) => {
              const isPinned = favoriteArtists.includes(artist);
              return (
                <div key={artist} className="fav-artist-pill">
                  <button
                    type="button"
                    className={`chip-btn ${activeLabel === artist ? 'active' : ''}`}
                    onClick={() => void runRecommendation('artist', artist, artist)}
                  >
                    {artist}
                  </button>
                  {isPinned && (
                    <button
                      type="button"
                      className="icon-del-btn"
                      onClick={() => onRemoveFavoriteArtist(artist)}
                      aria-label={`${t.common.delete} ${artist}`}
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
            {mergedArtists.length === 0 && (
              <p className="panel-muted">{t.searchPanel.recoArtistEmpty}</p>
            )}
          </div>
        </div>
      )}

      {loading && (
        <div className="empty-box" role="status">
          {t.searchPanel.recoLoading}
        </div>
      )}

      {errorMsg && (
        <div className="empty-box" role="alert" style={{ borderColor: 'var(--danger)' }}>
          {errorMsg}
        </div>
      )}

      {!loading && tracks.length > 0 && (
        <div className="reco-results">
          <div className="section-heading">
            <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--accent)' }}>
              {t.searchPanel.recoResultLabel} {activeLabel?.toUpperCase()} ({tracks.length})
            </span>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ minHeight: 26, padding: '0 8px', fontSize: '0.72rem' }}
              onClick={() => setTracks([])}
            >
              {t.searchPanel.recoCloseBtn}
            </button>
          </div>
          <ul className="track-list" aria-label={activeLabel || t.searchPanel.recoHeading}>
            {tracks.slice(0, 8).map((item) => {
              const inRack = library.some((tr) => tr.id === item.id);
              return (
                <li key={item.id} className="track-row">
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
                      disabled={downloadingId === item.id}
                      onClick={() => onDownloadTrack(item, downloadFormat)}
                    >
                      {downloadingId === item.id ? '...' : t.common.download}
                    </button>
                    <button
                      type="button"
                      className={`btn ${inRack ? 'btn-active' : ''}`}
                      style={{ minHeight: 32, padding: '0 9px', fontSize: '0.73rem' }}
                      disabled={inRack}
                      onClick={() => onSaveToRack(item)}
                    >
                      {inRack ? t.common.inRack : t.common.addToRack}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
};
