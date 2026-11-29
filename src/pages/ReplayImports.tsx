import { useEffect, useState } from 'react'
import { CheckCircle2, CircleAlert, FolderOpen, KeyRound, RefreshCw, UploadCloud, Wifi, WifiOff } from 'lucide-react'
import { PageHeader } from '../components/ui'
type ReplayImportStatus = {
  folder: string; folderExists: boolean; tokenConfigured: boolean; connected: boolean
  pending: number; imported: number; failed: number; lastError: string | null
  recent: Array<{ id: string; filename: string; status: string; replayUrl: string | null; error: string | null; updatedAt: string }>
}
const empty: ReplayImportStatus = {
  folder: '', folderExists: false, tokenConfigured: false, connected: false,
  pending: 0, imported: 0, failed: 0, lastError: null, recent: [],
}

export default function ReplayImports() {
  const [status, setStatus] = useState<ReplayImportStatus>(empty)
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    if (!window.teamHqReplays) return
    void window.teamHqReplays.getStatus().then(setStatus)
    return window.teamHqReplays.onStatus(setStatus)
  }, [])

  async function saveToken() {
    if (!token.trim() || !window.teamHqReplays) return
    setBusy(true); setMessage(null)
    const result = await window.teamHqReplays.setToken(token.trim())
    setBusy(false)
    setMessage(result.ok
      ? { ok: true, text: 'Ballchasing connected. Your token is encrypted on this PC.' }
      : { ok: false, text: result.message || 'Could not save the token.' })
    if (result.ok) setToken('')
    setStatus(await window.teamHqReplays.getStatus())
  }

  async function chooseFolder() {
    if (!window.teamHqReplays) return
    const result = await window.teamHqReplays.chooseFolder()
    if (result.ok) setMessage({ ok: true, text: 'Replay folder updated.' })
    setStatus(await window.teamHqReplays.getStatus())
  }

  async function scan() {
    if (!window.teamHqReplays) return
    setBusy(true)
    setStatus(await window.teamHqReplays.scanNow())
    setBusy(false)
  }

  const tone = (state: string) => state === 'imported' ? 'text-emerald-300' : state === 'failed' ? 'text-red-300' : ['retrying', 'review'].includes(state) ? 'text-amber-300' : 'text-violet-300'

  return <>
    <PageHeader title="Replay imports" sub="TEAM HQ checks saved replays against your live roster before adding them to team results." />
    <div className="grid grid-cols-3 gap-3 mb-5">
      <div className="panel p-4"><div className="label">Queued / processing</div><div className="font-display text-3xl text-white font-bold mt-2">{status.pending}</div></div>
      <div className="panel p-4"><div className="label">Imported on this PC</div><div className="font-display text-3xl text-emerald-300 font-bold mt-2">{status.imported}</div></div>
      <div className="panel p-4"><div className="label">Needs attention</div><div className="font-display text-3xl text-red-300 font-bold mt-2">{status.failed}</div></div>
    </div>

    <section className="panel p-5 mb-4">
      <div className="flex items-start justify-between gap-4">
        <div><div className="flex items-center gap-2 text-white font-semibold"><KeyRound size={17} className="text-violet-300"/>Ballchasing connection</div><p className="text-xs text-slate-500 mt-1 max-w-2xl">Your API token is encrypted using Windows secure storage and never sent to the TEAM HQ database or frontend storage.</p></div>
        <div className={status.tokenConfigured ? 'text-emerald-300 text-xs flex items-center gap-1' : 'text-amber-300 text-xs flex items-center gap-1'}>{status.tokenConfigured ? <CheckCircle2 size={15}/> : <CircleAlert size={15}/>} {status.tokenConfigured ? 'Connected' : 'Not connected'}</div>
      </div>
      <div className="flex gap-2 mt-4">
        <input className="input flex-1" type="password" autoComplete="off" placeholder={status.tokenConfigured ? 'Token saved · enter a new token to replace it' : 'Paste your Ballchasing API token'} value={token} onChange={e => setToken(e.target.value)} />
        <button className="btn-primary" disabled={busy || !token.trim()} onClick={() => void saveToken()}>{busy ? 'Checking…' : 'Connect'}</button>
      </div>
      <a className="text-xs text-violet-300 hover:text-white inline-block mt-3" href="https://ballchasing.com/account" target="_blank" rel="noreferrer">Open Ballchasing account settings ↗</a>
      {message && <div className={'text-xs mt-3 ' + (message.ok ? 'text-emerald-300' : 'text-red-300')}>{message.text}</div>}
    </section>

    <section className="panel p-5 mb-4">
      <div className="flex items-center gap-2 text-white font-semibold"><FolderOpen size={17} className="text-violet-300"/>Rocket League replay folder</div>
      <p className="text-xs text-slate-500 mt-1">The default Windows Documents replay folder is detected automatically. Choose another folder if Rocket League stores your replays elsewhere.</p>
      <div className="rounded-xl border border-line bg-ink px-3 py-3 mt-4 flex items-center gap-3">
        <div className="flex-1 min-w-0 text-xs text-slate-300 break-all">{status.folder || 'Detecting folder…'}</div>
        <span className={status.folderExists ? 'text-emerald-300 text-[10px] whitespace-nowrap' : 'text-amber-300 text-[10px] whitespace-nowrap'}>{status.folderExists ? 'Folder found' : 'Not found'}</span>
      </div>
      <button className="btn-ghost mt-3" onClick={() => void chooseFolder()}><FolderOpen size={15}/>Choose folder</button>
    </section>

    <section className="panel p-5">
      <div className="flex items-center justify-between gap-4">
        <div><div className="flex items-center gap-2 text-white font-semibold"><UploadCloud size={17} className="text-violet-300"/>Background importer</div><p className="text-xs text-slate-500 mt-1">Only imports a match when every player on exactly one side matches a registered captain, player, or substitute Rocket League username. Coaches are excluded. Unmatched replays are held for review and won't affect team results.</p></div>
        <div className={status.connected && status.tokenConfigured ? 'text-emerald-300 text-xs flex items-center gap-1' : 'text-amber-300 text-xs flex items-center gap-1'}>{status.connected && status.tokenConfigured ? <Wifi size={15}/> : <WifiOff size={15}/>} {status.connected && status.tokenConfigured ? 'Ready' : 'Waiting for setup'}</div>
      </div>
      <div className="flex gap-2 mt-4">
        <button className="btn-ghost" disabled={busy} onClick={() => void scan()}><RefreshCw size={15}/>Scan now</button>
        {status.failed > 0 && <button className="btn-ghost" onClick={async () => { await window.teamHqReplays?.retryFailed(); setStatus(await window.teamHqReplays?.getStatus() || empty) }}>Retry failed imports</button>}
      </div>
      <div className="mt-4 space-y-2">
        {status.recent.length === 0 ? <div className="rounded-xl border border-dashed border-line p-5 text-sm text-slate-500 text-center">No replays detected yet. Save a replay in Rocket League and TEAM HQ will pick it up.</div> : status.recent.map(item => <div key={item.id} className="rounded-xl bg-ink border border-line p-3 flex items-center gap-3">
          <div className="min-w-0 flex-1"><div className="text-sm text-slate-200 truncate">{item.filename}</div><div className="text-[10px] text-slate-600 mt-1">{new Date(item.updatedAt).toLocaleString()}</div>{item.error && <div className="text-[11px] text-red-300 mt-1">{item.error}</div>}</div>
          <span className={'text-[10px] uppercase tracking-wider font-bold ' + tone(item.status)}>{item.status}</span>
          {item.replayUrl && <a className="text-xs text-violet-300 hover:text-white" href={item.replayUrl} target="_blank" rel="noreferrer">Open ↗</a>}
        </div>)}
      </div>
      {status.lastError && <div className="text-xs text-amber-300 mt-3">{status.lastError}</div>}
      <p className="text-[10px] text-slate-600 mt-4">Replays are uploaded as unlisted links. Anyone with a replay link may be able to view it. The uploader only detects files saved while TEAM HQ is running or within the short startup recovery window.</p>
    </section>
  </>
}
