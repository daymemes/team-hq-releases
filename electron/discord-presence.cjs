const net = require('net')
const fs = require('fs')
const path = require('path')

module.exports = function setupDiscordPresence(app, ipcMain) {
  const configPath = path.join(app.getPath('userData'), 'discord-presence.json')
  let applicationId = ''
  let socket = null
  let connected = false
  let ready = false
  let buffer = Buffer.alloc(0)
  let context = { page: 'Overview', teamName: 'your team', playerName: 'A player' }
  const startedAt = Math.floor(Date.now() / 1000)

  try {
    const saved = JSON.parse(fs.readFileSync(configPath, 'utf8'))
    applicationId = String(saved.applicationId || '').trim()
  } catch {}

  function packet(opcode, payload) {
    const body = Buffer.from(JSON.stringify(payload))
    const header = Buffer.alloc(8)
    header.writeUInt32LE(opcode, 0)
    header.writeUInt32LE(body.length, 4)
    return Buffer.concat([header, body])
  }

  function status() {
    return { enabled: Boolean(applicationId), connected, applicationId }
  }

  function disconnect() {
    ready = false
    connected = false
    if (socket) {
      const old = socket
      socket = null
      old.removeAllListeners()
      old.destroy()
    }
  }

  function sendActivity() {
    if (!socket || !ready || !connected) return
    const pageLabels = {
      dashboard: 'Viewing team overview',
      roster: 'Managing the roster',
      availability: 'Planning availability',
      schedule: 'Checking the team schedule',
      tasks: 'Working through team tasks',
      announcements: 'Reading team announcements',
      profile: 'Editing player profile',
      settings: 'Managing team settings',
    }
    const details = pageLabels[context.page] || 'Using TEAM HQ'
    const team = String(context.teamName || 'your team').slice(0, 120)
    const player = String(context.playerName || 'A player').slice(0, 120)
    const activity = {
      details,
      state: `\u2022 ${team} · ${player}`.slice(0, 128),
      timestamps: { start: startedAt },
      instance: false,
    }
    try { socket.write(packet(1, { pid: process.pid, activity })) } catch { disconnect() }
  }

  function connectPipe(index = 0) {
    if (!applicationId || socket) return
    if (index > 9) { connected = false; return }
    const pipePath = `\\\\?\\pipe\\discord-ipc-${index}`
    const candidate = net.createConnection(pipePath)
    socket = candidate
    candidate.on('connect', () => {
      candidate.write(packet(0, { v: 1, client_id: applicationId }))
    })
    candidate.on('data', chunk => {
      buffer = Buffer.concat([buffer, chunk])
      while (buffer.length >= 8) {
        const opcode = buffer.readUInt32LE(0)
        const length = buffer.readUInt32LE(4)
        if (buffer.length < 8 + length) break
        const body = buffer.subarray(8, 8 + length)
        buffer = buffer.subarray(8 + length)
        if (opcode === 1) {
          try {
            const message = JSON.parse(body.toString('utf8'))
            if (message.evt === 'READY') {
              ready = true
              connected = true
              sendActivity()
            }
          } catch {}
        }
      }
    })
    candidate.on('error', () => {
      if (socket === candidate) {
        socket = null
        connected = false
        ready = false
        candidate.destroy()
        if (index < 9) connectPipe(index + 1)
      }
    })
    candidate.on('close', () => {
      if (socket === candidate) socket = null
      connected = false
      ready = false
    })
  }

  function configure(id) {
    const clean = String(id || '').trim()
    if (clean && !/^\d{10,25}$/.test(clean)) {
      return { ok: false, message: 'That does not look like a Discord Application ID. Copy the numeric Application ID from the Developer Portal.' }
    }
    applicationId = clean
    try { fs.writeFileSync(configPath, JSON.stringify({ applicationId }, null, 2), 'utf8') }
    catch (error) { return { ok: false, message: error.message || 'Could not save Discord settings.' } }
    disconnect()
    if (applicationId) connectPipe()
    return { ok: true, ...status(), message: applicationId ? 'Saved. Make sure the Discord desktop app is running.' : 'Discord presence disabled.' }
  }

  function setContext(next) {
    if (next && typeof next === 'object') {
      context = {
        page: String(next.page || 'dashboard').slice(0, 40),
        teamName: String(next.teamName || 'your team').slice(0, 120),
        playerName: String(next.playerName || 'A player').slice(0, 120),
      }
    }
    if (applicationId && !socket) connectPipe()
    else sendActivity()
    return status()
  }

  ipcMain.handle('discord:get-status', () => status())
  ipcMain.handle('discord:configure', (_event, id) => configure(id))
  ipcMain.handle('discord:set-context', (_event, next) => setContext(next))
  if (applicationId) connectPipe()
  const retryTimer = setInterval(() => {
    if (applicationId && !socket) connectPipe()
  }, 5000)
  app.on('before-quit', () => { clearInterval(retryTimer); disconnect() })

  return { status, setContext, disconnect }
}
