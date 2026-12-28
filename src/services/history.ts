import type { ListeningEvent, MixtapeLength, Track } from '../types/music';

const KEY_HISTORY = 'alun.listeningHistory.v1';

export function loadListeningHistory(): ListeningEvent[] {
  try {
    const raw = localStorage.getItem(KEY_HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveListeningHistory(events: ListeningEvent[]) {
  try {
    localStorage.setItem(KEY_HISTORY, JSON.stringify(events));
  } catch {
    // Ignore storage quota
  }
}

export function recordListeningDelta(
  events: ListeningEvent[],
  track: Track,
  deltaSec: number,
  incrementPlay: boolean,
  nowDate = new Date()
): ListeningEvent[] {
  const safeDelta = Math.max(0, deltaSec);
  const hour = nowDate.getHours();
  const next = [...events];
  const idx = next.findIndex((e) => e.trackId === track.id);

  if (idx >= 0) {
    const prev = next[idx];
    const hourCounts = { ...prev.hourCounts };
    hourCounts[hour] = (hourCounts[hour] || 0) + safeDelta;
    next[idx] = {
      ...prev,
      title: track.title,
      artist: track.artist,
      album: track.album,
      coverUrl: track.coverUrl ?? prev.coverUrl,
      skin: track.cassetteSkin ?? prev.skin,
      listenedSec: prev.listenedSec + safeDelta,
      plays: prev.plays + (incrementPlay ? 1 : 0),
      lastPlayedAt: nowDate.getTime(),
      hourCounts,
    };
  } else {
    next.push({
      trackId: track.id,
      title: track.title,
      artist: track.artist,
      album: track.album,
      coverUrl: track.coverUrl,
      skin: track.cassetteSkin,
      listenedSec: safeDelta,
      plays: incrementPlay ? 1 : 0,
      lastPlayedAt: nowDate.getTime(),
      hourCounts: { [hour]: safeDelta },
    });
  }

  return next;
}

export interface WrappedSummary {
  year: number;
  isDecember26: boolean;
  hasData: boolean;
  totalMinutes: number;
  totalPlays: number;
  uniqueTracks: number;
  topTracks: Array<{
    trackId: string;
    title: string;
    artist: string;
    coverUrl?: string;
    minutes: number;
    plays: number;
  }>;
  topArtists: Array<{
    artist: string;
    minutes: number;
    plays: number;
  }>;
  topSkin: string | null;
  peakWindowLabel: string;
}

export function isDecember26(date = new Date()): boolean {
  return date.getMonth() === 11 && date.getDate() === 26;
}

export function buildWrappedSummary(events: ListeningEvent[], nowDate = new Date()): WrappedSummary {
  const year = nowDate.getFullYear();
  const isDec26 = isDecember26(nowDate);

  if (!events || events.length === 0) {
    return {
      year,
      isDecember26: isDec26,
      hasData: false,
      totalMinutes: 0,
      totalPlays: 0,
      uniqueTracks: 0,
      topTracks: [],
      topArtists: [],
      topSkin: null,
      peakWindowLabel: 'Belum terekam',
    };
  }

  let totalSec = 0;
  let totalPlays = 0;
  const artistMap = new Map<string, { minutesSec: number; plays: number }>();
  const skinMap = new Map<string, number>();
  const hourBuckets = {
    'Pagi (05:00 - 11:00)': 0,
    'Siang (11:00 - 17:00)': 0,
    'Senja & Malam (17:00 - 23:00)': 0,
    'Larut Malam (23:00 - 05:00)': 0,
  };

  for (const ev of events) {
    totalSec += ev.listenedSec;
    totalPlays += ev.plays;

    const artistKey = ev.artist || 'Artis';
    const prevA = artistMap.get(artistKey) || { minutesSec: 0, plays: 0 };
    artistMap.set(artistKey, {
      minutesSec: prevA.minutesSec + ev.listenedSec,
      plays: prevA.plays + ev.plays,
    });

    if (ev.skin) {
      skinMap.set(ev.skin, (skinMap.get(ev.skin) || 0) + ev.listenedSec);
    }

    for (const [hStr, sec] of Object.entries(ev.hourCounts || {})) {
      const h = Number(hStr);
      if (h >= 5 && h < 11) hourBuckets['Pagi (05:00 - 11:00)'] += sec;
      else if (h >= 11 && h < 17) hourBuckets['Siang (11:00 - 17:00)'] += sec;
      else if (h >= 17 && h < 23) hourBuckets['Senja & Malam (17:00 - 23:00)'] += sec;
      else hourBuckets['Larut Malam (23:00 - 05:00)'] += sec;
    }
  }

  const topTracks = [...events]
    .sort((a, b) => b.listenedSec - a.listenedSec || b.plays - a.plays)
    .slice(0, 5)
    .map((e) => ({
      trackId: e.trackId,
      title: e.title,
      artist: e.artist,
      coverUrl: e.coverUrl,
      minutes: Math.max(1, Math.round(e.listenedSec / 60)),
      plays: e.plays,
    }));

  const topArtists = [...artistMap.entries()]
    .sort((a, b) => b[1].minutesSec - a[1].minutesSec || b[1].plays - a[1].plays)
    .slice(0, 5)
    .map(([artist, stats]) => ({
      artist,
      minutes: Math.max(1, Math.round(stats.minutesSec / 60)),
      plays: stats.plays,
    }));

  let topSkin: string | null = null;
  let topSkinSec = -1;
  for (const [skin, sec] of skinMap.entries()) {
    if (sec > topSkinSec) {
      topSkinSec = sec;
      topSkin = skin;
    }
  }

  let peakWindowLabel = 'Belum terekam';
  let bestBucketSec = 0;
  for (const [label, sec] of Object.entries(hourBuckets)) {
    if (sec > bestBucketSec) {
      bestBucketSec = sec;
      peakWindowLabel = label;
    }
  }

  return {
    year,
    isDecember26: isDec26,
    hasData: totalSec > 0 || totalPlays > 0,
    totalMinutes: Math.round(totalSec / 60),
    totalPlays,
    uniqueTracks: events.length,
    topTracks,
    topArtists,
    topSkin,
    peakWindowLabel,
  };
}

export function computeMixtapeSideStats(
  sideTrackIds: string[],
  tracksById: Map<string, Track>,
  tapeLength: MixtapeLength
) {
  const perSideBudgetSec = (tapeLength * 60) / 2;
  let usedSec = 0;
  const resolved: Track[] = [];
  for (const id of sideTrackIds) {
    const t = tracksById.get(id);
    if (!t) continue;
    resolved.push(t);
    usedSec += Math.max(30, t.durationSec || 210);
  }
  const remainingSec = Math.max(0, perSideBudgetSec - usedSec);
  const fillPct = Math.min(100, Math.round((usedSec / perSideBudgetSec) * 100));
  const overLimit = usedSec > perSideBudgetSec;
  return {
    tracks: resolved,
    usedSec,
    budgetSec: perSideBudgetSec,
    remainingSec,
    fillPct,
    overLimit,
  };
}
