import { describe, expect, it } from 'vitest';
import { cleanSearchQuery, normalizeYouLyResponse } from './lyricsWaterfall.mjs';

describe('lyricsWaterfall', () => {
  it('cleans noisy suffixes from track titles and artist Topic channels', () => {
    expect(cleanSearchQuery('Akad (Official Audio)')).toBe('Akad');
    expect(cleanSearchQuery('Hindia - Topic')).toBe('Hindia');
  });

  it('normalizes YouLy+ word-by-word syllable arrays cleanly', () => {
    const mock = {
      type: 'Word',
      metadata: { source: 'Apple' },
      lyrics: [
        {
          time: 1200,
          duration: 2400,
          text: 'Evaluasi ragamu',
          syllabus: [
            { time: 1200, duration: 900, text: 'Evaluasi ' },
            { time: 2100, duration: 1500, text: 'ragamu' },
          ],
        },
        {
          time: 4000,
          duration: 1800,
          text: 'Hanya kau sendiri',
          syllabus: [{ time: 4000, duration: 1800, text: 'Hanya kau sendiri' }],
        },
      ],
    };

    const normalized = normalizeYouLyResponse(mock);
    expect(normalized).not.toBeNull();
    expect(normalized?.syncType).toBe('word');
    expect(normalized?.lines).toHaveLength(2);
    expect(normalized?.lines[0].words).toHaveLength(2);
    expect(normalized?.lines[0].words?.[1].text).toBe('ragamu');
  });
});
