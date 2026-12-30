import React from 'react';
import { useI18n } from '../i18n/I18nContext';
import { getApiBaseUrl } from '../services/online';
import type { Track } from '../types/music';

interface StageVideoDeckProps {
  track: Track | null;
  startSec: number;
  autoplay: boolean;
  onSwitchTo3d: () => void;
}

export const StageVideoDeck: React.FC<StageVideoDeckProps> = ({
  track,
  startSec,
  autoplay,
  onSwitchTo3d,
}) => {
  const { locale } = useI18n();
  const isId = locale === 'id';
  const videoId = track?.youtubeId || (track?.id.startsWith('yt-') ? track.id.replace(/^yt-/, '') : '');

  if (!track || !videoId) {
    return (
      <div className="stage-video-card">
        <div className="stage-video-empty">
          <p className="panel-muted">
            {track
              ? isId
                ? 'Trek lokal / MP3 tidak memiliki video musik. Gunakan mode Dek 3D atau Dek 2D.'
                : 'Local MP3/FLAC files do not carry a music video. Switch back to 3D or 2D Deck.'
              : isId
                ? 'Pilih atau putar lagu dari katalog terlebih dahulu untuk menonton video musik.'
                : 'Select a catalog track to watch its official music video here.'}
          </p>
          <button type="button" className="btn btn-accent" onClick={onSwitchTo3d}>
            {isId ? 'Kembali ke Dek 3D' : 'Return to 3D Deck'}
          </button>
        </div>
      </div>
    );
  }

  const base = getApiBaseUrl();
  const playerUrl = `${base}/api/yt/player?v=${encodeURIComponent(videoId)}&video=1&autoplay=${
    autoplay ? '1' : '0'
  }&start=${Math.max(0, Math.floor(startSec))}`;

  return (
    <div className="stage-video-card">
      <div className="stage-video-frame-wrap">
        <iframe
          key={`${videoId}-vid`}
          src={playerUrl}
          title={`${track.title} — ${track.artist}`}
          className="stage-video-iframe"
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
        />
      </div>
      <div className="stage-video-bar mono">
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          VIDEO · {track.title} — {track.artist}
        </span>
        <button type="button" className="chip-btn" onClick={onSwitchTo3d}>
          {isId ? 'Kembali Audio 3D' : 'Audio 3D Deck'}
        </button>
      </div>
    </div>
  );
};
