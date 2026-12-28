/**
 * Genre, Condition/Mood, and Favorite Artist recommendation helpers
 * mapped cleanly to official studio search queries.
 */

export const GENRE_PRESETS = [
  { id: 'indie-id', label: 'Indie Nusantara', query: 'Payung Teduh Hindia Efek Rumah Kaca Banda Neira Barasuara', color: '#284B70' },
  { id: 'city-pop', label: 'City Pop Klasik', query: 'Tatsuro Yamashita Anri Miki Matsubara Mariya Takeuchi', color: '#7D3C5A' },
  { id: 'lofi-jazz', label: 'Lo-Fi & Jazz', query: 'Nujabes Uyama Hiroto Khruangbin Tom Misch', color: '#2E5A4F' },
  { id: 'alt-rock', label: 'Rock Alternatif', query: 'Arctic Monkeys Radiohead Tame Impala The Strokes', color: '#5E3828' },
  { id: 'rnb-soul', label: 'R&B & Soul', query: 'NIKI Daniel Caesar Frank Ocean H.E.R.', color: '#39325C' },
  { id: 'folk-akustik', label: 'Akustik & Folk', query: 'Feby Putri Fourtwnty Kunto Aji Nosstress', color: '#695232' },
  { id: 'synthwave', label: 'Synthwave 80s', query: 'The Midnight Timecop1983 Kavinsky Gunship', color: '#1F3A52' },
];

export const CONDITION_PRESETS = [
  { id: 'hujan', label: 'Hujan & Santai', subtitle: 'Akustik hangat & tempo pelan', query: 'lagu akustik santai hujan sore Payung Teduh', color: '#233B4D' },
  { id: 'fokus', label: 'Fokus Kerja / Belajar', subtitle: 'Instrumental groove tanpa distraksi', query: 'Khruangbin Nujabes instrumental study focus', color: '#2A4236' },
  { id: 'malam', label: 'Begadang Larut Malam', subtitle: 'Synth pelan, soul & dream pop', query: 'Men I Trust Beach HouseCigarettes After Sex night drive', color: '#1C2233' },
  { id: 'perjalanan', label: 'Perjalanan Sore', subtitle: 'City pop & groove berkendara', query: 'NIKI LANY Tame Impala sunset drive', color: '#6E3B2B' },
  { id: 'pagi', label: 'Pagi Penuh Energi', subtitle: 'Upbeat funk, disco & pop segar', query: 'Daft Punk Anderson Paak Bruno Mars upbeat', color: '#785722' },
  { id: 'nostalgia', label: 'Nostalgia Era 90-2000an', subtitle: 'Hits klasik kaset pita', query: 'Sheila On 7 Dewa 19 Padi Oasis studio audio', color: '#4A2B36' },
];

export function buildRecommendationQueries({ mode, value, favoriteArtists = [] }) {
  if (mode === 'genre') {
    const preset = GENRE_PRESETS.find((g) => g.id === value || g.label.toLowerCase() === String(value).toLowerCase());
    if (preset) return [preset.query];
    return [`${value} official audio`];
  }
  if (mode === 'mood') {
    const preset = CONDITION_PRESETS.find((c) => c.id === value || c.label.toLowerCase() === String(value).toLowerCase());
    if (preset) return [preset.query];
    return [`${value} music official audio`];
  }
  if (mode === 'artist') {
    const clean = String(value || '').trim();
    if (!clean) return [];
    return [`${clean} official audio`];
  }
  // Personalized blend across top favorite artists
  const cleanFavs = favoriteArtists.map((a) => String(a).trim()).filter(Boolean).slice(0, 3);
  if (cleanFavs.length === 0) {
    return [GENRE_PRESETS[0].query];
  }
  return cleanFavs.map((artist) => `${artist} top songs`);
}

/**
 * Parse Google Takeout watch-history.json into clean music listening summary + track search seeds.
 */
export function parseGoogleTakeoutHistory(rawJsonArray) {
  if (!Array.isArray(rawJsonArray)) {
    throw new Error('Format file harus berupa array JSON dari Google Takeout (watch-history.json).');
  }

  const counts = new Map();
  let totalEntriesScanned = 0;

  for (const row of rawJsonArray) {
    totalEntriesScanned += 1;
    if (!row || typeof row !== 'object') continue;
    const header = String(row.header || '');
    const titleUrl = String(row.titleUrl || '');
    const rawTitle = String(row.title || '');
    const isYtMusic = header.toLowerCase().includes('youtube music') || titleUrl.includes('music.youtube.com');

    // Keep all YouTube Music entries + YouTube music channel topic entries
    const firstSub = Array.isArray(row.subtitles) ? row.subtitles[0] : null;
    const channelName = String(firstSub?.name || '');
    const looksLikeTopicMusic = /-\s*Topic$/i.test(channelName) || /\b(official audio|official music video|lyrics?)\b/i.test(rawTitle);

    if (!isYtMusic && !looksLikeTopicMusic) continue;

    const cleanTitle = rawTitle
      .replace(/^Menonton\s+/i, '')
      .replace(/^Watched\s+/i, '')
      .replace(/^Mendengarkan\s+/i, '')
      .trim();

    if (!cleanTitle || cleanTitle === 'Video yang telah dihapus' || cleanTitle === 'Deleted video') {
      continue;
    }

    const vidMatch = /[?&]v=([a-zA-Z0-9_-]{6,20})/.exec(titleUrl);
    const videoId = vidMatch?.[1] || '';
    const artist = channelName.replace(/\s*-\s*Topic$/i, '').trim() || 'YouTube History';
    const key = videoId || `${artist}::${cleanTitle}`.toLowerCase();

    const prev = counts.get(key) || {
      videoId,
      title: cleanTitle,
      artist,
      plays: 0,
      lastTimeMs: 0,
    };
    prev.plays += 1;
    const ts = Date.parse(String(row.time || ''));
    if (Number.isFinite(ts) && ts > prev.lastTimeMs) {
      prev.lastTimeMs = ts;
    }
    counts.set(key, prev);
  }

  const items = [...counts.values()]
    .sort((a, b) => b.plays - a.plays || b.lastTimeMs - a.lastTimeMs)
    .slice(0, 60);

  const artistTotals = new Map();
  for (const item of items) {
    if (item.artist && item.artist !== 'YouTube History') {
      artistTotals.set(item.artist, (artistTotals.get(item.artist) || 0) + item.plays);
    }
  }
  const topArtists = [...artistTotals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name]) => name);

  return {
    totalEntriesScanned,
    items,
    topArtists,
  };
}
