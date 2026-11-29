const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const API = 'https://ballchasing.com/api'
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const clean = value => String(value || '').trim().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')

module.exports = function setupReplayWatcher({ app, ipcMain, safeStorage, dialog, getWindow }) {
  const userDir = app.getPath('userData')
  const queuePath = path.join(userDir, 'replay-import-queue.json')
  const tokenPath = path.join(userDir, 'ballchasing-token.bin')
  const folderPath = path.join(userDir, 'replay-folder.json')
  const defaultFolder = path.join(app.getPath('documents'), 'My Games', 'Rocket League', 'TAGame', 'Demos')
  let folder = defaultFolder
  let session = null
  let timer = null
  let working = false
  let queue = []
  let lastError = null

  try {
    const savedFolder = JSON.parse(fs.readFileSync(folderPath, 'utf8'))
    if (savedFolder && typeof savedFolder.path === 'string') folder = savedFolder.path
  } catch {}
  try {
    const savedQueue = JSON.parse(fs.readFileSync(queuePath, 'utf8'))
    if (Array.isArray(savedQueue)) queue = savedQueue
  } catch {}

  function tokenAvailable() {
    return safeStorage.isEncryptionAvailable() && fs.existsSync(tokenPath)
  }
  function getToken() {
    if (!tokenAvailable()) return ''
    try { return safeStorage.decryptString(fs.readFileSync(tokenPath)) } catch { return '' }
  }
  function saveQueue() {
    fs.mkdirSync(userDir, { recursive: true })
    const temp = queuePath + '.tmp'
    fs.writeFileSync(temp, JSON.stringify(queue, null, 2))
    fs.renameSync(temp, queuePath)
  }
  function emit(event, payload) {
    const win = getWindow()
    if (win && !win.isDestroyed()) win.webContents.send(event, payload)
  }
  function status() {
    return {
      folder,
      folderExists: fs.existsSync(folder),
      tokenConfigured: tokenAvailable(),
      connected: Boolean(session && session.accessToken && session.teamId),
      pending: queue.filter(x => ['queued', 'uploading', 'processing', 'retrying'].includes(x.status)).length,
      imported: queue.filter(x => x.status === 'imported').length,
      failed: queue.filter(x => ['failed', 'review'].includes(x.status)).length,
      lastError,
      recent: queue.slice(-12).reverse().map(({ id, filename, status: state, replayUrl, error, updatedAt }) => ({
        id, filename, status: state, replayUrl, error, updatedAt,
      })),
    }
  }
  function publishStatus() { emit('replays:status', status()) }
  function update(item, patch) {
    Object.assign(item, patch, { updatedAt: new Date().toISOString() })
    saveQueue()
    publishStatus()
  }

  async function chooseFolder() {
    const result = await dialog.showOpenDialog(getWindow(), {
      title: 'Choose Rocket League replay folder',
      defaultPath: folder,
      properties: ['openDirectory'],
    })
    if (result.canceled || !result.filePaths[0]) return { ok: false, canceled: true }
    folder = result.filePaths[0]
    fs.writeFileSync(folderPath, JSON.stringify({ path: folder }))
    publishStatus()
    return { ok: true, folder }
  }

  async function setToken(value) {
    const token = String(value || '').trim()
    if (!token) return { ok: false, message: 'Paste a Ballchasing API token first.' }
    if (!safeStorage.isEncryptionAvailable()) {
      return { ok: false, message: 'Windows secure storage is unavailable. TEAM HQ will not store this token insecurely.' }
    }
    const response = await fetch(API + '/', {
      headers: { Authorization: token, Accept: 'application/json' },
      signal: AbortSignal.timeout(12000),
    })
    if (!response.ok) return { ok: false, message: response.status === 401 ? 'That API token was rejected.' : 'Ballchasing returned HTTP ' + response.status + '.' }
    fs.writeFileSync(tokenPath, safeStorage.encryptString(token), { mode: 0o600 })
    publishStatus()
    return { ok: true }
  }

  function configureSession(value) {
    if (!value || typeof value !== 'object') { session = null; publishStatus(); return { ok: true } }
    const url = String(value.supabaseUrl || '').replace(/\/+$/, '')
    if (!/^https:\/\/[^/]+$/.test(url) || !value.accessToken || !value.teamId || !value.userId) {
      session = null
      return { ok: false, message: 'The signed-in team session is incomplete.' }
    }
    const playerNames = Array.isArray(value.playerNames) ? [...new Set(value.playerNames.map(clean).filter(Boolean))] : []
    const rosterChanged = !session || JSON.stringify(session.playerNames) !== JSON.stringify(playerNames) || session.teamId !== String(value.teamId)
    session = {
      supabaseUrl: url,
      anonKey: String(value.anonKey || ''),
      accessToken: String(value.accessToken),
      teamId: String(value.teamId),
      userId: String(value.userId),
      playerNames,
    }
    // Keep pending items aligned with the live roster. A held replay is reconsidered
    // only when the roster changes, avoiding repeated API polling.
    if (rosterChanged) {
      for (const item of queue) {
        if (item.status === 'review') item.status = 'queued'
        if (!['imported', 'failed'].includes(item.status)) item.playerNames = playerNames
      }
      saveQueue()
    }
    publishStatus()
    void processQueue()
    return { ok: true }
  }

  function findTeamSide(data, knownNames) {
    const names = [...new Set((knownNames || (session ? session.playerNames : [])).map(clean).filter(Boolean))]
    const teamSize = Number(data.team_size || 3)
    if (!Number.isInteger(teamSize) || teamSize < 2) return null
    if (names.length < teamSize) return null

    const blue = (data.blue && data.blue.players || []).map(p => clean(p.name))
    const orange = (data.orange && data.orange.players || []).map(p => clean(p.name))
    const blueComplete = blue.length === teamSize && blue.every(name => name && names.includes(name))
    const orangeComplete = orange.length === teamSize && orange.every(name => name && names.includes(name))
    // Exactly one side must be a complete, roster-verified lineup.
    if (blueComplete === orangeComplete) return null
    return blueComplete ? 'blue' : 'orange'
  }

  async function importDetails(item, data) {
    if (!session) throw new Error('Waiting for a signed-in TEAM HQ team.')
    const side = findTeamSide(data, item.playerNames)
    if (!side) {
      const error = new Error('Held for review: neither side is a complete ' + Number(data.team_size || 3) + '-player lineup made entirely of registered TEAM HQ players/substitutes. Check each player’s Rocket League username and roster role.')
      error.review = true
      throw error
    }
    const own = data[side]
    const opposing = data[side === 'blue' ? 'orange' : 'blue']
    const ourGoals = own && Number.isFinite(Number(own.goals)) ? Number(own.goals) : null
    const opponentGoals = opposing && Number.isFinite(Number(opposing.goals)) ? Number(opposing.goals) : null
    const result = ourGoals === null || opponentGoals === null ? 'unknown' : ourGoals > opponentGoals ? 'win' : ourGoals < opponentGoals ? 'loss' : 'unknown'
    const replayId = data.id || item.replayId
    const record = {
      team_id: item.teamId || session.teamId,
      ballchasing_replay_id: replayId,
      local_sha256: item.id,
      replay_url: 'https://ballchasing.com/replay/' + replayId,
      title: data.title || item.filename.replace(/\.replay$/i, ''),
      match_date: data.date || null,
      playlist_id: data.playlist_id || null,
      playlist_name: data.playlist_name || data.playlist_id || null,
      map_name: data.map_name || data.map_code || null,
      duration: Number.isFinite(Number(data.duration)) ? Math.round(Number(data.duration)) : null,
      overtime: Boolean(data.overtime),
      team_size: Number.isFinite(Number(data.team_size)) ? Number(data.team_size) : null,
      blue_name: data.blue && data.blue.name || null,
      orange_name: data.orange && data.orange.name || null,
      blue_goals: Number.isFinite(Number(data.blue && data.blue.goals)) ? Number(data.blue.goals) : null,
      orange_goals: Number.isFinite(Number(data.orange && data.orange.goals)) ? Number(data.orange.goals) : null,
      our_team_color: side,
      our_goals: ourGoals,
      opponent_goals: opponentGoals,
      result,
      opponent_name: (opposing && opposing.name) || (side ? 'Unknown opponent' : 'Unmatched teams'),
      imported_by: item.userId || session.userId,
      raw_data: data,
    }
    const url = session.supabaseUrl + '/rest/v1/team_matches?on_conflict=team_id%2Clocal_sha256'
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        apikey: session.anonKey,
        Authorization: 'Bearer ' + session.accessToken,
        'Content-Type': 'application/json',
        Prefer: 'resolution=ignore-duplicates,return=minimal',
      },
      body: JSON.stringify(record),
      signal: AbortSignal.timeout(20000),
    })
    if (!response.ok) {
      const body = await response.text()
      throw new Error('TEAM HQ database import failed (' + response.status + '): ' + body.slice(0, 220))
    }
    return { side, result, opponent: record.opponent_name, replayUrl: record.replay_url }
  }

  async function processItem(item) {
    const token = getToken()
    if (!token) throw new Error('Add a Ballchasing API token in Match Imports settings.')
    if (!session) throw new Error('Waiting for a signed-in TEAM HQ team.')
    if (item.userId && item.userId !== session.userId) throw new Error('This replay is queued for a different TEAM HQ account. Sign back into that account to finish importing it.')
    if (!item.teamId) item.teamId = session.teamId
    if (!item.userId) item.userId = session.userId
    if (!item.playerNames || !item.playerNames.length) item.playerNames = session.playerNames
    if (!item.replayId) {
      update(item, { status: 'uploading', error: null })
      const bytes = fs.readFileSync(item.path)
      const form = new FormData()
      form.append('file', new Blob([bytes], { type: 'application/octet-stream' }), item.filename)
      const response = await fetch(API + '/v2/upload?visibility=unlisted', {
        method: 'POST',
        headers: { Authorization: token },
        body: form,
        signal: AbortSignal.timeout(90000),
      })
      const body = await response.json().catch(() => ({}))
      if (response.status !== 201 && response.status !== 409) {
        const error = new Error(body.error || 'Ballchasing upload failed (HTTP ' + response.status + ').')
        error.retryAfter = response.status === 429 ? Number(response.headers.get('retry-after') || 30) * 1000 : null
        error.permanent = [400, 401, 403].includes(response.status)
        throw error
      }
      if (!body.id) throw new Error('Ballchasing reports a duplicate but did not return a replay ID. It cannot be imported automatically.')
      update(item, { replayId: body.id, replayUrl: body.location || ('https://ballchasing.com/replay/' + body.id), status: 'processing' })
    }

    const detail = await fetch(API + '/replays/' + encodeURIComponent(item.replayId), {
      headers: { Authorization: token, Accept: 'application/json' },
      signal: AbortSignal.timeout(15000),
    })
    if (detail.status === 429) {
      const error = new Error('Ballchasing is rate limiting replay processing checks.')
      error.retryAfter = Number(detail.headers.get('retry-after') || 30) * 1000
      throw error
    }
    if (!detail.ok) throw new Error('Could not read replay details (HTTP ' + detail.status + ').')
    const data = await detail.json()
    if (data.status === 'pending') {
      const error = new Error('Ballchasing is still processing this replay.')
      error.retryAfter = 15000
      throw error
    }
    if (data.status === 'failed') {
      const error = new Error('Ballchasing could not process this replay file.')
      error.permanent = true
      throw error
    }
    const imported = await importDetails(item, data)
    update(item, { status: 'imported', error: null, ...imported })
  }

  async function stableFile(file) {
    let previous = -1
    let stable = 0
    for (let i = 0; i < 12; i++) {
      await sleep(1500)
      let size
      try { size = fs.statSync(file).size } catch { return false }
      if (size > 0 && size === previous) stable++
      else stable = 0
      if (stable >= 2) return true
      previous = size
    }
    return false
  }

  async function addFile(file) {
    if (!file.toLowerCase().endsWith('.replay')) return
    if (queue.some(item => item.path === file && item.status !== 'failed')) return
    if (!await stableFile(file)) return
    let hash
    try { hash = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') } catch { return }
    if (queue.some(item => item.id === hash)) return
    queue.push({
      id: hash, path: file, filename: path.basename(file), status: 'queued',
      teamId: session && session.teamId || null,
      userId: session && session.userId || null,
      playerNames: session && session.playerNames || [],
      attempts: 0, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      replayId: null, replayUrl: null, error: null,
    })
    saveQueue()
    publishStatus()
    void processQueue()
  }

  async function scan() {
    if (!fs.existsSync(folder)) return
    let files
    try { files = fs.readdirSync(folder, { withFileTypes: true }).filter(entry => entry.isFile() && /\.replay$/i.test(entry.name)) } catch { return }
    const cutoff = Date.now() - 20 * 60 * 1000
    const recent = files.map(entry => path.join(folder, entry.name)).filter(file => {
      try { return fs.statSync(file).mtimeMs >= cutoff } catch { return false }
    }).slice(0, 20)
    for (const file of recent) {
      if (!queue.some(item => item.path === file || item.filename === path.basename(file))) void addFile(file)
    }
  }

  async function processQueue() {
    if (working || !session || !getToken()) return
    working = true
    try {
      for (const item of queue) {
        if (['imported', 'failed'].includes(item.status)) continue
        if (item.nextAttemptAt && new Date(item.nextAttemptAt).getTime() > Date.now()) continue
        try {
          if (item.userId && item.userId !== session.userId) continue
          await processItem(item)
          item.attempts = 0
          delete item.nextAttemptAt
          lastError = null
          saveQueue()
        } catch (error) {
          item.attempts = (item.attempts || 0) + 1
          if (error.review) {
            update(item, { status: 'review', error: error.message, nextAttemptAt: null })
            continue
          }
          const permanent = error.permanent || item.attempts >= 8
          const delay = error.retryAfter || Math.min(5 * 60 * 1000, 5000 * (2 ** Math.min(item.attempts, 6)))
          update(item, {
            status: permanent ? 'failed' : 'retrying',
            error: error.message || 'Replay import failed.',
            nextAttemptAt: permanent ? null : new Date(Date.now() + delay).toISOString(),
          })
          lastError = error.message || 'Replay import failed.'
        }
      }
    } finally {
      working = false
      publishStatus()
    }
  }

  ipcMain.handle('replays:get-status', () => status())
  ipcMain.handle('replays:set-token', (_event, value) => setToken(value))
  ipcMain.handle('replays:choose-folder', () => chooseFolder())
  ipcMain.handle('replays:set-session', (_event, value) => configureSession(value))
  ipcMain.handle('replays:retry-failed', () => {
    for (const item of queue) if (item.status === 'failed') {
      item.status = 'queued'; item.attempts = 0; item.error = null; item.nextAttemptAt = null
    }
    saveQueue(); publishStatus(); void processQueue()
    return { ok: true }
  })
  ipcMain.handle('replays:scan-now', async () => { await scan(); void processQueue(); return status() })

  timer = setInterval(() => { void scan(); void processQueue() }, 8000)
  void scan()
  publishStatus()
  app.on('will-quit', () => { if (timer) clearInterval(timer) })
}
