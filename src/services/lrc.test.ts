import { describe, expect, it } from 'vitest';
import {
  findActiveLyricIndex,
  formatLrcTimestamp,
  formatTime,
  parseLrc,
  serializeLrc,
} from './lrc';

describe('lrc parser and timing utilities', () => {
  it('parses standard, multi-timestamp, and unsorted LRC lines', () => {
    const raw = [
      '[ar:ALUN]',
      '[00:12.50]Second line',
      '[00:04.2]First line',
      '[00:20.000][00:40.00]Chorus hook',
      '[00:25.00]   ',
    ].join('\n');

    expect(parseLrc(raw)).toEqual([
      { timeMs: 4200, text: 'First line' },
      { timeMs: 12500, text: 'Second line' },
      { timeMs: 20000, text: 'Chorus hook' },
      { timeMs: 40000, text: 'Chorus hook' },
    ]);
  });

  it('returns the right active lyric index at boundaries', () => {
    const lines = [
      { timeMs: 0, text: 'Intro' },
      { timeMs: 5000, text: 'Verse' },
      { timeMs: 12000, text: 'Bridge' },
    ];
    expect(findActiveLyricIndex(lines, -1)).toBe(-1);
    expect(findActiveLyricIndex(lines, 0)).toBe(0);
    expect(findActiveLyricIndex(lines, 4.99)).toBe(0);
    expect(findActiveLyricIndex(lines, 5)).toBe(1);
    expect(findActiveLyricIndex(lines, 42)).toBe(2);
    expect(findActiveLyricIndex([], 3)).toBe(-1);
  });

  it('formats and serializes timestamps deterministically', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(65.8)).toBe('1:05');
    expect(formatTime(Number.NaN)).toBe('0:00');
    expect(formatLrcTimestamp(83450)).toBe('[01:23.45]');

    const serialized = serializeLrc([
      { timeMs: 10000, text: 'Later' },
      { timeMs: 2500, text: 'Sooner' },
    ]);
    expect(serialized).toBe('[00:02.50] Sooner\n[00:10.00] Later');
  });
});
