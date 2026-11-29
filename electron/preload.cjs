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

contextBridge.exposeInMainWorld('teamHqReplays', {
  getStatus: () => ipcRenderer.invoke('replays:get-status'),
  setToken: token => ipcRenderer.invoke('replays:set-token', token),
  chooseFolder: () => ipcRenderer.invoke('replays:choose-folder'),
  setSession: session => ipcRenderer.invoke('replays:set-session', session),
  retryFailed: () => ipcRenderer.invoke('replays:retry-failed'),
  scanNow: () => ipcRenderer.invoke('replays:scan-now'),
  onStatus: callback => {
    const listener = (_event, status) => callback(status)
    ipcRenderer.on('replays:status', listener)
    return () => ipcRenderer.removeListener('replays:status', listener)
  },
})
