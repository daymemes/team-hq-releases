const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('teamHqUpdates', {
  getVersion: () => ipcRenderer.invoke('updates:get-version'),
  check: () => ipcRenderer.invoke('updates:check'),
  download: () => ipcRenderer.invoke('updates:download'),
  install: () => ipcRenderer.invoke('updates:install'),
  onProgress: (callback) => {
    const listener = (_event, progress) => callback(progress)
    ipcRenderer.on('updates:progress', listener)
    return () => ipcRenderer.removeListener('updates:progress', listener)
  },
})
