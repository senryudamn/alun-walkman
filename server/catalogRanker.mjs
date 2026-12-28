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
    if (host.includes('spotify.com')) {
      const m = /\/(?:intl-[a-z-]+\/)?(playlist|album|track)\/([a-zA-Z0-9]+)/.exec(u.pathname);
      if (m) return { kind: `spotify-${m[1]}`, entityType: m[1], id: m[2], url: raw };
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
    // Skip CSV header rows like Track Name,Artist Name(s),Album Name...
    if (i === 0 && /^(track|song|title|judul|nama)/i.test(line) && line.includes(',')) {
      continue;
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
    // Clean numbering prefix "1. " or "01) "
    const cleaned = line.replace(/^\d+[.)]\s*/, '').trim();
    if (cleaned.length >= 2) queries.push(cleaned);
  }
  return queries.slice(0, 40);
}
