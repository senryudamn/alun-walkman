import React, { useEffect, useRef, useState } from 'react';
import type { AlunAudioEngine } from '../audio/engine';
import { useI18n } from '../i18n/I18nContext';
import { formatTime } from '../services/lrc';
import { romanizeLyricsBatch } from '../services/online';
import type { LyricsCandidate, Track } from '../types/music';

interface StageLyricsDeckProps {
  track: Track;
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  activeLyricIdx: number;
  lyricsLoading: boolean;
  lyricsStatusMessage: string | null;
  lyricsOffsetMs: number;
  lyricsCandidates: LyricsCandidate[];
  engineRef: React.MutableRefObject<AlunAudioEngine | null>;
  onSeek: (sec: number) => void;
  onChangeOffset: (nextOffsetMs: number) => void;
  onSelectProvider: (candidate: LyricsCandidate) => void;
  onOpenShareModal: () => void;
  onFetchLyrics: () => void;
  onOpenLyricsPanel: () => void;
}

const BAR_COUNT = 14;

export const StageLyricsDeck: React.FC<StageLyricsDeckProps> = ({
  track,
  isPlaying,
  currentTimeSec,
  durationSec,
  activeLyricIdx,
  lyricsLoading,
  lyricsStatusMessage,
  lyricsOffsetMs,
  lyricsCandidates,
  engineRef,
  onSeek,
  onChangeOffset,
  onSelectProvider,
  onOpenShareModal,
  onFetchLyrics,
  onOpenLyricsPanel,
}) => {
  const { locale, t } = useI18n();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const activeRowRef = useRef<HTMLButtonElement | null>(null);
  const [eqLevels, setEqLevels] = useState<number[]>(() => new Array(BAR_COUNT).fill(0.14));
  const [liveClockMs, setLiveClockMs] = useState(() => currentTimeSec * 1000 + lyricsOffsetMs);
  const [audioPulse, setAudioPulse] = useState(0);
  const [showRomanized, setShowRomanized] = useState(false);
  const [showTranslated, setShowTranslated] = useState(false);
  const [assistLoading, setAssistLoading] = useState(false);
  const [assistData, setAssistData] = useState<{
    trackId: string;
    locale: string;
    romanized: string[];
    translated: string[];
  } | null>(null);

  useEffect(() => {
    setShowRomanized(false);
    setShowTranslated(false);
    setAssistData(null);
  }, [track.id]);

  // Keep smooth interpolation anchor when currentTimeSec or offset updates
  const syncAnchorRef = useRef({ baseTimeMs: currentTimeSec * 1000, atPerf: performance.now() });
  useEffect(() => {
    syncAnchorRef.current = { baseTimeMs: currentTimeSec * 1000, atPerf: performance.now() };
    setLiveClockMs(currentTimeSec * 1000 + lyricsOffsetMs);
  }, [currentTimeSec, lyricsOffsetMs]);

  const ensureLyricsAssist = async () => {
    if (
      assistData &&
      assistData.trackId === track.id &&
      assistData.locale === locale
    ) {
      return;
    }
    const texts = (track.lyrics ?? []).map((l) => l.text);
    if (texts.length === 0) return;
    setAssistLoading(true);
    try {
      const res = await romanizeLyricsBatch(texts, locale);
      setAssistData({
        trackId: track.id,
        locale,
        romanized: res.romanized,
        translated: res.translated,
      });
    } catch {
      // Ignore network hiccup
    } finally {
      setAssistLoading(false);
    }
  };

  useEffect(() => {
    if (!activeRowRef.current) return;
    activeRowRef.current.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }, [activeLyricIdx, track.id]);

  useEffect(() => {
    if (!isPlaying) {
      setEqLevels(new Array(BAR_COUNT).fill(0.14));
      setAudioPulse(0);
      return;
    }
    let rafId = 0;
    let lastEqTick = 0;
    const hasWordTiming = (track.lyrics ?? []).some((l) => Array.isArray(l.words) && l.words.length > 0);

    const tick = (now: number) => {
      if (hasWordTiming) {
        const elapsed = now - syncAnchorRef.current.atPerf;
        setLiveClockMs(syncAnchorRef.current.baseTimeMs + elapsed + lyricsOffsetMs);
      }

      if (now - lastEqTick >= 70) {
        lastEqTick = now;
        const engine = engineRef.current;
        const data = engine?.getVisualizerData();
        setAudioPulse(data?.peak ?? 0);
        const next: number[] = [];
        let hasLiveSignal = false;
        if (data?.freq) {
          for (let i = 0; i < BAR_COUNT; i += 1) {
            const idx = Math.min(data.freq.length - 1, Math.floor((i / BAR_COUNT) * 32));
            const raw = (data.freq[idx] ?? 0) / 255;
            if (raw > 0.02) hasLiveSignal = true;
            next.push(Math.max(0.14, Math.min(1, raw * 1.15)));
          }
        }
        if (!hasLiveSignal) {
          const phase = now * 0.0045;
          for (let i = 0; i < BAR_COUNT; i += 1) {
            next.push(0.22 + 0.36 * Math.abs(Math.sin(phase + i * 0.58)));
          }
        }
        setEqLevels(next);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, engineRef, track.lyrics, lyricsOffsetMs]);

  const lyrics = track.lyrics ?? [];
  const hasTimedLines = lyrics.some((l) => l.timeMs > 0);
  const currentLine = activeLyricIdx >= 0 ? lyrics[activeLyricIdx] : null;
  const nextLine =
    activeLyricIdx >= 0 && activeLyricIdx + 1 < lyrics.length ? lyrics[activeLyricIdx + 1] : null;

  let lineProgress = 0;
  if (currentLine) {
    const startSec = currentLine.timeMs / 1000;
    const endSec = nextLine ? nextLine.timeMs / 1000 : Math.max(durationSec || startSec + 4, startSec + 4);
    const span = Math.max(0.8, endSec - startSec);
    lineProgress = Math.max(0, Math.min(1, (liveClockMs / 1000 - startSec) / span));
  }

  return (
    <div
      className="stage-lyrics-card"
      role="region"
      aria-label={t.stage.lyricsLabel}
      style={{
        ['--lyric-accent' as string]: track.palette?.accent || '#d86a3b',
        ['--lyric-glow' as string]: (0.12 + audioPulse * 0.32).toFixed(2),
      }}
    >
      {track.coverUrl && (
        <div
          className="stage-lyrics-backdrop"
          style={{ backgroundImage: `url(${track.coverUrl})` }}
          aria-hidden="true"
        />
      )}
      <div className="stage-lyrics-scrim" aria-hidden="true" />

      {/* Top J-Card Telemetry Header */}
      <div className="stage-lyrics-head">
        <div className="stage-lyrics-track">
          <div className="stage-lyrics-thumb">
            {track.coverUrl ? (
              <img src={track.coverUrl} alt="" width={36} height={36} />
            ) : (
              <span className="mono">{(track.sideLabel || 'A').slice(0, 1)}</span>
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="stage-lyrics-title">{track.title}</div>
            <div className="stage-lyrics-artist">
              {track.artist} · {track.lyricsProvider ? track.lyricsProvider.toUpperCase() : track.sideLabel || 'SIDE A'}
            </div>
          </div>
        </div>

        <div className="stage-lyrics-telemetry">
          <div className="stage-lyrics-eq" aria-hidden="true">
            {eqLevels.map((lvl, idx) => (
              <span
                key={idx}
                className="stage-lyrics-eq-bar"
                style={{ transform: `scaleY(${lvl.toFixed(2)})` }}
              />
            ))}
          </div>
          {lyrics.length > 0 && (
            <>
              <button
                type="button"
                className={`chip-btn ${showRomanized ? 'active' : ''}`}
                disabled={assistLoading}
                onClick={() => {
                  const next = !showRomanized;
                  setShowRomanized(next);
                  if (next) void ensureLyricsAssist();
                }}
                title={locale === 'id' ? 'Romanisasi aksara ke Latin' : 'Romanize script'}
              >
                {assistLoading && showRomanized ? '...' : 'Romaji'}
              </button>
              <button
                type="button"
                className={`chip-btn ${showTranslated ? 'active' : ''}`}
                disabled={assistLoading}
                onClick={() => {
                  const next = !showTranslated;
                  setShowTranslated(next);
                  if (next) void ensureLyricsAssist();
                }}
                title={locale === 'id' ? 'Terjemahkan lirik' : 'Translate lyrics'}
              >
                {locale === 'id' ? 'Terjemah' : 'Translate'}
              </button>
            </>
          )}
          <button
            type="button"
            className="chip-btn"
            onClick={onOpenShareModal}
            title={locale === 'id' ? 'Bagikan kartu/klip lirik' : 'Share lyric card or clip'}
          >
            {locale === 'id' ? 'Bagikan' : 'Share'}
          </button>
          {lyrics.length > 0 && (
            <span className="mono stage-lyrics-count">
              {String(Math.max(1, activeLyricIdx + 1)).padStart(2, '0')}/
              {String(lyrics.length).padStart(2, '0')}
            </span>
          )}
        </div>
      </div>

      {/* Main Teleprompter Viewport */}
      {lyrics.length > 0 ? (
        <div ref={scrollContainerRef} className="stage-lyrics-viewport">
          <div className="stage-lyrics-pad" />
          {lyrics.map((line, idx) => {
            const isActive = idx === activeLyricIdx;
            const distance = activeLyricIdx >= 0 ? Math.abs(idx - activeLyricIdx) : idx;
            const toneClass = isActive
              ? 'is-active'
              : distance === 1
                ? 'is-near'
                : idx < activeLyricIdx
                  ? 'is-past'
                  : 'is-upcoming';

            const lineSec = line.timeMs / 1000;
            const words = Array.isArray(line.words) ? line.words : [];

            return (
              <button
                key={`${line.timeMs}-${idx}`}
                ref={isActive ? activeRowRef : undefined}
                type="button"
                className={`stage-lyric-line ${toneClass}`}
                onClick={() => {
                  if (hasTimedLines || lineSec > 0) {
                    onSeek(Math.max(0, lineSec - lyricsOffsetMs / 1000));
                  }
                }}
                title={
                  hasTimedLines
                    ? locale === 'id'
                      ? `Lompat ke ${formatTime(lineSec)}`
                      : `Jump to ${formatTime(lineSec)}`
                    : undefined
                }
              >
                {hasTimedLines && (
                  <span className="stage-lyric-stamp mono">{formatTime(lineSec)}</span>
                )}
                <span className="stage-lyric-copy-wrap">
                  <span className="stage-lyric-copy">
                    {isActive && words.length > 0
                      ? words.map((w, wi) => {
                          const wPassed = liveClockMs >= w.timeMs;
                          const wProgress = Math.max(
                            0,
                            Math.min(1, (liveClockMs - w.timeMs) / Math.max(120, w.durationMs))
                          );
                          return (
                            <span
                              key={`${wi}-${w.timeMs}`}
                              className={`lyric-word ${wPassed ? 'is-lit' : ''}`}
                              style={{
                                opacity: wPassed ? 0.55 + wProgress * 0.45 : 0.42,
                              }}
                            >
                              {w.text}
                            </span>
                          );
                        })
                      : line.text || '♪'}
                    {isActive && hasTimedLines && (
                      <span
                        className="stage-lyric-sweep"
                        style={{ transform: `scaleX(${lineProgress.toFixed(3)})` }}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  {showRomanized && assistData?.romanized[idx] && (
                    <span className="stage-lyric-sub mono">{assistData.romanized[idx]}</span>
                  )}
                  {showTranslated && assistData?.translated[idx] && (
                    <span className="stage-lyric-sub stage-lyric-trans">
                      {assistData.translated[idx]}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
          <div className="stage-lyrics-pad" />
        </div>
      ) : (
        <div className="stage-lyrics-empty">
          <p className="stage-lyric-now" style={{ fontSize: '1.15rem' }}>
            {lyricsLoading
              ? t.stage.lyricsFetching
              : lyricsStatusMessage || t.stage.lyricsUnavailable}
          </p>
          {!lyricsLoading && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button type="button" className="btn btn-accent" onClick={onFetchLyrics}>
                {t.lyricsPanel.fetchBtn}
              </button>
              <button type="button" className="btn" onClick={onOpenLyricsPanel}>
                {t.lyricsPanel.editText}
              </button>
              <button type="button" className="btn" onClick={onOpenShareModal}>
                {locale === 'id' ? 'Bagikan Kaset' : 'Share Card'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Subtle Footer Calibration Rule: Sync Offset & Multi-Provider Switcher */}
      <div className="stage-lyrics-foot mono">
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <span>SYNC:</span>
          <button
            type="button"
            className="chip-btn"
            style={{ minHeight: 20, padding: '0 6px', fontSize: '0.62rem' }}
            onClick={() => onChangeOffset(lyricsOffsetMs - 250)}
          >
            -0.25s
          </button>
          <span>{(lyricsOffsetMs / 1000).toFixed(2)}s</span>
          <button
            type="button"
            className="chip-btn"
            style={{ minHeight: 20, padding: '0 6px', fontSize: '0.62rem' }}
            onClick={() => onChangeOffset(lyricsOffsetMs + 250)}
          >
            +0.25s
          </button>
          {lyricsOffsetMs !== 0 && (
            <button
              type="button"
              className="chip-btn"
              style={{ minHeight: 20, padding: '0 6px', fontSize: '0.62rem' }}
              onClick={() => onChangeOffset(0)}
            >
              Reset
            </button>
          )}
          {lyricsCandidates.length > 1 &&
            lyricsCandidates.map((cand) => (
              <button
                key={cand.provider}
                type="button"
                className={`chip-btn ${track.lyricsProvider === cand.provider ? 'active' : ''}`}
                style={{ minHeight: 20, padding: '0 6px', fontSize: '0.62rem' }}
                onClick={() => onSelectProvider(cand)}
              >
                {cand.providerLabel}
              </button>
            ))}
        </div>
        <span>
          {formatTime(currentTimeSec)} / {formatTime(durationSec)}
        </span>
      </div>
    </div>
  );
};
