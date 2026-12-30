/**
 * Multi-provider waterfall lyrics client inspired by Auralis & Metrolist:
 *  1. YouLy+ (LyricsPlus) -> syllable/word-by-word synced karaoke JSON
 *  2. LRCLIB -> accurate line-synced LRC & plain lyrics (with duration guard)
 *  3. NetEase Cloud Music -> strong coverage for J-Pop / C-Pop / indie tracks
 */

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const YOULY_MIRRORS = [
  'https://lyricsplus.binimum.org',
  'https://lyricsplus.atomix.one',
  'https://lyricsplus.prjktla.my.id',
  'https://lyricsplus.prjktla.workers.dev',
];

const LRC_TIME_RE = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

export function cleanSearchQuery(text) {
  return String(text || '')
    .replace(/\s*\((?:official|audio|music\s*video|lyric|lyrics|visualizer|hd|4k)[^)]*\)/gi, '')
    .replace(/\s*\[(?:official|audio|music\s*video|lyric|lyrics|visualizer|hd|4k)[^\]]*\]/gi, '')
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function parseLrcLinesServer(raw) {
  if (!raw || !String(raw).trim()) return [];
  const lines = [];
  for (const rawLine of String(raw).split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const matches = [...trimmed.matchAll(LRC_TIME_RE)];
    if (matches.length === 0) continue;
    const text = trimmed.replace(LRC_TIME_RE, '').trim();
    if (!text) continue;
    for (const m of matches) {
      const mins = Number.parseInt(m[1], 10);
      const secs = Number.parseInt(m[2], 10);
      const fracRaw = m[3] ?? '0';
      const fracMs =
        fracRaw.length === 1
          ? Number.parseInt(fracRaw, 10) * 100
          : fracRaw.length === 2
            ? Number.parseInt(fracRaw, 10) * 10
            : Number.parseInt(fracRaw.slice(0, 3), 10);
      lines.push({
        timeMs: (mins * 60 + secs) * 1000 + fracMs,
        text,
      });
    }
  }
  return lines.sort((a, b) => a.timeMs - b.timeMs);
}

function parsePlainLinesServer(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l, idx) => ({ timeMs: idx * 4000, text: l }));
}

export function normalizeYouLyResponse(data) {
  const rawLines = Array.isArray(data?.lyrics) ? data.lyrics : [];
  const lines = [];
  let hasWords = false;

  for (const row of rawLines) {
    const timeMs = Math.max(0, Math.round(Number(row?.time || 0)));
    const durationMs = Math.max(0, Math.round(Number(row?.duration || 0)));
    const rawSyllables = Array.isArray(row?.syllabus) ? row.syllabus : [];

    const words = [];
    for (const w of rawSyllables) {
      const wt = String(w?.text || '');
      if (!wt) continue;
      words.push({
        timeMs: Math.max(0, Math.round(Number(w.time ?? timeMs))),
        durationMs: Math.max(80, Math.round(Number(w.duration ?? 250))),
        text: wt,
      });
    }

    const lineText = String(row?.text || words.map((w) => w.text).join('')).trim();
    if (!lineText) continue;

    if (words.length > 1) hasWords = true;
    lines.push({
      timeMs,
      durationMs: durationMs || undefined,
      text: lineText,
      words: words.length > 0 ? words : undefined,
    });
  }

  if (lines.length < 2) return null;
  return {
    provider: 'youlyplus',
    providerLabel: `YouLy+ (${data?.metadata?.source || 'Word'})`,
    syncType: hasWords ? 'word' : 'line',
    lines: lines.sort((a, b) => a.timeMs - b.timeMs),
  };
}

async function fetchYouLyLyrics({ title, artist, album, durationSec }) {
  const params = new URLSearchParams({ title, artist });
  if (album && !/^(single digital|rilis studio|playlist|riwayat)/i.test(album)) {
    params.set('album', album);
  }
  if (durationSec > 0) {
    params.set('duration', String(Math.round(durationSec)));
  }

  for (const mirror of YOULY_MIRRORS) {
    try {
      const res = await fetch(`${mirror}/v2/lyrics/get?${params.toString()}`, {
        headers: { 'User-Agent': UA },
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) continue;
      const json = await res.json();
      const normalized = normalizeYouLyResponse(json);
      if (normalized) return normalized;
    } catch {
      // Try next mirror cleanly
    }
  }
  return null;
}

async function fetchLrcLibLyrics({ title, artist, durationSec }) {
  try {
    const exactUrl = `https://lrclib.net/api/get?artist_name=${encodeURIComponent(
      artist
    )}&track_name=${encodeURIComponent(title)}${
      durationSec > 0 ? `&duration=${Math.round(durationSec)}` : ''
    }`;
    const res = await fetch(exactUrl, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const row = await res.json();
      if (row?.syncedLyrics) {
        const parsed = parseLrcLinesServer(row.syncedLyrics);
        if (parsed.length >= 2) {
          return {
            provider: 'lrclib',
            providerLabel: 'LRCLIB (Line)',
            syncType: 'line',
            lines: parsed,
            raw: row.syncedLyrics,
          };
        }
      }
      if (row?.plainLyrics) {
        const plain = parsePlainLinesServer(row.plainLyrics);
        if (plain.length >= 2) {
          return {
            provider: 'lrclib',
            providerLabel: 'LRCLIB (Plain)',
            syncType: 'plain',
            lines: plain,
            raw: row.plainLyrics,
          };
        }
      }
    }
  } catch {
    // Fall through to LRCLIB search
  }

  try {
    const searchUrl = `https://lrclib.net/api/search?q=${encodeURIComponent(`${artist} ${title}`)}`;
    const sRes = await fetch(searchUrl, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(5000),
    });
    if (!sRes.ok) return null;
    const rows = await sRes.json();
    if (!Array.isArray(rows) || rows.length === 0) return null;

    // Prefer synced rows matching expected duration (±8s)
    const ranked = rows
      .filter((r) => Boolean(r?.syncedLyrics || r?.plainLyrics))
      .sort((a, b) => {
        const aSync = a?.syncedLyrics ? 0 : 1;
        const bSync = b?.syncedLyrics ? 0 : 1;
        if (aSync !== bSync) return aSync - bSync;
        if (durationSec > 0) {
          const da = Math.abs(Number(a?.duration || 0) - durationSec);
          const db = Math.abs(Number(b?.duration || 0) - durationSec);
          return da - db;
        }
        return 0;
      });

    for (const row of ranked) {
      if (durationSec > 0 && row.duration && Math.abs(row.duration - durationSec) > 12) {
        continue;
      }
      if (row.syncedLyrics) {
        const parsed = parseLrcLinesServer(row.syncedLyrics);
        if (parsed.length >= 2) {
          return {
            provider: 'lrclib',
            providerLabel: 'LRCLIB (Line)',
            syncType: 'line',
            lines: parsed,
            raw: row.syncedLyrics,
          };
        }
      }
      if (row.plainLyrics) {
        const plain = parsePlainLinesServer(row.plainLyrics);
        if (plain.length >= 2) {
          return {
            provider: 'lrclib',
            providerLabel: 'LRCLIB (Plain)',
            syncType: 'plain',
            lines: plain,
            raw: row.plainLyrics,
          };
        }
      }
    }
  } catch {
    // Ignore
  }
  return null;
}

async function fetchNetEaseLyrics({ title, artist, durationSec }) {
  try {
    const q = `${artist} ${title}`.trim();
    const searchUrl = `https://music.163.com/api/search/get/web?csrf_token=&type=1&offset=0&total=true&limit=5&s=${encodeURIComponent(
      q
    )}`;
    const sRes = await fetch(searchUrl, {
      headers: {
        'User-Agent': UA,
        Referer: 'https://music.163.com',
        Cookie: 'os=pc',
      },
      signal: AbortSignal.timeout(4500),
    });
    if (!sRes.ok) return null;
    const sJson = await sRes.json();
    const songs = sJson?.result?.songs;
    if (!Array.isArray(songs) || songs.length === 0) return null;

    let picked = null;
    for (const song of songs) {
      const sDur = Number(song?.duration || 0) / 1000;
      if (durationSec > 0 && sDur > 0 && Math.abs(sDur - durationSec) > 8) continue;
      picked = song;
      break;
    }
    if (!picked) picked = songs[0];
    if (!picked?.id) return null;

    const lyricUrl = `https://music.163.com/api/song/lyric?id=${picked.id}&lv=-1&tv=-1`;
    const lRes = await fetch(lyricUrl, {
      headers: {
        'User-Agent': UA,
        Referer: 'https://music.163.com',
      },
      signal: AbortSignal.timeout(4500),
    });
    if (!lRes.ok) return null;
    const lJson = await lRes.json();
    const rawLrc = String(lJson?.lrc?.lyric || '');
    if (!rawLrc) return null;

    const parsed = parseLrcLinesServer(rawLrc);
    if (parsed.length >= 2) {
      return {
        provider: 'netease',
        providerLabel: 'NetEase (Line)',
        syncType: 'line',
        lines: parsed,
        raw: rawLrc,
      };
    }
  } catch {
    // Ignore
  }
  return null;
}

const SYNC_PRIORITY = { word: 3, line: 2, plain: 1 };

export async function fetchWaterfallLyrics({ artist, title, album = '', durationSec = 0 }) {
  const cleanTitle = cleanSearchQuery(title);
  const cleanArtist = cleanSearchQuery(artist);
  if (!cleanTitle) {
    return { best: null, candidates: [] };
  }

  const settled = await Promise.allSettled([
    fetchYouLyLyrics({ title: cleanTitle, artist: cleanArtist, album, durationSec }),
    fetchLrcLibLyrics({ title: cleanTitle, artist: cleanArtist, durationSec }),
    fetchNetEaseLyrics({ title: cleanTitle, artist: cleanArtist, durationSec }),
  ]);

  const candidates = [];
  for (const s of settled) {
    if (s.status === 'fulfilled' && s.value && s.value.lines?.length > 0) {
      candidates.push(s.value);
    }
  }

  candidates.sort((a, b) => (SYNC_PRIORITY[b.syncType] || 0) - (SYNC_PRIORITY[a.syncType] || 0));
  return {
    best: candidates[0] || null,
    candidates,
  };
}
