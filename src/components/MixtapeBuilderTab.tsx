import React, { useMemo, useState } from 'react';
import { CASSETTE_SKINS, getCassetteSkin } from '../audio/cassetteSkins';
import { useI18n } from '../i18n/I18nContext';
import { computeMixtapeSideStats } from '../services/history';
import { formatTime } from '../services/lrc';
import type { CassetteSkinId, MixtapeCollection, MixtapeLength, Track } from '../types/music';

interface MixtapeBuilderTabProps {
  library: Track[];
  mixtapes: MixtapeCollection[];
  onCreateMixtape: (m: MixtapeCollection) => void;
  onUpdateMixtape: (m: MixtapeCollection) => void;
  onDeleteMixtape: (id: string) => void;
  onPlayTrack: (track: Track) => void;
  onPlayAllTracks?: (title: string, tracks: Track[]) => void;
}

export const MixtapeBuilderTab: React.FC<MixtapeBuilderTabProps> = ({
  library,
  mixtapes,
  onCreateMixtape,
  onUpdateMixtape,
  onDeleteMixtape,
  onPlayTrack,
  onPlayAllTracks,
}) => {
  const { t } = useI18n();
  const [selectedId, setSelectedId] = useState<string>(() => mixtapes[0]?.id || '');
  const [newTitle, setNewTitle] = useState('');
  const [newLength, setNewLength] = useState<MixtapeLength>(60);
  const [newSkin, setNewSkin] = useState<CassetteSkinId>('walkman-a60');
  const [targetSide, setTargetSide] = useState<'A' | 'B'>('A');

  const tracksById = useMemo(() => {
    const map = new Map<string, Track>();
    library.forEach((t) => map.set(t.id, t));
    return map;
  }, [library]);

  const activeMixtape =
    mixtapes.find((m) => m.id === selectedId) || mixtapes[0] || null;

  const sideAStats = useMemo(
    () =>
      activeMixtape
        ? computeMixtapeSideStats(activeMixtape.sideA, tracksById, activeMixtape.tapeLength)
        : null,
    [activeMixtape, tracksById]
  );

  const sideBStats = useMemo(
    () =>
      activeMixtape
        ? computeMixtapeSideStats(activeMixtape.sideB, tracksById, activeMixtape.tapeLength)
        : null,
    [activeMixtape, tracksById]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim() || `Mixtape #${mixtapes.length + 1}`;
    const item: MixtapeCollection = {
      id: `mix-${Date.now()}`,
      title,
      tapeLength: newLength,
      skinId: newSkin,
      sideA: [],
      sideB: [],
      createdAt: Date.now(),
    };
    onCreateMixtape(item);
    setSelectedId(item.id);
    setNewTitle('');
  };

  const addTrackToSide = (trackId: string) => {
    if (!activeMixtape) return;
    if (targetSide === 'A') {
      if (activeMixtape.sideA.includes(trackId)) return;
      onUpdateMixtape({ ...activeMixtape, sideA: [...activeMixtape.sideA, trackId] });
    } else {
      if (activeMixtape.sideB.includes(trackId)) return;
      onUpdateMixtape({ ...activeMixtape, sideB: [...activeMixtape.sideB, trackId] });
    }
  };

  const removeFromSide = (side: 'A' | 'B', trackId: string) => {
    if (!activeMixtape) return;
    if (side === 'A') {
      onUpdateMixtape({
        ...activeMixtape,
        sideA: activeMixtape.sideA.filter((id) => id !== trackId),
      });
    } else {
      onUpdateMixtape({
        ...activeMixtape,
        sideB: activeMixtape.sideB.filter((id) => id !== trackId),
      });
    }
  };

  const exportJCardPng = () => {
    if (!activeMixtape || !sideAStats || !sideBStats) return;
    const skin = getCassetteSkin(activeMixtape.skinId, 0);
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 820;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = skin.labelBg;
    ctx.fillRect(0, 0, 1200, 820);

    ctx.fillStyle = skin.shellBg;
    ctx.fillRect(0, 0, 1200, 118);
    ctx.fillStyle = skin.stripeA;
    ctx.fillRect(0, 110, 1200, 12);

    ctx.fillStyle = '#F2EFE9';
    ctx.font = '700 42px Georgia, serif';
    ctx.fillText(activeMixtape.title, 48, 72);
    ctx.font = '700 24px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`ALUN C-${activeMixtape.tapeLength} MIXTAPE`, 1152, 72);

    ctx.textAlign = 'left';
    const drawSideColumn = (label: string, tracks: Track[], offsetX: number) => {
      ctx.fillStyle = '#D86A3B';
      ctx.font = '700 26px monospace';
      ctx.fillText(label, offsetX, 184);

      ctx.strokeStyle = 'rgba(20, 22, 26, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(offsetX, 200);
      ctx.lineTo(offsetX + 510, 200);
      ctx.stroke();

      tracks.slice(0, 10).forEach((t, i) => {
        const y = 248 + i * 50;
        ctx.fillStyle = skin.labelInk;
        ctx.font = '600 23px sans-serif';
        const line = `${String(i + 1).padStart(2, '0')}. ${t.title.slice(0, 28)} (${formatTime(t.durationSec)})`;
        ctx.fillText(line, offsetX, y);
      });
    };

    drawSideColumn(`SIDE A (${formatTime(sideAStats.usedSec)})`, sideAStats.tracks, 48);
    drawSideColumn(`SIDE B (${formatTime(sideBStats.usedSec)})`, sideBStats.tracks, 636);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${activeMixtape.title.replace(/[^a-zA-Z0-9_-]/g, '_')}-JCard.png`;
    a.click();
  };

  return (
    <div className="panel-section mixtape-panel">
      <div className="section-head">
        <span className="section-title">{t.mixtapePanel.heading}</span>
        {activeMixtape && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {onPlayAllTracks && (sideAStats?.tracks.length || sideBStats?.tracks.length) ? (
              <button
                type="button"
                className="btn btn-accent"
                style={{ minHeight: 32, padding: '0 10px', fontSize: '0.78rem' }}
                onClick={() =>
                  onPlayAllTracks(activeMixtape.title, [
                    ...(sideAStats?.tracks ?? []),
                    ...(sideBStats?.tracks ?? []),
                  ])
                }
              >
                {t.mixtapePanel.playAllBtn}
              </button>
            ) : null}
            <button type="button" className="chip-btn active" onClick={exportJCardPng}>
              {t.mixtapePanel.exportJCard}
            </button>
          </div>
        )}
      </div>

      <form className="mixtape-create-form" onSubmit={handleCreate}>
        <input
          type="text"
          className="text-input"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder={t.mixtapePanel.titlePlaceholder}
          aria-label={t.mixtapePanel.titlePlaceholder}
        />
        <select
          className="mixtape-select"
          value={newLength}
          onChange={(e) => setNewLength(Number(e.target.value) as MixtapeLength)}
          aria-label="Tape length"
        >
          <option value={45}>C-45 (22.5 {t.mixtapePanel.minPerSide})</option>
          <option value={60}>C-60 (30 {t.mixtapePanel.minPerSide})</option>
          <option value={90}>C-90 (45 {t.mixtapePanel.minPerSide})</option>
        </select>
        <select
          className="mixtape-select"
          value={newSkin}
          onChange={(e) => setNewSkin(e.target.value as CassetteSkinId)}
          aria-label="Mixtape skin"
        >
          {CASSETTE_SKINS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <button type="submit" className="primary-btn">
          {t.mixtapePanel.createBtn}
        </button>
      </form>

      {mixtapes.length > 0 && (
        <div className="mixtape-pill-row">
          {mixtapes.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`chip-btn ${activeMixtape?.id === m.id ? 'active' : ''}`}
              onClick={() => setSelectedId(m.id)}
            >
              {m.title} · C-{m.tapeLength}
            </button>
          ))}
        </div>
      )}

      {!activeMixtape ? (
        <div className="empty-rack-card">
          <p>{t.mixtapePanel.emptyHint}</p>
        </div>
      ) : (
        <>
          <div className="mixtape-sides-grid">
            {([
              { key: 'A' as const, stats: sideAStats },
              { key: 'B' as const, stats: sideBStats },
            ]).map(({ key, stats }) => (
              <div
                key={key}
                className={`mixtape-side-card ${targetSide === key ? 'is-target' : ''}`}
              >
                <div className="mixtape-side-head">
                  <button
                    type="button"
                    className={`chip-btn ${targetSide === key ? 'active' : ''}`}
                    onClick={() => setTargetSide(key)}
                  >
                    Side {key} {targetSide === key ? '(Target)' : ''}
                  </button>
                  {stats && (
                    <span className={`mixtape-cap ${stats.overLimit ? 'is-over' : ''}`}>
                      {formatTime(stats.usedSec)} / {formatTime(stats.budgetSec)} ({stats.fillPct}%)
                    </span>
                  )}
                </div>
                {stats && (
                  <div className="mixtape-meter">
                    <div
                      className={`mixtape-meter-fill ${stats.overLimit ? 'is-over' : ''}`}
                      style={{ width: `${stats.fillPct}%` }}
                    />
                  </div>
                )}
                <div className="mixtape-side-tracks">
                  {stats?.tracks.length === 0 ? (
                    <p className="panel-muted">Side {key} {t.mixtapePanel.sideEmpty}</p>
                  ) : (
                    stats?.tracks.map((tr, idx) => (
                      <div key={tr.id} className="mixtape-row">
                        <button
                          type="button"
                          className="mixtape-row-play"
                          onClick={() => onPlayTrack(tr)}
                        >
                          <span>{idx + 1}. {tr.title}</span>
                          <small>{formatTime(tr.durationSec)}</small>
                        </button>
                        <button
                          type="button"
                          className="icon-del-btn"
                          onClick={() => removeFromSide(key, tr.id)}
                          aria-label={`${t.common.delete} ${tr.title}`}
                        >
                          ×
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mixtape-picker">
            <div className="section-head">
              <span className="section-title">{t.mixtapePanel.insertToSide} {targetSide}</span>
              <button
                type="button"
                className="chip-btn"
                onClick={() => onDeleteMixtape(activeMixtape.id)}
              >
                {t.mixtapePanel.deleteMixtape}
              </button>
            </div>
            {library.length === 0 ? (
              <p className="panel-muted">{t.mixtapePanel.rackEmptyHint}</p>
            ) : (
              <div className="mixtape-pick-list">
                {library.map((tr) => (
                  <button
                    key={tr.id}
                    type="button"
                    className="mixtape-pick-item"
                    onClick={() => addTrackToSide(tr.id)}
                  >
                    <span>+ Side {targetSide}</span>
                    <strong>{tr.title}</strong>
                    <small>{tr.artist}</small>
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
