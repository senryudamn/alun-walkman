# ALUN: Walkman & Mixtape 3D

ALUN is a desktop music player built with React, Three.js, Web Audio DSP, and Electron. It pairs a tactile TPS-L2 inspired 3D Walkman deck with cassette rack management, online catalog search, YouTube and Spotify playlist URL import, synchronized J-Card lyrics, and offline desktop downloads.

![ALUN Walkman 3D Desktop Player](docs/preview.png)

## Highlights

- **Interactive 3D Walkman & 360° Cassette Inspector**: Clickable 3D transport keys (`PLAY`, `STOP`, `REW`, `FF`, and top-left `HOTLINE` eject) with studio lighting (`RoomEnvironment`), rotatable cassette inspection, and custom SVG/PNG shell skins.
- **Official Catalog Search & Recommendations**: Prioritizes official studio tracks and surfaces curated picks by genre, mood, and favorite artists.
- **YouTube & Spotify Playlist URL Import**: Paste public YouTube playlist links, Spotify playlist/album/track links, or plain CSV/text track lists directly inside **Find Music / Cari Lagu**.
- **Offline PC Library & Backup Vault**: Saves tracks into `~/Music/ALUN` (with bundled `ffmpeg-static` audio conversion and embedded artwork), plus `.alun.json` and `.zip` backup/restore.
- **J-Card Synced Lyrics & Studio DSP**: Auto-fetches synced lyrics from LRCLIB, includes a 10-band EQ, tape warmth filter, room ambience mixer, sleep timer, and Side A / Side B Mixtape PNG J-Card export.
- **Bilingual Interface (`ID` / `EN`) & Dual Themes**: Switch instantly between Indonesian and English, and between **Studio Slate (Dark)** and **Paper Press (Light)** finishes.
- **December 26 Rewind**: Tracks actual listening minutes locally and unlocks a printable Rewind summary card.

## Desktop Installation (Windows)

### Option 1: Download Installer from Releases

1. Open the **Releases** page on GitHub.
2. Download either:
   - `ALUN-Walkman-3D-<version>-win-x64.exe` (standard Windows installer with Start Menu and Desktop shortcuts)
   - `ALUN-Walkman-3D-<version>-portable-x64.exe` (standalone portable executable)
3. Launch ALUN. Audio playback, search, 3D Walkman controls, and `ffmpeg` offline MP3 conversion work right out of the box.
4. *(Optional for YouTube playlist URL import)* Install `yt-dlp` on your system if you plan to import YouTube playlist URLs:
   ```powershell
   winget install yt-dlp.yt-dlp
   ```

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
└── tools/                 # SVG-to-PNG/ICO desktop icon rasterizer
```

## Network Dependencies

ALUN communicates only with local loopback `127.0.0.1:8787` for audio proxying and disk backup, plus public catalog/lyrics endpoints (`YouTube` audio/catalog metadata, `Spotify` embed metadata for playlist imports, and `lrclib.net` for synced lyrics) when online.

## License

Released under the [MIT License](LICENSE).
