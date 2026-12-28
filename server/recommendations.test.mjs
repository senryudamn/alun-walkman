import { describe, expect, it } from 'vitest';
import { buildRecommendationQueries, parseGoogleTakeoutHistory } from './recommendations.mjs';

describe('recommendations & Google Takeout history parser', () => {
  it('builds recommendation queries across genre, condition, and favorite artists', () => {
    expect(buildRecommendationQueries({ mode: 'genre', value: 'city-pop' })[0]).toContain('Tatsuro Yamashita');
    expect(buildRecommendationQueries({ mode: 'mood', value: 'hujan' })[0]).toContain('Payung Teduh');
    expect(buildRecommendationQueries({ mode: 'artist', value: 'Hindia' })).toEqual(['Hindia official audio']);
  });

  it('parses Google Takeout YouTube Music JSON cleanly and ignores non-music entries', () => {
    const sample = [
      {
        header: 'YouTube Music',
        title: 'Watched Evaluasi',
        titleUrl: 'https://music.youtube.com/watch?v=abc12345',
        subtitles: [{ name: 'Hindia - Topic' }],
        time: '2026-12-20T12:00:00Z',
      },
      {
        header: 'YouTube Music',
        title: 'Watched Evaluasi',
        titleUrl: 'https://music.youtube.com/watch?v=abc12345',
        subtitles: [{ name: 'Hindia - Topic' }],
        time: '2026-12-21T12:00:00Z',
      },
      {
        header: 'YouTube',
        title: 'Watched Cara Membuat Nasi Goreng',
        titleUrl: 'https://www.youtube.com/watch?v=xyz99999',
        subtitles: [{ name: 'Dapur Nusantara' }],
        time: '2026-12-21T13:00:00Z',
      },
    ];

    const parsed = parseGoogleTakeoutHistory(sample);
    expect(parsed.totalEntriesScanned).toBe(3);
    expect(parsed.items.length).toBe(1);
    expect(parsed.items[0].title).toBe('Evaluasi');
    expect(parsed.items[0].artist).toBe('Hindia');
    expect(parsed.items[0].plays).toBe(2);
    expect(parsed.topArtists).toEqual(['Hindia']);
  });
});
