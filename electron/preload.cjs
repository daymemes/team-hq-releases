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

contextBridge.exposeInMainWorld('teamHqDiscord', {
  getStatus: () => ipcRenderer.invoke('discord:get-status'),
  configure: (applicationId) => ipcRenderer.invoke('discord:configure', applicationId),
  setContext: (context) => ipcRenderer.invoke('discord:set-context', context),
})

contextBridge.exposeInMainWorld('teamHqScrims', { openGankster: () => ipcRenderer.invoke('scrims:open-gankster') })
