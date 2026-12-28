import type { LyricLine } from '../types/music';

const LRC_TIME_RE = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

export function parseLrc(raw: string): LyricLine[] {
  if (!raw || !raw.trim()) return [];
  const lines: LyricLine[] = [];

  for (const rawLine of raw.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const matches = [...trimmed.matchAll(LRC_TIME_RE)];
    if (matches.length === 0) continue;

    const text = trimmed.replace(LRC_TIME_RE, '').trim();
    if (!text) continue;

    for (const match of matches) {
      const minutes = Number.parseInt(match[1], 10);
      const seconds = Number.parseInt(match[2], 10);
      const fracRaw = match[3] ?? '0';
      const fracMs =
        fracRaw.length === 1
          ? Number.parseInt(fracRaw, 10) * 100
          : fracRaw.length === 2
            ? Number.parseInt(fracRaw, 10) * 10
            : Number.parseInt(fracRaw.slice(0, 3), 10);
      lines.push({
        timeMs: (minutes * 60 + seconds) * 1000 + fracMs,
        text,
      });
    }
  }

  return lines.sort((a, b) => a.timeMs - b.timeMs);
}

export function findActiveLyricIndex(lines: LyricLine[], currentTimeSec: number): number {
  if (lines.length === 0) return -1;
  const nowMs = currentTimeSec * 1000;
  let active = -1;
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].timeMs <= nowMs) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatLrcTimestamp(timeMs: number): string {
  const safe = Math.max(0, Math.floor(timeMs));
  const mins = Math.floor(safe / 60000);
  const secs = Math.floor((safe % 60000) / 1000);
  const hundredths = Math.floor((safe % 1000) / 10);
  return `[${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${hundredths
    .toString()
    .padStart(2, '0')}]`;
}

export function serializeLrc(lines: LyricLine[]): string {
  return [...lines]
    .sort((a, b) => a.timeMs - b.timeMs)
    .map((line) => `${formatLrcTimestamp(line.timeMs)} ${line.text}`)
    .join('\n');
}

export function plainTextToLyrics(text: string): LyricLine[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => ({
      timeMs: index * 4000,
      text: line,
    }));
}
