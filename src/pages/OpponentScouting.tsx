import { useEffect, useState } from 'react'
import { BookOpen, Plus, Save, Shield, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useTeam } from '../lib/Team'
import { useAuth } from '../lib/Auth'
import { PageHeader } from '../components/ui'

type Opponent = { id: string; name: string; scouting_notes: string; match_count: number; wins: number; losses: number; last_seen_at: string | null }
export default function OpponentScouting() {
  const { team, isManager } = useTeam()
  const { session } = useAuth()
  const [rows, setRows] = useState<Opponent[]>([])
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  async function load() {
    if (!team) return
    const { data, error } = await supabase.from('team_opponents').select('*').eq('team_id', team.id).order('last_seen_at', { ascending: false })
    if (error) setError(error.message)
    else { setRows((data || []) as Opponent[]); setError('') }
  }
  useEffect(() => {
    void load()
    if (!team) return
    const channel = supabase.channel('opponents-' + team.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'team_opponents', filter: 'team_id=eq.' + team.id }, () => void load()).subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [team?.id])
  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!team || !session || !name.trim()) return
    setBusy(true); setError(''); setNotice('')
    const { error } = await supabase.from('team_opponents').insert({ team_id: team.id, name: name.trim(), created_by: session.user.id })
    if (error) setError(error.message)
    else { setName(''); setNotice('Opponent added. Future imported matches will update its record.'); await load() }
    setBusy(false)
  }
  async function saveNotes(row: Opponent) {
    const { error } = await supabase.from('team_opponents').update({ scouting_notes: row.scouting_notes, updated_at: new Date().toISOString() }).eq('id', row.id)
    if (error) setError(error.message)
    else setNotice('Scouting notes saved.')
  }
  async function remove(id: string) {
    if (!confirm('Remove this opponent profile? Imported match history will remain.')) return
    const { error } = await supabase.from('team_opponents').delete().eq('id', id)
    if (error) setError(error.message); else await load()
  }
  return <>
    <PageHeader title="Opponent scouting" sub="Opponent records build themselves from imported replays. Add notes to prepare for future series."/>
    {error && <div className="text-sm text-red-300 mb-3">{error}</div>}{notice && <div className="text-sm text-emerald-300 mb-3">{notice}</div>}
    {isManager && <form onSubmit={add} className="panel p-4 mb-4 flex gap-3"><input className="input flex-1" placeholder="Opponent team name…" maxLength={80} value={name} onChange={e => setName(e.target.value)}/><button className="btn-primary" disabled={busy || !name.trim()}><Plus size={15}/>Add opponent</button></form>}
    {rows.length ? <div className="grid grid-cols-2 gap-4">{rows.map(row => <section key={row.id} className="panel p-5">
      <div className="flex items-start gap-3"><div className="w-10 h-10 rounded-xl bg-violet-400/10 text-violet-300 grid place-items-center"><Shield size={18}/></div><div className="flex-1 min-w-0"><h2 className="font-display text-lg font-bold text-white truncate">{row.name}</h2><p className="text-[10px] text-slate-500 mt-1">{row.match_count} matches · {row.wins} wins · {row.losses} losses{row.last_seen_at ? ' · Last played ' + new Date(row.last_seen_at).toLocaleDateString() : ''}</p></div>{isManager && <button className="text-slate-600 hover:text-red-300" title="Remove opponent" onClick={() => void remove(row.id)}><Trash2 size={15}/></button>}</div>
      <label className="block mt-4"><span className="label block mb-1.5">Scouting notes</span><textarea className="input min-h-24 resize-y" readOnly={!isManager} placeholder="Rotations, tendencies, kickoff preferences, pressure points…" value={row.scouting_notes || ''} onChange={e => setRows(current => current.map(x => x.id === row.id ? { ...x, scouting_notes: e.target.value } : x))}/></label>
      {isManager && <button className="btn-ghost mt-3" onClick={() => void saveNotes(row)}><Save size={14}/>Save notes</button>}
    </section>)}</div> : <div className="panel p-10 text-center"><BookOpen size={25} className="text-slate-600 mx-auto"/><div className="text-sm text-white font-semibold mt-3">No opponents tracked yet</div><p className="text-xs text-slate-500 mt-1">After your first replay is imported and your team is identified, opponents will appear here automatically.</p></div>}
  </>
}
