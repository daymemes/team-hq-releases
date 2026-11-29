import { useEffect, useMemo, useState } from 'react'
import { ExternalLink, Filter, Search, Swords, Clock3, MapPin, RefreshCw } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useTeam } from '../lib/Team'
import { PageHeader } from '../components/ui'

type Match = {
  id: string; title: string; match_date: string | null; opponent_name: string
  our_goals: number | null; opponent_goals: number | null; result: 'win' | 'loss' | 'unknown'
  playlist_name: string | null; map_name: string | null; duration: number | null
  replay_url: string; blue_name: string | null; orange_name: string | null
  blue_goals: number | null; orange_goals: number | null; our_team_color: string | null
  team_size: number | null; overtime: boolean; raw_data: any
}
export default function MatchHistory() {
  const { team } = useTeam()
  const [matches, setMatches] = useState<Match[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  async function load() {
    if (!team) return
    setLoading(true)
    const { data, error } = await supabase.from('team_matches').select('*')
      .eq('team_id', team.id).order('match_date', { ascending: false }).limit(250)
    if (error) setError(error.message)
    else { setMatches((data || []) as Match[]); setError('') }
    setLoading(false)
  }
  useEffect(() => {
    let alive = true
    if (!team) return
    void supabase.from('team_matches').select('*').eq('team_id', team.id)
      .order('match_date', { ascending: false }).limit(250).then(({ data, error }) => {
        if (!alive) return
        if (error) setError(error.message)
        else setMatches((data || []) as Match[])
        setLoading(false)
      })
    const channel = supabase.channel('team-matches-history-' + team.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'team_matches', filter: 'team_id=eq.' + team.id }, () => { if (alive) void load() }).subscribe()
    return () => { alive = false; void supabase.removeChannel(channel) }
  }, [team?.id])

  const visible = useMemo(() => matches.filter(m => {
    const filterMatch = filter === 'all' || m.result === filter
    const query = search.trim().toLowerCase()
    const searchMatch = !query || [m.opponent_name, m.title, m.playlist_name, m.map_name].some(v => String(v || '').toLowerCase().includes(query))
    return filterMatch && searchMatch
  }), [matches, filter, search])
  const active = matches.find(m => m.id === selected) || null
  const detail = active?.raw_data

  return <>
    <PageHeader title="Match history" sub="Every imported replay, result and opponent in one shared team record." />
    {error && <div className="mb-4 rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-300">{error}</div>}
    <section className="panel p-4 mb-4">
      <div className="flex gap-3 items-center">
        <div className="relative flex-1"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"/><input className="input !pl-9" placeholder="Search opponents, playlist or map…" value={search} onChange={e => setSearch(e.target.value)}/></div>
        <div className="flex items-center gap-2 text-slate-500"><Filter size={15}/><select className="input !w-auto min-w-32" value={filter} onChange={e => setFilter(e.target.value)}><option value="all">All results</option><option value="win">Wins</option><option value="loss">Losses</option><option value="unknown">Unmatched</option></select></div>
        <button className="btn-ghost" onClick={() => void load()} disabled={loading}><RefreshCw size={15}/></button>
      </div>
      <div className="text-[10px] text-slate-600 mt-3">{visible.length} of {matches.length} matches</div>
    </section>
    <div className="grid grid-cols-[1.1fr_.9fr] gap-4 items-start">
      <section className="space-y-2">
        {visible.length ? visible.map(m => <button key={m.id} onClick={() => setSelected(m.id)} className={'panel w-full text-left p-4 flex items-center gap-3 ' + (selected === m.id ? 'border-violet-400/40 bg-violet-400/5' : '')}>
          <div className={'w-11 h-11 rounded-xl grid place-items-center font-black text-sm border ' + (m.result === 'win' ? 'bg-emerald-400/10 border-emerald-300/20 text-emerald-300' : m.result === 'loss' ? 'bg-red-400/10 border-red-300/20 text-red-300' : 'bg-slate-700/30 border-line text-slate-400')}>{m.result === 'win' ? 'W' : m.result === 'loss' ? 'L' : '?'}</div>
          <div className="flex-1 min-w-0"><div className="text-sm font-bold text-white truncate">{m.opponent_name || m.title}</div><div className="text-[10px] text-slate-500 mt-1">{m.match_date ? new Date(m.match_date).toLocaleString() : 'Date unavailable'} · {m.playlist_name || 'Unknown playlist'}</div></div>
          <div className="text-right shrink-0"><div className="font-display text-xl font-black text-white tabular-nums">{m.our_goals ?? '—'} : {m.opponent_goals ?? '—'}</div><div className="text-[9px] text-slate-600 uppercase tracking-wider">{m.overtime ? 'Overtime' : m.team_size ? m.team_size + 'v' + m.team_size : 'Match'}</div></div>
        </button>) : <div className="panel p-10 text-center text-sm text-slate-500">{loading ? 'Loading match history…' : 'No matches found. Save a Rocket League replay and TEAM HQ will import it automatically.'}</div>}
      </section>
      <section className="panel p-5 sticky top-4">
        {active ? <>
          <div className="flex items-start justify-between gap-3"><div><div className="label">Match report</div><h2 className="font-display text-xl font-bold text-white mt-1">{active.opponent_name}</h2><p className="text-xs text-slate-500 mt-1">{active.match_date ? new Date(active.match_date).toLocaleString() : 'Date unavailable'}</p></div><a className="text-xs text-violet-300 hover:text-white flex items-center gap-1" href={active.replay_url} target="_blank" rel="noreferrer">Replay <ExternalLink size={13}/></a></div>
          <div className="rounded-xl bg-ink border border-line p-4 mt-5 text-center"><div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3"><div className="min-w-0"><div className="text-[10px] uppercase tracking-wider text-slate-500">Your team</div><div className="text-sm font-bold text-white truncate mt-1">{active.our_team_color === 'blue' ? active.blue_name || 'Blue' : active.our_team_color === 'orange' ? active.orange_name || 'Orange' : 'Unmatched'}</div></div><div className="font-display text-3xl font-black text-white tabular-nums">{active.our_goals ?? '—'} : {active.opponent_goals ?? '—'}</div><div className="min-w-0"><div className="text-[10px] uppercase tracking-wider text-slate-500">Opponent</div><div className="text-sm font-bold text-white truncate mt-1">{active.opponent_name}</div></div></div></div>
          <div className="grid grid-cols-2 gap-3 mt-4"><div className="rounded-lg bg-ink p-3"><div className="label">Playlist</div><div className="text-sm text-white mt-1">{active.playlist_name || 'Unknown'}</div></div><div className="rounded-lg bg-ink p-3"><div className="label">Map</div><div className="text-sm text-white mt-1">{active.map_name || 'Unknown'}</div></div><div className="rounded-lg bg-ink p-3"><div className="label">Duration</div><div className="text-sm text-white mt-1">{active.duration ? Math.floor(active.duration / 60) + ':' + String(active.duration % 60).padStart(2, '0') : 'Unknown'}</div></div><div className="rounded-lg bg-ink p-3"><div className="label">Overtime</div><div className="text-sm text-white mt-1">{active.overtime ? 'Yes' : 'No'}</div></div></div>
          {detail?.blue?.players && detail?.orange?.players && <div className="mt-5"><div className="label mb-2">Players in replay</div><div className="grid grid-cols-2 gap-3">{[{ label: 'Blue', players: detail.blue.players }, { label: 'Orange', players: detail.orange.players }].map(team => <div key={team.label} className="rounded-lg bg-ink p-3"><div className="text-[10px] text-slate-500 uppercase mb-2">{team.label} team</div>{team.players.map((p: any, i: number) => <div key={i} className="text-xs text-slate-300 py-1 truncate">{p.name}</div>)}</div>)}</div></div>}
        </> : <div className="py-14 text-center"><Swords size={26} className="text-slate-600 mx-auto"/><div className="text-sm text-white font-semibold mt-3">Select a match</div><p className="text-xs text-slate-500 mt-1">Open any result to see its match report.</p></div>}
      </section>
    </div>
  </>
}
