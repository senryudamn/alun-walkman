const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('alunDesktop', {
  isDesktop: true,
  ensureBackend: () => ipcRenderer.invoke('alun:ensure-backend'),
  toggleMiniDesklet: () => ipcRenderer.send('alun:toggle-mini'),
  setLocale: (locale) => ipcRenderer.send('alun:set-locale', locale),
  updatePresence: (payload) => ipcRenderer.send('alun:update-presence', payload),
  onMediaKey: (handler) => {
    const wrapped = (_evt, action) => handler(action);
    ipcRenderer.on('alun:media-key', wrapped);
    return () => ipcRenderer.removeListener('alun:media-key', wrapped);
  },
});
