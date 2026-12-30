import React, { useEffect, useState } from 'react';
import { formatTime } from '../services/lrc';
import type { DesktopWidgetState } from '../types/music';
import { NextIcon, PauseIcon, PlayIcon, PrevIcon } from './Icons';

export const MiniWidget: React.FC = () => {
  const [state, setState] = useState<DesktopWidgetState>({
    title: 'ALUN Walkman 3D',
    artist: 'Menunggu kaset',
    isPlaying: false,
    currentTimeSec: 0,
    durationSec: 0,
    theme: 'dark',
    locale: 'id',
  });

  useEffect(() => {
    document.body.classList.add('is-mini-widget-body');
    document.documentElement.setAttribute('data-theme', state.theme || 'dark');
    return () => document.body.classList.remove('is-mini-widget-body');
  }, [state.theme]);

  useEffect(() => {
    const desk = window.alunDesktop;
    if (!desk) return;
    void desk.getWidgetState?.().then((initial) => {
      if (initial && initial.title) {
        setState(initial);
      }
    });
    const off = desk.onWidgetState?.((next) => {
      setState(next);
    });
    return () => off?.();
  }, []);

  const ratio =
    state.durationSec > 0
      ? Math.max(0, Math.min(100, (((state.currentTimeSec ?? 0) / state.durationSec) * 100)))
      : 0;
  const isEn = state.locale === 'en';
  const send = (act: 'play-pause' | 'next' | 'prev' | 'restore' | 'close') => {
    window.alunDesktop?.sendWidgetAction?.(act);
  };

  return (
    <div
      className={`mini-widget-shell ${state.theme === 'light' ? 'is-light' : 'is-dark'}`}
      role="region"
      aria-label="ALUN Mini Player Widget"
    >
      <div className="mini-widget-art" title={state.title}>
        {state.coverUrl ? (
          <img src={state.coverUrl} alt="" width={60} height={60} />
        ) : (
          <div className="mini-widget-art-fallback mono">ALUN</div>
        )}
        <span
          className={`mini-widget-led ${state.isPlaying ? 'is-live' : ''}`}
          aria-hidden="true"
        />
      </div>

      <div className="mini-widget-center">
        <div className="mini-widget-meta">
          <div className="mini-widget-title" title={state.title}>
            {state.title || 'ALUN Walkman 3D'}
          </div>
          <div className="mini-widget-artist" title={state.artist}>
            {state.artist || (isEn ? 'Deck ready' : 'Dek siap')}
          </div>
        </div>

        <div className="mini-widget-lcd" aria-label="LCD Readout">
          <div className="mini-widget-lcd-top mono">
            <span className="mini-widget-lcd-state">
              {state.isPlaying
                ? isEn
                  ? 'PLAY'
                  : 'PUTAR'
                : isEn
                  ? 'PAUSE'
                  : 'JEDA'}
            </span>
            <span className={`mini-widget-bars ${state.isPlaying ? 'is-anim' : ''}`} aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
            </span>
            <span className="mini-widget-lcd-time">
              {formatTime(state.currentTimeSec ?? 0)} / {formatTime(state.durationSec)}
            </span>
          </div>
          <div className="mini-widget-progress">
            <span style={{ width: `${ratio}%` }} />
          </div>
        </div>
      </div>

      <div className="mini-widget-controls">
        <div className="mini-widget-transport">
          <button
            type="button"
            className="mini-key"
            aria-label={isEn ? 'Previous track' : 'Lagu sebelumnya'}
            onClick={() => send('prev')}
          >
            <PrevIcon size={13} />
          </button>
          <button
            type="button"
            className={`mini-key is-play ${state.isPlaying ? 'is-active' : ''}`}
            aria-label={state.isPlaying ? (isEn ? 'Pause' : 'Jeda') : isEn ? 'Play' : 'Putar'}
            onClick={() => send('play-pause')}
          >
            {state.isPlaying ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
          </button>
          <button
            type="button"
            className="mini-key"
            aria-label={isEn ? 'Next track' : 'Lagu berikutnya'}
            onClick={() => send('next')}
          >
            <NextIcon size={13} />
          </button>
        </div>

        <div className="mini-widget-window-btns">
          <button
            type="button"
            className="mini-win-btn mono"
            title={isEn ? 'Restore ALUN window' : 'Buka Jendela Penuh'}
            aria-label={isEn ? 'Restore ALUN window' : 'Buka Jendela Penuh'}
            onClick={() => send('restore')}
          >
            ↗
          </button>
          <button
            type="button"
            className="mini-win-btn mono"
            title={isEn ? 'Hide mini widget' : 'Tutup mini widget'}
            aria-label={isEn ? 'Hide mini widget' : 'Tutup mini widget'}
            onClick={() => send('close')}
          >
            ×
          </button>
        </div>
      </div>
    </div>
  );
};
