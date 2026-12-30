import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { parseMetrolistBackupBuffer } from './metrolistParser.mjs';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite');

function buildSyntheticMetrolistDbBuffer() {
  const tmpFile = path.join(os.tmpdir(), `metrolist-test-${Date.now()}.db`);
  const db = new DatabaseSync(tmpFile);
  try {
    db.exec(`
      CREATE TABLE song (
        id TEXT PRIMARY KEY,
        title TEXT,
        customTitle TEXT,
        customArtist TEXT,
        duration INTEGER,
        thumbnailUrl TEXT,
        albumName TEXT,
        liked INTEGER,
        likedDate INTEGER
      );
      CREATE TABLE artist (
        id TEXT PRIMARY KEY,
        name TEXT
      );
      CREATE TABLE song_artist_map (
        songId TEXT,
        artistId TEXT,
        position INTEGER
      );
      CREATE TABLE playlist (
        id TEXT PRIMARY KEY,
        name TEXT,
        browseId TEXT,
        thumbnailUrl TEXT,
        createdAt INTEGER,
        lastUpdateTime INTEGER
      );
      CREATE TABLE playlist_song_map (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        playlistId TEXT,
        songId TEXT,
        position INTEGER
      );
    `);
    db.prepare(
      'INSERT INTO song (id, title, duration, thumbnailUrl, albumName, liked, likedDate) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run('dQw4w9WgXcQ', 'Akad', 258, 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg', 'Ruang Tunggu', 1, 200);
    db.prepare(
      'INSERT INTO song (id, title, duration, thumbnailUrl, albumName, liked, likedDate) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run('abc12345678', 'Evaluasi', 194, '', 'Menari Dengan Bayangan', 0, 0);
    db.prepare('INSERT INTO artist (id, name) VALUES (?, ?)').run('a1', 'Payung Teduh - Topic');
    db.prepare('INSERT INTO artist (id, name) VALUES (?, ?)').run('a2', 'Hindia');
    db.prepare('INSERT INTO song_artist_map (songId, artistId, position) VALUES (?, ?, ?)').run('dQw4w9WgXcQ', 'a1', 0);
    db.prepare('INSERT INTO song_artist_map (songId, artistId, position) VALUES (?, ?, ?)').run('abc12345678', 'a2', 0);
    db.prepare(
      'INSERT INTO playlist (id, name, browseId, thumbnailUrl, createdAt, lastUpdateTime) VALUES (?, ?, ?, ?, ?, ?)'
    ).run('p1', 'Mix Malam', 'PLtest123', '', 100, 100);
    db.prepare('INSERT INTO playlist_song_map (playlistId, songId, position) VALUES (?, ?, ?)').run('p1', 'dQw4w9WgXcQ', 0);
    db.prepare('INSERT INTO playlist_song_map (playlistId, songId, position) VALUES (?, ?, ?)').run('p1', 'abc12345678', 1);
  } finally {
    db.close();
  }
  const bytes = fs.readFileSync(tmpFile);
  fs.rmSync(tmpFile, { force: true });
  return bytes;
}

describe('metrolistParser', () => {
  it('reads playlists and liked songs from a zipped Metrolist song.db backup', async () => {
    const dbBytes = buildSyntheticMetrolistDbBuffer();
    const zipped = zipSync({
      'backup.json': new TextEncoder().encode('{"platform":"ANDROID","databaseVersion":73}'),
      'song.db': dbBytes,
    });

    const results = await parseMetrolistBackupBuffer(zipped, 'metrolist-backup-test.zip');
    expect(results.length).toBe(2);

    const mix = results.find((p) => p.playlistTitle === 'Mix Malam');
    expect(mix).toBeDefined();
    expect(mix?.sourceKind).toBe('metrolist-backup');
    expect(mix?.sourceUrl).toContain('PLtest123');
    expect(mix?.items).toHaveLength(2);
    expect(mix?.items[0].artist).toBe('Payung Teduh');
    expect(mix?.items[1].title).toBe('Evaluasi');

    const liked = results.find((p) => p.playlistTitle === 'Metrolist · Lagu Disukai');
    expect(liked).toBeDefined();
    expect(liked?.items).toHaveLength(1);
    expect(liked?.items[0].videoId).toBe('dQw4w9WgXcQ');
  });

  it('parses the user uploaded real Metrolist backup zip if present', async () => {
    const realZipPath =
      'C:\\Users\\ADVAN\\.gemini\\antigravity\\brain\\5bd9cf33-6b80-4e28-9d45-fa49c9cbe909\\.user_uploaded\\media_1798636877466_75bd9030.zip';
    if (!fs.existsSync(realZipPath)) return;

    const buf = fs.readFileSync(realZipPath);
    const results = await parseMetrolistBackupBuffer(buf, 'metrolist-backup-20261230-201859.zip');
    expect(results.length).toBeGreaterThanOrEqual(10);
    expect(results.every((p) => p.sourceKind === 'metrolist-backup' && p.items.length > 0)).toBe(true);
  });
});
