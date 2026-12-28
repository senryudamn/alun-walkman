import React, { useEffect, useRef, useState } from 'react';
import type { AlunAudioEngine } from '../audio/engine';
import { useI18n } from '../i18n/I18nContext';
import type { Track } from '../types/music';

interface VisualizerDeckProps {
  engineRef: React.MutableRefObject<AlunAudioEngine | null>;
  isPlaying: boolean;
  track: Track | null;
}

export const VisualizerDeck: React.FC<VisualizerDeckProps> = ({ engineRef, isPlaying, track }) => {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [scopeMode, setScopeMode] = useState<'spectrum' | 'wave'>('spectrum');
  const [peakPct, setPeakPct] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let lastMeterUpdate = 0;

    const draw = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(200, Math.floor(rect.width));
      const height = Math.max(80, Math.floor(rect.height));

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const styles = getComputedStyle(document.documentElement);
      const bg = styles.getPropertyValue('--canvas-bg').trim() || '#101113';
      const inkMuted = styles.getPropertyValue('--border-strong').trim() || '#464b55';
      const accent = styles.getPropertyValue('--accent').trim() || '#d86a3b';

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Subtle reference midline
      ctx.strokeStyle = inkMuted;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.4;
      ctx.beginPath();
      ctx.moveTo(0, Math.floor(height / 2) + 0.5);
      ctx.lineTo(width, Math.floor(height / 2) + 0.5);
      ctx.stroke();
      ctx.globalAlpha = 1;

      const engine = engineRef.current;
      const data = engine
        ? engine.getVisualizerData()
        : { freq: new Uint8Array(64), wave: new Uint8Array(128).fill(128), peak: 0 };

      if (scopeMode === 'spectrum') {
        const bars = 40;
        const maxBin = Math.min(data.freq.length - 1, 56);
        const gap = 3;
        const barWidth = Math.max(2, (width - gap * (bars - 1)) / bars);

        for (let i = 0; i < bars; i += 1) {
          // Logarithmic-like mapping so bass, mids, and upper harmonics stay expressive
          const t = i / (bars - 1);
          const binIdx = Math.min(maxBin, Math.floor(Math.pow(t, 1.45) * maxBin));
          const val = data.freq[binIdx] ?? 0;
          const boosted = Math.min(1, (val / 255) * (1 + t * 0.45));
          const norm = isPlaying ? boosted : 0.04;
          const h = Math.max(3, norm * (height - 16));
          const x = i * (barWidth + gap);
          const y = height - h - 4;
          ctx.fillStyle = norm > 0.56 ? accent : inkMuted;
          ctx.fillRect(x, y, barWidth, h);
        }
      } else {
        ctx.strokeStyle = isPlaying ? accent : inkMuted;
        ctx.lineWidth = 2;
        ctx.beginPath();
        const len = data.wave.length;
        for (let i = 0; i < len; i += 1) {
          const v = data.wave[i] / 128.0;
          const y = (v * height) / 2;
          const x = (i / (len - 1)) * width;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      if (now - lastMeterUpdate > 85) {
        lastMeterUpdate = now;
        setPeakPct(Math.round(data.peak * 100));
      }

      if (isPlaying && !reducedMotion) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw(performance.now());
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [engineRef, isPlaying, scopeMode, track?.id]);

  return (
    <div className="analyzer-card">
      <div className="analyzer-head">
        <span className="mono">
          {track?.source === 'youtube'
            ? t.stage.streamMode
            : scopeMode === 'spectrum'
              ? t.stage.fftMode
              : t.stage.scopeMode}
        </span>
        <div role="group" aria-label={t.stage.spectrum} style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className={`btn ${scopeMode === 'spectrum' ? 'btn-active' : ''}`}
            style={{ minHeight: 30, padding: '0 10px', fontSize: '0.75rem' }}
            onClick={() => setScopeMode('spectrum')}
          >
            {t.stage.spectrum}
          </button>
          <button
            type="button"
            className={`btn ${scopeMode === 'wave' ? 'btn-active' : ''}`}
            style={{ minHeight: 30, padding: '0 10px', fontSize: '0.75rem' }}
            onClick={() => setScopeMode('wave')}
          >
            {t.stage.wave}
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        className="analyzer-canvas"
        aria-label="Visualisasi frekuensi dan gelombang audio secara langsung"
      />

      <div className="meter-row mono">
        <span>PEAK</span>
        <div className="vu-track" aria-hidden="true">
          <div className="vu-fill" style={{ width: `${peakPct}%` }} />
        </div>
        <span>{peakPct}%</span>
      </div>
    </div>
  );
};
