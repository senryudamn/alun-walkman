import { describe, expect, it } from 'vitest';
import {
  detectPlaylistSource,
  parseBulkTrackLines,
  rankOfficialCatalogItems,
  sanitizeArtistName,
} from './catalogRanker.mjs';

describe('catalogRanker', () => {
  it('ranks official studio release ahead of live/cover/karaoke/slowed versions', () => {
    const mock = [
      { videoId: '1', title: 'Akad (Live Acoustic Cover)', artist: 'Channel Cover', durationSec: 250, _source: 'ytmusic' },
      { videoId: '2', title: 'Akad - Slowed + Reverb', artist: 'Nightcore Hub', durationSec: 290, _source: 'ytmusic' },
      { videoId: '3', title: 'Akad', artist: 'Payung Teduh - Topic', album: 'Ruang Tunggu', durationSec: 260, _source: 'ytmusic' },
      { videoId: '4', title: 'Akad (Karaoke Minus One)', artist: 'Karaoke Box', durationSec: 260, _source: 'ytmusic' },
    ];
    const ranked = rankOfficialCatalogItems(mock, 'Payung Teduh Akad', 'ytmusic');
    expect(ranked[0].videoId).toBe('3');
    expect(ranked[0].artist).toBe('Payung Teduh');
    expect(ranked[0].isOfficial).toBe(true);
  });

  it('respects explicit user search for live or cover', () => {
    const mock = [
      { videoId: '1', title: 'Akad', artist: 'Payung Teduh', durationSec: 260, _source: 'ytmusic' },
      { videoId: '2', title: 'Akad (Live Concert)', artist: 'Payung Teduh', durationSec: 320, _source: 'ytmusic' },
    ];
    const ranked = rankOfficialCatalogItems(mock, 'Payung Teduh Akad live', 'ytmusic');
    expect(ranked.some((r) => r.videoId === '2')).toBe(true);
    expect(ranked[0].title).toContain('Live');
  });

  it('detects playlist URLs and parses CSV/text bulk lists', () => {
    expect(detectPlaylistSource('https://www.youtube.com/playlist?list=PL12345').kind).toBe('youtube-playlist');
    expect(detectPlaylistSource('https://music.youtube.com/playlist?list=PLXXpZtbAweV7JdcP').kind).toBe('youtube-playlist');
    expect(detectPlaylistSource('https://music.youtube.com/browse/VLPL12345').kind).toBe('youtube-playlist');
    expect(detectPlaylistSource('https://open.spotify.com/intl-id/playlist/37i9dQZF1DXcBWIGoYBM5M').kind).toBe('spotify-playlist');

    const parsed = parseBulkTrackLines(
      'Track Name,Artist Name(s),Album\n"August 10","Khruangbin","Con Todo El Mundo"\n1. Hindia - Evaluasi'
    );
    expect(parsed).toEqual(['Khruangbin - August 10', 'Hindia - Evaluasi']);
    expect(sanitizeArtistName('Hindia - Topic')).toBe('Hindia');
  });
});
