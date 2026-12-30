/**
 * Official studio track ranking & playlist text/URL parsing helpers.
 * Keeps visible catalog results focused on official studio releases unless
 * the listener explicitly searches for live, cover, karaoke, or remix versions.
 */

const UNWANTED_VARIANT_PATTERNS = [
  /\b(?:live|konser|concert|in concert|at the|session|tiny desk)\b/i,
  /\b(?:cover|covered by|tribute|karaoke|instrumental|minus one|backing track)\b/i,
  /\b(?:reaction|reaksi|review|unboxing|tutorial|guitar lesson|chord|chords|tabs)\b/i,
  /\b(?:slowed|reverb|nightcore|sped up|8d audio|8d|bass boosted|lo-fi remix|remix|mashup|parody)\b/i,
  /\b(?:1 hour|1 jam|10 hours|full album|playlist|Compilation)\b/i,
];

const QUERY_ALLOW_MAP = [
  { queryRe: /\b(live|konser|concert|session)\b/i, itemRe: UNWANTED_VARIANT_PATTERNS[0] },
  { queryRe: /\b(cover|karaoke|instrumental|minus one)\b/i, itemRe: UNWANTED_VARIANT_PATTERNS[1] },
  { queryRe: /\b(reaction|reaksi|tutorial|chord)\b/i, itemRe: UNWANTED_VARIANT_PATTERNS[2] },
  { queryRe: /\b(slowed|reverb|nightcore|sped up|8d|remix|mashup)\b/i, itemRe: UNWANTED_VARIANT_PATTERNS[3] },
  { queryRe: /\b(full album|1 hour|1 jam)\b/i, itemRe: UNWANTED_VARIANT_PATTERNS[4] },
];

export function sanitizeArtistName(rawArtist) {
  const clean = String(rawArtist || '')
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/\bVEVO$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return clean || 'Artis Katalog';
}

export function sanitizeTrackTitle(rawTitle) {
  return String(rawTitle || 'Tanpa Judul')
    .replace(/\s*\((?:Official\s+)?(?:Music\s+)?Video\)/gi, '')
    .replace(/\s*\[(?:Official\s+)?(?:Music\s+)?Video\]/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function scoreCatalogCandidate(item, query, source = 'ytmusic') {
  const title = String(item?.title || '');
  const artist = String(item?.artist || '');
  const album = String(item?.album || '');
  const combined = `${title} ${artist}`;
  const cleanQuery = String(query || '').trim().toLowerCase();

  let score = source === 'ytmusic' ? 45 : 10;

  if (/\b(official audio|audio resmi|provided to youtube|auto-generated)\b/i.test(`${combined} ${album}`)) {
    score += 18;
  }
  if (/-\s*Topic$/i.test(artist) || (album && !/youtube/i.test(album))) {
    score += 16;
  }

  for (let i = 0; i < UNWANTED_VARIANT_PATTERNS.length; i += 1) {
    const pattern = UNWANTED_VARIANT_PATTERNS[i];
    const queryAllows = QUERY_ALLOW_MAP[i].queryRe.test(cleanQuery);
    if (!queryAllows && pattern.test(title)) {
      score -= 60;
    } else if (!queryAllows && pattern.test(artist)) {
      score -= 25;
    }
  }

  // Boost when query words match title/artist closely
  const tokens = cleanQuery.split(/\s+/).filter((t) => t.length >= 2);
  let matched = 0;
  for (const tok of tokens) {
    if (combined.toLowerCase().includes(tok)) matched += 1;
  }
  if (tokens.length > 0) {
    score += Math.round((matched / tokens.length) * 28);
  }

  // Typical studio track duration sweet spot (90s to 9min)
  const dur = Number(item?.durationSec || 0);
  if (dur >= 90 && dur <= 540) score += 8;
  else if (dur > 900) score -= 20;

  return score;
}

export function rankOfficialCatalogItems(items, query, source = 'ytmusic') {
  const seen = new Set();
  const scored = [];

  for (let i = 0; i < items.length; i += 1) {
    const raw = items[i];
    if (!raw?.videoId || seen.has(raw.videoId)) continue;
    seen.add(raw.videoId);

    const score = scoreCatalogCandidate(raw, query, raw._source || source);
    scored.push({
      ...raw,
      title: sanitizeTrackTitle(raw.title),
      artist: sanitizeArtistName(raw.artist),
      album: raw.album && !/^youtube/i.test(raw.album) ? raw.album : 'Single Digital',
      isOfficial: score >= 35,
      _score: score,
      _idx: i,
    });
  }

  scored.sort((a, b) => {
    if (b._score !== a._score) return b._score - a._score;
    return a._idx - b._idx;
  });

  return scored.map(({ _score, _idx, _source, ...clean }) => clean);
}

/**
 * Duration-guarded candidate filter (inspired by Auralis AudioVersionPreference / TrackMetadataGuard):
 * Prevents a blocked or missing track from silently switching to an unrelated remix, live,
 * or 6-minute cover video with a completely different length.
 */
export function filterDurationGuardedCandidates(
  items,
  query,
  expectedDurationSec = 0,
  maxDeltaSec = 8
) {
  const ranked = rankOfficialCatalogItems(items, query, 'ytdlp');
  const qTokens = String(query || '')
    .toLowerCase()
    .split(/[^a-z0-9\p{L}]+/u)
    .filter((w) => w.length >= 2 && w !== 'official' && w !== 'audio');

  const durationMatched =
    expectedDurationSec && expectedDurationSec > 0
      ? ranked.filter((item) => {
          const dur = Number(item?.durationSec || 0);
          return dur > 0 && Math.abs(dur - expectedDurationSec) <= maxDeltaSec;
        })
      : ranked;

  if (qTokens.length === 0) return durationMatched;
  return durationMatched.filter((item) => {
    const hay = `${item?.title || ''} ${item?.artist || ''}`.toLowerCase();
    return qTokens.some((tok) => hay.includes(tok));
  });
}

export function detectPlaylistSource(input) {
  const raw = String(input || '').trim();
  if (!raw) return { kind: 'empty' };

  try {
    const u = new URL(raw);
    const host = u.hostname.toLowerCase();
    if (host.includes('youtube.com') || host.includes('youtu.be')) {
      const listId = u.searchParams.get('list');
      if (listId) return { kind: 'youtube-playlist', id: listId, url: raw };
      const browseMatch = /\/browse\/VL([a-zA-Z0-9_-]+)/.exec(u.pathname);
      if (browseMatch) {
        return {
          kind: 'youtube-playlist',
          id: browseMatch[1],
          url: `https://www.youtube.com/playlist?list=${browseMatch[1]}`,
        };
      }
    }
    if (host.includes('spotify.com') || host === 'spotify.link') {
      const m = /\/(?:intl-[a-z-]+\/)?(playlist|album|track)\/([a-zA-Z0-9]+)/.exec(u.pathname);
      if (m) return { kind: `spotify-${m[1]}`, entityType: m[1], id: m[2], url: raw };
      if (host === 'spotify.link') {
        return { kind: 'spotify-shortlink', entityType: 'playlist', id: '', url: raw };
      }
    }
    if (host.includes('music.apple.com')) {
      const m = /\/(?:[a-z]{2}\/)?(playlist|album|song)\/(?:[^/]+\/)?([a-zA-Z0-9.-]+)/.exec(
        u.pathname
      );
      if (m) return { kind: `apple-${m[1]}`, entityType: m[1], id: m[2], url: raw };
    }
    if (host.includes('deezer.com') || host === 'deezer.page.link') {
      const m = /\/(?:[a-z]{2}\/)?(playlist|album|track)\/(\d+)/.exec(u.pathname);
      if (m) return { kind: `deezer-${m[1]}`, entityType: m[1], id: m[2], url: raw };
      if (host === 'deezer.page.link') {
        return { kind: 'deezer-shortlink', entityType: 'playlist', id: '', url: raw };
      }
    }
    if (host.includes('tidal.com')) {
      const m = /\/(?:browse\/)?(playlist|album|track)s?\/([a-zA-Z0-9-]+)/.exec(u.pathname);
      if (m) return { kind: `tidal-${m[1]}`, entityType: m[1], id: m[2], url: raw };
    }
    if (host.includes('music.amazon.')) {
      const m = /\/(user-playlists|playlists|albums|tracks)\/([a-zA-Z0-9_-]+)/.exec(u.pathname);
      if (m) {
        const entityType = m[1].includes('album') ? 'album' : 'playlist';
        return { kind: `amazon-${entityType}`, entityType, id: m[2], url: raw };
      }
    }
  } catch {
    // Fall through to line parsing
  }

  return { kind: 'text-list' };
}

export function parseBulkTrackLines(text) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const queries = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^#EXTM3U/i.test(line)) continue;
    const extinf = /^#EXTINF:[^,]*,(.*)$/i.exec(line);
    if (extinf) {
      const val = extinf[1].trim();
      if (val.length >= 2) queries.push(val);
      continue;
    }
    if (line.startsWith('#')) continue;
    // Skip CSV/TSV header rows like Track Name,Artist Name(s),Album Name...
    if (
      i === 0 &&
      /^(track|song|title|judul|nama)/i.test(line) &&
      (line.includes(',') || line.includes('\t'))
    ) {
      continue;
    }
    if (line.includes('\t')) {
      const cols = line
        .split('\t')
        .map((c) => c.replace(/^"|"$/g, '').trim())
        .filter(Boolean);
      if (cols.length >= 2) {
        queries.push(`${cols[1]} - ${cols[0]}`);
        continue;
      }
    }
    if (line.includes(',') && !line.includes(' - ')) {
      const cols = line
        .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
        .map((c) => c.replace(/^"|"$/g, '').trim())
        .filter(Boolean);
      if (cols.length >= 2) {
        queries.push(`${cols[1]} - ${cols[0]}`);
        continue;
      }
    }
    // Clean numbering prefix "1. " or "01) " or path/extension for M3U bare filename lines
    const withoutExt = /\.(mp3|m4a|flac|wav|ogg|opus|aac)$/i.test(line)
      ? line.replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '')
      : line;
    const cleaned = withoutExt.replace(/^\d+[.)]\s*/, '').trim();
    if (cleaned.length >= 2) queries.push(cleaned);
  }
  return queries.slice(0, 60);
}

export function parsePlaylistFileContent(fileName, text) {
  const baseTitle = String(fileName || 'Playlist File').replace(/\.[^/.]+$/, '').trim() || 'Playlist File';
  const ext = String(fileName || '').split('.').pop()?.toLowerCase() || '';

  if (ext === 'm3u' || ext === 'm3u8' || /^#EXTM3U/i.test(text.trimStart())) {
    const plNameMatch = /^#PLAYLIST:(.*)$/im.exec(text);
    const title = plNameMatch?.[1]?.trim() || baseTitle;
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const queries = [];
    let hasExtInf = false;
    for (const line of lines) {
      if (/^#EXTINF:[^,]*,(.*)$/i.test(line)) {
        hasExtInf = true;
        const val = line.replace(/^#EXTINF:[^,]*,/i, '').trim();
        if (val) queries.push(val);
      } else if (!line.startsWith('#') && !hasExtInf) {
        const cleaned = line.replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '').trim();
        if (cleaned) queries.push(cleaned);
      } else if (!line.startsWith('#')) {
        hasExtInf = false;
      }
    }
    return [
      {
        title,
        sourceKind: 'file-m3u',
        queries: queries.slice(0, 60),
        directItems: [],
      },
    ];
  }

  if (ext === 'json' || text.trimStart().startsWith('{') || text.trimStart().startsWith('[')) {
    const parsed = JSON.parse(text);
    const toQuery = (row) => {
      if (!row || typeof row !== 'object') return null;
      const t = String(
        row.title || row.trackName || row.name || row.track?.trackName || row.track?.name || ''
      ).trim();
      const a = String(
        row.artist ||
          row.artistName ||
          row.artists?.[0]?.name ||
          row.track?.artistName ||
          row.subtitle ||
          ''
      ).trim();
      if (!t) return null;
      return {
        query: a ? `${a} - ${t}` : t,
        videoId:
          typeof row.youtubeId === 'string'
            ? row.youtubeId
            : typeof row.videoId === 'string'
              ? row.videoId
              : '',
        title: t,
        artist: a || 'Artis Katalog',
        album: String(row.album || row.albumName || row.track?.albumName || baseTitle),
        durationSec: Number(row.durationSec || 0),
        coverUrl: typeof row.coverUrl === 'string' ? row.coverUrl : undefined,
      };
    };

    const playlistBuckets = [];
    if (Array.isArray(parsed)) {
      const items = parsed.map(toQuery).filter(Boolean);
      playlistBuckets.push({ title: baseTitle, rows: items });
    } else if (Array.isArray(parsed?.playlists)) {
      for (const pl of parsed.playlists) {
        const rawList = Array.isArray(pl?.items) ? pl.items : Array.isArray(pl?.tracks) ? pl.tracks : [];
        const items = rawList.map(toQuery).filter(Boolean);
        if (items.length > 0) {
          playlistBuckets.push({ title: String(pl?.name || pl?.title || baseTitle), rows: items });
        }
      }
    } else if (Array.isArray(parsed?.importedPlaylists)) {
      for (const pl of parsed.importedPlaylists) {
        const rawList = Array.isArray(pl?.tracks) ? pl.tracks : [];
        const items = rawList.map(toQuery).filter(Boolean);
        if (items.length > 0) {
          playlistBuckets.push({ title: String(pl?.title || baseTitle), rows: items });
        }
      }
    } else {
      const rawList = Array.isArray(parsed?.tracks)
        ? parsed.tracks
        : Array.isArray(parsed?.items)
          ? parsed.items
          : [];
      const items = rawList.map(toQuery).filter(Boolean);
      if (items.length > 0) {
        playlistBuckets.push({
          title: String(parsed?.name || parsed?.title || baseTitle),
          rows: items,
        });
      }
    }

    return playlistBuckets.map((b) => {
      const directItems = b.rows
        .filter((r) => Boolean(r.videoId))
        .slice(0, 60)
        .map((r) => ({
          videoId: r.videoId,
          title: sanitizeTrackTitle(r.title),
          artist: sanitizeArtistName(r.artist),
          album: r.album,
          durationSec: r.durationSec > 0 ? r.durationSec : 210,
          coverUrl: r.coverUrl || `/api/yt/thumb?id=${encodeURIComponent(r.videoId)}`,
          isOfficial: true,
        }));
      const queries = b.rows
        .filter((r) => !r.videoId)
        .slice(0, 60)
        .map((r) => r.query);
      return {
        title: b.title,
        sourceKind: 'file-json',
        queries,
        directItems,
      };
    });
  }

  // CSV, TSV, or plain text list
  return [
    {
      title: baseTitle,
      sourceKind: ext === 'tsv' ? 'file-tsv' : ext === 'csv' ? 'file-csv' : 'text-list',
      queries: parseBulkTrackLines(text),
      directItems: [],
    },
  ];
}
