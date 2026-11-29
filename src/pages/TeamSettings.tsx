import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, Download, ExternalLink, Info, RefreshCw, ShieldCheck, UploadCloud, Trash2 } from 'lucide-react'
import { PageHeader } from '../components/ui'
import { useTeam } from '../lib/Team'
import { useAuth } from '../lib/Auth'
import { supabase, SUPABASE_ANON_KEY, SUPABASE_URL } from '../lib/supabase'
import { ROLE_LABEL, type Invite, type Role } from '../lib/types'
import DiscordPresencePanel from '../components/DiscordPresencePanel'

type UpdateCheck = { status: string; currentVersion?: string; latestVersion?: string; message?: string; releaseName?: string; notes?: string }
type Progress = { received: number; total: number; percent: number | null }

declare global {
  interface Window {
    teamHqUpdates?: {
      getVersion: () => Promise<{ version: string; packaged: boolean }>
      check: () => Promise<UpdateCheck>
      download: () => Promise<{ ok: boolean; version?: string; message?: string }>
      install: () => Promise<{ ok: boolean; message?: string }>
      onProgress: (callback: (progress: Progress) => void) => () => void
    }
  }
}

function UpdatePanel() {
  const [version, setVersion] = useState('…')
  const [packaged, setPackaged] = useState(false)
  const [check, setCheck] = useState<UpdateCheck | null>(null)
  const [progress, setProgress] = useState<Progress | null>(null)
  const [busy, setBusy] = useState(false)
  const [downloaded, setDownloaded] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let off: (() => void) | undefined
    if (window.teamHqUpdates) {
      window.teamHqUpdates.getVersion().then(v => { setVersion(v.version); setPackaged(v.packaged) }).catch(() => setVersion('Unknown'))
      off = window.teamHqUpdates.onProgress(setProgress)
    } else setVersion('Web / preview')
    return () => off?.()
  }, [])

  async function checkNow() {
    if (!window.teamHqUpdates) { setError('The updater is available in the installed Windows desktop app, not in a browser preview.'); return }
    setBusy(true); setError(''); setCheck(null); setDownloaded(false); setProgress(null)
    const result = await window.teamHqUpdates.check()
    setCheck(result)
    setBusy(false)
    if (result.status === 'error') setError(result.message || 'Could not check for updates.')
  }
  async function download() {
    if (!window.teamHqUpdates) return
    setBusy(true); setError(''); setProgress({ received: 0, total: 0, percent: 0 })
    const result = await window.teamHqUpdates.download()
    if (!result.ok) setError(result.message || 'Download failed.')
    else setDownloaded(true)
    setBusy(false)
  }
  async function install() {
    if (!window.teamHqUpdates) return
    setBusy(true); setError('')
    const result = await window.teamHqUpdates.install()
    if (!result.ok) { setError(result.message || 'Could not start the installer.'); setBusy(false) }
  }

  const percent = progress?.percent
  return <section className="panel p-6 md:p-7">
    <div className="flex items-start gap-4"><div className="w-11 h-11 rounded-xl bg-sky-400/10 border border-sky-300/20 text-sky-300 grid place-items-center"><RefreshCw size={20}/></div><div className="flex-1"><div className="font-display text-xl font-bold text-white">App updates</div><p className="text-sm text-slate-500 mt-1">Check for the newest TEAM HQ release and install it without downloading the app again.</p></div><span className="rounded-full border border-line px-2.5 py-1 text-[10px] uppercase tracking-widest text-slate-400">v{version}</span></div>
    <div className="mt-5 flex flex-wrap items-center gap-3"><button className="btn-primary" disabled={busy} onClick={() => void checkNow()}><RefreshCw size={15} className={busy && !progress ? 'animate-spin' : ''}/>{busy && !progress ? 'Checking…' : 'Check for updates'}</button>
      {check?.status === 'available' && !downloaded && <button className="btn-ghost" disabled={busy} onClick={() => void download()}><Download size={15}/>{busy ? 'Downloading…' : `Download v${check.latestVersion}`}</button>}
      {downloaded && <button className="btn-primary" onClick={() => void install()}><UploadCloud size={15}/>Install and restart</button>}
      {check?.status === 'current' && <span className="text-sm text-emerald-300 inline-flex items-center gap-1.5"><Check size={15}/>You're up to date.</span>}
    </div>
    {progress && !downloaded && <div className="mt-4"><div className="flex justify-between text-xs text-slate-500 mb-2"><span>Downloading update…</span><span>{percent === null ? `${(progress.received / 1048576).toFixed(1)} MB` : `${percent}%`}</span></div><div className="h-2 rounded-full bg-ink overflow-hidden"><div className="h-full bg-sky-400 transition-all" style={{ width: `${percent ?? 0}%` }}/></div></div>}
    {downloaded && <div className="mt-4 rounded-lg border border-emerald-800/70 bg-emerald-950/30 px-3 py-2 text-sm text-emerald-300">Update downloaded. Install and restart to finish updating TEAM HQ.</div>}
    {check?.status === 'available' && <div className="mt-4 rounded-lg border border-sky-900/70 bg-sky-950/20 p-3"><div className="text-sm font-semibold text-sky-200">{check.releaseName || `Version ${check.latestVersion} is available`}</div>{check.notes && <p className="text-xs text-slate-400 whitespace-pre-wrap mt-2 max-h-28 overflow-y-auto">{check.notes}</p>}</div>}
    {check?.status === 'not-configured' && <div className="mt-4 text-xs text-amber-300 bg-amber-950/20 border border-amber-900/50 rounded-lg p-3">The update feed has not been connected by the app publisher yet. This is a one-time release configuration; players do not need to configure it.</div>}
    {check?.status === 'unsupported' && <div className="mt-4 text-xs text-slate-400 bg-ink border border-line rounded-lg p-3">{check.message}</div>}
    {error && <div className="mt-4 text-sm text-red-300 bg-red-950/30 border border-red-900/60 rounded-lg p-3">{error}</div>}
    <p className="text-[11px] text-slate-600 mt-4">Automatic updating is supported by the installed Windows setup build. The portable edition must be replaced manually.</p>
  </section>
}

function AdminSupabasePanel() {
  const { team, me } = useTeam()
  const { session } = useAuth()
  const [showKey, setShowKey] = useState(false)
  const [copied, setCopied] = useState('')
  const projectRef = (() => { try { return new URL(SUPABASE_URL).hostname.split('.')[0] } catch { return 'Not configured' } })()
  async function copy(label: string, value: string) {
    try { await navigator.clipboard.writeText(value); setCopied(label); window.setTimeout(() => setCopied(''), 1500) }
    catch { setCopied('Copy unavailable') }
  }
  const info = [
    ['Project URL', SUPABASE_URL || 'Not configured'],
    ['Project reference', projectRef],
    ['Public anon key', SUPABASE_ANON_KEY || 'Not configured'],
    ['Team name', team?.name || '—'],
    ['Team ID', team?.id || '—'],
    ['Your user ID', session?.user.id || '—'],
    ['Your team role', me?.role || '—'],
  ] as const
  const bootstrap = `TEAM: ${team?.name || ''}\nTEAM_ID: ${team?.id || ''}\nSUPABASE_URL: ${SUPABASE_URL}\nSUPABASE_ANON_KEY: ${SUPABASE_ANON_KEY}`
  return <section className="panel p-6 md:p-7">
    <div className="flex items-center gap-3 mb-2"><div className="w-10 h-10 rounded-xl bg-amber-400/10 border border-amber-300/20 text-amber-200 grid place-items-center"><ShieldCheck size={19}/></div><div><div className="font-display text-xl font-bold text-white">Team administration</div><div className="text-xs text-slate-500">Captain and manager access only</div></div></div>
    <p className="text-sm text-slate-500 mb-5">Reference details for connecting clients, managing your team, and troubleshooting the Supabase project.</p>
    <div className="space-y-2">{info.map(([label, value]) => <div key={label} className="grid md:grid-cols-[150px_1fr_auto] items-center gap-2 rounded-lg bg-ink border border-line px-3 py-2.5"><div className="label">{label}</div><div className="text-xs text-slate-300 font-mono break-all">{label === 'Public anon key' && !showKey ? `${value.slice(0, 18)}••••••••••••${value.slice(-8)}` : value}</div><div className="flex gap-2">{label === 'Public anon key' && <button className="text-[10px] text-slate-500 hover:text-white" onClick={() => setShowKey(v => !v)}>{showKey ? 'Hide' : 'Reveal'}</button>}<button className="text-slate-500 hover:text-sky-300" title={`Copy ${label}`} onClick={() => void copy(label, value)}><Copy size={14}/></button></div></div>)}</div>
    <div className="flex flex-wrap gap-3 mt-4"><button className="btn-ghost" onClick={() => void copy('Bootstrap details', bootstrap)}><Copy size={14}/>{copied === 'Bootstrap details' ? 'Copied setup details' : 'Copy setup details'}</button><button className="btn-ghost" onClick={() => void copy('Project dashboard', 'https://supabase.com/dashboard/project/' + projectRef)}><ExternalLink size={14}/>Copy dashboard link</button><span className="text-[10px] text-slate-600 self-center">{copied && copied !== 'Bootstrap details' ? copied : ''}</span></div>
    <div className="mt-5 rounded-lg border border-amber-900/50 bg-amber-950/20 p-3 flex gap-2"><Info size={15} className="text-amber-300 shrink-0 mt-0.5"/><p className="text-xs text-amber-200/80">The anon/public key shown here is designed for client apps and is protected by database Row Level Security. Never put a Supabase service_role or secret key into TEAM HQ or share it with players.</p></div>
  </section>
}


function TeamIdentitySection() {
  const { team, reload } = useTeam()
  const [name, setName] = useState(team?.name ?? '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => setName(team?.name ?? ''), [team?.name])
  async function save() {
    if (!team) return
    setBusy(true); setMessage('')
    const { error } = await supabase.from('teams').update({ name: name.trim() }).eq('id', team.id)
    if (error) setMessage(error.message)
    else { setMessage('Team name updated.'); await reload() }
    setBusy(false)
  }
  return <section className="panel p-6">
    <div className="font-display text-lg font-bold text-white mb-1">Team identity</div>
    <p className="text-xs text-slate-500 mb-4">The name shown throughout the app and on the team workspace.</p>
    <div className="flex gap-3 items-end"><label className="flex-1"><span className="label block mb-1.5">Team name</span><input className="input" maxLength={60} value={name} onChange={e => setName(e.target.value)}/></label><button className="btn-primary" disabled={busy || name.trim().length < 2 || name.trim() === team?.name} onClick={() => void save()}>{busy ? 'Saving…' : 'Save name'}</button></div>
    {message && <div className="text-xs text-slate-400 mt-3">{message}</div>}
  </section>
}

function InviteManagementSection() {
  const { team } = useTeam()
  const [invites, setInvites] = useState<Invite[]>([])
  const [role, setRole] = useState<Role>('player')
  const [days, setDays] = useState(7)
  const [maxUses, setMaxUses] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(async () => {
    if (!team) return
    const { data, error } = await supabase.from('invitations').select('*').eq('team_id', team.id).order('created_at', { ascending: false })
    if (error) setError(error.message)
    else setInvites((data ?? []) as Invite[])
  }, [team?.id])
  useEffect(() => { void load() }, [load])
  async function create() {
    if (!team) return
    setBusy(true); setError('')
    const { error } = await supabase.rpc('create_invite', { t: team.id, r: role, days, max_uses: maxUses ? Number(maxUses) : null })
    if (error) setError(error.message); else await load()
    setBusy(false)
  }
  async function revoke(id: string) {
    const { error } = await supabase.from('invitations').update({ revoked: true }).eq('id', id)
    if (error) setError(error.message); else await load()
  }
  async function copy(code: string) {
    try { await navigator.clipboard.writeText(code); setCopied(code); window.setTimeout(() => setCopied(''), 1500) }
    catch { setError('Clipboard access was unavailable.') }
  }
  const live = (i: Invite) => !i.revoked && new Date(i.expires_at) > new Date() && (i.max_uses === null || i.uses < i.max_uses)
  return <section className="panel p-6">
    <div className="font-display text-lg font-bold text-white mb-1">Invite teammates</div>
    <p className="text-xs text-slate-500 mb-4">Create role-based invite codes. Share a code with a player; they can join from the sign-in screen.</p>
    <div className="grid md:grid-cols-[1.2fr_0.7fr_0.7fr_auto] gap-3 items-end mb-5">
      <label><span className="label block mb-1.5">Join role</span><select className="input" value={role} onChange={e => setRole(e.target.value as Role)}>{(['player', 'substitute', 'coach'] as Role[]).map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></label>
      <label><span className="label block mb-1.5">Expires in days</span><input className="input" type="number" min={1} max={90} value={days} onChange={e => setDays(Math.max(1, Math.min(90, Number(e.target.value))))}/></label>
      <label><span className="label block mb-1.5">Max uses</span><input className="input" type="number" min={1} placeholder="Unlimited" value={maxUses} onChange={e => setMaxUses(e.target.value)}/></label>
      <button className="btn-primary" disabled={busy} onClick={() => void create()}>{busy ? 'Creating…' : 'Create invite'}</button>
    </div>
    {error && <div className="text-xs text-red-300 mb-3">{error}</div>}
    {invites.length === 0 ? <div className="text-sm text-slate-500 border border-dashed border-line rounded-lg p-4 text-center">No invitations created yet.</div> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="label text-left"><th className="pb-2">Code</th><th>Role</th><th>Uses</th><th>Expires</th><th/></tr></thead><tbody>{invites.map(i => <tr key={i.id} className="border-t border-line"><td className={`py-3 font-mono tracking-widest ${live(i) ? 'text-sky-300' : 'text-slate-600 line-through'}`}>{i.code}</td><td>{ROLE_LABEL[i.role]}</td><td>{i.uses}{i.max_uses ? ` / ${i.max_uses}` : ''}</td><td className="text-xs text-slate-500">{i.revoked ? 'Revoked' : new Date(i.expires_at).toLocaleDateString()}</td><td className="text-right">{live(i) && <span className="inline-flex gap-3"><button className="text-slate-400 hover:text-white" onClick={() => void copy(i.code)} title="Copy invite"><Copy size={14}/>{copied === i.code ? ' Copied' : ''}</button><button className="text-slate-500 hover:text-red-300" onClick={() => void revoke(i.id)} title="Revoke invite"><Trash2 size={14}/></button></span>}</td></tr>)}</tbody></table></div>}
  </section>
}

export default function TeamSettings() {
  const { isManager } = useTeam()
  return <><PageHeader title="Settings" sub="App updates and team administration."/><div className="space-y-5"><DiscordPresencePanel/><UpdatePanel/>{isManager && <><TeamIdentitySection/><InviteManagementSection/><AdminSupabasePanel/></>}</div></>
}
