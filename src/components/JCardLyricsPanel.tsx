import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import {
  findActiveLyricIndex,
  formatLrcTimestamp,
  formatTime,
  serializeLrc,
} from '../services/lrc';
import type { Track } from '../types/music';

interface JCardLyricsPanelProps {
  currentTrack: Track | null;
  currentTimeSec: number;
  lyricsLoading: boolean;
  lyricsStatusMessage: string | null;
  stageLyricsOpen: boolean;
  onToggleStageLyrics: () => void;
  onSeek: (sec: number) => void;
  onFetchLyrics: () => void;
  onSaveLyricsText: (rawLrc: string) => void;
  onStampLyricLine: (index: number) => void;
}

export const JCardLyricsPanel: React.FC<JCardLyricsPanelProps> = ({
  currentTrack,
  currentTimeSec,
  lyricsLoading,
  lyricsStatusMessage,
  stageLyricsOpen,
  onToggleStageLyrics,
  onSeek,
  onFetchLyrics,
  onSaveLyricsText,
  onStampLyricLine,
}) => {
  const { t } = useI18n();
  const lrcInputRef = useRef<HTMLInputElement | null>(null);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [editorText, setEditorText] = useState('');
  const [stampMode, setStampMode] = useState(false);

  const lyrics = currentTrack?.lyrics ?? [];
  const activeLyricIdx = findActiveLyricIndex(lyrics, currentTimeSec);

  useEffect(() => {
    if (!showEditor && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [activeLyricIdx, showEditor]);

  const openEditor = () => {
    setEditorText(lyrics.length > 0 ? serializeLrc(lyrics) : '');
    setShowEditor(true);
  };

  const handleLrcUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onSaveLyricsText(text);
    setShowEditor(false);
    e.target.value = '';
  };

  return (
    <div className="panel-section jcard-panel">
      <div className="jcard-head">
        <div>
          <p className="panel-eyebrow">{t.lyricsPanel.eyebrow}</p>
          <p className="jcard-track-name">{currentTrack?.title || t.lyricsPanel.selectPrompt}</p>
        </div>
        <button
          type="button"
          className={`chip-btn ${stageLyricsOpen ? 'active' : ''}`}
          onClick={onToggleStageLyrics}
          disabled={!currentTrack}
        >
          {stageLyricsOpen ? t.lyricsPanel.stageOn : t.lyricsPanel.stageOff}
        </button>
      </div>

      <div className="jcard-actions">
        <button
          type="button"
          className="chip-btn"
          onClick={onFetchLyrics}
          disabled={!currentTrack || lyricsLoading}
        >
          {lyricsLoading ? t.lyricsPanel.fetchingBtn : t.lyricsPanel.fetchBtn}
        </button>
        <button
          type="button"
          className="chip-btn"
          onClick={() => lrcInputRef.current?.click()}
          disabled={!currentTrack}
        >
          {t.lyricsPanel.importLrcBtn}
        </button>
        <button
          type="button"
          className={`chip-btn ${stampMode ? 'active' : ''}`}
          onClick={() => setStampMode((v) => !v)}
          disabled={!currentTrack || lyrics.length === 0}
        >
          {stampMode ? t.lyricsPanel.stampOn : t.lyricsPanel.stampOff}
        </button>
        <button
          type="button"
          className="chip-btn"
          onClick={() => (showEditor ? setShowEditor(false) : openEditor())}
          disabled={!currentTrack}
        >
          {showEditor ? t.lyricsPanel.cancelEdit : t.lyricsPanel.editText}
        </button>
        <input
          ref={lrcInputRef}
          type="file"
          accept=".lrc,.txt"
          hidden
          onChange={handleLrcUpload}
        />
      </div>

      {lyricsStatusMessage && <p className="status-note">{lyricsStatusMessage}</p>}

      {showEditor ? (
        <div className="editor-box">
          <textarea
            className="lyrics-textarea"
            rows={11}
            value={editorText}
            onChange={(e) => setEditorText(e.target.value)}
            placeholder={t.lyricsPanel.editorPlaceholder}
          />
          <button
            type="button"
            className="primary-btn"
            onClick={() => {
              onSaveLyricsText(editorText);
              setShowEditor(false);
            }}
          >
            {t.lyricsPanel.saveLrcBtn}
          </button>
        </div>
      ) : !currentTrack ? (
        <div className="empty-rack-card">
          <p>{t.lyricsPanel.noCassette}</p>
        </div>
      ) : lyrics.length === 0 ? (
        <div className="empty-rack-card">
          <p>{t.lyricsPanel.noLyricsMsg}</p>
        </div>
      ) : (
        <div className="jcard-booklet">
          <div className="jcard-spine-rule" aria-hidden="true">
            <span>SIDE A</span>
            <span>{formatTime(currentTimeSec)}</span>
            <span>CrO2</span>
          </div>
          <div className="jcard-lyrics-scroll" role="list">
            {lyrics.map((line, i) => {
              const isActive = i === activeLyricIdx;
              const isPast = i < activeLyricIdx;
              return (
                <button
                  key={`${i}-${line.timeMs}`}
                  ref={isActive ? activeLineRef : undefined}
                  type="button"
                  role="listitem"
                  className={`jcard-line ${isActive ? 'active' : ''} ${isPast ? 'past' : ''}`}
                  onClick={() => {
                    if (stampMode) onStampLyricLine(i);
                    else if (line.timeMs >= 0) onSeek(line.timeMs / 1000);
                  }}
                >
                  <span className="jcard-ts">
                    {line.timeMs >= 0 ? formatLrcTimestamp(line.timeMs) : '--:--'}
                  </span>
                  <span className="jcard-verse">{line.text}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
