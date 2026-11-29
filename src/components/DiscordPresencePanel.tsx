import { useEffect, useState } from 'react'
import { Activity, CheckCircle2, CircleAlert, ExternalLink, Save, Wifi, WifiOff } from 'lucide-react'

type Status = { enabled: boolean; connected: boolean; applicationId: string }

export default function DiscordPresencePanel() {
  const [applicationId, setApplicationId] = useState('')
  const [status, setStatus] = useState<Status>({ enabled: false, connected: false, applicationId: '' })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [ok, setOk] = useState(false)

  useEffect(() => {
    if (!window.teamHqDiscord) return
    const refresh = () => window.teamHqDiscord!.getStatus().then(value => setStatus(value)).catch(() => undefined)
    refresh().then(() => window.teamHqDiscord!.getStatus().then(value => setApplicationId(value.applicationId)))
    const timer = window.setInterval(refresh, 1800)
    return () => window.clearInterval(timer)
  }, [])

  async function save() {
    if (!window.teamHqDiscord) {
      setMessage('Open TEAM HQ as the installed Windows desktop app to configure Discord Rich Presence.')
      setOk(false)
      return
    }
    setBusy(true)
    setMessage('')
    const result = await window.teamHqDiscord.configure(applicationId)
    setBusy(false)
    setOk(result.ok)
    setMessage(result.message || (result.ok ? 'Settings saved.' : 'Could not save settings.'))
    if (result.ok) setStatus({ enabled: Boolean(result.enabled), connected: Boolean(result.connected), applicationId: result.applicationId || '' })
  }

  return <section className="panel p-6 md:p-7 relative overflow-hidden">
    <div className="absolute -right-12 -top-16 w-48 h-48 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none"/>
    <div className="relative flex items-start gap-4">
      <div className="w-11 h-11 rounded-xl bg-indigo-400/10 border border-indigo-300/20 text-indigo-200 grid place-items-center"><Activity size={21}/></div>
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2"><div className="font-display text-xl font-bold text-white">Discord Rich Presence</div><span className={`rounded-full border px-2 py-1 text-[9px] font-bold uppercase tracking-widest ${status.connected ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300' : 'border-slate-600/50 bg-slate-800/60 text-slate-400'}`}>{status.connected ? 'Connected' : status.enabled ? 'Waiting for Discord' : 'Not connected'}</span></div>
        <p className="text-sm text-slate-400 mt-1">Show your TEAM HQ activity on your Discord profile while the desktop app is open.</p>
      </div>
      <div className="hidden sm:grid w-10 h-10 place-items-center rounded-xl bg-slate-900/70 border border-slate-700/50 text-slate-400">{status.connected ? <Wifi size={18}/> : <WifiOff size={18}/>}</div>
    </div>
    <div className="relative mt-5 rounded-xl border border-indigo-400/15 bg-[#0b1221]/80 p-4">
      <div className="text-[9px] uppercase tracking-[.18em] text-slate-500 font-bold mb-3">Presence preview</div>
      <div className="flex items-center gap-3"><div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 grid place-items-center text-white font-black tracking-tight shadow-lg shadow-indigo-500/20">HQ</div><div className="min-w-0"><div className="text-sm font-bold text-white">TEAM HQ</div><div className="text-xs text-slate-300">Viewing team overview</div><div className="text-[10px] text-slate-500 mt-1">Your team · Your player name</div></div><span className="ml-auto self-end text-[9px] text-slate-600">Rich Presence</span></div>
    </div>
    <div className="relative mt-5">
      <label className="label block mb-2">Discord Application ID</label>
      <input className="input font-mono" inputMode="numeric" placeholder="Paste your Discord Application ID" value={applicationId} onChange={e => setApplicationId(e.target.value)}/>
      <p className="text-[11px] text-slate-500 mt-2">Create an application in the Discord Developer Portal, then copy its Application ID from General Information. You do not need a bot token.</p>
      <div className="flex flex-wrap items-center gap-3 mt-4"><button className="btn-primary" disabled={busy} onClick={() => void save()}><Save size={15}/>{busy ? 'Saving…' : 'Save Discord settings'}</button><a className="btn-ghost" href="https://discord.com/developers/applications" target="_blank" rel="noreferrer"><ExternalLink size={14}/>Developer Portal</a></div>
      {message && <div className={`mt-3 text-xs flex items-center gap-2 ${ok ? 'text-emerald-300' : 'text-amber-300'}`}>{ok ? <CheckCircle2 size={14}/> : <CircleAlert size={14}/>} {message}</div>}
      <p className="text-[10px] text-slate-600 mt-4">Discord must be running on this computer. Each teammate can configure their own Application ID. TEAM HQ never asks for or stores a Discord password or bot token.</p>
    </div>
  </section>
}
