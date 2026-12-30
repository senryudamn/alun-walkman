const { app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, nativeImage, session, shell, screen } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const net = require('node:net');
const { spawn } = require('node:child_process');

let mainWindow = null;
let miniWindow = null;
let tray = null;
let backendProc = null;
let isMiniDesklet = false;
let savedBounds = { width: 1280, height: 800 };
let currentLocale = 'id';
let latestPresence = {
  title: '',
  artist: '',
  coverUrl: '',
  isPlaying: false,
  currentTimeSec: 0,
  durationSec: 0,
  theme: 'dark',
  locale: 'id',
};

// Optional Discord Rich Presence via Windows local IPC pipe (no native addon required)
let discordPipe = null;
let discordHandshakeDone = false;
const DISCORD_CLIENT_ID = process.env.ALUN_DISCORD_CLIENT_ID || '1315000000000000000';

function sendDiscordFrame(op, data) {
  if (!discordPipe || discordPipe.destroyed) return;
  const payload = Buffer.from(JSON.stringify(data), 'utf8');
  const header = Buffer.alloc(8);
  header.writeInt32LE(op, 0);
  header.writeInt32LE(payload.length, 4);
  discordPipe.write(Buffer.concat([header, payload]));
}

function tryConnectDiscord() {
  if (discordPipe && !discordPipe.destroyed) return;
  try {
    const sock = net.connect('\\\\.\\pipe\\discord-ipc-0');
    sock.on('connect', () => {
      discordPipe = sock;
      sendDiscordFrame(0, { v: 1, client_id: DISCORD_CLIENT_ID });
      discordHandshakeDone = true;
    });
    sock.on('error', () => {
      discordHandshakeDone = false;
      discordPipe = null;
      sock.destroy();
    });
    sock.on('close', () => {
      discordHandshakeDone = false;
      discordPipe = null;
    });
  } catch {
    // Discord client not running; stay silent
  }
}

function updateDiscordActivity(trackState) {
  if (!discordHandshakeDone || !discordPipe || discordPipe.destroyed) {
    tryConnectDiscord();
    return;
  }
  try {
    const startSec = Math.max(0, Math.floor(Number(trackState.currentTimeSec || 0)));
    const totalSec = Math.max(0, Math.floor(Number(trackState.durationSec || 0)));
    const nowEpoch = Math.floor(Date.now() / 1000);
    const timestamps =
      trackState.isPlaying && totalSec > startSec
        ? {
            start: nowEpoch - startSec,
            end: nowEpoch + (totalSec - startSec),
          }
        : undefined;
    sendDiscordFrame(1, {
      cmd: 'SET_ACTIVITY',
      args: {
        pid: process.pid,
        activity: {
          details: trackState.title ? `Spinning ${trackState.title}` : 'ALUN Walkman 3D',
          state: trackState.artist
            ? `${trackState.artist} · ${trackState.isPlaying ? 'Side A Active' : 'Paused'}`
            : 'Cassette Deck Ready',
          ...(timestamps ? { timestamps } : {}),
          assets: {
            large_text: 'ALUN Walkman & Mixtape 3D',
          },
        },
      },
      nonce: String(Date.now()),
    });
  } catch {
    // Ignore pipe errors
  }
}

function isPortAlive(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/health`, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(800, () => {
      req.destroy();
      resolve(false);
    });
  });
}

let backendStartPromise = null;

function appendBackendLog(line) {
  try {
    const logPath = path.join(app.getPath('userData'), 'backend.log');
    fs.appendFileSync(logPath, `[${new Date().toISOString()}] ${line}\n`, 'utf8');
  } catch {
    // Ignore log errors
  }
}

async function ensureBackendServer() {
  if (await isPortAlive(8787)) return true;
  if (backendStartPromise) return backendStartPromise;

  backendStartPromise = (async () => {
    const unpackedEntry = app.isPackaged
      ? path.join(process.resourcesPath, 'app.asar.unpacked', 'server', 'sync-server.mjs')
      : '';
    const serverEntry =
      unpackedEntry && fs.existsSync(unpackedEntry)
        ? unpackedEntry
        : path.join(__dirname, '..', 'server', 'sync-server.mjs');

    let logFd = 'ignore';
    try {
      const logPath = path.join(app.getPath('userData'), 'backend.log');
      fs.mkdirSync(path.dirname(logPath), { recursive: true });
      logFd = fs.openSync(logPath, 'w');
    } catch {
      logFd = 'ignore';
    }

    appendBackendLog(`Starting backend: ${serverEntry} (resources=${process.resourcesPath || ''})`);

    const proc = spawn(process.execPath, [serverEntry], {
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: '1',
        ALUN_RESOURCES_DIR: process.resourcesPath || '',
        ALUN_ELECTRON_EXEC: process.execPath,
        ALUN_APP_VERSION: app.getVersion(),
        HOST: '127.0.0.1',
        PORT: '8787',
      },
      stdio: logFd === 'ignore' ? 'ignore' : ['ignore', logFd, logFd],
      windowsHide: true,
    });

    backendProc = proc;
    proc.on('exit', (code, signal) => {
      appendBackendLog(`Backend exited (code=${code}, signal=${signal})`);
      if (backendProc === proc) {
        backendProc = null;
      }
      if (typeof logFd === 'number') {
        try {
          fs.closeSync(logFd);
        } catch {
          // Ignore close error
        }
      }
    });

    for (let i = 0; i < 50; i += 1) {
      if (await isPortAlive(8787)) return true;
      if (proc.exitCode !== null) return false;
      await new Promise((r) => setTimeout(r, 200));
    }
    return await isPortAlive(8787);
  })().finally(() => {
    backendStartPromise = null;
  });

  return backendStartPromise;
}

function resolveAppIcon() {
  const pngCandidates = [
    path.join(__dirname, '..', 'build', 'icon.png'),
    path.join(__dirname, '..', 'public', 'icon-512.png'),
  ];
  for (const p of pngCandidates) {
    if (fs.existsSync(p)) {
      const img = nativeImage.createFromPath(p);
      if (!img.isEmpty()) return img;
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#181B20" stroke="#484F5D" stroke-width="1.5"/>
    <circle cx="25.5" cy="6.5" r="1.4" fill="#D86A3B"/>
    <path d="M10.8 21.2 L15 10.6 Q16 8.4 17 10.6 L21.2 21.2" stroke="#F2EFE9" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M7 16.4 H12 C14.2 16.4 14.6 13.8 16 13.8 C17.4 13.8 17.8 16.4 20 16.4 H25" stroke="#D86A3B" stroke-width="1.8" stroke-linecap="round" fill="none"/>
    <circle cx="10.8" cy="21.2" r="2.6" fill="#181B20" stroke="#F2EFE9" stroke-width="1.2"/>
    <circle cx="21.2" cy="21.2" r="2.6" fill="#181B20" stroke="#F2EFE9" stroke-width="1.2"/>
  </svg>`;
  return nativeImage.createFromDataURL(
    `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
  );
}

function buildLocalizedTrayMenu() {
  const isEn = currentLocale === 'en';
  return Menu.buildFromTemplate([
    {
      label: isEn ? 'Show ALUN' : 'Tampilkan ALUN',
      click: () => {
        mainWindow?.show();
        mainWindow?.focus();
      },
    },
    {
      label: isEn ? 'Play / Pause' : 'Putar / Jeda',
      click: () => mainWindow?.webContents.send('alun:media-key', 'play-pause'),
    },
    {
      label: isEn ? 'Next Track' : 'Lagu Berikutnya',
      click: () => mainWindow?.webContents.send('alun:media-key', 'next'),
    },
    {
      label: isEn ? 'Previous Track' : 'Lagu Sebelumnya',
      click: () => mainWindow?.webContents.send('alun:media-key', 'prev'),
    },
    { type: 'separator' },
    {
      label: isEn ? 'Toggle Mini Desklet' : 'Mode Mini Desklet',
      click: () => toggleMiniDeskletMode(),
    },
    {
      label: isEn ? 'Quit ALUN' : 'Keluar ALUN',
      click: () => app.quit(),
    },
  ]);
}

function createTaskbarOverlayBadge(playing) {
  const fill = playing ? '#C95B3C' : '#7C8F74';
  const glyph = playing
    ? '<polygon points="6,4 13,8 6,12" fill="#F6F2EA"/>'
    : '<rect x="5.5" y="4.5" width="2" height="7" fill="#F6F2EA"/><rect x="9.5" y="4.5" width="2" height="7" fill="#F6F2EA"/>';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7.5" fill="${fill}" stroke="#171412" stroke-width="1"/>${glyph}</svg>`;
  return nativeImage.createFromDataURL(
    `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
  );
}

function getAppPageUrl(hash = '') {
  const devUrl = process.env.ALUN_DEV_URL;
  if (devUrl) {
    return hash ? `${devUrl.replace(/#.*$/, '')}#${hash}` : devUrl;
  }
  const distHtml = path.join(__dirname, '..', 'dist', 'index.html');
  const fileUrl = `file://${distHtml.replace(/\\/g, '/')}`;
  return hash ? `${fileUrl}#${hash}` : fileUrl;
}

function ensureMiniWidgetWindow(showImmediately = true) {
  if (miniWindow && !miniWindow.isDestroyed()) {
    miniWindow.webContents.send('alun:widget-state', latestPresence);
    if (showImmediately) {
      miniWindow.showInactive();
    }
    return miniWindow;
  }

  const display = screen.getPrimaryDisplay();
  const wa = display.workArea;
  const w = 396;
  const h = 114;

  miniWindow = new BrowserWindow({
    width: w,
    height: h,
    x: wa.x + wa.width - w - 16,
    y: wa.y + wa.height - h - 16,
    frame: false,
    transparent: true,
    resizable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  miniWindow.setAlwaysOnTop(true, 'floating');
  void miniWindow.loadURL(getAppPageUrl('mini'));
  miniWindow.webContents.once('did-finish-load', () => {
    if (!miniWindow || miniWindow.isDestroyed()) return;
    miniWindow.webContents.send('alun:widget-state', latestPresence);
    if (showImmediately) {
      miniWindow.showInactive();
    }
  });
  miniWindow.on('closed', () => {
    miniWindow = null;
  });
  return miniWindow;
}

function hideMiniWidgetWindow() {
  if (miniWindow && !miniWindow.isDestroyed()) {
    miniWindow.hide();
  }
}

function toggleMiniDeskletMode() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (miniWindow && !miniWindow.isDestroyed() && miniWindow.isVisible()) {
    hideMiniWidgetWindow();
    isMiniDesklet = false;
    return;
  }
  ensureMiniWidgetWindow(true);
  isMiniDesklet = true;
}

async function createMainWindow() {
  await ensureBackendServer();

  const appIcon = resolveAppIcon();

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 500,
    minHeight: 300,
    title: 'ALUN: Walkman & Mixtape 3D',
    icon: appIcon,
    backgroundColor: '#171412',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.on('minimize', () => {
    if (latestPresence.title || latestPresence.isPlaying) {
      ensureMiniWidgetWindow(true);
    }
  });

  mainWindow.on('restore', () => {
    hideMiniWidgetWindow();
    isMiniDesklet = false;
  });

  mainWindow.on('show', () => {
    if (!mainWindow?.isMinimized()) {
      hideMiniWidgetWindow();
      isMiniDesklet = false;
    }
  });

  mainWindow.on('closed', () => {
    if (miniWindow && !miniWindow.isDestroyed()) {
      miniWindow.destroy();
    }
    miniWindow = null;
    mainWindow = null;
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['*://www.youtube.com/*', '*://www.youtube-nocookie.com/*'] },
    (details, callback) => {
      const headers = { ...details.requestHeaders };
      if (!headers.Referer && !headers.referer) {
        headers.Referer = 'http://127.0.0.1:8787/';
      }
      callback({ requestHeaders: headers });
    }
  );

  const devUrl = process.env.ALUN_DEV_URL;
  if (devUrl) {
    await mainWindow.loadURL(devUrl);
  } else {
    const distHtml = path.join(__dirname, '..', 'dist', 'index.html');
    await mainWindow.loadFile(distHtml);
  }

  tray = new Tray(appIcon.resize({ width: 24, height: 24 }));
  tray.setToolTip('ALUN Walkman & Mixtape 3D');
  tray.setContextMenu(buildLocalizedTrayMenu());
  tray.on('double-click', () => mainWindow?.show());

  globalShortcut.register('MediaPlayPause', () => {
    mainWindow?.webContents.send('alun:media-key', 'play-pause');
  });
  globalShortcut.register('MediaNextTrack', () => {
    mainWindow?.webContents.send('alun:media-key', 'next');
  });
  globalShortcut.register('MediaPreviousTrack', () => {
    mainWindow?.webContents.send('alun:media-key', 'prev');
  });

  tryConnectDiscord();
}

ipcMain.on('alun:toggle-mini', () => {
  toggleMiniDeskletMode();
});

ipcMain.handle('alun:ensure-backend', async () => {
  return await ensureBackendServer();
});

ipcMain.on('alun:set-locale', (_evt, locale) => {
  if (locale === 'en' || locale === 'id') {
    currentLocale = locale;
    if (tray) {
      tray.setContextMenu(buildLocalizedTrayMenu());
    }
  }
});

ipcMain.on('alun:update-presence', (_evt, payload) => {
  latestPresence = {
    ...latestPresence,
    ...(payload || {}),
  };
  if (tray && payload?.title) {
    const stateTxt = payload.isPlaying ? '▶' : '❚❚';
    tray.setToolTip(`ALUN ${stateTxt}: ${payload.title} - ${payload.artist || ''}`);
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (payload?.title) {
      const prefix = payload.isPlaying ? '▶' : '❚❚';
      mainWindow.setTitle(`${prefix} ${payload.title} · ${payload.artist || 'ALUN'} — ALUN`);
      if (process.platform === 'win32') {
        try {
          mainWindow.setOverlayIcon(
            createTaskbarOverlayBadge(Boolean(payload.isPlaying)),
            payload.isPlaying ? 'Sedang memutar musik' : 'Jeda'
          );
        } catch {
          // Ignore overlay icon error
        }
      }
    } else {
      mainWindow.setTitle('ALUN: Walkman & Mixtape 3D');
      if (process.platform === 'win32') {
        try {
          mainWindow.setOverlayIcon(null, '');
        } catch {
          // Ignore
        }
      }
    }
  }
  if (miniWindow && !miniWindow.isDestroyed()) {
    miniWindow.webContents.send('alun:widget-state', latestPresence);
  }
  updateDiscordActivity(payload || {});
});

ipcMain.on('alun:widget-action', (_evt, action) => {
  if (action === 'restore') {
    hideMiniWidgetWindow();
    isMiniDesklet = false;
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
    return;
  }
  if (action === 'close') {
    hideMiniWidgetWindow();
    isMiniDesklet = false;
    return;
  }
  if (action === 'play-pause' || action === 'next' || action === 'prev') {
    mainWindow?.webContents.send('alun:media-key', action);
  }
});

ipcMain.handle('alun:get-widget-state', () => latestPresence);

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => void createMainWindow());
}

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (backendProc && !backendProc.killed) {
    backendProc.kill();
  }
  if (discordPipe && !discordPipe.destroyed) {
    discordPipe.destroy();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
