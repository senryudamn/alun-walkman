# ALUN: Walkman & Mixtape 3D

ALUN is a desktop music player built with React, Three.js, Web Audio DSP, and Electron. It pairs a tactile TPS-L2 inspired 3D Walkman deck with cassette rack management, online catalog search, Metrolist backup & multi-platform playlist import, synchronized J-Card lyrics, and offline desktop downloads.

![ALUN Walkman 3D Desktop Player](docs/preview.png)

## Highlights

- **Direct `VISIONOS` / `ANDROID_VR` Opus Audio Proxy & Strict Track Identity**: Streams catalog audio directly through ALUN's local `206 Partial Content` proxy (WebM Opus `itag 251` prioritized for universal desktop Chromium/Electron playback) with 15-second next-track stream preloading, exact `videoId` refresh retries, duration-guarded fallback search (`±8s`), and a manual `"Wrong audio? Switch source"` picker—eliminating unintended silent switches to unrelated videos.
- **Multi-Provider Word-Sync Lyrics & Calibration**: Fetches syllable/word-by-word karaoke timing from `YouLy+` (`LyricsPlus` mirrors) alongside `LRCLIB` and `NetEase` in one waterfall, featuring audio-reactive glow, per-track `-0.25s / +0.25s` sync offset calibration, provider switcher chips, and `Romaji` / `Translate` assistance.
- **ALUN Lyric & Cassette Share Studio**: Export high-resolution lyric cards (`9:16`, `4:5`, `1:1`) in `Cassette Shell`, `Liner Notes`, or `Blurred Velvet` themes as crisp `.png` images, record animated cassette + Web Audio `.webm` video clips directly from the active audio stream, or copy timestamped track quotes.
- **Metrolist Song Action Sheet (`⋮`), Select All & Batch Actions**: Three-dot track menu featuring `Start Radio`, `Add to Playlist`, `Share Lyric Card`, `Play Next`, `Add to Queue`, `Pin to Speed Dial`, `Add/Remove Rack`, `Like ♥`, `Dislike`, `Block Artist`, `Download/Delete Offline`, `Edit Title & Artist`, `View Artist`, `View Album`, `Wrong audio? Switch source`, and `Song Details`, plus `Select All` bulk actions (`+ To Playlist`, `+ To Rack`, `+ Queue`, and sequential batch downloads).
- **Stage `Video` Mode & Kinetic Lyrics**: Toggle directly between `3D Deck`, `2D Deck`, and `Video` (YouTube Music Video player), or inspect synced J-Card lyrics right on the Walkman stage.
- **Speed Dial, Up Next Queue & Artist/Album Browser**: Pinned Speed Dial cards, automatic `Liked Songs` & `Play History` quick queues, full `Up Next` queue manager (reorder, remove, or save as playlist), Artist & Album discography explorer, and SFW/Content Filters.
- **Interactive 3D Walkman & 360° Cassette Inspector**: Clickable 3D transport keys (`PLAY`, `STOP`, `REW`, `FF`, and top-left `HOTLINE` eject) with clear acrylic cassette door window, studio lighting (`RoomEnvironment`), rotatable cassette inspection, and custom SVG/PNG shell skins.
- **Floating Compact Mini-Widget & Discord Rich Presence**: Minimizing ALUN surfaces a semi-retro floating widget (album sleeve + sage-olive reflective LCD + transport controls), Windows taskbar integration, and live Discord Rich Presence with automatic IPC reconnection and track countdown timestamps.
- **Separated Saved Rack & Offline PC Downloads**: Keeps saved online cassettes (`Saved Rack`) clearly separated from offline MP3/M4A files in `~/Music/ALUN` (`PC Downloads`) with zero duplicate entries.
- **Multi-Source Playlist Hub & Metrolist Backup Reader**: Import local **Metrolist backups** (`.zip` or `song.db` — extracting every playlist & Liked Songs), paste public links from **YouTube / YouTube Music**, **Spotify**, **Apple Music**, **Deezer**, and **Tidal** (plus Amazon Music link / CSV fallback), or load **CSV / TSV / M3U / M3U8 / JSON** playlist files, with `Copy Link` and one-click `Play All` queues.
- **Official Catalog Search & Built-in GitHub Update Checker**: Prioritizes official studio tracks, surfaces curated picks by genre, mood, and favorite artists, and checks `senryudamn/alun-walkman` releases directly from Settings.
- **Studio DSP, Bilingual UI (`ID` / `EN`) & December 26 Rewind**: 10-band EQ, tape warmth filter, room ambience mixer, sleep timer, Mixtape PNG J-Card export, `Espresso Analog (Dark)` & `Warm Parchment Stone (Light)` themes, and local December 26 Rewind summary.

## Desktop Installation (Windows)

### Option 1: Download Installer from Releases

1. Open the **Releases** page on GitHub.
2. Download either:
   - `ALUN-Walkman-3D-<version>-win-x64.exe` (standard Windows installer with Start Menu and Desktop shortcuts)
   - `ALUN-Walkman-3D-<version>-portable-x64.exe` (standalone portable executable)
3. Launch ALUN. Audio playback, search, 3D Walkman controls, Metrolist backup & multi-platform playlist import, and offline MP3 downloads (`ffmpeg` + standalone `yt-dlp`) are built into the Windows installer and work out of the box.

### Option 2: Build from Source

Requirements: **Node.js 20+** and **npm**.

```bash
git clone https://github.com/senryudamn/alun-walkman.git
cd alun-walkman
npm install
```

Run in desktop mode during development:

```bash
# Terminal 1: local catalog, downloader, and sync WebSocket server (127.0.0.1:8787)
npm run sync-server

# Terminal 2: frontend dev server
npm run dev
```

Or launch the standalone Electron desktop window directly:

```bash
npm run desktop
```

Build the Windows installer (`.exe` + portable `.exe` inside `release/`):

```bash
npm run dist:win
```

## Verification Commands

```bash
npm run build   # TypeScript typecheck + Vite bundle
npm test        # Vitest unit tests (server ranker, recommendations, LRC parser, Rewind history)
```

## Project Structure

```text
alun-walkman/
├── build/                 # Desktop SVG, 512px PNG, and multi-size Windows .ico icon assets
├── docs/                  # Design & color specification (DESIGN.md)
├── electron/              # Electron main process, tray integration, media keys, and preload IPC
├── public/                # Static web/PWA icons and manifest
├── server/                # Local Node server (127.0.0.1:8787) + Vitest unit tests
├── src/
│   ├── audio/             # Web Audio DSP engine & cassette skin definitions
│   ├── components/        # 3D Walkman stage, 3D rack/inspector, panels, boot animation
│   ├── i18n/              # Indonesian & English translation dictionaries and context
│   └── services/          # Catalog API client, LRC parser, Rewind stats, local storage
└── tools/                 # SVG-to-PNG/ICO icon rasterizer & bundled yt-dlp fetcher
```

## Network Dependencies

ALUN communicates only with local loopback `127.0.0.1:8787` for audio proxying, Metrolist SQLite backup parsing, and disk backup, plus public catalog/lyrics/streaming endpoints (YouTube / YouTube Music, Spotify, Apple Music, Deezer, Tidal, YouLy+, LRCLIB, and NetEase) when online.

## License

Released under the [MIT License](LICENSE).
