import React from 'react';
import { getCassetteSkin } from '../audio/cassetteSkins';
import { useI18n } from '../i18n/I18nContext';
import type { WrappedSummary } from '../services/history';
import type { CassetteSkinId } from '../types/music';

interface WrappedModalProps {
  open: boolean;
  summary: WrappedSummary;
  onClose: () => void;
  onResetHistory: () => void;
}

export const WrappedModal: React.FC<WrappedModalProps> = ({
  open,
  summary,
  onClose,
  onResetHistory,
}) => {
  const { t } = useI18n();
  if (!open) return null;

  const favoriteSkin = summary.topSkin
    ? getCassetteSkin(summary.topSkin as CassetteSkinId, 0).name
    : t.wrappedModal.noneSkin;

  const exportPosterPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#141619';
    ctx.fillRect(0, 0, 1080, 1350);

    ctx.fillStyle = '#D86A3B';
    ctx.fillRect(0, 0, 1080, 18);

    ctx.fillStyle = '#F2EFE9';
    ctx.font = '700 32px monospace';
    ctx.fillText(`ALUN REWIND · 26 DESEMBER ${summary.year}`, 72, 102);

    ctx.font = '700 64px Georgia, serif';
    ctx.fillText('Rekap Kaset & Dengar', 72, 182);

    ctx.fillStyle = '#B5B1A8';
    ctx.font = '500 28px sans-serif';
    ctx.fillText(
      `${summary.totalMinutes} menit didengar · ${summary.totalPlays} kali putar · ${summary.uniqueTracks} lagu unik`,
      72,
      238
    );

    ctx.strokeStyle = '#313640';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(72, 278);
    ctx.lineTo(1008, 278);
    ctx.stroke();

    ctx.fillStyle = '#D86A3B';
    ctx.font = '700 26px monospace';
    ctx.fillText('TOP 5 LAGU DI DEK ALUN', 72, 340);

    summary.topTracks.forEach((t, i) => {
      const y = 408 + i * 92;
      ctx.fillStyle = '#F2EFE9';
      ctx.font = '700 34px Georgia, serif';
      ctx.fillText(`${i + 1}. ${t.title.slice(0, 34)}`, 72, y);
      ctx.fillStyle = '#B5B1A8';
      ctx.font = '500 24px monospace';
      ctx.fillText(`${t.artist} · ${t.minutes} mnt (${t.plays}x)`, 116, y + 34);
    });

    ctx.fillStyle = '#D86A3B';
    ctx.font = '700 26px monospace';
    ctx.fillText('KETERANGAN ANALOG', 72, 920);

    ctx.fillStyle = '#F2EFE9';
    ctx.font = '600 30px sans-serif';
    ctx.fillText(`Skin Favorit : ${favoriteSkin}`, 72, 978);
    ctx.fillText(`Waktu Puncak : ${summary.peakWindowLabel}`, 72, 1028);
    if (summary.topArtists[0]) {
      ctx.fillText(
        `Artis Teratas : ${summary.topArtists[0].artist} (${summary.topArtists[0].minutes} mnt)`,
        72,
        1078
      );
    }

    ctx.fillStyle = '#737985';
    ctx.font = '600 22px monospace';
    ctx.fillText('DICETAK LANGSUNG DARI DATA PUTAR AKTUAL · ALUN DESKTOP', 72, 1272);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `ALUN-Rewind-26Des-${summary.year}.png`;
    a.click();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="ALUN Rewind 26 Desember"
      onClick={onClose}
    >
      <div className="modal-card rewind-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <p className="panel-eyebrow">
              {summary.isDecember26
                ? `${t.wrappedModal.eyebrowToday} · ${summary.year}`
                : `${t.wrappedModal.eyebrowDefault} · ${summary.year}`}
            </p>
            <h2 className="modal-title">{t.wrappedModal.title}</h2>
          </div>
          <button type="button" className="chip-btn" onClick={onClose}>
            {t.common.closeEsc}
          </button>
        </div>

        {!summary.hasData ? (
          <div className="empty-rack-card">
            <p>{t.wrappedModal.emptyTitle}</p>
            <p className="panel-muted">{t.wrappedModal.emptyDesc}</p>
          </div>
        ) : (
          <div className="rewind-body">
            <div className="rewind-stat-grid">
              <div className="rewind-stat">
                <span className="rewind-stat-label">{t.wrappedModal.totalMin}</span>
                <strong className="rewind-stat-value">
                  {summary.totalMinutes} {t.wrappedModal.minUnit}
                </strong>
              </div>
              <div className="rewind-stat">
                <span className="rewind-stat-label">{t.wrappedModal.totalPlays}</span>
                <strong className="rewind-stat-value">{summary.totalPlays}x</strong>
              </div>
              <div className="rewind-stat">
                <span className="rewind-stat-label">{t.wrappedModal.uniqueTracks}</span>
                <strong className="rewind-stat-value">{summary.uniqueTracks}</strong>
              </div>
              <div className="rewind-stat">
                <span className="rewind-stat-label">{t.wrappedModal.favSkin}</span>
                <strong className="rewind-stat-value">{favoriteSkin}</strong>
              </div>
            </div>

            <div className="rewind-columns">
              <section className="rewind-box">
                <h3>{t.wrappedModal.topTracks}</h3>
                <ol className="rewind-rank-list">
                  {summary.topTracks.map((tr, idx) => (
                    <li key={tr.trackId}>
                      <span className="rewind-rank-num">{idx + 1}</span>
                      <div className="rewind-rank-info">
                        <strong>{tr.title}</strong>
                        <span>
                          {tr.artist} · {tr.minutes} {t.wrappedModal.minUnit} · {tr.plays}{' '}
                          {t.wrappedModal.playsUnit}
                        </span>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="rewind-box">
                <h3>{t.wrappedModal.topArtists}</h3>
                <ol className="rewind-rank-list">
                  {summary.topArtists.map((a, idx) => (
                    <li key={a.artist}>
                      <span className="rewind-rank-num">{idx + 1}</span>
                      <div className="rewind-rank-info">
                        <strong>{a.artist}</strong>
                        <span>
                          {a.minutes} {t.wrappedModal.minUnit} · {a.plays} {t.wrappedModal.playsUnit}
                        </span>
                      </div>
                    </li>
                  ))}
                </ol>
                <p className="rewind-peak-note">
                  {t.wrappedModal.peakHour} <strong>{summary.peakWindowLabel}</strong>
                </p>
              </section>
            </div>

            <div className="rewind-footer">
              <button type="button" className="chip-btn active" onClick={exportPosterPng}>
                {t.wrappedModal.exportPoster}
              </button>
              <button
                type="button"
                className="chip-btn"
                onClick={onResetHistory}
                title={t.wrappedModal.resetHistory}
              >
                {t.wrappedModal.resetHistory}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
