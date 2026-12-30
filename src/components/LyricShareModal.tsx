import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AlunAudioEngine } from '../audio/engine';
import { getCassetteSkin } from '../audio/cassetteSkins';
import { useI18n } from '../i18n/I18nContext';
import { formatTime } from '../services/lrc';
import { romanizeLyricsBatch } from '../services/online';
import type { Track } from '../types/music';

interface LyricShareModalProps {
  track: Track | null;
  activeLyricIdx: number;
  currentTimeSec: number;
  engineRef: React.MutableRefObject<AlunAudioEngine | null>;
  onClose: () => void;
}

type ShareRatio = '9:16' | '4:5' | '1:1';
type ShareStyle = 'cassette' | 'liner' | 'velvet';

const RATIO_DIMS: Record<ShareRatio, { w: number; h: number }> = {
  '9:16': { w: 720, h: 1280 },
  '4:5': { w: 720, h: 900 },
  '1:1': { w: 760, h: 760 },
};

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const rows: string[] = [];
  let line = '';
  for (const w of words) {
    const candidate = line ? `${line} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      if (line) rows.push(line);
      line = w;
    }
  }
  if (line) rows.push(line);
  return rows;
}

export const LyricShareModal: React.FC<LyricShareModalProps> = ({
  track,
  activeLyricIdx,
  currentTimeSec,
  engineRef,
  onClose,
}) => {
  const { locale } = useI18n();
  const isId = locale === 'id';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const coverImgRef = useRef<HTMLImageElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);

  const [ratio, setRatio] = useState<ShareRatio>('9:16');
  const [styleMode, setStyleMode] = useState<ShareStyle>('cassette');
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [customQuote, setCustomQuote] = useState('');
  const [includeRomaji, setIncludeRomaji] = useState(false);
  const [romajiLines, setRomajiLines] = useState<string[]>([]);
  const [coverReadyTick, setCoverReadyTick] = useState(0);
  const [recordingClip, setRecordingClip] = useState(false);
  const [recordSecLeft, setRecordSecLeft] = useState(0);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  // Initialize selected 3 lines centered around active lyric
  useEffect(() => {
    if (!track) return;
    const lyrics = track.lyrics ?? [];
    if (lyrics.length === 0) {
      setSelectedIndices([]);
      setCustomQuote(`${track.title} — ${track.artist}`);
      return;
    }
    const center = activeLyricIdx >= 0 ? activeLyricIdx : 0;
    const start = Math.max(0, Math.min(lyrics.length - 1, center));
    const end = Math.min(lyrics.length, start + 3);
    const picks: number[] = [];
    for (let i = start; i < end; i += 1) picks.push(i);
    setSelectedIndices(picks);
    setCustomQuote('');
  }, [track?.id, activeLyricIdx]);

  // Load cover image safely via local backend proxy (CORS-clean for canvas export!)
  useEffect(() => {
    coverImgRef.current = null;
    if (!track?.coverUrl) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      coverImgRef.current = img;
      setCoverReadyTick((t) => t + 1);
    };
    img.src = track.coverUrl;
  }, [track?.coverUrl]);

  // Optional Romanization fetch when toggle enabled
  useEffect(() => {
    if (!includeRomaji || !track || track.lyrics.length === 0) return;
    let cancelled = false;
    void romanizeLyricsBatch(
      track.lyrics.map((l) => l.text),
      locale
    )
      .then((res) => {
        if (!cancelled) setRomajiLines(res.romanized);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [includeRomaji, track?.id, locale]);

  const chosenLines = useMemo(() => {
    if (!track) return [];
    const sorted = [...selectedIndices].sort((a, b) => a - b);
    const raw = sorted
      .map((idx) => ({
        idx,
        text: track.lyrics[idx]?.text || '',
        romaji: romajiLines[idx] || '',
        timeMs: track.lyrics[idx]?.timeMs ?? 0,
      }))
      .filter((x) => Boolean(x.text));
    if (raw.length > 0) return raw;
    if (customQuote.trim()) {
      return customQuote
        .trim()
        .split(/\r?\n/)
        .slice(0, 5)
        .map((line, i) => ({ idx: i, text: line, romaji: '', timeMs: Math.round(currentTimeSec * 1000) }));
    }
    return [{ idx: 0, text: `${track.title} — ${track.artist}`, romaji: '', timeMs: 0 }];
  }, [track, selectedIndices, customQuote, romajiLines, currentTimeSec]);

  const drawFrame = useCallback(
    (phaseRad: number, activeSubIdx = -1, pulse = 0.25) => {
      const canvas = canvasRef.current;
      if (!canvas || !track) return;
      const { w, h } = RATIO_DIMS[ratio];
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const skin = getCassetteSkin(track.cassetteSkin, 0);
      const cover = coverImgRef.current;
      const accent = track.palette?.accent || '#d86a3b';

      // 1. Backdrop per style
      if (styleMode === 'velvet') {
        ctx.fillStyle = '#120e0c';
        ctx.fillRect(0, 0, w, h);
        if (cover) {
          ctx.save();
          ctx.globalAlpha = 0.28;
          ctx.filter = 'blur(36px)';
          ctx.drawImage(cover, -40, -40, w + 80, h + 80);
          ctx.restore();
        }
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, 'rgba(18, 14, 12, 0.45)');
        grad.addColorStop(1, 'rgba(14, 11, 10, 0.92)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      } else if (styleMode === 'liner') {
        ctx.fillStyle = '#EFE9DD';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(42, 34, 28, 0.14)';
        ctx.lineWidth = 2;
        ctx.strokeRect(24, 24, w - 48, h - 48);
      } else {
        // Cassette Shell style
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#1C1714');
        grad.addColorStop(1, '#100D0C');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.08 + pulse * 0.1;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.28, w * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      const isLightText = styleMode !== 'liner';
      const inkMain = isLightText ? '#F6F1E8' : '#241D18';
      const inkSub = isLightText ? '#B9AEA1' : '#6A5E53';

      // 2. Top Walkman Cassette Visual Header
      const padX = Math.round(w * 0.08);
      const topY = Math.round(h * 0.075);
      const cardW = w - padX * 2;

      if (styleMode === 'cassette') {
        const shellH = Math.round(Math.min(220, cardW * 0.52));
        ctx.fillStyle = skin.shellBg;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(padX, topY, cardW, shellH, 18);
        ctx.fill();
        ctx.stroke();

        // Top stripe band
        ctx.fillStyle = skin.stripeA;
        ctx.fillRect(padX + 20, topY + 20, cardW - 40, 10);
        ctx.fillStyle = skin.stripeB;
        ctx.fillRect(padX + 20, topY + 32, cardW - 40, 6);

        // Cassette Window with Cover + Rotating Reels
        const winW = Math.round(cardW * 0.72);
        const winH = Math.round(shellH * 0.5);
        const winX = padX + (cardW - winW) / 2;
        const winY = topY + Math.round(shellH * 0.3);
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(winX, winY, winW, winH, 10);
        ctx.clip();
        ctx.fillStyle = '#14161A';
        ctx.fillRect(winX, winY, winW, winH);
        if (cover) {
          ctx.globalAlpha = 0.45;
          ctx.drawImage(cover, winX, winY - winW * 0.15, winW, winW);
          ctx.globalAlpha = 1;
        }
        const drawSpool = (cx: number, cy: number) => {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(phaseRad);
          ctx.strokeStyle = '#F2ECE2';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, 18, 0, Math.PI * 2);
          ctx.stroke();
          for (let k = 0; k < 6; k += 1) {
            const a = (k * Math.PI) / 3;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
            ctx.lineTo(Math.cos(a) * 16, Math.sin(a) * 16);
            ctx.stroke();
          }
          ctx.restore();
        };
        drawSpool(winX + winW * 0.25, winY + winH * 0.5);
        drawSpool(winX + winW * 0.75, winY + winH * 0.5);
        ctx.restore();

        // Song Info strip right under cassette shell
        const infoY = topY + shellH + 26;
        if (cover) {
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(padX, infoY, 64, 64, 8);
          ctx.clip();
          ctx.drawImage(cover, padX, infoY, 64, 64);
          ctx.restore();
        }
        const textX = cover ? padX + 80 : padX;
        ctx.fillStyle = inkMain;
        ctx.font = 'bold 28px Georgia, serif';
        ctx.fillText(track.title.slice(0, 32), textX, infoY + 28);
        ctx.fillStyle = inkSub;
        ctx.font = '600 18px sans-serif';
        ctx.fillText(`${track.artist} · ${track.sideLabel || 'SIDE A'}`, textX, infoY + 56);
      } else {
        // Velvet / Liner header
        if (cover) {
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(padX, topY, 82, 82, 10);
          ctx.clip();
          ctx.drawImage(cover, padX, topY, 82, 82);
          ctx.restore();
        }
        const tx = cover ? padX + 100 : padX;
        ctx.fillStyle = accent;
        ctx.font = 'bold 14px monospace';
        ctx.fillText(`ALUN WALKMAN · ${track.sideLabel || 'SIDE A'}`, tx, topY + 20);
        ctx.fillStyle = inkMain;
        ctx.font = 'bold 28px Georgia, serif';
        ctx.fillText(track.title.slice(0, 30), tx, topY + 52);
        ctx.fillStyle = inkSub;
        ctx.font = '600 18px sans-serif';
        ctx.fillText(track.artist, tx, topY + 78);
      }

      // 3. Lyric Quotes Section
      const quoteStartY = styleMode === 'cassette' ? topY + Math.round(Math.min(220, cardW * 0.52)) + 126 : topY + 128;
      const maxQuoteBottom = h - 108;
      let cursorY = quoteStartY;

      for (let i = 0; i < chosenLines.length; i += 1) {
        const entry = chosenLines[i];
        const isHot = activeSubIdx === -1 || activeSubIdx === i;
        ctx.fillStyle = isHot ? inkMain : inkSub;
        ctx.font = ratio === '9:16' ? 'bold 34px Georgia, serif' : 'bold 28px Georgia, serif';
        const wrapped = wrapCanvasLines(ctx, entry.text, cardW);
        for (const wLine of wrapped) {
          if (cursorY > maxQuoteBottom) break;
          ctx.fillText(wLine, padX, cursorY);
          cursorY += ratio === '9:16' ? 44 : 36;
        }
        if (includeRomaji && entry.romaji) {
          ctx.fillStyle = accent;
          ctx.font = '500 18px monospace';
          const romWrap = wrapCanvasLines(ctx, entry.romaji, cardW);
          for (const rLine of romWrap) {
            if (cursorY > maxQuoteBottom) break;
            ctx.fillText(rLine, padX, cursorY);
            cursorY += 24;
          }
        }
        cursorY += 16;
      }

      // 4. Footer Waveform & Watermark
      const footY = h - 52;
      ctx.strokeStyle = isLightText ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padX, footY - 26);
      ctx.lineTo(w - padX, footY - 26);
      ctx.stroke();

      // Mini audio bar strip
      for (let b = 0; b < 16; b += 1) {
        const barH = 6 + Math.abs(Math.sin(phaseRad * 1.4 + b * 0.65)) * (14 + pulse * 14);
        ctx.fillStyle = b % 3 === 0 ? accent : inkSub;
        ctx.fillRect(padX + b * 8, footY - barH * 0.5, 4, barH);
      }

      ctx.fillStyle = inkSub;
      ctx.font = '600 15px monospace';
      const ts = formatTime(chosenLines[0]?.timeMs ? chosenLines[0].timeMs / 1000 : currentTimeSec);
      const stamp = `${ts} · ALUN WALKMAN 3D`;
      const mW = ctx.measureText(stamp).width;
      ctx.fillText(stamp, w - padX - mW, footY + 5);
    },
    [track, ratio, styleMode, chosenLines, includeRomaji, currentTimeSec]
  );

  // Render static preview when config changes
  useEffect(() => {
    if (!recordingClip) {
      drawFrame(0.4, -1, 0.28);
    }
  }, [drawFrame, coverReadyTick, recordingClip]);

  if (!track) return null;

  const toggleLinePick = (idx: number) => {
    setSelectedIndices((prev) => {
      if (prev.includes(idx)) return prev.filter((x) => x !== idx);
      if (prev.length >= 5) return [...prev.slice(1), idx];
      return [...prev, idx];
    });
  };

  const handleDownloadPng = () => {
    drawFrame(0.4, -1, 0.32);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `alun-lyric-${track.title.replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 32)}.png`;
    a.click();
    setStatusNote(isId ? 'Kartu PNG berhasil diunduh!' : 'PNG Lyric Card downloaded!');
  };

  const handleCopyShareLink = async () => {
    const startSec = Math.max(0, Math.floor((chosenLines[0]?.timeMs ?? currentTimeSec * 1000) / 1000));
    const quoteText = chosenLines.map((l) => l.text).join('\n');
    const link = track.youtubeId
      ? `https://music.youtube.com/watch?v=${track.youtubeId}&t=${startSec}`
      : '';
    const text = `"${quoteText}"\n— ${track.title} · ${track.artist} [${formatTime(startSec)} via ALUN Walkman]${
      link ? `\n${link}` : ''
    }`;
    try {
      await navigator.clipboard.writeText(text);
      setStatusNote(isId ? 'Kutipan lirik & tautan timestamp tersalin!' : 'Lyric quote & timestamp link copied!');
    } catch {
      setStatusNote(isId ? 'Clipboard diblokir.' : 'Clipboard blocked.');
    }
  };

  const handleToggleRecordClip = () => {
    if (recordingClip && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      setStatusNote(isId ? 'Perekam video tidak didukung di environment ini.' : 'MediaRecorder unavailable.');
      return;
    }

    const canvasStream = canvas.captureStream(30);
    const audioStream = engineRef.current?.getRecordStream();
    const combinedTracks = [
      ...canvasStream.getVideoTracks(),
      ...(audioStream ? audioStream.getAudioTracks() : []),
    ];
    const combined = new MediaStream(combinedTracks);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
      ? 'video/webm;codecs=vp9,opus'
      : 'video/webm';

    const chunks: Blob[] = [];
    const rec = new MediaRecorder(combined, { mimeType: mime, videoBitsPerSecond: 2_800_000 });
    mediaRecorderRef.current = rec;

    let rafId = 0;
    const startedAt = performance.now();
    const totalDurMs = 8000;

    setRecordingClip(true);
    setRecordSecLeft(8);
    setStatusNote(isId ? 'Merekam klip video kaset 8 detik...' : 'Recording 8s cassette lyric clip...');

    const animate = (now: number) => {
      const elapsed = now - startedAt;
      const secLeft = Math.max(0, Math.ceil((totalDurMs - elapsed) / 1000));
      setRecordSecLeft(secLeft);
      const subIdx = chosenLines.length > 0 ? Math.floor((elapsed / totalDurMs) * chosenLines.length) : 0;
      const peak = engineRef.current?.getVisualizerData().peak ?? 0.3;
      drawFrame((elapsed / 1000) * 2.8, Math.min(chosenLines.length - 1, subIdx), peak);
      if (elapsed < totalDurMs && rec.state === 'recording') {
        rafId = window.requestAnimationFrame(animate);
      } else if (rec.state === 'recording') {
        rec.stop();
      }
    };

    rec.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    rec.onstop = () => {
      window.cancelAnimationFrame(rafId);
      setRecordingClip(false);
      setRecordSecLeft(0);
      mediaRecorderRef.current = null;
      const blob = new Blob(chunks, { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `alun-clip-${track.title.replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 28)}.webm`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusNote(isId ? 'Klip Video Kaset + Audio (.webm) tersimpan!' : 'Video clip (.webm) saved!');
    };

    rec.start(250);
    rafId = window.requestAnimationFrame(animate);
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card share-studio-card"
        role="dialog"
        aria-modal="true"
        aria-label={isId ? 'Studio Bagikan Lirik & Kaset' : 'Lyric & Cassette Share Studio'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <p className="panel-eyebrow">ALUN SHARE STUDIO</p>
            <h2 className="modal-title">
              {isId ? 'Bagikan Kartu & Klip Lirik Kaset' : 'Share Cassette Lyric Card & Clip'}
            </h2>
          </div>
          <button type="button" className="btn" onClick={onClose}>
            {isId ? 'Tutup (Esc)' : 'Close (Esc)'}
          </button>
        </div>

        <div className="share-studio-grid">
          <div className="share-studio-controls">
            <div className="share-control-group">
              <span className="mono">{isId ? 'RASIO GAMBAR' : 'ASPECT RATIO'}</span>
              <div className="selection-playlist-chips">
                {(['9:16', '4:5', '1:1'] as ShareRatio[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`btn ${ratio === r ? 'btn-active' : ''}`}
                    style={{ minHeight: 30, padding: '0 10px', fontSize: '0.75rem' }}
                    onClick={() => setRatio(r)}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="share-control-group">
              <span className="mono">{isId ? 'GAYA KARTU' : 'CARD STYLE'}</span>
              <div className="selection-playlist-chips">
                {(
                  [
                    ['cassette', isId ? 'Cangkang Kaset' : 'Cassette Shell'],
                    ['liner', isId ? 'Kertas J-Card' : 'Liner Notes'],
                    ['velvet', isId ? 'Vinyl Buram' : 'Blurred Velvet'],
                  ] as [ShareStyle, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={`btn ${styleMode === id ? 'btn-active' : ''}`}
                    style={{ minHeight: 30, padding: '0 10px', fontSize: '0.75rem' }}
                    onClick={() => setStyleMode(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {track.lyrics.length > 0 ? (
              <div className="share-control-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="mono">
                    {isId ? `PILIH 1–5 BARIS LIRIK (${selectedIndices.length}/5)` : `PICK 1–5 LINES (${selectedIndices.length}/5)`}
                  </span>
                  <button
                    type="button"
                    className={`chip-btn ${includeRomaji ? 'active' : ''}`}
                    onClick={() => setIncludeRomaji((v) => !v)}
                  >
                    + Romaji
                  </button>
                </div>
                <div className="share-lines-list">
                  {track.lyrics.slice(0, 80).map((line, idx) => {
                    const checked = selectedIndices.includes(idx);
                    return (
                      <button
                        key={`${line.timeMs}-${idx}`}
                        type="button"
                        className={`share-line-pill ${checked ? 'is-selected' : ''}`}
                        onClick={() => toggleLinePick(idx)}
                      >
                        <span className="mono">{formatTime(line.timeMs / 1000)}</span>
                        <span>{line.text}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="share-control-group">
                <span className="mono">{isId ? 'KUTIPAN MANUAL' : 'CUSTOM QUOTE'}</span>
                <textarea
                  className="text-area"
                  rows={3}
                  value={customQuote}
                  onChange={(e) => setCustomQuote(e.target.value)}
                  placeholder={isId ? 'Tulis kutipan lirik atau pesan singkat...' : 'Write a lyric quote...'}
                />
              </div>
            )}

            <div className="share-export-row">
              <button type="button" className="btn btn-accent" onClick={handleDownloadPng}>
                {isId ? 'Unduh Kartu PNG' : 'Download PNG'}
              </button>
              <button
                type="button"
                className={`btn ${recordingClip ? 'btn-active' : ''}`}
                onClick={handleToggleRecordClip}
              >
                {recordingClip
                  ? isId
                    ? `Merekam (${recordSecLeft}d) · Stop`
                    : `Recording (${recordSecLeft}s) · Stop`
                  : isId
                    ? 'Rekam Klip Video (.webm)'
                    : 'Record Video Clip (.webm)'}
              </button>
              <button type="button" className="btn" onClick={() => void handleCopyShareLink()}>
                {isId ? 'Salin Teks + Timestamp' : 'Copy Quote + Link'}
              </button>
            </div>

            {statusNote && (
              <div className="empty-box" role="status" style={{ padding: '8px 10px' }}>
                {statusNote}
              </div>
            )}
          </div>

          <div className="share-studio-preview">
            <canvas ref={canvasRef} className="share-preview-canvas" />
          </div>
        </div>
      </div>
    </div>
  );
};
