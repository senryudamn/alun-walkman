# ALUN: Walkman & Mixtape 3D

ALUN is a desktop music player built with React, Three.js, Web Audio DSP, and Electron. It pairs a tactile TPS-L2 inspired 3D Walkman deck with cassette rack management, online catalog search, YouTube and Spotify playlist URL import, synchronized J-Card lyrics, and offline desktop downloads.

![ALUN Walkman 3D Desktop Player](docs/preview.png)

## Highlights

- **Interactive 3D Walkman & 360° Cassette Inspector**: Clickable 3D transport keys (`PLAY`, `STOP`, `REW`, `FF`, and top-left `HOTLINE` eject) with clear acrylic cassette door window, studio lighting (`RoomEnvironment`), rotatable cassette inspection, and custom SVG/PNG shell skins.
- **Floating Compact Mini-Widget on Minimize**: Minimizing ALUN automatically surfaces a semi-retro floating widget (album sleeve + sage-olive reflective LCD + transport controls) alongside a live Windows taskbar badge and window title indicator.
- **Seamless Full-Track Streaming & Pre-Warm Cache**: Combines instant audio proxy streaming, automatic HLS (`m3u8`) full-track caching, next-track queue pre-warming, and an HTTP YouTube IFrame bridge fallback so tracks never stall mid-playback.
- **Separated Saved Rack & Offline PC Downloads**: Keeps saved online cassettes (`Saved Rack`) clearly separated from offline MP3/M4A files in `~/Music/ALUN` (`PC Downloads`) with zero duplicate entries.
- **Dedicated Playlists Tab & Play All Queue**: One-click clipboard paste for Spotify and YouTube playlist URLs, saved playlist links with `Copy Link`, and `Play All` queue playback across full playlists and mixtapes.
- **Official Catalog Search & Recommendations**: Prioritizes official studio tracks and surfaces curated picks by genre, mood, and favorite artists.
- **Built-in GitHub Releases Update Checker**: Checks `senryudamn/alun-walkman` releases right inside Settings and links directly to the newest `.exe` installer.
- **J-Card Synced Lyrics & Studio DSP**: Auto-fetches synced lyrics from LRCLIB, includes a 10-band EQ, tape warmth filter, room ambience mixer, sleep timer, and Side A / Side B Mixtape PNG J-Card export.
- **Bilingual Interface (`ID` / `EN`) & Eye-Comfortable Semi-Retro Themes**: Switch instantly between Indonesian and English, and between **Espresso Analog (Dark)** and **Warm Parchment Stone (Light)** finishes with sage-olive LCD readouts.
- **December 26 Rewind**: Tracks actual listening minutes locally and unlocks a printable Rewind summary card.

## Desktop Installation (Windows)

### Option 1: Download Installer from Releases

1. Open the **Releases** page on GitHub.
2. Download either:
   - `ALUN-Walkman-3D-<version>-win-x64.exe` (standard Windows installer with Start Menu and Desktop shortcuts)
   - `ALUN-Walkman-3D-<version>-portable-x64.exe` (standalone portable executable)
3. Launch ALUN. Audio playback, search, 3D Walkman controls, YouTube & Spotify playlist URL import, and offline MP3 downloads (`ffmpeg` + standalone `yt-dlp`) are built into the Windows installer and work out of the box.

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

ALUN communicates only with local loopback `127.0.0.1:8787` for audio proxying and disk backup, plus public catalog/lyrics endpoints (`YouTube` audio/catalog metadata, `Spotify` embed metadata for playlist imports, and `lrclib.net` for synced lyrics) when online.

## License

Released under the [MIT License](LICENSE).
