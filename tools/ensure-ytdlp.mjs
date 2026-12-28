/**
 * Ensures the standalone official yt-dlp binary exists inside build/bin/win32/yt-dlp.exe
 * so electron-builder bundles it into resources/bin/yt-dlp.exe automatically.
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const TARGET_DIR = path.join(ROOT, 'build', 'bin', 'win32');
const TARGET_EXE = path.join(TARGET_DIR, 'yt-dlp.exe');
const DOWNLOAD_URL =
  'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe';

async function main() {
  if (process.platform !== 'win32' && process.env.ALUN_FORCE_WIN_YTDLP !== '1') {
    console.log('Skipping Windows yt-dlp binary fetch on non-Windows host.');
    return;
  }

  if (fs.existsSync(TARGET_EXE)) {
    const stat = await fsp.stat(TARGET_EXE);
    // Standalone PyInstaller yt-dlp.exe is > 5 MB (never a 100 KB pip shim)
    if (stat.size > 5 * 1024 * 1024) {
      console.log(
        `yt-dlp standalone binary ready (${(stat.size / (1024 * 1024)).toFixed(1)} MB): ${TARGET_EXE}`
      );
      return;
    }
  }

  await fsp.mkdir(TARGET_DIR, { recursive: true });
  console.log(`Downloading standalone yt-dlp.exe from ${DOWNLOAD_URL}...`);
  const res = await fetch(DOWNLOAD_URL, {
    redirect: 'follow',
    headers: { 'User-Agent': 'ALUN-Walkman-Builder/0.2' },
  });
  if (!res.ok) {
    throw new Error(`Failed to download yt-dlp.exe: HTTP ${res.status}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 5 * 1024 * 1024) {
    throw new Error(`Downloaded yt-dlp.exe seems incomplete (${buf.length} bytes).`);
  }
  const tmpFile = `${TARGET_EXE}.tmp`;
  await fsp.writeFile(tmpFile, buf);
  await fsp.rename(tmpFile, TARGET_EXE);
  console.log(
    `Saved standalone yt-dlp.exe (${(buf.length / (1024 * 1024)).toFixed(1)} MB) -> ${TARGET_EXE}`
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
