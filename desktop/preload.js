const { contextBridge, ipcRenderer } = require('electron');

// Minimal, strictly scoped read-only bridge; no Node or unrestricted Electron APIs exposed.
contextBridge.exposeInMainWorld('investraDesktop', {
  isElectron: true,
  platform: process.platform,
  getBackendStatus: () => ipcRenderer.invoke('investra:get-backend-status'),
  getStoragePaths: () => ipcRenderer.invoke('investra:get-storage-paths'),
  restoreBackup: (filename) => ipcRenderer.invoke('investra:restore-backup', filename),
});
