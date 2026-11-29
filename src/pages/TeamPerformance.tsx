import { useEffect, useMemo, useState } from 'react'
import { Activity, ArrowDownRight, ArrowUpRight, Target, Shield, Swords, TrendingUp } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useTeam } from '../lib/Team'
import { PageHeader } from '../components/ui'

type Match = {
  id: string; title: string; match_date: string | null; opponent_name: string
  our_goals: number | null; opponent_goals: number | null; result: 'win' | 'loss' | 'unknown'
  playlist_name: string | null; replay_url: string
}
function Metric({ label, value, hint, icon: Icon, color = 'text-violet-300' }: { label: string; value: string | number; hint: string; icon: typeof Activity; color?: string }) {
  return <div className="panel p-5"><div className="flex items-center justify-between"><span className="label">{label}</span><span className={'w-9 h-9 rounded-xl bg-violet-400/10 grid place-items-center ' + color}><Icon size={17}/></span></div><div className="font-display text-3xl font-black text-white mt-3">{value}</div><div className="text-[11px] text-slate-500 mt-2">{hint}</div></div>
}
export default function TeamPerformance() {
  const { team } = useTeam()
  const [matches, setMatches] = useState<Match[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    async function load() {
      if (!team) return
      setLoading(true)
      const { data, error } = await supabase.from('team_matches')
        .select('id,title,match_date,opponent_name,our_goals,opponent_goals,result,playlist_name,replay_url')
        .eq('team_id', team.id).order('match_date', { ascending: false }).limit(250)
      if (!alive) return
      if (error) setError(error.message)
      else { setMatches((data || []) as Match[]); setError('') }
      setLoading(false)
    }
    void load()
    const channel = team ? supabase.channel('team-matches-performance-' + team.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'team_matches', filter: 'team_id=eq.' + team.id }, () => void load()).subscribe() : null
    return () => { alive = false; if (channel) void supabase.removeChannel(channel) }
  }, [team?.id])

  const stats = useMemo(() => {
    const known = matches.filter(m => m.result === 'win' || m.result === 'loss')
    const wins = known.filter(m => m.result === 'win').length
    const losses = known.filter(m => m.result === 'loss').length
    const scored = matches.reduce((n, m) => n + (m.our_goals ?? 0), 0)
    const conceded = matches.reduce((n, m) => n + (m.opponent_goals ?? 0), 0)
    return { known: known.length, wins, losses, winRate: known.length ? Math.round(wins / known.length * 100) : 0, scored, conceded, difference: scored - conceded, avgDifference: known.length ? ((scored - conceded) / known.length).toFixed(2) : '—' }
  }, [matches])
  const form = matches.filter(m => m.result !== 'unknown').slice(0, 8)
  const chart = matches.slice(0, 10).reverse()

  return <>
    <PageHeader title="Team performance" sub="Team-wide results, scoring and recent form. Individual player statistics are kept out of this dashboard." />
    {error && <div className="mb-4 rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-300">{error}</div>}
    <div className="grid grid-cols-4 gap-3 mb-4">
      <Metric label="Matches played" value={matches.length} hint={stats.known + ' with a confirmed result'} icon={Swords}/>
      <Metric label="Win rate" value={stats.known ? stats.winRate + '%' : '—'} hint={stats.wins + ' wins · ' + stats.losses + ' losses'} icon={TrendingUp} color="text-emerald-300"/>
      <Metric label="Targets scored" value={stats.scored} hint="Across imported matches" icon={Target} color="text-sky-300"/>
      <Metric label="Target difference" value={(stats.difference > 0 ? '+' : '') + stats.difference} hint={stats.scored + ' for · ' + stats.conceded + ' against'} icon={Shield} color={stats.difference >= 0 ? 'text-emerald-300' : 'text-red-300'}/>
    </div>
    <div className="grid grid-cols-[1.4fr_.8fr] gap-4">
      <section className="panel p-5">
        <div className="flex items-center justify-between"><div><div className="label">Recent match scoring</div><div className="text-xs text-slate-500 mt-1">Last ten imported matches · goals for and against</div></div><Activity size={18} className="text-violet-300"/></div>
        {chart.length ? <div className="h-52 flex items-end gap-3 pt-6">{chart.map((m, i) => {
          const max = Math.max(1, ...chart.flatMap(x => [x.our_goals || 0, x.opponent_goals || 0]))
          const own = Math.max(4, ((m.our_goals || 0) / max) * 145)
          const opp = Math.max(4, ((m.opponent_goals || 0) / max) * 145)
          return <div key={m.id} className="flex-1 h-full flex flex-col justify-end items-center min-w-0"><div className="flex items-end gap-1 h-[150px] w-full justify-center"><div title={'For: ' + m.our_goals} className="w-3/12 max-w-5 rounded-t bg-violet-400/80" style={{ height: own + 'px' }}/><div title={'Against: ' + m.opponent_goals} className="w-3/12 max-w-5 rounded-t bg-slate-500/70" style={{ height: opp + 'px' }}/></div><div className="text-[9px] text-slate-600 mt-2">{i + 1}</div></div>
        })}</div> : <div className="h-52 grid place-items-center text-sm text-slate-500">{loading ? 'Loading match data…' : 'Save and import your first replay to start building team trends.'}</div>}
        <div className="flex gap-4 mt-3 text-[10px] text-slate-500"><span><i className="inline-block w-2 h-2 rounded-sm bg-violet-400 mr-1.5"/>Targets for</span><span><i className="inline-block w-2 h-2 rounded-sm bg-slate-500 mr-1.5"/>Targets against</span></div>
      </section>
      <section className="panel p-5">
        <div className="label">Recent form</div><div className="text-xs text-slate-500 mt-1">Most recent confirmed results</div>
        <div className="flex flex-wrap gap-2 mt-5">{form.length ? form.map(m => <div key={m.id} title={m.opponent_name + ' · ' + m.our_goals + '-' + m.opponent_goals} className={'w-10 h-10 rounded-xl grid place-items-center font-black text-sm border ' + (m.result === 'win' ? 'bg-emerald-400/10 border-emerald-300/20 text-emerald-300' : 'bg-red-400/10 border-red-300/20 text-red-300')}>{m.result === 'win' ? 'W' : 'L'}</div>) : <div className="text-sm text-slate-500">{loading ? 'Loading…' : 'No confirmed results yet.'}</div>}</div>
        <div className="border-t border-line mt-6 pt-4 grid grid-cols-2 gap-3"><div><div className="label">Wins</div><div className="text-2xl font-bold text-emerald-300 mt-1">{stats.wins}</div></div><div><div className="label">Losses</div><div className="text-2xl font-bold text-red-300 mt-1">{stats.losses}</div></div></div>
        <div className="text-[10px] text-slate-600 mt-4">Only matches where TEAM HQ could identify the team's side count toward win rate.</div>
      </section>
    </div>
    <section className="panel p-5 mt-4">
      <div className="flex items-center justify-between mb-3"><div><div className="label">Latest results</div><div className="text-xs text-slate-500 mt-1">Team-only match summary</div></div><span className="text-xs text-slate-500">{matches.length} total</span></div>
      {matches.length ? <div className="divide-y divide-line">{matches.slice(0, 8).map(m => <div key={m.id} className="py-3 flex items-center gap-3"><span className={'w-9 h-9 rounded-lg grid place-items-center ' + (m.result === 'win' ? 'bg-emerald-400/10 text-emerald-300' : m.result === 'loss' ? 'bg-red-400/10 text-red-300' : 'bg-slate-700/40 text-slate-400')}>{m.result === 'win' ? <ArrowUpRight size={17}/> : m.result === 'loss' ? <ArrowDownRight size={17}/> : '—'}</span><div className="flex-1 min-w-0"><div className="text-sm text-white font-semibold truncate">{m.opponent_name}</div><div className="text-[10px] text-slate-500">{m.match_date ? new Date(m.match_date).toLocaleString() : 'Date unavailable'} · {m.playlist_name || 'Playlist unknown'}</div></div><div className="font-display text-lg font-bold text-white tabular-nums">{m.our_goals ?? '—'} : {m.opponent_goals ?? '—'}</div></div>)}</div> : <div className="text-sm text-slate-500 py-8 text-center">{loading ? 'Loading matches…' : 'No imported matches yet.'}</div>}
    </section>
  </>
}
