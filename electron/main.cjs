const { app, BrowserWindow, shell, ipcMain, dialog, safeStorage } = require('electron')
const path = require('path')
const fs = require('fs')
const https = require('https')
const { spawn } = require('child_process')
const updateConfig = require('./update-config.cjs')
const setupDiscordPresence = require('./discord-presence.cjs')
const setupReplayWatcher = require('./replay-watcher.cjs')

if (!app.requestSingleInstanceLock()) app.quit()

let win
let availableUpdate = null
let downloadedInstaller = null
let ganksterWindow = null

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: '#07060b',
    title: 'TEAM HQ',
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#07060b', symbolColor: '#c4b5fd', height: 36 },
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('mailto:')) shell.openExternal(url)
    return { action: 'deny' }
  })
  if (process.env.VITE_DEV_SERVER_URL) win.loadURL(process.env.VITE_DEV_SERVER_URL)
  else win.loadFile(path.join(__dirname, '../dist/index.html'))
}

ipcMain.handle('scrims:open-gankster', async () => {
  try {
    if (ganksterWindow && !ganksterWindow.isDestroyed()) { ganksterWindow.focus(); return { ok: true } }
    ganksterWindow = new BrowserWindow({
      width: 1280, height: 860, minWidth: 900, minHeight: 650,
      title: 'Gankster · Rocket League Scrims', backgroundColor: '#0b0d10',
      autoHideMenuBar: true, parent: win && !win.isDestroyed() ? win : undefined,
      webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
    })
    ganksterWindow.webContents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('https://')) shell.openExternal(url)
      return { action: 'deny' }
    })
    ganksterWindow.on('closed', () => { ganksterWindow = null })
    await ganksterWindow.loadURL('https://rocketleague.gankster.gg/scrims')
    return { ok: true }
  } catch (error) {
    if (ganksterWindow && !ganksterWindow.isDestroyed()) ganksterWindow.close()
    ganksterWindow = null
    return { ok: false, message: error.message || 'Could not open Gankster.' }
  }
})

function versionParts(value) {
  return String(value || '').replace(/^v/i, '').split(/[.+-]/).slice(0, 3).map(n => Number.parseInt(n, 10) || 0)
}
function isNewer(candidate, current) {
  const a = versionParts(candidate)
  const b = versionParts(current)
  for (let i = 0; i < 3; i++) {
    if (a[i] > b[i]) return true
    if (a[i] < b[i]) return false
  }
  return false
}
function updaterConfigReady() {
  return Boolean(updateConfig.owner && updateConfig.repo &&
    updateConfig.owner !== 'YOUR_GITHUB_USERNAME' &&
    updateConfig.repo !== 'YOUR_REPOSITORY_NAME')
}

async function checkForUpdate() {
  const currentVersion = app.getVersion()
  if (!app.isPackaged) {
    return { status: 'unsupported', currentVersion, message: 'Update checks are available in the installed Windows release, not development mode.' }
  }
  if (process.platform !== 'win32' || process.env.PORTABLE_EXECUTABLE_DIR) {
    return { status: 'unsupported', currentVersion, message: 'In-app updates are supported by the installed Windows setup edition. The portable edition must be downloaded again manually.' }
  }
  if (!updaterConfigReady()) {
    return { status: 'not-configured', currentVersion, message: 'The update feed has not been connected yet. Configure electron/update-config.cjs and publish a GitHub Release.' }
  }
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(updateConfig.owner)}/${encodeURIComponent(updateConfig.repo)}/releases/latest`
  const response = await fetch(apiUrl, {
    headers: { 'User-Agent': 'TEAM-HQ-Updater', 'Accept': 'application/vnd.github+json' },
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new Error(`GitHub Releases returned ${response.status}. Check that the repository is public and the release exists.`)
  const release = await response.json()
  const assets = Array.isArray(release.assets) ? release.assets : []
  const installer = assets.find(a => /setup.*\.exe$/i.test(a.name) && !/portable/i.test(a.name))
    || assets.find(a => /\.exe$/i.test(a.name) && !/portable|blockmap/i.test(a.name))
  if (!installer || !installer.browser_download_url) {
    throw new Error('The latest GitHub Release does not contain a Windows setup .exe. Publish the TEAM HQ Setup installer asset.')
  }
  const latestVersion = String(release.tag_name || '').replace(/^v/i, '')
  availableUpdate = {
    version: latestVersion,
    name: release.name || `TEAM HQ ${latestVersion}`,
    notes: release.body || '',
    url: installer.browser_download_url,
    assetName: installer.name,
  }
  if (isNewer(latestVersion, currentVersion)) {
    return { status: 'available', currentVersion, latestVersion, releaseName: availableUpdate.name, notes: availableUpdate.notes, assetName: installer.name }
  }
  availableUpdate = null
  return { status: 'current', currentVersion, latestVersion, message: 'You are using the latest version.' }
}

function sendProgress(progress) {
  if (win && !win.isDestroyed()) win.webContents.send('updates:progress', progress)
}
function downloadFile(url, destination, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 8) return reject(new Error('Too many redirects while downloading the update.'))
    const request = https.get(url, {
      headers: { 'User-Agent': 'TEAM-HQ-Updater', 'Accept': 'application/octet-stream' },
    }, response => {
      const status = response.statusCode || 0
      if ([301, 302, 303, 307, 308].includes(status) && response.headers.location) {
        response.resume()
        return resolve(downloadFile(new URL(response.headers.location, url).toString(), destination, redirects + 1))
      }
      if (status !== 200) {
        response.resume()
        return reject(new Error(`Download failed with HTTP ${status}.`))
      }
      const total = Number(response.headers['content-length'] || 0)
      let received = 0
      const output = fs.createWriteStream(destination)
      response.on('data', chunk => {
        received += chunk.length
        sendProgress({ received, total, percent: total ? Math.round(received / total * 100) : null })
      })
      response.pipe(output)
      output.on('finish', () => output.close(() => resolve(destination)))
      output.on('error', error => { fs.unlink(destination, () => reject(error)) })
      response.on('error', error => { fs.unlink(destination, () => reject(error)) })
    })
    request.setTimeout(45000, () => request.destroy(new Error('Update download timed out.')))
    request.on('error', reject)
  })
}

ipcMain.handle('updates:get-version', () => ({ version: app.getVersion(), packaged: app.isPackaged }))
ipcMain.handle('updates:check', async () => {
  try { return await checkForUpdate() }
  catch (error) { return { status: 'error', currentVersion: app.getVersion(), message: error.message || 'Could not check for updates.' } }
})
ipcMain.handle('updates:download', async () => {
  try {
    if (!availableUpdate) {
      const check = await checkForUpdate()
      if (check.status !== 'available' || !availableUpdate) return { ok: false, message: check.message || 'No update is available.' }
    }
    const folder = path.join(app.getPath('userData'), 'updates')
    fs.mkdirSync(folder, { recursive: true })
    const target = path.join(folder, `TEAM-HQ-Setup-${availableUpdate.version}.exe`)
    downloadedInstaller = await downloadFile(availableUpdate.url, target)
    return { ok: true, version: availableUpdate.version, path: downloadedInstaller }
  } catch (error) {
    return { ok: false, message: error.message || 'The update could not be downloaded.' }
  }
})
ipcMain.handle('updates:install', async () => {
  if (!downloadedInstaller || !fs.existsSync(downloadedInstaller)) {
    return { ok: false, message: 'Download the update before installing it.' }
  }
  const installerPath = downloadedInstaller
  const installDirectory = path.dirname(app.getPath('exe'))
  // Start the installer only after TEAM HQ has fully exited so Windows can replace its files.
  app.once('will-quit', () => {
    try {
      const installer = spawn(installerPath, ['/S', `/D=${installDirectory}`], {
        detached: true, stdio: 'ignore', windowsHide: true,
      })
      installer.once('error', error => {
        try { require('electron').dialog.showErrorBox('TEAM HQ update failed', error.message) } catch {}
      })
      installer.unref()
    } catch (error) {
      try { require('electron').dialog.showErrorBox('TEAM HQ update failed', error.message || 'Could not launch the installer.') } catch {}
    }
  })
  app.quit()
  return { ok: true, restarting: true }
})

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus() } })
app.whenReady().then(() => {
  // Register the installed Windows app to launch automatically at user sign-in.
  // Skip development runs so `npm run dev` does not alter Windows startup settings.
  if (process.platform === 'win32' && app.isPackaged) {
    app.setLoginItemSettings({ openAtLogin: true, path: process.execPath })
  }
  setupDiscordPresence(app, ipcMain)
  createWindow()
  setupReplayWatcher({ app, ipcMain, safeStorage, dialog, getWindow: () => win })
})
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
