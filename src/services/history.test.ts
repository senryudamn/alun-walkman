import { describe, expect, it } from 'vitest';
import {
  buildWrappedSummary,
  computeMixtapeSideStats,
  isDecember26,
  recordListeningDelta,
} from './history';
import type { Track } from '../types/music';

const sampleTrack: Track = {
  id: 'yt-abc1234',
  title: 'Untuk Perempuan Yang Sedang Di Pelukan',
  artist: 'Payung Teduh',
  album: 'Payung Teduh',
  durationSec: 342,
  source: 'youtube',
  cassetteSkin: 'midnight-navy',
  palette: { base: '#23272E', mid: '#3A4352', accent: '#D86A3B' },
  lyrics: [],
};

describe('history & mixtape', () => {
  it('aggregates real playback telemetry and identifies Dec 26', () => {
    const dec26 = new Date(2026, 11, 26, 20, 30, 0);
    expect(isDecember26(dec26)).toBe(true);
    expect(isDecember26(new Date(2026, 11, 27, 10, 0, 0))).toBe(false);

    let history = recordListeningDelta([], sampleTrack, 120, true, dec26);
    history = recordListeningDelta(history, sampleTrack, 180, false, dec26);

    const summary = buildWrappedSummary(history, dec26);
    expect(summary.isDecember26).toBe(true);
    expect(summary.hasData).toBe(true);
    expect(summary.totalMinutes).toBe(5);
    expect(summary.totalPlays).toBe(1);
    expect(summary.topTracks[0].artist).toBe('Payung Teduh');
    expect(summary.peakWindowLabel).toBe('Senja & Malam (17:00 - 23:00)');
  });

  it('computes Side A / Side B C-60 capacity accurately', () => {
    const map = new Map<string, Track>([[sampleTrack.id, sampleTrack]]);
    const stats = computeMixtapeSideStats([sampleTrack.id], map, 60);
    expect(stats.budgetSec).toBe(1800);
    expect(stats.usedSec).toBe(342);
    expect(stats.overLimit).toBe(false);
    expect(stats.fillPct).toBe(19);
  });
});
