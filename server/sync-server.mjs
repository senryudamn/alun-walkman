/**
 * ALUN Local Backend Server:
 * - WebSocket Listen Together (/sync)
 * - Official Studio Catalog Search (/api/yt/search) with studio ranker
 * - YouTube & Spotify & CSV/Text Playlist Importer (/api/playlist/import)
 * - Desktop Offline Song Downloader (/api/track/download -> Music/ALUN)
 * - Local Library Folder Scanner & Range Streamer (/api/local-library/*)
 * - Stream & Cover Thumbnail Proxy (/api/yt/stream, /api/yt/thumb, /api/yt/fallback)
 */
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { Readable } from 'node:stream';
import YTMusic from 'ytmusic-api';
import { Innertube } from 'youtubei.js';
import {
  detectPlaylistSource,
  filterDurationGuardedCandidates,
  parseBulkTrackLines,
  parsePlaylistFileContent,
  rankOfficialCatalogItems,
  sanitizeArtistName,
  sanitizeTrackTitle,
} from './catalogRanker.mjs';
import { fetchWaterfallLyrics } from './lyricsWaterfall.mjs';
import { parseMetrolistBackupBuffer } from './metrolistParser.mjs';
import {
  buildRecommendationQueries,
  CONDITION_PRESETS,
  GENRE_PRESETS,
} from './recommendations.mjs';
import { romanizeAndTranslateLines } from './romanizer.mjs';

const require = createRequire(import.meta.url);
const execFileAsync = promisify(execFile);

function resolveFfmpegBinary() {
  if (process.env.ALUN_FFMPEG_PATH && fs.existsSync(process.env.ALUN_FFMPEG_PATH)) {
    return { bin: process.env.ALUN_FFMPEG_PATH, bundled: false };
  }
  try {
    const rawPath = require('ffmpeg-static');
    if (typeof rawPath === 'string' && rawPath) {
      const unpacked = rawPath.replace('app.asar', 'app.asar.unpacked');
      if (fs.existsSync(unpacked)) return { bin: unpacked, bundled: true };
      if (fs.existsSync(rawPath)) return { bin: rawPath, bundled: true };
    }
  } catch {
    // Fallback to system ffmpeg
  }
  return { bin: 'ffmpeg', bundled: false };
}

function resolveYtDlpBinary() {
  if (process.env.ALUN_YTDLP_PATH && fs.existsSync(process.env.ALUN_YTDLP_PATH)) {
    return { bin: process.env.ALUN_YTDLP_PATH, bundled: false };
  }
  const serverDir = path.dirname(fileURLToPath(import.meta.url));
  const binName = process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp';
  const candidates = [
    process.env.ALUN_RESOURCES_DIR
      ? path.join(process.env.ALUN_RESOURCES_DIR, 'bin', binName)
      : '',
    process.resourcesPath ? path.join(process.resourcesPath, 'bin', binName) : '',
    path.resolve(serverDir, '..', '..', 'bin', binName),
    path.resolve(serverDir, '..', 'build', 'bin', process.platform, binName),
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return { bin: candidate, bundled: true };
    }
  }
  return { bin: 'yt-dlp', bundled: false };
}

const FFMPEG_INFO = resolveFfmpegBinary();
const FFMPEG_BIN = FFMPEG_INFO.bin;
const YTDLP_INFO = resolveYtDlpBinary();
const YTDLP_BIN = YTDLP_INFO.bin;

function readAppVersion() {
  if (process.env.ALUN_APP_VERSION && String(process.env.ALUN_APP_VERSION).trim()) {
    return String(process.env.ALUN_APP_VERSION).trim();
  }
  try {
    const serverDir = path.dirname(fileURLToPath(import.meta.url));
    const pkgPath = path.resolve(serverDir, '..', 'package.json');
    if (fs.existsSync(pkgPath)) {
      const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      if (parsed?.version) return String(parsed.version).trim();
    }
  } catch {
    // Fallback
  }
  return '0.7.0';
}

const APP_VERSION = readAppVersion();

let cachedJsRuntimeArgs = null;
async function getYtDlpJsArgs() {
  if (cachedJsRuntimeArgs !== null) {
    return cachedJsRuntimeArgs;
  }
  const hasSystemNode = await probeBinary('node', ['--version']);
  if (hasSystemNode) {
    cachedJsRuntimeArgs = ['--js-runtimes', 'node'];
    return cachedJsRuntimeArgs;
  }
  const electronExec = process.env.ALUN_ELECTRON_EXEC || (process.versions?.electron ? process.execPath : '');
  if (electronExec && fs.existsSync(electronExec)) {
    try {
      await fsp.mkdir(STREAM_CACHE_DIR, { recursive: true });
      const shimPath = path.join(
        STREAM_CACHE_DIR,
        process.platform === 'win32' ? 'alun-node-runtime.cmd' : 'alun-node-runtime.sh'
      );
      const shimBody =
        process.platform === 'win32'
          ? `@echo off\r\nset ELECTRON_RUN_AS_NODE=1\r\n"${electronExec}" %*\r\n`
          : `#!/bin/sh\nELECTRON_RUN_AS_NODE=1 exec "${electronExec}" "$@"\n`;
      await fsp.writeFile(shimPath, shimBody, 'utf8');
      if (process.platform !== 'win32') {
        await fsp.chmod(shimPath, 0o755).catch(() => {});
      }
      cachedJsRuntimeArgs = ['--js-runtimes', `node:${shimPath}`];
      return cachedJsRuntimeArgs;
    } catch {
      // Fallback below
    }
  }
  cachedJsRuntimeArgs = [];
  return cachedJsRuntimeArgs;
}

function parseSemverTuple(raw) {
  const clean = String(raw || '').replace(/^v/i, '').split('-')[0];
  const parts = clean.split('.').map((p) => Number.parseInt(p, 10));
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}

function isNewerSemver(candidate, current) {
  const a = parseSemverTuple(candidate);
  const b = parseSemverTuple(current);
  for (let i = 0; i < 3; i += 1) {
    if (a[i] > b[i]) return true;
    if (a[i] < b[i]) return false;
  }
  return false;
}

async function probeBinary(binPath, args) {
  try {
    await execFileAsync(binPath, args, { timeout: 4000 });
    return true;
  } catch {
    return false;
  }
}

const PORT = Number.parseInt(process.env.PORT ?? '8787', 10);
const HOST = process.env.HOST ?? '127.0.0.1';
const DOWNLOAD_DIR =
  process.env.ALUN_DOWNLOAD_DIR || path.join(os.homedir(), 'Music', 'ALUN');
const STREAM_CACHE_DIR = path.join(os.tmpdir(), 'alun-stream-cache');
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{6,20}$/;

const AUDIO_EXT_MIME = {
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
};

/** @type {YTMusic | null} */
let ytMusicClient = null;
let ytMusicInitPromise = null;

/** @type {Innertube | null} */
let innerTubeClient = null;
let innerTubeInitPromise = null;

async function getYtMusic() {
  if (ytMusicClient) return ytMusicClient;
  if (!ytMusicInitPromise) {
    ytMusicInitPromise = (async () => {
      const client = new YTMusic();
      await client.initialize();
      ytMusicClient = client;
      return client;
    })().catch((err) => {
      ytMusicInitPromise = null;
      throw err;
    });
  }
  return ytMusicInitPromise;
}

async function getInnerTube() {
  if (innerTubeClient) return innerTubeClient;
  if (!innerTubeInitPromise) {
    innerTubeInitPromise = (async () => {
      const yt = await Innertube.create({ retrieve_player: true });
      innerTubeClient = yt;
      return yt;
    })().catch((err) => {
      innerTubeInitPromise = null;
      throw err;
    });
  }
  return innerTubeInitPromise;
}

const IOS_UA =
  'com.google.ios.youtube/19.29.1 (iPhone16,2; U; CPU iOS 17_5_1 like Mac OS X)';
const VISIONOS_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const CHUNK_SIZE = 524288;

/** @type {Map<string, { client: string, ua: string, url: string, mimeType: string, totalBytes: number | null, expiresAt: number }>} */
const streamCache = new Map();
let cachedVisitorData = '';
let cachedVisitorExpiry = 0;

async function getAnonymousVisitorData(forceRefresh = false) {
  if (!forceRefresh && cachedVisitorData && cachedVisitorExpiry > Date.now()) {
    return cachedVisitorData;
  }
  try {
    const res = await fetch('https://www.youtube.com/sw.js_data', {
      headers: { 'User-Agent': VISIONOS_UA },
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const raw = await res.text();
      const arr = JSON.parse(raw.replace(/^\)\]\}'/, '').trim());
      const token = String(arr?.[0]?.[2]?.[0]?.[0]?.[13] || '').trim();
      if (token) {
        cachedVisitorData = token;
        cachedVisitorExpiry = Date.now() + 25 * 60 * 1000;
        return token;
      }
    }
  } catch {
    // Continue gracefully without visitorData
  }
  return cachedVisitorData;
}

function sanitizeFileSegment(text, fallback = 'ALUN Track') {
  const cleaned = String(text || '')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 72);
  return cleaned || fallback;
}

function buildBoundedRangeHeader(rawRange, totalBytes) {
  if (!rawRange) {
    const end = totalBytes ? Math.min(CHUNK_SIZE - 1, totalBytes - 1) : CHUNK_SIZE - 1;
    return `bytes=0-${end}`;
  }
  const match = /^bytes=(\d+)-(\d*)$/.exec(rawRange.trim());
  if (!match) return rawRange;
  const start = Number.parseInt(match[1], 10);
  if (match[2]) {
    const reqEnd = Number.parseInt(match[2], 10);
    const boundedEnd = Math.min(reqEnd, start + CHUNK_SIZE - 1);
    return `bytes=${start}-${totalBytes ? Math.min(boundedEnd, totalBytes - 1) : boundedEnd}`;
  }
  const end = start + CHUNK_SIZE - 1;
  return `bytes=${start}-${totalBytes ? Math.min(end, totalBytes - 1) : end}`;
}

function getCachedStreamEntry(videoId) {
  const mp3Path = path.join(STREAM_CACHE_DIR, `${videoId}.mp3`);
  if (fs.existsSync(mp3Path)) {
    const st = fs.statSync(mp3Path);
    if (st.size > 16384) return { path: mp3Path, mimeType: 'audio/mpeg' };
  }
  const m4aPath = path.join(STREAM_CACHE_DIR, `${videoId}.m4a`);
  if (fs.existsSync(m4aPath)) {
    const st = fs.statSync(m4aPath);
    if (st.size > 16384) return { path: m4aPath, mimeType: 'audio/mp4' };
  }
  return null;
}

async function pruneStreamCacheDir(maxFiles = 40) {
  try {
    const entries = await fsp.readdir(STREAM_CACHE_DIR, { withFileTypes: true });
    const cached = [];
    for (const ent of entries) {
      if (!ent.isFile() || !/\.(mp3|m4a|mp4|webm)$/i.test(ent.name) || ent.name.includes('.part')) continue;
      const fp = path.join(STREAM_CACHE_DIR, ent.name);
      const st = await fsp.stat(fp).catch(() => null);
      if (st) cached.push({ fp, mtimeMs: st.mtimeMs });
    }
    if (cached.length <= maxFiles) return;
    cached.sort((a, b) => a.mtimeMs - b.mtimeMs);
    for (const old of cached.slice(0, cached.length - maxFiles)) {
      await fsp.rm(old.fp, { force: true }).catch(() => {});
    }
  } catch {
    // Ignore cleanup errors
  }
}

async function ensureStreamCached(videoId) {
  if (!VIDEO_ID_RE.test(videoId)) {
    throw new Error('ID stream tidak valid.');
  }
  const existing = getCachedStreamEntry(videoId);
  if (existing) return existing.path;

  const inflight = streamCacheJobs.get(videoId);
  if (inflight) return inflight;

  const job = (async () => {
    await fsp.mkdir(STREAM_CACHE_DIR, { recursive: true });
    const targetPath = path.join(STREAM_CACHE_DIR, `${videoId}.m4a`);
    const stamp = `${videoId}-${Date.now()}`;
    const partPrefix = path.join(STREAM_CACHE_DIR, `${stamp}.part`);
    const outputTemplate = `${partPrefix}.%(ext)s`;
    const ffArgs = FFMPEG_INFO.bundled ? ['--ffmpeg-location', path.dirname(FFMPEG_BIN)] : [];
    const fastArgs = [
      '--extractor-args',
      'youtube:player_client=ios,visionos',
      ...ffArgs,
      '-f',
      'ba[protocol=m3u8_native]/ba[protocol*=m3u8]/best[protocol*=m3u8]/bestaudio[ext=m4a]/bestaudio',
      '--no-warnings',
      '--no-playlist',
      '--force-overwrites',
      '-o',
      outputTemplate,
      `https://www.youtube.com/watch?v=${videoId}`,
    ];

    try {
      try {
        await execFileAsync(YTDLP_BIN, fastArgs, { timeout: 45000, maxBuffer: 4 * 1024 * 1024 });
      } catch {
        const jsArgs = await getYtDlpJsArgs();
        await execFileAsync(
          YTDLP_BIN,
          [
            ...jsArgs,
            ...ffArgs,
            '-f',
            'ba[protocol=m3u8_native]/ba[protocol*=m3u8]/best[protocol*=m3u8]/bestaudio[ext=m4a]/bestaudio',
            '--no-warnings',
            '--no-playlist',
            '--force-overwrites',
            '-o',
            outputTemplate,
            `https://www.youtube.com/watch?v=${videoId}`,
          ],
          { timeout: 60000, maxBuffer: 4 * 1024 * 1024 }
        );
      }
      const files = await fsp.readdir(STREAM_CACHE_DIR);
      const produced = files.find((name) => name.startsWith(`${stamp}.part.`));
      if (!produced) {
        throw new Error('Cache stream audio gagal dibuat.');
      }
      const producedPath = path.join(STREAM_CACHE_DIR, produced);
      await fsp.rename(producedPath, targetPath);
      void pruneStreamCacheDir();
      return targetPath;
    } finally {
      const leftover = await fsp.readdir(STREAM_CACHE_DIR).catch(() => []);
      for (const name of leftover) {
        if (name.startsWith(`${stamp}.part`)) {
          await fsp.rm(path.join(STREAM_CACHE_DIR, name), { force: true }).catch(() => {});
        }
      }
    }
  })().finally(() => {
    streamCacheJobs.delete(videoId);
  });

  streamCacheJobs.set(videoId, job);
  return job;
}

/**
 * Live-transcode audio via yt-dlp -> ffmpeg stdout MP3 pipe so playback begins
 * as soon as the first ~3s audio frames arrive, while simultaneously caching
 * to STREAM_CACHE_DIR/${videoId}.mp3 and killing child processes immediately on abort.
 */
function streamLiveMp3AndCache(videoId, req, res) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(STREAM_CACHE_DIR, { recursive: true });
    const partPath = path.join(
      STREAM_CACHE_DIR,
      `${videoId}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.mp3.part`
    );
    const finalPath = path.join(STREAM_CACHE_DIR, `${videoId}.mp3`);

    const ytArgs = [
      '--extractor-args',
      'youtube:player_client=ios,visionos',
      '-f',
      'ba[protocol*=m3u8]/bestaudio[ext=m4a]/bestaudio',
      '--no-warnings',
      '--no-playlist',
      '--quiet',
      '-o',
      '-',
      `https://www.youtube.com/watch?v=${videoId}`,
    ];
    const ffArgs = [
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      'pipe:0',
      '-vn',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '192k',
      '-f',
      'mp3',
      'pipe:1',
    ];

    const ytProc = spawn(YTDLP_BIN, ytArgs, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    const ffProc = spawn(FFMPEG_BIN, ffArgs, { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    const partStream = fs.createWriteStream(partPath);

    let settled = false;
    let aborted = false;
    let headersSent = false;
    let totalBytes = 0;

    const killChildren = () => {
      try {
        if (!ytProc.killed) ytProc.kill('SIGKILL');
      } catch {}
      try {
        if (!ffProc.killed) ffProc.kill('SIGKILL');
      } catch {}
    };

    const cleanupPart = () => {
      try {
        partStream.destroy();
      } catch {}
      fsp.rm(partPath, { force: true }).catch(() => {});
    };

    const onClientAbort = () => {
      if (settled) return;
      aborted = true;
      settled = true;
      killChildren();
      cleanupPart();
      resolve({ aborted: true });
    };

    req.on('close', onClientAbort);
    res.on('close', onClientAbort);

    ytProc.stdout.pipe(ffProc.stdin);
    ffProc.stdin.on('error', () => {});
    ytProc.stdout.on('error', () => {});

    ffProc.stdout.on('data', (chunk) => {
      if (aborted) return;
      if (!headersSent) {
        headersSent = true;
        res.writeHead(200, {
          'Content-Type': 'audio/mpeg',
          'Cache-Control': 'no-store',
          'Access-Control-Allow-Origin': '*',
        });
      }
      totalBytes += chunk.length;
      if (!res.destroyed && res.writable) {
        res.write(chunk);
      }
      if (!partStream.destroyed && partStream.writable) {
        partStream.write(chunk);
      }
    });

    const failEarly = (errMsg) => {
      if (settled) return;
      settled = true;
      req.off('close', onClientAbort);
      res.off('close', onClientAbort);
      killChildren();
      cleanupPart();
      if (headersSent) {
        if (!res.destroyed) res.end();
        resolve({ aborted: false, incomplete: true });
      } else {
        reject(new Error(errMsg));
      }
    };

    ytProc.on('error', (err) => failEarly(err.message));
    ffProc.on('error', (err) => failEarly(err.message));

    ffProc.on('close', async (code) => {
      if (settled || aborted) return;
      settled = true;
      req.off('close', onClientAbort);
      res.off('close', onClientAbort);
      if (totalBytes > 16384 && code === 0) {
        if (!res.destroyed) res.end();
        partStream.end(async () => {
          try {
            await fsp.rename(partPath, finalPath);
            void pruneStreamCacheDir();
          } catch {
            cleanupPart();
          }
          resolve({ aborted: false, cached: true });
        });
      } else {
        cleanupPart();
        if (headersSent) {
          if (!res.destroyed) res.end();
          resolve({ aborted: false, incomplete: true });
        } else {
          reject(new Error(`Live audio stream exited with code ${code ?? -1}.`));
        }
      }
    });
  });
}

async function probeStreamCandidate(url, ua = VISIONOS_UA, totalBytes = null) {
  try {
    const res0 = await fetch(url, {
      headers: {
        Range: 'bytes=0-63',
        'User-Agent': ua,
      },
      signal: AbortSignal.timeout(5000),
    });
    res0.body?.cancel().catch(() => {});
    if (!res0.ok && res0.status !== 206) return false;

    // Verify both past YouTube's 1MB preview AND the tail byte so the full track is confirmed intact
    if (totalBytes && totalBytes > 1100000) {
      const tailStart = Math.max(0, totalBytes - 512);
      const tailEnd = totalBytes - 1;
      const resTail = await fetch(url, {
        headers: {
          Range: `bytes=${tailStart}-${tailEnd}`,
          'User-Agent': ua,
        },
        signal: AbortSignal.timeout(5000),
      });
      resTail.body?.cancel().catch(() => {});
      if (!resTail.ok && resTail.status !== 206) return false;
    } else if (!totalBytes) {
      const resMid = await fetch(url, {
        headers: {
          Range: 'bytes=1048576-1048639',
          'User-Agent': ua,
        },
        signal: AbortSignal.timeout(5000),
      });
      resMid.body?.cancel().catch(() => {});
      if (!resMid.ok && resMid.status !== 206) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function pickBestAudioFormat(formats) {
  const audioOnly = (Array.isArray(formats) ? formats : []).filter(
    (f) => f && f.url && String(f.mimeType || '').startsWith('audio/')
  );
  if (audioOnly.length === 0) return null;
  // Prefer WebM Opus (itag 251 -> 250) first because stock Electron & unbranded Chromium always decode Opus natively without proprietary AAC flags, then AAC 140/139.
  const byItag = (id) => audioOnly.find((f) => Number(f.itag) === id);
  return (
    byItag(251) ||
    audioOnly.find((f) => String(f.mimeType || '').includes('audio/webm')) ||
    byItag(250) ||
    byItag(140) ||
    audioOnly.find((f) => String(f.mimeType || '').includes('audio/mp4') && Number(f.itag) !== 139) ||
    byItag(139) ||
    audioOnly[0]
  );
}

async function resolveDirectInnerTubePlayer(videoId) {
  const visitor = await getAnonymousVisitorData();
  const attempts = [
    {
      name: 'VISIONOS',
      ua: VISIONOS_UA,
      headers: {
        'X-YouTube-Client-Name': '101',
        'X-YouTube-Client-Version': '0.1',
        ...(visitor ? { 'X-Goog-Visitor-Id': visitor } : {}),
        Origin: 'https://www.youtube.com',
      },
      client: {
        clientName: 'VISIONOS',
        clientVersion: '0.1',
        osName: 'visionOS',
        osVersion: '1.3.21O771',
        deviceMake: 'Apple',
        deviceModel: 'RealityDevice14,1',
        ...(visitor ? { visitorData: visitor } : {}),
        hl: 'en',
        gl: 'US',
      },
    },
    {
      name: 'ANDROID_VR',
      ua: 'com.google.android.apps.youtube.vr.oculus/1.59.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
      headers: {
        'X-YouTube-Client-Name': '28',
        'X-YouTube-Client-Version': '1.59.19',
        ...(visitor ? { 'X-Goog-Visitor-Id': visitor } : {}),
        Origin: 'https://www.youtube.com',
      },
      client: {
        clientName: 'ANDROID_VR',
        clientVersion: '1.59.19',
        androidSdkVersion: 32,
        osName: 'Android',
        osVersion: '12L',
        ...(visitor ? { visitorData: visitor } : {}),
        hl: 'en',
        gl: 'US',
      },
    },
  ];

  for (const cfg of attempts) {
    try {
      const res = await fetch('https://music.youtube.com/youtubei/v1/player?prettyPrint=false', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': cfg.ua,
          ...cfg.headers,
        },
        body: JSON.stringify({
          videoId,
          context: { client: cfg.client },
          contentCheckOk: true,
          racyCheckOk: true,
        }),
        signal: AbortSignal.timeout(7000),
      });
      if (!res.ok) continue;
      const data = await res.json();
      if (data?.playabilityStatus?.status !== 'OK') continue;
      const picked = pickBestAudioFormat([
        ...(data?.streamingData?.adaptiveFormats || []),
        ...(data?.streamingData?.formats || []),
      ]);
      if (!picked?.url) continue;
      const lenNum = Number(picked.contentLength);
      const totalBytes = Number.isFinite(lenNum) && lenNum > 0 ? lenNum : null;
      const reachable = await probeStreamCandidate(picked.url, cfg.ua, totalBytes);
      if (!reachable) continue;
      return {
        client: cfg.name,
        ua: cfg.ua,
        url: picked.url,
        mimeType: String(picked.mimeType || 'audio/mp4').split(';')[0],
        totalBytes,
        expiresAt: Date.now() + 20 * 60 * 1000,
      };
    } catch {
      // Try next client cleanly
    }
  }
  return null;
}

async function resolveAudioUrl(videoId, options = {}) {
  const skipClients = new Set(options.skipClients || []);
  const cached = streamCache.get(videoId);
  if (!options.force && cached && cached.expiresAt > Date.now() && !skipClients.has(cached.client)) {
    return cached;
  }

  // Tier 1 (Metrolist + Auralis fast path): direct VISIONOS / ANDROID_VR with anonymous visitorData
  if (!skipClients.has('VISIONOS')) {
    const direct = await resolveDirectInnerTubePlayer(videoId);
    if (direct) {
      streamCache.set(videoId, direct);
      return direct;
    }
  }

  // Tier 2: youtubei.js deciphered clients
  const yt = await getInnerTube();
  const clientsToTry = ['IOS', 'ANDROID', 'YTMUSIC_ANDROID', 'WEB'].filter(
    (c) => !skipClients.has(c)
  );

  for (const client of clientsToTry) {
    try {
      const info = await yt.getBasicInfo(videoId, { client });
      const fmt = info.chooseFormat({ type: 'audio', quality: 'best' });
      const url = await fmt.decipher(yt.session.player);
      if (url && url.startsWith('http')) {
        const lenNum = Number(fmt.content_length);
        const totalBytes = Number.isFinite(lenNum) && lenNum > 0 ? lenNum : null;
        const reachable = await probeStreamCandidate(url, IOS_UA, totalBytes);
        if (!reachable) continue;
        const mimeType = fmt.mime_type?.split(';')[0] || 'audio/mp4';
        const entry = {
          client,
          ua: IOS_UA,
          url,
          mimeType,
          totalBytes,
          expiresAt: Date.now() + 15 * 60 * 1000,
        };
        streamCache.set(videoId, entry);
        return entry;
      }
    } catch {
      // Try next client
    }
  }

  throw new Error('Progressive client blocked; switching to yt-dlp live pipe.');
}

async function searchWithYtDlp(query, limit = 12) {
  const { stdout } = await execFileAsync(
    YTDLP_BIN,
    ['--dump-json', '--flat-playlist', '--no-warnings', `ytsearch${limit}:${query}`],
    { timeout: 25000, maxBuffer: 4 * 1024 * 1024 }
  );

  const items = [];
  for (const line of stdout.split(/\r?\n/)) {
    const clean = line.trim();
    if (!clean) continue;
    try {
      const row = JSON.parse(clean);
      if (!row.id || !row.title) continue;
      items.push({
        videoId: row.id,
        title: String(row.title),
        artist: String(row.channel || row.uploader || 'Artis Katalog'),
        album: 'Single Digital',
        durationSec: Number.isFinite(row.duration) ? Math.round(row.duration) : 210,
        coverUrl: `/api/yt/thumb?id=${encodeURIComponent(row.id)}`,
        _source: 'ytdlp',
      });
    } catch {
      // Skip malformed line
    }
  }
  return items;
}

function mapYtmSongToItem(song, fallbackAlbum = 'Rilis Studio') {
  const videoId = String(song?.videoId || '').trim();
  if (!videoId) return null;
  const thumbs = Array.isArray(song?.thumbnails) ? song.thumbnails : [];
  const rawThumb = thumbs[thumbs.length - 1]?.url || '';
  const artistObj = Array.isArray(song?.artists) && song.artists.length > 0 ? song.artists[0] : song?.artist;
  const artistName =
    Array.isArray(song?.artists) && song.artists.length > 0
      ? song.artists.map((a) => a?.name).filter(Boolean).join(', ')
      : song?.artist?.name || 'Artis Katalog';
  return {
    videoId,
    title: sanitizeTrackTitle(song?.name || song?.title || 'Tanpa Judul'),
    artist: sanitizeArtistName(artistName),
    artistId: artistObj?.artistId ? String(artistObj.artistId) : undefined,
    album: song?.album?.name ? String(song.album.name) : fallbackAlbum,
    albumId: song?.album?.albumId ? String(song.album.albumId) : undefined,
    durationSec: Number.isFinite(song?.duration) && song.duration > 0 ? Math.round(song.duration) : 210,
    coverUrl: `/api/yt/thumb?id=${encodeURIComponent(videoId)}${
      rawThumb ? `&src=${encodeURIComponent(rawThumb)}` : ''
    }`,
    isOfficial: true,
    _source: 'ytmusic',
  };
}

async function searchOfficialCatalog(query) {
  let ytMusicItems = [];
  try {
    const yt = await getYtMusic();
    const songs = await yt.searchSongs(query);
    if (Array.isArray(songs) && songs.length > 0) {
      ytMusicItems = songs.slice(0, 18).map((song) => mapYtmSongToItem(song)).filter(Boolean);
    }
  } catch {
    // Fallback below
  }

  if (ytMusicItems.length > 0) {
    return rankOfficialCatalogItems(ytMusicItems, query, 'ytmusic').slice(0, 14);
  }

  const ytdlpItems = await searchWithYtDlp(`${query} official audio`, 14);
  return rankOfficialCatalogItems(ytdlpItems, query, 'ytdlp').slice(0, 14);
}

async function fetchTrackRadio(videoId, fallbackQuery = '') {
  if (VIDEO_ID_RE.test(videoId)) {
    try {
      const yt = await getYtMusic();
      const upNexts = await yt.getUpNexts(videoId);
      if (Array.isArray(upNexts) && upNexts.length > 0) {
        const items = upNexts
          .map((row) => mapYtmSongToItem(row, 'Radio'))
          .filter((item) => item && item.videoId !== videoId)
          .slice(0, 28);
        if (items.length > 0) return items;
      }
    } catch {
      // Fall through to catalog query fallback
    }
  }
  if (fallbackQuery) {
    const items = await searchOfficialCatalog(fallbackQuery);
    return items.filter((item) => item.videoId !== videoId);
  }
  return [];
}

function toProxiedThumb(rawUrl, videoId = '') {
  const clean = String(rawUrl || '').trim();
  if (!clean) {
    return VIDEO_ID_RE.test(videoId) ? `/api/yt/thumb?id=${encodeURIComponent(videoId)}` : '';
  }
  return `/api/yt/thumb?id=${encodeURIComponent(videoId)}&src=${encodeURIComponent(clean)}`;
}

async function fetchArtistDetail(artistId, artistName) {
  const yt = await getYtMusic();
  let resolvedId = String(artistId || '').trim();
  let resolvedName = String(artistName || '').trim();
  let avatarUrl = '';

  if (!resolvedId && resolvedName) {
    const hits = await yt.searchArtists(resolvedName);
    const first = Array.isArray(hits) ? hits[0] : null;
    if (first?.artistId) {
      resolvedId = String(first.artistId);
      resolvedName = String(first.name || resolvedName);
      const t = Array.isArray(first.thumbnails) ? first.thumbnails : [];
      avatarUrl = t[t.length - 1]?.url || '';
    }
  }

  if (!resolvedId) {
    const fallbackSongs = resolvedName ? await searchOfficialCatalog(resolvedName) : [];
    return {
      artistId: '',
      name: resolvedName || 'Artis',
      avatarUrl: fallbackSongs[0]?.coverUrl || '',
      topSongs: fallbackSongs,
      albums: [],
      similarArtists: [],
    };
  }

  const artistData = await yt.getArtist(resolvedId);
  const thumbs = Array.isArray(artistData?.thumbnails) ? artistData.thumbnails : [];
  const rawAvatar = thumbs[thumbs.length - 1]?.url || avatarUrl;

  let topSongs = Array.isArray(artistData?.topSongs)
    ? artistData.topSongs.map((s) => mapYtmSongToItem(s, resolvedName)).filter(Boolean)
    : [];

  try {
    const more = await yt.getArtistSongs(resolvedId);
    if (Array.isArray(more) && more.length > 0) {
      const mapped = more.map((s) => mapYtmSongToItem(s, resolvedName)).filter(Boolean);
      const durationLookup = new Map(mapped.map((m) => [m.videoId, m.durationSec]));
      topSongs = topSongs.map((s) => ({
        ...s,
        durationSec: durationLookup.get(s.videoId) || s.durationSec,
      }));
      const seen = new Set(topSongs.map((s) => s.videoId));
      for (const item of mapped) {
        if (!seen.has(item.videoId)) {
          seen.add(item.videoId);
          topSongs.push(item);
        }
      }
    }
  } catch {}

  const rawAlbums = [
    ...(Array.isArray(artistData?.topAlbums) ? artistData.topAlbums : []),
    ...(Array.isArray(artistData?.topSingles) ? artistData.topSingles : []),
  ];
  const albums = rawAlbums
    .filter((a) => a?.albumId && a?.name)
    .slice(0, 12)
    .map((a) => {
      const at = Array.isArray(a.thumbnails) ? a.thumbnails : [];
      const rawAlbUrl = at[at.length - 1]?.url || '';
      return {
        albumId: String(a.albumId),
        name: String(a.name),
        year: a.year ? String(a.year) : '',
        coverUrl: toProxiedThumb(rawAlbUrl),
        type: String(a.type || 'ALBUM'),
      };
    });

  const similarArtists = (Array.isArray(artistData?.similarArtists) ? artistData.similarArtists : [])
    .filter((a) => a?.artistId && a?.name)
    .slice(0, 8)
    .map((a) => {
      const st = Array.isArray(a.thumbnails) ? a.thumbnails : [];
      const rawSimUrl = st[st.length - 1]?.url || '';
      return {
        artistId: String(a.artistId),
        name: String(a.name),
        avatarUrl: toProxiedThumb(rawSimUrl),
      };
    });

  return {
    artistId: resolvedId,
    name: String(artistData?.name || resolvedName || 'Artis'),
    avatarUrl: toProxiedThumb(rawAvatar),
    topSongs: topSongs.slice(0, 20),
    albums,
    similarArtists,
  };
}

async function fetchAlbumDetail(albumId, albumName, artistName) {
  const yt = await getYtMusic();
  let resolvedId = String(albumId || '').trim();
  if (!resolvedId && (albumName || artistName)) {
    const query = [albumName, artistName].filter(Boolean).join(' ');
    const hits = await yt.searchAlbums(query);
    if (Array.isArray(hits) && hits[0]?.albumId) {
      resolvedId = String(hits[0].albumId);
    }
  }
  if (!resolvedId) {
    throw new Error('Album tidak ditemukan di katalog.');
  }

  const album = await yt.getAlbum(resolvedId);
  const albumTitle = String(album?.name || albumName || 'Album');
  const albumArtist = String(album?.artist?.name || artistName || 'Artis');
  const thumbs = Array.isArray(album?.thumbnails) ? album.thumbnails : [];
  const rawCover = thumbs[thumbs.length - 1]?.url || '';

  const songs = (Array.isArray(album?.songs) ? album.songs : [])
    .map((s) =>
      mapYtmSongToItem(
        {
          ...s,
          artist: s.artist || album?.artist,
          album: { albumId: resolvedId, name: albumTitle },
          thumbnails: Array.isArray(s.thumbnails) && s.thumbnails.length > 0 ? s.thumbnails : thumbs,
        },
        albumTitle
      )
    )
    .filter(Boolean);

  return {
    albumId: resolvedId,
    playlistId: album?.playlistId ? String(album.playlistId) : undefined,
    name: albumTitle,
    artist: sanitizeArtistName(albumArtist),
    artistId: album?.artist?.artistId ? String(album.artist.artistId) : undefined,
    year: album?.year ? String(album.year) : '',
    coverUrl: toProxiedThumb(rawCover, songs[0]?.videoId || ''),
    songs,
  };
}

async function findEmbeddableFallbacks(query, excludeIds = [], expectedDurationSec = 0) {
  const excluded = new Set(excludeIds);
  const candidates = await searchOfficialCatalog(query).catch(() => []);
  const ytDlpCandidates =
    candidates.length < 3 ? await searchWithYtDlp(`${query} official audio`, 10).catch(() => []) : [];
  const merged = [...candidates, ...ytDlpCandidates].filter(
    (c) => c.videoId && !excluded.has(c.videoId)
  );
  return filterDurationGuardedCandidates(merged, query, expectedDurationSec, 8).slice(0, 8);
}

async function importYoutubePlaylist(playlistUrl) {
  // 1. Try native InnerTube playlist fetch first (fast, zero external process)
  try {
    const listMatch = /[?&]list=([a-zA-Z0-9_-]+)/.exec(playlistUrl);
    const listId = listMatch?.[1];
    if (listId) {
      const yt = await getInnerTube();
      const pl = await yt.getPlaylist(listId);
      const playlistTitle = String(pl?.info?.title || 'Playlist Impor');
      const items = Array.isArray(pl?.items) ? pl.items : [];
      const nativeItems = items
        .slice(0, 60)
        .map((row) => {
          const videoId = String(row?.content_id || row?.id || '').trim();
          const rawTitle = String(
            row?.metadata?.title?.text || row?.title?.text || row?.title || ''
          ).trim();
          const rawAuthor = String(
            row?.metadata?.metadata?.metadata_rows?.[0]?.metadata_parts?.[0]?.text?.text ||
              row?.author?.name ||
              'Artis Katalog'
          ).trim();
          const durationSec = Number(row?.duration?.seconds || 0);
          if (!videoId || !rawTitle) return null;
          return {
            videoId,
            title: sanitizeTrackTitle(rawTitle),
            artist: sanitizeArtistName(rawAuthor),
            album: playlistTitle,
            durationSec: Number.isFinite(durationSec) && durationSec > 0 ? Math.round(durationSec) : 210,
            coverUrl: `/api/yt/thumb?id=${encodeURIComponent(videoId)}`,
            isOfficial: true,
          };
        })
        .filter(Boolean);

      if (nativeItems.length > 0) {
        return {
          playlistTitle,
          sourceKind: 'youtube-playlist',
          requestedCount: items.length,
          items: nativeItems,
        };
      }
    }
  } catch {
    // Fallback cleanly to bundled yt-dlp below
  }

  // 2. Bundled yt-dlp fallback
  const { stdout } = await execFileAsync(
    YTDLP_BIN,
    ['--flat-playlist', '--dump-single-json', '--no-warnings', playlistUrl],
    { timeout: 35000, maxBuffer: 8 * 1024 * 1024 }
  );
  const parsed = JSON.parse(stdout);
  const entries = Array.isArray(parsed?.entries) ? parsed.entries : [];
  const rawItems = entries
    .filter((row) => row && row.id && row.title)
    .slice(0, 60)
    .map((row) => ({
      videoId: row.id,
      title: sanitizeTrackTitle(row.title),
      artist: sanitizeArtistName(row.channel || row.uploader || row.artist || 'Artis Katalog'),
      album: parsed?.title ? String(parsed.title) : 'Playlist Impor',
      durationSec: Number.isFinite(row.duration) ? Math.round(row.duration) : 210,
      coverUrl: `/api/yt/thumb?id=${encodeURIComponent(row.id)}`,
      isOfficial: true,
    }));

  return {
    playlistTitle: String(parsed?.title || 'Playlist Impor'),
    sourceKind: 'youtube-playlist',
    requestedCount: entries.length,
    items: rawItems,
  };
}

async function matchQueriesInBatches(queries, concurrency = 4) {
  const results = [];
  for (let i = 0; i < queries.length; i += concurrency) {
    const slice = queries.slice(i, i + concurrency);
    const batch = await Promise.all(
      slice.map(async (q) => {
        try {
          const hits = await searchOfficialCatalog(q);
          return hits[0] ?? null;
        } catch {
          return null;
        }
      })
    );
    for (const hit of batch) {
      if (hit) results.push(hit);
    }
  }
  return results;
}

const PLAYLIST_BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

async function resolvePlaylistShortlink(url) {
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      headers: { 'User-Agent': PLAYLIST_BROWSER_UA },
      signal: AbortSignal.timeout(8000),
    });
    res.body?.cancel().catch(() => {});
    return res.url || url;
  } catch {
    return url;
  }
}

async function importSpotifyUrl(entityType, id) {
  const embedUrl = `https://open.spotify.com/embed/${entityType}/${id}`;
  const res = await fetch(embedUrl, {
    headers: { 'User-Agent': PLAYLIST_BROWSER_UA },
  });
  if (!res.ok) {
    throw new Error(`Halaman Spotify mengembalikan status ${res.status}.`);
  }
  const html = await res.text();
  const match = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  if (!match) {
    throw new Error('Playlist Spotify tidak bersifat publik atau metadata tidak ditemukan.');
  }

  const nextData = JSON.parse(match[1]);
  const entity = nextData?.props?.pageProps?.state?.data?.entity;
  if (!entity) {
    throw new Error('Data trek Spotify kosong.');
  }

  const playlistTitle = String(entity.name || entity.title || 'Spotify Mixtape');
  let rawTracks = Array.isArray(entity.trackList) ? entity.trackList : [];
  if (rawTracks.length === 0 && entity.title) {
    rawTracks = [entity];
  }

  const limited = rawTracks.slice(0, 40);
  const queries = limited
    .map((t) => `${String(t.subtitle || '').replace(/\u00a0/g, ' ')} ${String(t.title || '')}`.trim())
    .filter(Boolean);

  const items = await matchQueriesInBatches(queries, 4);
  return {
    playlistTitle,
    sourceKind: `spotify-${entityType}`,
    requestedCount: rawTracks.length,
    items,
  };
}

async function importAppleMusicUrl(pageUrl, entityType = 'playlist') {
  const res = await fetch(pageUrl, {
    headers: { 'User-Agent': PLAYLIST_BROWSER_UA, 'Accept-Language': 'en-US,en;q=0.9' },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) {
    throw new Error(`Halaman Apple Music mengembalikan status ${res.status}.`);
  }
  const html = await res.text();
  const ogMatch = /<meta property="og:title" content="([^"]+)"/i.exec(html);
  let playlistTitle = ogMatch ? decodeHtmlEntities(ogMatch[1]).replace(/\s+on Apple Music$/i, '') : 'Apple Music Mixtape';

  const queries = [];
  const seen = new Set();

  const serializedMatch = /<script[^>]*id="serialized-server-data"[^>]*>([\s\S]*?)<\/script>/i.exec(html);
  if (serializedMatch) {
    try {
      const json = JSON.parse(serializedMatch[1]);
      const visit = (node) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) {
          for (const entry of node) visit(entry);
          return;
        }
        if (
          typeof node.title === 'string' &&
          (typeof node.artistName === 'string' || Array.isArray(node.subtitleLinks)) &&
          (node.trackNumber !== undefined ||
            node.duration !== undefined ||
            node.contentDescriptor?.kind === 'song' ||
            String(node.id || '').includes('songs'))
        ) {
          const title = node.title.trim();
          const artist =
            typeof node.artistName === 'string'
              ? node.artistName.trim()
              : String(node.subtitleLinks?.[0]?.title || '').trim();
          const q = artist ? `${artist} - ${title}` : title;
          const key = q.toLowerCase();
          if (title && !seen.has(key)) {
            seen.add(key);
            queries.push(q);
          }
        }
        for (const k of Object.keys(node)) {
          visit(node[k]);
        }
      };
      visit(json);
    } catch {
      // Fallback below
    }
  }

  if (queries.length === 0) {
    const ldRe = /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
    let m;
    while ((m = ldRe.exec(html)) !== null) {
      try {
        const ld = JSON.parse(m[1]);
        if (ld?.name && playlistTitle === 'Apple Music Mixtape') {
          playlistTitle = String(ld.name);
        }
        const tracks = Array.isArray(ld?.track) ? ld.track : Array.isArray(ld?.tracks) ? ld.tracks : [];
        for (const tr of tracks) {
          const title = String(tr?.name || '').trim();
          const artist = String(tr?.byArtist?.name || ld?.byArtist?.name || '').trim();
          const q = artist ? `${artist} - ${title}` : title;
          if (title && !seen.has(q.toLowerCase())) {
            seen.add(q.toLowerCase());
            queries.push(q);
          }
        }
      } catch {}
    }
  }

  if (queries.length === 0) {
    throw new Error('Tidak ada daftar lagu yang terbaca dari tautan Apple Music ini.');
  }

  const items = await matchQueriesInBatches(queries.slice(0, 40), 4);
  return {
    playlistTitle,
    sourceKind: `apple-${entityType}`,
    requestedCount: queries.length,
    items,
  };
}

async function importDeezerUrl(entityType, id) {
  const endpoint =
    entityType === 'album'
      ? `https://api.deezer.com/album/${id}`
      : entityType === 'track'
        ? `https://api.deezer.com/track/${id}`
        : `https://api.deezer.com/playlist/${id}`;
  const res = await fetch(endpoint, {
    headers: { 'User-Agent': PLAYLIST_BROWSER_UA },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    throw new Error(`API publik Deezer mengembalikan status ${res.status}.`);
  }
  const data = await res.json();
  if (data?.error) {
    throw new Error(data.error.message || 'Playlist Deezer bersifat privat atau tidak ditemukan.');
  }
  const playlistTitle = String(data.title || 'Deezer Playlist');
  const rawTracks =
    entityType === 'track'
      ? [data]
      : Array.isArray(data?.tracks?.data)
        ? data.tracks.data
        : [];
  const defaultArtist = String(data?.artist?.name || '');
  const queries = rawTracks
    .slice(0, 40)
    .map((t) => {
      const artist = String(t?.artist?.name || defaultArtist).trim();
      const title = String(t?.title || '').trim();
      return artist ? `${artist} - ${title}` : title;
    })
    .filter(Boolean);

  if (queries.length === 0) {
    throw new Error('Daftar lagu Deezer kosong atau tidak tersedia untuk publik.');
  }
  const items = await matchQueriesInBatches(queries, 4);
  return {
    playlistTitle,
    sourceKind: `deezer-${entityType}`,
    requestedCount: rawTracks.length,
    items,
  };
}

async function importTidalUrl(entityType, id) {
  const pathSeg = entityType === 'album' ? 'albums' : entityType === 'track' ? 'tracks' : 'playlists';
  const embedUrl = `https://embed.tidal.com/${pathSeg}/${id}`;
  const browseUrl = `https://tidal.com/browse/${entityType}/${id}`;
  const [res, pageRes] = await Promise.all([
    fetch(embedUrl, {
      headers: { 'User-Agent': PLAYLIST_BROWSER_UA },
      signal: AbortSignal.timeout(12000),
    }),
    fetch(browseUrl, {
      headers: { 'User-Agent': PLAYLIST_BROWSER_UA },
      signal: AbortSignal.timeout(6000),
    }).catch(() => null),
  ]);
  if (!res.ok) {
    throw new Error(`Halaman Tidal mengembalikan status ${res.status}.`);
  }
  const html = await res.text();
  let playlistTitle = 'Tidal Playlist';
  if (pageRes && pageRes.ok) {
    const pageHtml = await pageRes.text().catch(() => '');
    const ogTitle =
      /<meta[^>]*property="og:title"[^>]*content="([^"]+)"/i.exec(pageHtml) ||
      /<meta[^>]*content="([^"]+)"[^>]*property="og:title"/i.exec(pageHtml);
    if (ogTitle?.[1]) {
      playlistTitle = decodeHtmlEntities(ogTitle[1]).replace(/\s+on TIDAL$/i, '');
    }
  }
  if (playlistTitle === 'Tidal Playlist') {
    const titleMatch = /<title>([^<]+)<\/title>/i.exec(html);
    const cleaned = titleMatch ? decodeHtmlEntities(titleMatch[1]).replace(/\s*[|·-]\s*TIDAL.*$/i, '') : '';
    if (cleaned && !/^tidal\s*embed/i.test(cleaned)) {
      playlistTitle = cleaned;
    }
  }

  const queries = [];
  const seen = new Set();
  const metaMatch = /window\.tidalMediaSessionMetadata\s*=\s*(\{[\s\S]*?\});/.exec(html);
  if (metaMatch) {
    try {
      const mapObj = JSON.parse(metaMatch[1]);
      for (const entry of Object.values(mapObj)) {
        const title = String(entry?.title || '').trim();
        const artist = String(entry?.artist || '').trim();
        const album = String(entry?.album || '').trim();
        if (entityType === 'album' && album && playlistTitle === 'Tidal Playlist') {
          playlistTitle = album;
        }
        const q = artist ? `${artist} - ${title}` : title;
        if (title && !seen.has(q.toLowerCase())) {
          seen.add(q.toLowerCase());
          queries.push(q);
        }
      }
    } catch {}
  }

  if (queries.length === 0) {
    throw new Error('Metadata lagu Tidal tidak dapat dibaca (pastikan tautan publik).');
  }

  const items = await matchQueriesInBatches(queries.slice(0, 40), 4);
  return {
    playlistTitle,
    sourceKind: `tidal-${entityType}`,
    requestedCount: queries.length,
    items,
  };
}

async function importAmazonMusicUrl(pageUrl, entityType = 'playlist') {
  try {
    const res = await fetch(pageUrl, {
      headers: { 'User-Agent': PLAYLIST_BROWSER_UA, 'Accept-Language': 'en-US,en;q=0.9' },
      signal: AbortSignal.timeout(7000),
    });
    if (res.ok) {
      const html = await res.text();
      const ogTitle = /<meta property="og:title" content="([^"]+)"/i.exec(html);
      const playlistTitle = ogTitle
        ? decodeHtmlEntities(ogTitle[1]).replace(/\s+on Amazon Music.*$/i, '')
        : 'Amazon Music Mixtape';
      const ldMatch = /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/i.exec(html);
      if (ldMatch) {
        const ld = JSON.parse(ldMatch[1]);
        const tracks = Array.isArray(ld?.track) ? ld.track : [];
        const queries = tracks
          .map((t) => `${String(t?.byArtist?.name || '')} - ${String(t?.name || '')}`.trim())
          .filter((q) => q.length > 3);
        if (queries.length > 0) {
          const items = await matchQueriesInBatches(queries.slice(0, 40), 4);
          return {
            playlistTitle,
            sourceKind: `amazon-${entityType}`,
            requestedCount: queries.length,
            items,
          };
        }
      }
    }
  } catch {
    // Amazon Music often blocks headless/unauthenticated scraping cleanly
  }
  throw new Error(
    'Amazon Music memblokir pengambilan daftar tanpa login browser. Ekspor playlist sebagai file CSV/M3U lalu impor lewat menu "File atau Teks".'
  );
}

async function downloadCoverTemp(videoId, coverTempPath) {
  const thumbUrls = [
    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
  ];
  for (const url of thumbUrls) {
    try {
      const r = await fetch(url);
      if (r.ok) {
        const buf = Buffer.from(await r.arrayBuffer());
        await fsp.writeFile(coverTempPath, buf);
        return true;
      }
    } catch {
      // Try next thumb URL
    }
  }
  return false;
}

async function downloadViaInnerTubeChunks(videoId, rawTempPath) {
  streamCache.delete(videoId);
  const resolved = await resolveAudioUrl(videoId);
  if (!resolved.totalBytes || resolved.totalBytes <= 0) {
    throw new Error('Panjang stream InnerTube tidak diketahui.');
  }

  const fileHandle = await fsp.open(rawTempPath, 'w');
  try {
    let offset = 0;
    while (offset < resolved.totalBytes) {
      const end = Math.min(offset + CHUNK_SIZE - 1, resolved.totalBytes - 1);
      const res = await fetch(resolved.url, {
        headers: {
          Range: `bytes=${offset}-${end}`,
          'User-Agent': IOS_UA,
        },
      });
      if (!res.ok && res.status !== 206) {
        throw new Error(`Chunk stream merespons HTTP ${res.status}.`);
      }
      const chunk = Buffer.from(await res.arrayBuffer());
      if (chunk.length === 0) break;
      await fileHandle.write(chunk, 0, chunk.length, offset);
      offset += chunk.length;
    }
  } finally {
    await fileHandle.close();
  }
}

async function downloadTrackToDisk({ videoId, title, artist, album = 'ALUN Collection', format = 'mp3', lrcText = '' }) {
  if (!VIDEO_ID_RE.test(videoId)) {
    throw new Error('ID trek tidak valid untuk diunduh.');
  }

  await fsp.mkdir(DOWNLOAD_DIR, { recursive: true });
  const ext = format === 'm4a' ? 'm4a' : 'mp3';
  const safeBase = `${sanitizeFileSegment(artist, 'Artis')} - ${sanitizeFileSegment(title, videoId)}`;
  const targetPath = path.join(DOWNLOAD_DIR, `${safeBase}.${ext}`);
  const stamp = `${videoId}-${Date.now()}`;
  const rawTempPath = path.join(os.tmpdir(), `alun-raw-${stamp}.m4a`);
  const coverTempPath = path.join(os.tmpdir(), `alun-cover-${stamp}.jpg`);

  const cachedStreamPath = path.join(STREAM_CACHE_DIR, `${videoId}.m4a`);
  let usedInnerTube = false;
  if (fs.existsSync(cachedStreamPath)) {
    try {
      await fsp.copyFile(cachedStreamPath, rawTempPath);
      usedInnerTube = true;
    } catch {
      await fsp.rm(rawTempPath, { force: true }).catch(() => {});
    }
  }
  if (!usedInnerTube) {
    try {
      await downloadViaInnerTubeChunks(videoId, rawTempPath);
      usedInnerTube = true;
    } catch {
      await fsp.rm(rawTempPath, { force: true }).catch(() => {});
    }
  }

  if (usedInnerTube) {
    const hasCover = await downloadCoverTemp(videoId, coverTempPath);
    const ffArgs = ['-y', '-i', rawTempPath];
    if (hasCover) {
      ffArgs.push('-i', coverTempPath);
    }
    ffArgs.push('-map', '0:a:0');
    if (hasCover) {
      ffArgs.push('-map', '1:v:0', '-disposition:v:0', 'attached_pic');
    }
    if (ext === 'mp3') {
      ffArgs.push('-c:a', 'libmp3lame', '-b:a', '320k', '-id3v2_version', '3');
    } else {
      ffArgs.push('-c:a', 'aac', '-b:a', '256k');
    }
    ffArgs.push(
      '-metadata',
      `title=${title}`,
      '-metadata',
      `artist=${artist}`,
      '-metadata',
      `album=${album}`,
      targetPath
    );

    try {
      await execFileAsync(FFMPEG_BIN, ffArgs, { timeout: 90000, maxBuffer: 4 * 1024 * 1024 });
    } finally {
      await fsp.rm(rawTempPath, { force: true }).catch(() => {});
      await fsp.rm(coverTempPath, { force: true }).catch(() => {});
    }
  } else {
    const outputTemplate = path.join(DOWNLOAD_DIR, `${safeBase}.%(ext)s`);
    const jsArgs = await getYtDlpJsArgs();
    const ffLocArgs = FFMPEG_INFO.bundled ? ['--ffmpeg-location', path.dirname(FFMPEG_BIN)] : [];
    const args = [
      ...jsArgs,
      ...ffLocArgs,
      '-f',
      'ba[protocol=m3u8_native]/ba[protocol*=m3u8]/best[protocol*=m3u8]/bestaudio',
      '--extract-audio',
      '--audio-format',
      ext,
      '--audio-quality',
      '0',
      '--embed-thumbnail',
      '--add-metadata',
      '--no-warnings',
      '--no-playlist',
      '--force-overwrites',
      '-o',
      outputTemplate,
      `https://www.youtube.com/watch?v=${videoId}`,
    ];
    await execFileAsync(YTDLP_BIN, args, { timeout: 120000, maxBuffer: 4 * 1024 * 1024 });
  }

  const stat = await fsp.stat(targetPath);
  const fileName = path.basename(targetPath);

  if (lrcText && lrcText.trim()) {
    const lrcPath = path.join(DOWNLOAD_DIR, `${safeBase}.lrc`);
    await fsp.writeFile(lrcPath, lrcText.trim(), 'utf8');
  }

  return {
    ok: true,
    fileName,
    filePath: targetPath,
    folder: DOWNLOAD_DIR,
    sizeBytes: stat.size,
    mimeType: AUDIO_EXT_MIME[`.${ext}`] || 'audio/mpeg',
    streamUrl: `/api/local-library/file?name=${encodeURIComponent(fileName)}`,
  };
}

async function listLocalLibraryFiles() {
  await fsp.mkdir(DOWNLOAD_DIR, { recursive: true });
  const entries = await fsp.readdir(DOWNLOAD_DIR, { withFileTypes: true });
  const items = [];

  for (const ent of entries) {
    if (!ent.isFile()) continue;
    const ext = path.extname(ent.name).toLowerCase();
    if (!AUDIO_EXT_MIME[ext]) continue;
    const fullPath = path.join(DOWNLOAD_DIR, ent.name);
    const stat = await fsp.stat(fullPath);
    const baseName = ent.name.slice(0, -ext.length);
    const dashIdx = baseName.indexOf(' - ');
    const artist = dashIdx > 0 ? baseName.slice(0, dashIdx).trim() : 'Koleksi PC';
    const title = dashIdx > 0 ? baseName.slice(dashIdx + 3).trim() : baseName;

    let lrcText = '';
    const lrcPath = path.join(DOWNLOAD_DIR, `${baseName}.lrc`);
    if (fs.existsSync(lrcPath)) {
      try {
        lrcText = await fsp.readFile(lrcPath, 'utf8');
      } catch {
        // Ignore unreadable LRC
      }
    }

    items.push({
      fileName: ent.name,
      filePath: fullPath,
      title,
      artist,
      sizeBytes: stat.size,
      mimeType: AUDIO_EXT_MIME[ext],
      streamUrl: `/api/local-library/file?name=${encodeURIComponent(ent.name)}`,
      lrcText,
      modifiedMs: stat.mtimeMs,
    });
  }

  items.sort((a, b) => b.modifiedMs - a.modifiedMs);
  return { folder: DOWNLOAD_DIR, items };
}

function serveLocalFileWithRange(req, res, filePath, mimeType) {
  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch {
    res.writeHead(404);
    res.end();
    return;
  }

  const total = stat.size;
  const range = req.headers.range;
  const baseHeaders = {
    'Content-Type': mimeType,
    'Accept-Ranges': 'bytes',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-cache',
  };

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (!match) {
      res.writeHead(416, { 'Content-Range': `bytes */${total}` });
      res.end();
      return;
    }
    const start = match[1] ? Number.parseInt(match[1], 10) : 0;
    const end = match[2] ? Math.min(Number.parseInt(match[2], 10), total - 1) : total - 1;
    if (start >= total || end < start) {
      res.writeHead(416, { 'Content-Range': `bytes */${total}` });
      res.end();
      return;
    }
    res.writeHead(206, {
      ...baseHeaders,
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Content-Length': String(end - start + 1),
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, {
    ...baseHeaders,
    'Content-Length': String(total),
  });
  fs.createReadStream(filePath).pipe(res);
}

/** @type {Map<string, { clients: Set<import('node:stream').Duplex>, state: object }>} */
const rooms = new Map();

function encodeWsFrame(payloadText) {
  const data = Buffer.from(payloadText, 'utf8');
  const len = data.length;
  if (len < 126) {
    const frame = Buffer.alloc(2 + len);
    frame[0] = 0x81;
    frame[1] = len;
    data.copy(frame, 2);
    return frame;
  }
  if (len < 65536) {
    const frame = Buffer.alloc(4 + len);
    frame[0] = 0x81;
    frame[1] = 126;
    frame.writeUInt16BE(len, 2);
    data.copy(frame, 4);
    return frame;
  }
  const frame = Buffer.alloc(10 + len);
  frame[0] = 0x81;
  frame[1] = 127;
  frame.writeBigUInt64BE(BigInt(len), 2);
  data.copy(frame, 10);
  return frame;
}

function decodeWsFrames(buffer) {
  const messages = [];
  let offset = 0;

  while (offset + 2 <= buffer.length) {
    const byte1 = buffer[offset];
    const opcode = byte1 & 0x0f;
    const byte2 = buffer[offset + 1];
    const masked = (byte2 & 0x80) !== 0;
    let payloadLen = byte2 & 0x7f;
    let headerLen = 2;

    if (payloadLen === 126) {
      if (offset + 4 > buffer.length) break;
      payloadLen = buffer.readUInt16BE(offset + 2);
      headerLen = 4;
    } else if (payloadLen === 127) {
      if (offset + 10 > buffer.length) break;
      payloadLen = Number(buffer.readBigUInt64BE(offset + 2));
      headerLen = 10;
    }

    const maskLen = masked ? 4 : 0;
    if (offset + headerLen + maskLen + payloadLen > buffer.length) break;

    const payloadStart = offset + headerLen + maskLen;
    const payload = Buffer.from(buffer.subarray(payloadStart, payloadStart + payloadLen));

    if (masked) {
      const mask = buffer.subarray(offset + headerLen, offset + headerLen + 4);
      for (let i = 0; i < payload.length; i += 1) {
        payload[i] ^= mask[i % 4];
      }
    }

    if (opcode === 0x08) {
      messages.push({ type: 'close' });
    } else if (opcode === 0x09) {
      messages.push({ type: 'ping', data: payload });
    } else if (opcode === 0x01) {
      messages.push({ type: 'text', data: payload.toString('utf8') });
    }

    offset = payloadStart + payloadLen;
  }

  return { messages, rest: buffer.subarray(offset) };
}

function broadcastRoom(code) {
  const room = rooms.get(code);
  if (!room) return;
  const payload = JSON.stringify({
    type: 'room_state',
    state: {
      ...room.state,
      code,
      listeners: room.clients.size,
    },
  });
  const frame = encodeWsFrame(payload);
  for (const sock of room.clients) {
    if (!sock.destroyed) sock.write(frame);
  }
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Alun-Filename',
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req, limitBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > limitBytes) {
        reject(new Error('Body request terlalu besar.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Format JSON tidak valid.'));
      }
    });
    req.on('error', reject);
  });
}

function readRawBody(req, limitBytes = 128 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > limitBytes) {
        reject(new Error('File terlalu besar.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function streamResponse(upstream, fallbackMime, res) {
  const headers = {
    'Content-Type': upstream.headers.get('content-type') || fallbackMime,
    'Accept-Ranges': upstream.headers.get('accept-ranges') || 'bytes',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
  };
  const len = upstream.headers.get('content-length');
  if (len) headers['Content-Length'] = len;
  const range = upstream.headers.get('content-range');
  if (range) headers['Content-Range'] = range;

  res.writeHead(upstream.status, headers);
  if (!upstream.body) {
    res.end();
    return;
  }
  const nodeStream = Readable.fromWeb(upstream.body);
  nodeStream.on('error', () => {
    if (!res.destroyed) res.destroy();
  });
  res.on('close', () => {
    nodeStream.destroy();
  });
  nodeStream.pipe(res);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Alun-Filename',
    });
    res.end();
    return;
  }

  const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);

  if (reqUrl.pathname === '/health') {
    sendJson(res, 200, {
      ok: true,
      engine: 'node-ws+official-catalog+dl',
      rooms: rooms.size,
      downloadDir: DOWNLOAD_DIR,
    });
    return;
  }

  if (reqUrl.pathname === '/api/system/capabilities') {
    const [ffmpegAvailable, ytdlpAvailable] = await Promise.all([
      probeBinary(FFMPEG_BIN, ['-version']),
      probeBinary(YTDLP_BIN, ['--version']),
    ]);
    sendJson(res, 200, {
      version: APP_VERSION,
      ffmpegAvailable,
      ffmpegBundled: FFMPEG_INFO.bundled,
      ytdlpAvailable,
      ytdlpBundled: YTDLP_INFO.bundled,
      downloadDir: DOWNLOAD_DIR,
    });
    return;
  }

  if (reqUrl.pathname === '/api/app/update-check') {
    try {
      const ghRes = await fetch('https://api.github.com/repos/senryudamn/alun-walkman/releases/latest', {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': `ALUN-Walkman/${APP_VERSION}`,
        },
      });
      if (!ghRes.ok) {
        sendJson(res, 502, {
          error: `GitHub Releases merespons HTTP ${ghRes.status}.`,
        });
        return;
      }
      const rel = await ghRes.json();
      const latestVersion = String(rel.tag_name || rel.name || APP_VERSION).replace(/^v/i, '');
      const assets = Array.isArray(rel.assets) ? rel.assets : [];
      const installerAsset = assets.find((a) => /-win-x64\.exe$/i.test(String(a?.name || '')));
      const portableAsset = assets.find((a) => /-portable-x64\.exe$/i.test(String(a?.name || '')));
      sendJson(res, 200, {
        currentVersion: APP_VERSION,
        latestVersion,
        hasUpdate: isNewerSemver(latestVersion, APP_VERSION),
        releaseUrl: String(
          rel.html_url || 'https://github.com/senryudamn/alun-walkman/releases/latest'
        ),
        installerUrl: installerAsset?.browser_download_url
          ? String(installerAsset.browser_download_url)
          : undefined,
        portableUrl: portableAsset?.browser_download_url
          ? String(portableAsset.browser_download_url)
          : undefined,
        releaseNotes: String(rel.body || '').slice(0, 600),
        publishedAt: rel.published_at ? String(rel.published_at) : undefined,
        checkedAt: Date.now(),
      });
    } catch (err) {
      sendJson(res, 502, {
        error: err instanceof Error ? err.message : 'Gagal memeriksa pembaruan dari GitHub.',
      });
    }
    return;
  }

  if (reqUrl.pathname === '/api/yt/search') {
    const q = (reqUrl.searchParams.get('q') || '').trim();
    if (!q) {
      sendJson(res, 400, { error: 'Parameter pencarian q wajib diisi.' });
      return;
    }
    try {
      const items = await searchOfficialCatalog(q);
      sendJson(res, 200, { query: q, items });
    } catch (err) {
      sendJson(res, 502, {
        error: err instanceof Error ? err.message : 'Gagal menghubungi layanan katalog musik.',
      });
    }
    return;
  }

  if (reqUrl.pathname === '/api/yt/radio') {
    const videoId = (reqUrl.searchParams.get('id') || '').trim();
    const q = (reqUrl.searchParams.get('q') || '').trim();
    try {
      const items = await fetchTrackRadio(videoId, q);
      sendJson(res, 200, { seedVideoId: videoId, items });
    } catch (err) {
      sendJson(res, 502, {
        error: err instanceof Error ? err.message : 'Gagal memuat radio lagu.',
      });
    }
    return;
  }

  if (reqUrl.pathname === '/api/yt/artist') {
    const artistId = (reqUrl.searchParams.get('id') || '').trim();
    const name = (reqUrl.searchParams.get('name') || '').trim();
    if (!artistId && !name) {
      sendJson(res, 400, { error: 'Parameter id atau name artis wajib diisi.' });
      return;
    }
    try {
      const artist = await fetchArtistDetail(artistId, name);
      sendJson(res, 200, artist);
    } catch (err) {
      sendJson(res, 502, {
        error: err instanceof Error ? err.message : 'Gagal memuat info artis.',
      });
    }
    return;
  }

  if (reqUrl.pathname === '/api/yt/album') {
    const albumId = (reqUrl.searchParams.get('id') || '').trim();
    const name = (reqUrl.searchParams.get('name') || '').trim();
    const artist = (reqUrl.searchParams.get('artist') || '').trim();
    if (!albumId && !name) {
      sendJson(res, 400, { error: 'Parameter id atau name album wajib diisi.' });
      return;
    }
    try {
      const album = await fetchAlbumDetail(albumId, name, artist);
      sendJson(res, 200, album);
    } catch (err) {
      sendJson(res, 502, {
        error: err instanceof Error ? err.message : 'Gagal memuat info album.',
      });
    }
    return;
  }

  if (reqUrl.pathname === '/api/lyrics/romanize' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req, 512 * 1024);
      const lines = Array.isArray(body?.lines) ? body.lines : [];
      const targetLang = String(body?.targetLang || 'id');
      const result = await romanizeAndTranslateLines(lines, targetLang);
      sendJson(res, 200, result);
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Gagal meromanisasi lirik.',
      });
    }
    return;
  }

  if (reqUrl.pathname === '/api/yt/fallback') {
    const q = (reqUrl.searchParams.get('q') || '').trim();
    const excludeRaw = (reqUrl.searchParams.get('exclude') || '').trim();
    const durationSec = Number(reqUrl.searchParams.get('durationSec') || 0);
    const excludeIds = excludeRaw ? excludeRaw.split(',').map((s) => s.trim()).filter(Boolean) : [];
    if (!q) {
      sendJson(res, 400, { error: 'Parameter q wajib diisi.' });
      return;
    }
    try {
      const items = await findEmbeddableFallbacks(q, excludeIds, durationSec);
      if (items.length === 0) {
        sendJson(res, 404, { error: 'Tidak ada sumber alternatif yang cocok durasinya.' });
        return;
      }
      sendJson(res, 200, { items });
    } catch (err) {
      sendJson(res, 502, {
        error: err instanceof Error ? err.message : 'Gagal mencari sumber alternatif.',
      });
    }
    return;
  }

  if (reqUrl.pathname === '/api/lyrics/fetch') {
    try {
      const body = req.method === 'POST' ? await readJsonBody(req, 64 * 1024) : {};
      const artist = String(body.artist ?? reqUrl.searchParams.get('artist') ?? '').trim();
      const title = String(body.title ?? reqUrl.searchParams.get('title') ?? '').trim();
      const album = String(body.album ?? reqUrl.searchParams.get('album') ?? '').trim();
      const durationSec = Number(body.durationSec ?? reqUrl.searchParams.get('durationSec') ?? 0);
      if (!title) {
        sendJson(res, 400, { error: 'Judul lagu wajib diisi.' });
        return;
      }
      const result = await fetchWaterfallLyrics({ artist, title, album, durationSec });
      sendJson(res, 200, result);
    } catch (err) {
      sendJson(res, 502, {
        error: err instanceof Error ? err.message : 'Gagal menarik lirik multi-provider.',
      });
    }
    return;
  }

  if (reqUrl.pathname === '/api/playlist/import') {
    try {
      const body = req.method === 'POST' ? await readJsonBody(req) : {};
      let url = String(body.url ?? reqUrl.searchParams.get('url') ?? '').trim();
      const rawText = String(body.text ?? '').trim();

      let detected = detectPlaylistSource(url);
      if (detected.kind === 'spotify-shortlink' || detected.kind === 'deezer-shortlink') {
        url = await resolvePlaylistShortlink(url);
        detected = detectPlaylistSource(url);
      }

      if (detected.kind === 'youtube-playlist') {
        const result = await importYoutubePlaylist(detected.url);
        sendJson(res, 200, { ...result, sourceUrl: detected.url });
        return;
      }
      if (detected.kind.startsWith('spotify-') && detected.id) {
        const result = await importSpotifyUrl(detected.entityType, detected.id);
        sendJson(res, 200, { ...result, sourceUrl: detected.url });
        return;
      }
      if (detected.kind.startsWith('apple-')) {
        const result = await importAppleMusicUrl(detected.url, detected.entityType);
        sendJson(res, 200, { ...result, sourceUrl: detected.url });
        return;
      }
      if (detected.kind.startsWith('deezer-') && detected.id) {
        const result = await importDeezerUrl(detected.entityType, detected.id);
        sendJson(res, 200, { ...result, sourceUrl: detected.url });
        return;
      }
      if (detected.kind.startsWith('tidal-')) {
        const result = await importTidalUrl(detected.entityType, detected.id);
        sendJson(res, 200, { ...result, sourceUrl: detected.url });
        return;
      }
      if (detected.kind.startsWith('amazon-')) {
        const result = await importAmazonMusicUrl(detected.url, detected.entityType);
        sendJson(res, 200, { ...result, sourceUrl: detected.url });
        return;
      }
      if (rawText) {
        const queries = parseBulkTrackLines(rawText);
        if (queries.length === 0) {
          sendJson(res, 400, { error: 'Tidak ada judul lagu yang terbaca dari daftar.' });
          return;
        }
        const items = await matchQueriesInBatches(queries, 4);
        sendJson(res, 200, {
          playlistTitle: String(body.title || 'Impor Daftar Teks'),
          sourceKind: 'text-list',
          requestedCount: queries.length,
          items,
        });
        return;
      }

      sendJson(res, 400, {
        error:
          'Masukkan tautan playlist publik (YouTube, Spotify, Apple Music, Deezer, Tidal) atau tempel daftar lagu.',
      });
    } catch (err) {
      sendJson(res, 502, {
        error: err instanceof Error ? err.message : 'Gagal mengimpor playlist.',
      });
    }
    return;
  }

  if (reqUrl.pathname === '/api/playlist/import-file' && req.method === 'POST') {
    try {
      const rawName = String(req.headers['x-alun-filename'] || 'playlist-import.txt');
      let fileName = rawName;
      try {
        fileName = decodeURIComponent(rawName);
      } catch {}

      const buf = await readRawBody(req, 64 * 1024 * 1024);
      if (!buf || buf.length === 0) {
        sendJson(res, 400, { error: 'File kosong atau gagal diunggah.' });
        return;
      }

      const isZipMagic = buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b;
      const isSqliteMagic = buf.length >= 16 && buf.subarray(0, 15).toString('utf8') === 'SQLite format 3';

      if (isZipMagic || isSqliteMagic || /\.(zip|db)$/i.test(fileName)) {
        const playlists = await parseMetrolistBackupBuffer(buf, fileName);
        sendJson(res, 200, { ok: true, multiple: true, playlists });
        return;
      }

      const text = buf.toString('utf8');
      const sections = parsePlaylistFileContent(fileName, text);
      if (!sections || sections.length === 0) {
        sendJson(res, 400, { error: 'Tidak ada playlist atau daftar lagu yang terbaca di dalam file.' });
        return;
      }

      const playlists = [];
      for (const sec of sections) {
        let items = Array.isArray(sec.directItems) && sec.directItems.length > 0 ? sec.directItems : [];
        if (items.length === 0 && Array.isArray(sec.queries) && sec.queries.length > 0) {
          items = await matchQueriesInBatches(sec.queries.slice(0, 50), 4);
        }
        if (items.length > 0) {
          playlists.push({
            playlistTitle: sec.title,
            sourceKind: sec.sourceKind || 'text-list',
            requestedCount: sec.queries?.length || items.length,
            items,
          });
        }
      }

      if (playlists.length === 0) {
        sendJson(res, 404, { error: 'Lagu di dalam file tidak ditemukan di katalog.' });
        return;
      }

      sendJson(res, 200, { ok: true, multiple: true, playlists });
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Gagal membaca file backup atau playlist.',
      });
    }
    return;
  }

  if (reqUrl.pathname === '/api/track/download' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const videoId = String(body.videoId || '').trim();
      const title = String(body.title || 'ALUN Track').trim();
      const artist = String(body.artist || 'Artis Katalog').trim();
      const format = body.format === 'm4a' ? 'm4a' : 'mp3';
      const lrcText = String(body.lrcText || '');
      const result = await downloadTrackToDisk({ videoId, title, artist, format, lrcText });
      sendJson(res, 200, result);
    } catch (err) {
      sendJson(res, 502, {
        error: err instanceof Error ? err.message : 'Gagal mengunduh lagu ke PC.',
      });
    }
    return;
  }

  if (reqUrl.pathname === '/api/local-library/list') {
    try {
      const result = await listLocalLibraryFiles();
      sendJson(res, 200, result);
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Gagal membaca folder musik ALUN.',
      });
    }
    return;
  }

  if (reqUrl.pathname === '/api/local-library/file') {
    const fileName = path.basename((reqUrl.searchParams.get('name') || '').trim());
    if (!fileName) {
      sendJson(res, 400, { error: 'Nama file wajib diisi.' });
      return;
    }
    const targetPath = path.join(DOWNLOAD_DIR, fileName);
    if (req.method === 'DELETE') {
      try {
        await fsp.rm(targetPath, { force: true });
        const lrcSidecar = path.join(
          DOWNLOAD_DIR,
          `${path.basename(fileName, path.extname(fileName))}.lrc`
        );
        await fsp.rm(lrcSidecar, { force: true }).catch(() => {});
        sendJson(res, 200, { ok: true, deleted: fileName });
      } catch (err) {
        sendJson(res, 500, {
          error: err instanceof Error ? err.message : 'Gagal menghapus file offline.',
        });
      }
      return;
    }
    const ext = path.extname(fileName).toLowerCase();
    const mime = AUDIO_EXT_MIME[ext] || 'application/octet-stream';
    serveLocalFileWithRange(req, res, targetPath, mime);
    return;
  }

  if (reqUrl.pathname === '/api/local-library/open-folder' && req.method === 'POST') {
    try {
      await fsp.mkdir(DOWNLOAD_DIR, { recursive: true });
      execFile('explorer.exe', [DOWNLOAD_DIR], () => {});
      sendJson(res, 200, { ok: true, folder: DOWNLOAD_DIR });
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Gagal membuka folder.',
      });
    }
    return;
  }

  if (reqUrl.pathname === '/api/recommendations') {
    const mode = (reqUrl.searchParams.get('mode') || 'genre').trim();
    const value = (reqUrl.searchParams.get('value') || '').trim();
    const favRaw = (reqUrl.searchParams.get('favorites') || '').trim();
    const favoriteArtists = favRaw ? favRaw.split('|').map((s) => s.trim()).filter(Boolean) : [];
    try {
      const queries = buildRecommendationQueries({ mode, value, favoriteArtists });
      const results = [];
      const seen = new Set();
      for (const q of queries.slice(0, 3)) {
        const list = await searchOfficialCatalog(q);
        for (const item of list) {
          if (!seen.has(item.videoId)) {
            seen.add(item.videoId);
            results.push(item);
          }
        }
      }
      sendJson(res, 200, {
        mode,
        value,
        genres: GENRE_PRESETS,
        conditions: CONDITION_PRESETS,
        items: results.slice(0, 18),
      });
    } catch (err) {
      sendJson(res, 502, {
        error: err instanceof Error ? err.message : 'Gagal memuat saran musik.',
      });
    }
    return;
  }

  if (reqUrl.pathname === '/api/backup/export-zip') {
    try {
      await fsp.mkdir(DOWNLOAD_DIR, { recursive: true });
      const files = await fsp.readdir(DOWNLOAD_DIR);
      if (files.length === 0) {
        sendJson(res, 404, { error: 'Folder Music/ALUN masih kosong; belum ada file audio offline untuk di-ZIP.' });
        return;
      }
      const zipPath = path.join(os.tmpdir(), `ALUN-Music-Vault-${Date.now()}.zip`);
      await execFileAsync(
        'powershell',
        [
          '-NoProfile',
          '-Command',
          `Compress-Archive -Path "${DOWNLOAD_DIR}\\*" -DestinationPath "${zipPath}" -Force`,
        ],
        { timeout: 120000 }
      );
      const stat = await fsp.stat(zipPath);
      res.writeHead(200, {
        'Content-Type': 'application/zip',
        'Content-Length': String(stat.size),
        'Content-Disposition': `attachment; filename="ALUN-Audio-Backup.zip"`,
        'Access-Control-Allow-Origin': '*',
      });
      const rs = fs.createReadStream(zipPath);
      rs.on('close', () => void fsp.rm(zipPath, { force: true }).catch(() => {}));
      rs.pipe(res);
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Gagal membuat arsip cadangan ZIP.',
      });
    }
    return;
  }

  if (reqUrl.pathname === '/api/backup/import-zip' && req.method === 'POST') {
    const tmpZip = path.join(os.tmpdir(), `ALUN-Restore-${Date.now()}.zip`);
    try {
      const buf = await readRawBody(req, 256 * 1024 * 1024);
      if (buf.length < 22) {
        sendJson(res, 400, { error: 'File ZIP kosong atau tidak valid.' });
        return;
      }
      await fsp.mkdir(DOWNLOAD_DIR, { recursive: true });
      await fsp.writeFile(tmpZip, buf);
      await execFileAsync(
        'powershell',
        [
          '-NoProfile',
          '-Command',
          `Expand-Archive -Path "${tmpZip}" -DestinationPath "${DOWNLOAD_DIR}" -Force`,
        ],
        { timeout: 120000 }
      );
      const lib = await listLocalLibraryFiles();
      sendJson(res, 200, { ok: true, restoredCount: lib.items.length, folder: DOWNLOAD_DIR });
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Gagal mengekstrak arsip cadangan ZIP.',
      });
    } finally {
      await fsp.rm(tmpZip, { force: true }).catch(() => {});
    }
    return;
  }

  if (reqUrl.pathname === '/api/yt/thumb') {
    const videoId = (reqUrl.searchParams.get('id') || '').trim();
    const rawSrc = (reqUrl.searchParams.get('src') || '').trim();
    const candidates = [];
    if (
      rawSrc &&
      (rawSrc.startsWith('https://lh3.googleusercontent.com/') ||
        rawSrc.startsWith('https://yt3.googleusercontent.com/') ||
        rawSrc.startsWith('https://yt3.ggpht.com/') ||
        rawSrc.startsWith('https://i.ytimg.com/'))
    ) {
      candidates.push(rawSrc.replace(/=w\d+-h\d+/, '=w300-h300'));
    }
    if (VIDEO_ID_RE.test(videoId)) {
      candidates.push(`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`);
      candidates.push(`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`);
    }

    for (const thumbUrl of candidates) {
      try {
        const imgRes = await fetch(thumbUrl);
        if (imgRes.ok) {
          const buf = Buffer.from(await imgRes.arrayBuffer());
          res.writeHead(200, {
            'Content-Type': imgRes.headers.get('content-type') || 'image/jpeg',
            'Cache-Control': 'public, max-age=86400',
            'Access-Control-Allow-Origin': '*',
          });
          res.end(buf);
          return;
        }
      } catch {
        // Try next candidate
      }
    }
    res.writeHead(404);
    res.end();
    return;
  }

  if (reqUrl.pathname === '/api/yt/player') {
    const initialVideo = (reqUrl.searchParams.get('v') || '').trim();
    const initialAuto = reqUrl.searchParams.get('autoplay') === '1' ? '1' : '0';
    const isVideoMode = reqUrl.searchParams.get('video') === '1';
    const startSec = Math.max(0, Math.floor(Number(reqUrl.searchParams.get('start') || 0)));
    const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><title>ALUN YT Bridge</title><style>html,body,#player{width:100%;height:100%;margin:0;background:#0b0a09;overflow:hidden;}</style></head>
<body>
<div id="player"></div>
<script src="https://www.youtube.com/iframe_api"></script>
<script>
  var player = null;
  var ready = false;
  var pollId = null;
  var isVideo = ${isVideoMode ? 'true' : 'false'};
  var startAt = ${startSec};
  var pending = {
    videoId: ${JSON.stringify(initialVideo)},
    autoplay: ${initialAuto} === '1',
    volume: 85,
    muted: false,
    rate: 1
  };
  function post(ev, data) {
    try {
      window.parent.postMessage(Object.assign({ source: 'alun-yt-bridge', event: ev }, data || {}), '*');
    } catch (e) {}
  }
  function applySettings() {
    if (!player || !ready) return;
    try {
      player.setVolume(pending.volume);
      if (pending.muted || pending.volume === 0) player.mute();
      else player.unMute();
      player.setPlaybackRate(pending.rate || 1);
    } catch (e) {}
  }
  function startPoll() {
    if (pollId) clearInterval(pollId);
    pollId = setInterval(function () {
      if (!player || !ready) return;
      try {
        post('time', { currentTime: player.getCurrentTime() || 0, duration: player.getDuration() || 0 });
      } catch (e) {}
    }, 250);
  }
  function stopPoll() {
    if (pollId) { clearInterval(pollId); pollId = null; }
  }
  function initYt() {
    if (!window.YT || !window.YT.Player || player) return;
    player = new window.YT.Player('player', {
      width: isVideo ? '100%' : '120',
      height: isVideo ? '100%' : '68',
      videoId: pending.videoId || undefined,
      playerVars: {
        autoplay: pending.autoplay ? 1 : 0,
        controls: isVideo ? 1 : 0,
        disablekb: isVideo ? 0 : 1,
        fs: isVideo ? 1 : 0,
        playsinline: 1,
        rel: 0,
        modestbranding: 1,
        start: startAt > 0 ? startAt : undefined,
        origin: window.location.origin
      },
      events: {
        onReady: function () {
          ready = true;
          applySettings();
          if (pending.videoId) {
            if (pending.autoplay) {
              player.loadVideoById(pending.videoId, 0);
              player.playVideo();
            } else {
              player.cueVideoById(pending.videoId, 0);
            }
          }
          post('ready');
        },
        onStateChange: function (ev) {
          if (ev.data === 1) { applySettings(); startPoll(); }
          else { stopPoll(); }
          post('state', { state: ev.data });
        },
        onError: function (ev) {
          stopPoll();
          post('error', { code: ev.data });
        }
      }
    });
  }
  window.onYouTubeIframeAPIReady = initYt;
  if (window.YT && window.YT.Player) initYt();
  window.addEventListener('message', function (ev) {
    var d = ev.data || {};
    if (d.target !== 'alun-yt-bridge') return;
    if (d.cmd === 'load') {
      pending.videoId = d.videoId || '';
      pending.autoplay = Boolean(d.autoplay);
      if (player && ready && pending.videoId) {
        if (pending.autoplay) {
          player.loadVideoById(pending.videoId, 0);
          player.playVideo();
        } else {
          player.cueVideoById(pending.videoId, 0);
        }
      }
    } else if (d.cmd === 'play') {
      pending.autoplay = true;
      if (player && ready) { applySettings(); player.playVideo(); }
    } else if (d.cmd === 'pause') {
      pending.autoplay = false;
      if (player && ready) { stopPoll(); player.pauseVideo(); }
    } else if (d.cmd === 'seek') {
      if (player && ready) player.seekTo(Number(d.seconds || 0), true);
    } else if (d.cmd === 'audio') {
      if (typeof d.volume === 'number') pending.volume = d.volume;
      if (typeof d.muted === 'boolean') pending.muted = d.muted;
      if (typeof d.rate === 'number') pending.rate = d.rate;
      applySettings();
    }
  });
</script>
</body>
</html>`;
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(html);
    return;
  }

  if (reqUrl.pathname === '/api/yt/prewarm') {
    const videoId = (reqUrl.searchParams.get('id') || '').trim();
    if (!VIDEO_ID_RE.test(videoId)) {
      sendJson(res, 400, { error: 'ID stream tidak valid.' });
      return;
    }
    void resolveAudioUrl(videoId)
      .then((entry) =>
        fetch(entry.url, {
          headers: { Range: 'bytes=0-65535', 'User-Agent': entry.ua || VISIONOS_UA },
          signal: AbortSignal.timeout(4000),
        }).then((r) => r.body?.cancel().catch(() => {}))
      )
      .catch(() => ensureStreamCached(videoId).catch(() => {}));
    sendJson(res, 200, { ok: true, queuing: videoId });
    return;
  }

  if (reqUrl.pathname === '/api/yt/stream') {
    const videoId = (reqUrl.searchParams.get('id') || '').trim();
    const forceRefresh = reqUrl.searchParams.get('refresh') === '1';
    if (!VIDEO_ID_RE.test(videoId)) {
      sendJson(res, 400, { error: 'ID stream tidak valid.' });
      return;
    }

    const cachedEntry = !forceRefresh ? getCachedStreamEntry(videoId) : null;
    if (cachedEntry) {
      serveLocalFileWithRange(req, res, cachedEntry.path, cachedEntry.mimeType);
      return;
    }

    // Tier 1: Direct InnerTube (VISIONOS / ANDROID_VR) full-file HTTP 206 byte proxy (~250ms TTFB + instant seek)
    try {
      const resolved = await resolveAudioUrl(videoId, { force: forceRefresh });
      const boundedRange = buildBoundedRangeHeader(req.headers.range, resolved.totalBytes);
      const upstream = await fetch(resolved.url, {
        headers: {
          Range: boundedRange,
          'User-Agent': resolved.ua || VISIONOS_UA,
        },
        signal: AbortSignal.timeout(12000),
      });
      if (upstream.ok || upstream.status === 206) {
        const contentRange = upstream.headers.get('content-range');
        if (contentRange) {
          const totalMatch = /\/(\d+)$/.exec(contentRange);
          if (totalMatch) {
            resolved.totalBytes = Number.parseInt(totalMatch[1], 10);
          }
        }
        streamResponse(upstream, resolved.mimeType, res);
        return;
      }
      upstream.body?.cancel().catch(() => {});
      streamCache.delete(videoId);
    } catch {
      streamCache.delete(videoId);
    }

    // Tier 2: yt-dlp -> ffmpeg live MP3 pipe / disk cache on exact videoId
    const rangeHeader = String(req.headers.range || '').trim();
    const isInitialByteRequest = !rangeHeader || rangeHeader.startsWith('bytes=0-');

    try {
      if (isInitialByteRequest) {
        try {
          await streamLiveMp3AndCache(videoId, req, res);
          return;
        } catch {
          // Fall through to full cache
        }
      }

      const readyFile = await ensureStreamCached(videoId);
      const mimeType = readyFile.endsWith('.mp3') ? 'audio/mpeg' : 'audio/mp4';
      serveLocalFileWithRange(req, res, readyFile, mimeType);
    } catch (err) {
      if (!res.headersSent) {
        sendJson(res, 502, {
          error: err instanceof Error ? err.message : 'Gagal memutar stream audio.',
        });
      }
    }
    return;
  }

  sendJson(res, 200, { service: 'alun-desktop-server', status: 'running', port: PORT });
});

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key || !req.url?.startsWith('/sync')) {
    socket.destroy();
    return;
  }

  const accept = crypto.createHash('sha1').update(`${key}${WS_GUID}`).digest('base64');
  socket.write(
    [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${accept}`,
      '\r\n',
    ].join('\r\n')
  );

  let currentRoom = null;
  let pending = Buffer.alloc(0);

  const leaveRoom = () => {
    if (!currentRoom) return;
    const room = rooms.get(currentRoom);
    if (room) {
      room.clients.delete(socket);
      if (room.clients.size === 0) {
        rooms.delete(currentRoom);
      } else {
        broadcastRoom(currentRoom);
      }
    }
    currentRoom = null;
  };

  socket.on('data', (chunk) => {
    pending = Buffer.concat([pending, chunk]);
    const { messages, rest } = decodeWsFrames(pending);
    pending = rest;

    for (const msg of messages) {
      if (msg.type === 'close') {
        leaveRoom();
        socket.end();
        return;
      }
      if (msg.type === 'ping') {
        const pong = Buffer.alloc(2 + msg.data.length);
        pong[0] = 0x8a;
        pong[1] = msg.data.length;
        msg.data.copy(pong, 2);
        socket.write(pong);
        continue;
      }
      try {
        const parsed = JSON.parse(msg.data);
        if (parsed.type === 'join' && typeof parsed.code === 'string') {
          leaveRoom();
          const code = parsed.code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
          if (!code) continue;
          currentRoom = code;
          if (!rooms.has(code)) {
            rooms.set(code, {
              clients: new Set(),
              state: {
                trackId: parsed.state?.trackId ?? 'tape-hujan-sore',
                trackTitle: parsed.state?.trackTitle ?? 'Kaset Kosong',
                trackArtist: parsed.state?.trackArtist ?? 'ALUN Deck',
                isPlaying: Boolean(parsed.state?.isPlaying),
                positionSec: Number(parsed.state?.positionSec ?? 0),
                updatedAt: Date.now(),
                lastEvent: `Ruang ${code} dibuat`,
              },
            });
          }
          rooms.get(code).clients.add(socket);
          broadcastRoom(code);
        } else if (parsed.type === 'sync' && currentRoom && rooms.has(currentRoom)) {
          const room = rooms.get(currentRoom);
          room.state = {
            ...room.state,
            trackId: String(parsed.state?.trackId ?? room.state.trackId),
            trackTitle: String(parsed.state?.trackTitle ?? room.state.trackTitle),
            trackArtist: String(parsed.state?.trackArtist ?? room.state.trackArtist),
            isPlaying: Boolean(parsed.state?.isPlaying),
            positionSec: Number(parsed.state?.positionSec ?? room.state.positionSec),
            updatedAt: Date.now(),
            lastEvent: String(parsed.state?.lastEvent ?? 'Sinkronisasi diperbarui'),
          };
          broadcastRoom(currentRoom);
        } else if (parsed.type === 'leave') {
          leaveRoom();
        }
      } catch {
        // Ignore malformed JSON frames
      }
    }
  });

  socket.on('close', leaveRoom);
  socket.on('error', leaveRoom);
});

server.on('error', (err) => {
  console.error('ALUN server socket error:', err);
  process.exitCode = 1;
});

server.listen(PORT, HOST, () => {
  console.log(`ALUN desktop server listening on http://${HOST}:${PORT} (Download dir: ${DOWNLOAD_DIR})`);
  // Pre-warm anonymous visitor token in background so the very first track hits fast VISIONOS CDN immediately
  void getAnonymousVisitorData().catch(() => {});
});
