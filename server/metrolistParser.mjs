/**
 * Metrolist (.zip / song.db) SQLite backup reader.
 * Uses Node's built-in node:sqlite + fflate (transitive runtime dep) with zero external tools.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { unzipSync } from 'fflate';
import { sanitizeArtistName, sanitizeTrackTitle } from './catalogRanker.mjs';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite');

function mapSongRow(row, fallbackAlbum = 'Metrolist Backup') {
  const videoId = String(row.id || '').trim();
  const title = sanitizeTrackTitle(String(row.customTitle || row.title || '').trim());
  if (!videoId || !title) return null;
  const artist = sanitizeArtistName(String(row.customArtist || row.artists || 'Artis Katalog').trim());
  const dur = Number(row.duration || 0);
  const rawThumb = typeof row.thumbnailUrl === 'string' ? row.thumbnailUrl.trim() : '';
  return {
    videoId,
    title,
    artist,
    album: String(row.albumName || fallbackAlbum || 'Metrolist Backup'),
    durationSec: Number.isFinite(dur) && dur > 0 ? Math.round(dur) : 210,
    coverUrl: rawThumb
      ? `/api/yt/thumb?id=${encodeURIComponent(videoId)}&src=${encodeURIComponent(rawThumb)}`
      : `/api/yt/thumb?id=${encodeURIComponent(videoId)}`,
    isOfficial: true,
  };
}

export async function parseMetrolistBackupBuffer(buffer, fileName = 'metrolist-backup.zip') {
  const u8 = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const isZip = u8.length >= 4 && u8[0] === 0x50 && u8[1] === 0x4b;

  let dbBytes = u8;
  if (isZip || /\.zip$/i.test(fileName)) {
    const entries = unzipSync(u8);
    const dbKey =
      Object.keys(entries).find((k) => /(^|[\\/])song\.db$/i.test(k)) ||
      Object.keys(entries).find((k) => /\.db$/i.test(k));
    if (!dbKey || !entries[dbKey]) {
      throw new Error('Arsip backup Metrolist tidak berisi file database song.db.');
    }
    dbBytes = entries[dbKey];
  }

  const tmpDb = path.join(
    os.tmpdir(),
    `alun-metrolist-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.db`
  );
  await fsp.writeFile(tmpDb, dbBytes);

  let db = null;
  try {
    db = new DatabaseSync(tmpDb, { readOnly: true });
    const tables = new Set(
      db
        .prepare("SELECT name FROM sqlite_master WHERE type='table'")
        .all()
        .map((r) => String(r.name))
    );
    if (!tables.has('song') || !tables.has('playlist') || !tables.has('playlist_song_map')) {
      throw new Error('Format database SQLite bukan backup Metrolist (tabel playlist/song tidak ditemukan).');
    }

    const playlistsRaw = db
      .prepare('SELECT id, name, browseId, thumbnailUrl FROM playlist ORDER BY lastUpdateTime DESC, createdAt DESC')
      .all();

    const tracksByPlaylistStmt = db.prepare(`
      SELECT
        s.id AS id,
        s.title AS title,
        s.customTitle AS customTitle,
        s.customArtist AS customArtist,
        s.duration AS duration,
        s.thumbnailUrl AS thumbnailUrl,
        s.albumName AS albumName,
        GROUP_CONCAT(a.name, ', ') AS artists
      FROM playlist_song_map psm
      JOIN song s ON s.id = psm.songId
      LEFT JOIN song_artist_map sam ON sam.songId = s.id
      LEFT JOIN artist a ON a.id = sam.artistId
      WHERE psm.playlistId = ?
      GROUP BY psm.id, s.id
      ORDER BY psm.position ASC
    `);

    const playlists = [];
    for (const pl of playlistsRaw) {
      const plName = String(pl.name || '').trim() || 'Metrolist Playlist';
      const rows = tracksByPlaylistStmt.all(pl.id);
      const items = rows.map((r) => mapSongRow(r, plName)).filter(Boolean);
      if (items.length === 0) continue;
      const browseId = typeof pl.browseId === 'string' ? pl.browseId.trim() : '';
      const sourceUrl = browseId
        ? `https://music.youtube.com/playlist?list=${encodeURIComponent(browseId)}`
        : undefined;
      playlists.push({
        playlistTitle: plName,
        sourceKind: 'metrolist-backup',
        sourceUrl,
        requestedCount: items.length,
        items: items.slice(0, 150),
      });
    }

    // Also include Liked Songs from Metrolist when present
    const likedRows = db
      .prepare(`
        SELECT
          s.id AS id,
          s.title AS title,
          s.customTitle AS customTitle,
          s.customArtist AS customArtist,
          s.duration AS duration,
          s.thumbnailUrl AS thumbnailUrl,
          s.albumName AS albumName,
          GROUP_CONCAT(a.name, ', ') AS artists
        FROM song s
        LEFT JOIN song_artist_map sam ON sam.songId = s.id
        LEFT JOIN artist a ON a.id = sam.artistId
        WHERE s.liked = 1
        GROUP BY s.id
        ORDER BY s.likedDate DESC
        LIMIT 120
      `)
      .all();
    const likedItems = likedRows.map((r) => mapSongRow(r, 'Metrolist Liked')).filter(Boolean);
    if (likedItems.length > 0) {
      playlists.push({
        playlistTitle: 'Metrolist · Lagu Disukai',
        sourceKind: 'metrolist-backup',
        requestedCount: likedItems.length,
        items: likedItems,
      });
    }

    return playlists;
  } finally {
    try {
      db?.close();
    } catch {
      // Ignore close error
    }
    if (fs.existsSync(tmpDb)) {
      await fsp.rm(tmpDb, { force: true }).catch(() => {});
    }
  }
}
