import { useEffect, useState } from 'react'
import { ClipboardList, Plus, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useTeam } from '../lib/Team'
import { useAuth } from '../lib/Auth'
import { PageHeader } from '../components/ui'

type Goal = { id: string; player_id: string; title: string; details: string; focus_area: string; status: 'planned' | 'in_progress' | 'completed'; due_at: string | null; coach_feedback: string }
export default function Development() {
  const { team, members, isManager } = useTeam()
  const { session } = useAuth()
  const [rows, setRows] = useState<Goal[]>([])
  const [playerId, setPlayerId] = useState('')
  const [title, setTitle] = useState('')
  const [details, setDetails] = useState('')
  const [focus, setFocus] = useState('Mechanics')
  const [due, setDue] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  async function load() {
    if (!team) return
    const { data, error } = await supabase.from('team_development_goals').select('*').eq('team_id', team.id).order('created_at', { ascending: false })
    if (error) setError(error.message); else setRows((data || []) as Goal[])
  }
  useEffect(() => {
    void load()
    if (!team) return
    const channel = supabase.channel('development-' + team.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'team_development_goals', filter: 'team_id=eq.' + team.id }, () => void load()).subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [team?.id])
  const players = members.filter(m => m.role !== 'coach')
  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!team || !session || !playerId || !title.trim()) return
    setBusy(true); setError(''); setNotice('')
    const { error } = await supabase.from('team_development_goals').insert({
      team_id: team.id, player_id: playerId, title: title.trim(), details: details.trim(),
      focus_area: focus, due_at: due ? new Date(due).toISOString() : null, created_by: session.user.id,
    })
    if (error) setError(error.message)
    else { setTitle(''); setDetails(''); setDue(''); setNotice('Development goal assigned.'); await load() }
    setBusy(false)
  }
  async function update(row: Goal, patch: Partial<Goal>) {
    const { error } = await supabase.from('team_development_goals').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', row.id)
    if (error) setError(error.message); else await load()
  }
  async function updateOwnStatus(id: string, status: Goal['status']) {
    const { error } = await supabase.rpc('update_my_development_status', { goal_id: id, new_status: status })
    if (error) setError(error.message); else await load()
  }
  async function remove(id: string) {
    if (!confirm('Delete this development goal?')) return
    const { error } = await supabase.from('team_development_goals').delete().eq('id', id)
    if (error) setError(error.message); else await load()
  }
  return <>
    <PageHeader title="Player development" sub="Set individual improvement goals, assign focus areas and keep coach feedback alongside each player."/>
    {error && <div className="text-sm text-red-300 mb-3">{error}</div>}{notice && <div className="text-sm text-emerald-300 mb-3">{notice}</div>}
    {isManager && <form onSubmit={add} className="panel p-5 mb-4 space-y-3" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
      <div className="flex items-center gap-2 text-white font-semibold"><Plus size={16} className="text-violet-300"/>Assign a development goal</div>
      <div className="grid grid-cols-2 gap-3">
        <label><span className="label block mb-1.5">Player</span><select className="input" required value={playerId} onChange={e => setPlayerId(e.target.value)}><option value="">Select player…</option>{players.map(p => <option key={p.user_id} value={p.user_id}>{p.profile?.rl_username || p.profile?.username || 'Player'}</option>)}</select></label>
        <label><span className="label block mb-1.5">Focus area</span><select className="input" value={focus} onChange={e => setFocus(e.target.value)}>{['Mechanics','Positioning','Rotations','Challenges','Kickoffs','Composure','Communication','Replay review','General'].map(x => <option key={x}>{x}</option>)}</select></label>
      </div>
      <label className="block"><span className="label block mb-1.5">Goal</span><input type="text" autoComplete="off" className="input" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties} required maxLength={120} value={title} onChange={e => setTitle(e.target.value)} placeholder="Example: Improve back-post rotations"/></label>
      <div className="grid grid-cols-[1fr_220px] gap-3"><label><span className="label block mb-1.5">Details / assignment</span><textarea className="input min-h-20" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties} maxLength={1000} value={details} onChange={e => setDetails(e.target.value)} placeholder="What should the player work on?"/></label><label><span className="label block mb-1.5">Target date</span><input className="input" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties} type="date" value={due} onChange={e => setDue(e.target.value)}/></label></div>
      <button className="btn-primary" disabled={busy || !playerId || !title.trim()}><Plus size={15}/>{busy ? 'Assigning…' : 'Assign goal'}</button>
    </form>}
    <div className="space-y-3">{rows.length ? rows.map(row => {
      const player = members.find(m => m.user_id === row.player_id)
      return <section key={row.id} className="panel p-5">
        <div className="flex items-start gap-3"><div className="w-10 h-10 rounded-xl bg-violet-400/10 text-violet-300 grid place-items-center"><ClipboardList size={18}/></div><div className="flex-1 min-w-0"><div className="flex items-center gap-2 flex-wrap"><h2 className="font-semibold text-white">{row.title}</h2><span className="text-[9px] uppercase tracking-wider rounded-full px-2 py-1 bg-violet-400/10 text-violet-300">{row.focus_area}</span></div><div className="text-[10px] text-slate-500 mt-1">{player?.profile?.rl_username || player?.profile?.username || 'Player'}{row.due_at ? ' · Due ' + new Date(row.due_at).toLocaleDateString() : ''}</div></div>{isManager && <button className="text-slate-600 hover:text-red-300" onClick={() => void remove(row.id)}><Trash2 size={15}/></button>}</div>
        {row.details && <p className="text-sm text-slate-400 mt-3 whitespace-pre-wrap">{row.details}</p>}
        <div className="grid grid-cols-2 gap-3 mt-4"><label><span className="label block mb-1.5">Progress</span><select className="input" value={row.status} onChange={e => isManager ? void update(row, { status: e.target.value as Goal['status'] }) : void updateOwnStatus(row.id, e.target.value as Goal['status'])}><option value="planned">Planned</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select></label>{isManager && <label><span className="label block mb-1.5">Coach feedback</span><input className="input" value={row.coach_feedback || ''} onChange={e => setRows(current => current.map(x => x.id === row.id ? { ...x, coach_feedback: e.target.value } : x))} onBlur={() => void update(row, { coach_feedback: rows.find(x => x.id === row.id)?.coach_feedback || '' })} placeholder="Feedback for the player…"/></label>}</div>
        {row.coach_feedback && !isManager && <div className="mt-3 rounded-lg bg-ink p-3"><div className="label mb-1">Coach feedback</div><p className="text-sm text-slate-300">{row.coach_feedback}</p></div>}
      </section>
    }) : <div className="panel p-10 text-center text-sm text-slate-500">No development goals assigned yet.</div>}</div>
  </>
}
