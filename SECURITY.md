# Security Policy

## Scope and Local Architecture

ALUN Walkman 3D runs entirely on your computer:

- **Electron isolation**: `BrowserWindow` runs with `contextIsolation: true` and `nodeIntegration: false`, exposing only a narrow preload bridge (`toggleMiniDesklet`, `setLocale`, `updatePresence`, and global media key listeners).
- **Loopback-only backend**: `server/sync-server.mjs` binds strictly to `127.0.0.1` (default port `8787`) and does not require cloud login, OAuth tokens, or remote user databases.
- **No third-party analytics**: Playback history for the December 26 Rewind summary and mixtapes are stored locally on your machine (`localStorage` and `~/Music/ALUN`).
- **Safe file handling**: Backup archives and media downloads sanitize filenames and restrict range streaming to local audio extensions inside the configured download folder.

## Supported Versions

Only the latest release on the `main` branch receives security updates.

## Reporting a Vulnerability

If you discover a security issue (for example, path traversal in `/api/local-library/*`, unsafe IPC exposure in `electron/preload.cjs`, or command-injection risk in media subprocesses):

1. **Do not** open a public issue with exploit details before a fix is available.
2. Report privately via **GitHub Security Advisories** ("Report a vulnerability" under the repository's **Security** tab), or open a brief contact note requesting a private channel if advisories are disabled.
3. Include affected files, reproduction steps, and expected vs. observed behavior.
