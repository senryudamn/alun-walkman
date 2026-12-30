import { describe, expect, it } from 'vitest';
import {
  detectPlaylistSource,
  filterDurationGuardedCandidates,
  parseBulkTrackLines,
  parsePlaylistFileContent,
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

  it('detects playlist URLs across streaming platforms and parses CSV/TSV/M3U/JSON files', () => {
    expect(detectPlaylistSource('https://www.youtube.com/playlist?list=PL12345').kind).toBe('youtube-playlist');
    expect(detectPlaylistSource('https://music.youtube.com/playlist?list=PLXXpZtbAweV7JdcP').kind).toBe('youtube-playlist');
    expect(detectPlaylistSource('https://music.youtube.com/browse/VLPL12345').kind).toBe('youtube-playlist');
    expect(detectPlaylistSource('https://open.spotify.com/intl-id/playlist/37i9dQZF1DXcBWIGoYBM5M').kind).toBe('spotify-playlist');
    expect(detectPlaylistSource('https://music.apple.com/us/playlist/todays-hits/pl.f4d106fed2bd41149aaacabb233eb5eb').kind).toBe('apple-playlist');
    expect(detectPlaylistSource('https://www.deezer.com/en/playlist/908622995').kind).toBe('deezer-playlist');
    expect(detectPlaylistSource('https://tidal.com/browse/playlist/36ea71a8-445e-41a4-82ab-6628c581535d').kind).toBe('tidal-playlist');
    expect(detectPlaylistSource('https://music.amazon.com/playlists/B07V43V1N5').kind).toBe('amazon-playlist');

    const parsed = parseBulkTrackLines(
      'Track Name,Artist Name(s),Album\n"August 10","Khruangbin","Con Todo El Mundo"\n1. Hindia - Evaluasi'
    );
    expect(parsed).toEqual(['Khruangbin - August 10', 'Hindia - Evaluasi']);
    expect(sanitizeArtistName('Hindia - Topic')).toBe('Hindia');

    const m3u = parsePlaylistFileContent('NightDrive.m3u8', '#EXTM3U\n#PLAYLIST:Malam Tenang\n#EXTINF:240,Payung Teduh - Akad\nAkad.mp3\n#EXTINF:210,NIKI - Lowkey\nLowkey.mp3');
    expect(m3u[0].title).toBe('Malam Tenang');
    expect(m3u[0].queries).toEqual(['Payung Teduh - Akad', 'NIKI - Lowkey']);

    const tsv = parsePlaylistFileContent('mix.tsv', 'Title\tArtist\nJakarta Hari Ini\tFor Revenge');
    expect(tsv[0].queries).toEqual(['For Revenge - Jakarta Hari Ini']);

    const json = parsePlaylistFileContent('export.json', JSON.stringify({ playlists: [{ name: 'Indie', items: [{ track: { trackName: 'Evaluasi', artistName: 'Hindia' } }] }] }));
    expect(json[0].title).toBe('Indie');
    expect(json[0].queries).toEqual(['Hindia - Evaluasi']);
  });

  it('rejects unrelated fallback candidates that exceed duration delta guard', () => {
    const mock = [
      { videoId: 'bad1', title: 'Kanadeai Nightcore', artist: 'Someone', durationSec: 373 },
      { videoId: 'ok1', title: 'カナデアイ', artist: 'ITOWOKASHI', durationSec: 236 },
    ];
    const safe = filterDurationGuardedCandidates(mock, 'ITOWOKASHI カナデアイ', 234, 8);
    expect(safe.map((s) => s.videoId)).toEqual(['ok1']);
  });
});
