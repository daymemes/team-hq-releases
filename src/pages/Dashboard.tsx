import { useEffect, useState } from 'react'
import { CalendarDays, ClipboardList, Users, Wifi, ArrowUpRight, Clock3, Zap, ShieldCheck } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/Auth'
import { useTeam } from '../lib/Team'
import { Avatar, PageHeader, RoleBadge } from '../components/ui'
import type { Page } from '../components/Sidebar'

function Stat({ label, value, icon: Icon, tone = 'text-sky-300', hint }: { label: string; value: number; icon: typeof Users; tone?: string; hint: string }) {
  return <div className="panel p-5 relative overflow-hidden group"><div className="absolute -right-5 -top-6 w-24 h-24 rounded-full bg-blue-400/5 blur-2xl group-hover:bg-blue-400/10 transition-colors"/><div className="flex items-center justify-between"><div className="label">{label}</div><div className={`w-9 h-9 rounded-xl bg-slate-800/80 border border-slate-700/60 grid place-items-center ${tone}`}><Icon size={17}/></div></div><div className="font-display text-[34px] font-bold text-white mt-3 leading-none">{value}</div><div className="text-[11px] text-slate-500 mt-2">{hint}</div></div>
}

export default function Dashboard({ onNav }: { onNav: (p: Page) => void }) {
  const { profile } = useAuth()
  const { team, members, online, isManager } = useTeam()
  const [nextEvent, setNextEvent] = useState<any>(null)
  const [openTasks, setOpenTasks] = useState(0)
  const [availabilityCount, setAvailabilityCount] = useState(0)
  useEffect(() => { if (!team) return; void (async () => { const now = new Date(); const week = new Date(now); week.setHours(0, 0, 0, 0); week.setDate(week.getDate() - ((week.getDay() + 6) % 7)); const weekStart = `${week.getFullYear()}-${String(week.getMonth()+1).padStart(2,'0')}-${String(week.getDate()).padStart(2,'0')}`; const [ev, tasks, avail] = await Promise.all([supabase.from('team_events').select('*').eq('team_id',team.id).eq('status','scheduled').gte('starts_at',new Date().toISOString()).order('starts_at').limit(1),supabase.from('team_tasks').select('id',{count:'exact',head:true}).eq('team_id',team.id).eq('completed',false),supabase.from('weekly_availability_slots').select('user_id').eq('team_id',team.id).eq('week_start',weekStart)]); setNextEvent(ev.data?.[0] ?? null); setOpenTasks(tasks.count ?? 0); setAvailabilityCount(new Set((avail.data ?? []).map((r: {user_id: string}) => r.user_id)).size) })() },[team?.id])
  const starters = members.filter(m => m.is_starter && m.role !== 'coach')
  const subs = members.filter(m => m.role === 'substitute')
  const players = members.filter(m => m.role === 'player' || m.role === 'captain')
  const onlineMembers = members.filter(m => online.has(m.user_id))
  const firstName = profile?.rl_username || profile?.username || 'Player'
  const eventDate = nextEvent ? new Date(nextEvent.starts_at) : null

  return <>
    <div className="mb-7 rounded-2xl border border-blue-400/20 bg-gradient-to-r from-[#12264a]/95 via-[#10213a]/90 to-[#102c40]/85 p-6 md:p-7 relative overflow-hidden shadow-[0_16px_45px_rgba(0,0,0,.22)]">
      <div className="absolute -right-12 -top-24 w-80 h-80 rounded-full border border-sky-300/10"/><div className="absolute right-10 -bottom-32 w-72 h-72 rounded-full border border-blue-300/10"/>
      <div className="relative flex items-end justify-between gap-5"><div><div className="flex items-center gap-2 text-[10px] uppercase tracking-[.2em] font-bold text-sky-300 mb-3"><Zap size={13}/> Team command center</div><h1 className="font-display text-3xl md:text-4xl font-bold text-white tracking-tight">Welcome back, {firstName}</h1><p className="text-sm text-slate-400 mt-2">{team?.name || 'Your team'} <span className="text-slate-600 mx-1">/</span> Everything your squad needs, in one place.</p></div><div className="hidden md:flex items-center gap-2 rounded-xl border border-emerald-300/20 bg-emerald-400/5 px-3 py-2 text-xs text-emerald-200"><span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"/>Workspace live</div></div>
    </div>
    <div className="grid grid-cols-4 gap-4 mb-5">
      <Stat label="Active players" value={players.length} icon={Users} hint="On the competitive roster"/>
      <Stat label="Substitutes" value={subs.length} icon={ShieldCheck} tone="text-violet-300" hint="Ready when needed"/>
      <Stat label="Availability" value={availabilityCount} icon={CalendarDays} hint="Submitted this week"/>
      <Stat label="Online now" value={onlineMembers.length} icon={Wifi} tone="text-emerald-300" hint="Currently in TEAM HQ"/>
    </div>
    <div className="grid grid-cols-3 gap-4 mb-4">
      <section className="panel p-5 col-span-2">
        <div className="flex items-center justify-between"><div><div className="label">Next scheduled event</div><div className="text-xs text-slate-500 mt-1">Stay ready for the next series</div></div><button className="text-xs text-sky-300 hover:text-white inline-flex items-center gap-1 transition" onClick={()=>onNav('schedule')}>Full schedule <ArrowUpRight size={14}/></button></div>
        {nextEvent ? <div className="mt-5 flex items-center gap-4"><div className="w-16 h-16 rounded-2xl bg-sky-400/10 border border-sky-300/20 grid place-items-center text-sky-200"><CalendarDays size={25}/></div><div className="min-w-0"><div className="font-display text-xl font-bold text-white">{nextEvent.title}</div><div className="text-sm text-slate-400 mt-1">{eventDate?.toLocaleString()} {nextEvent.opponent ? ` · ${nextEvent.opponent}` : ''}</div><div className="text-[10px] text-sky-300 uppercase tracking-widest mt-2">{nextEvent.event_type?.replace('_',' ') || 'Team event'}</div></div></div> : <div className="mt-5 rounded-xl border border-dashed border-slate-700/70 p-5 text-sm text-slate-500">No upcoming events scheduled. {isManager && <button className="text-sky-300 hover:text-white" onClick={()=>onNav('schedule')}>Add one now →</button>}</div>}
      </section>
      <button className="panel p-5 text-left group" onClick={()=>onNav('tasks')}><div className="flex justify-between items-center"><div className="label">Open team tasks</div><div className="w-9 h-9 rounded-xl bg-violet-400/10 text-violet-300 grid place-items-center"><ClipboardList size={17}/></div></div><div className="font-display text-4xl font-bold text-white mt-5">{openTasks}</div><div className="text-xs text-slate-500 mt-2 group-hover:text-sky-300 transition-colors">Review assignments <ArrowUpRight size={13} className="inline"/></div></button>
    </div>
    <div className="grid grid-cols-3 gap-4">
      <section className="panel p-5 col-span-2"><div className="flex justify-between items-center mb-4"><div><div className="label">Starting lineup</div><div className="text-xs text-slate-500 mt-1">Your active competitive three</div></div>{isManager && <button className="text-xs text-sky-300 hover:text-white" onClick={() => onNav('roster')}>Manage roster →</button>}</div>
        {starters.length === 0 ? <p className="text-sm text-slate-500">No starters assigned yet.{isManager ? ' Set them from the Team roster page.' : ''}</p> : <div className="grid grid-cols-3 gap-3">{starters.map(m => <div key={m.user_id} className="bg-slate-950/40 border border-slate-700/50 rounded-xl p-3 flex items-center gap-3 hover:border-sky-400/30 transition-colors"><Avatar profile={m.profile} size={40} online={online.has(m.user_id)}/><div className="min-w-0"><div className="font-semibold truncate text-sm text-white">{m.profile?.rl_username || m.profile?.username}</div><div className="text-[11px] text-slate-500">{m.profile?.current_rank || 'Rank not set'}</div></div></div>)}</div>}
        <div className="label mt-6 mb-3">Substitutes</div>{subs.length === 0 ? <p className="text-sm text-slate-500">No substitutes on the roster.</p> : <div className="flex flex-wrap gap-4">{subs.map(m => <div key={m.user_id} className="flex items-center gap-2 text-sm"><Avatar profile={m.profile} size={28} online={online.has(m.user_id)}/><span className="font-medium text-slate-300">{m.profile?.rl_username || m.profile?.username}</span></div>)}</div>}
      </section>
      <section className="panel p-5"><div className="flex items-center justify-between mb-4"><div><div className="label">Online teammates</div><div className="text-xs text-slate-500 mt-1">{onlineMembers.length} connected</div></div><span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"/></div>
        {onlineMembers.length === 0 ? <p className="text-sm text-slate-500">Nobody online right now.</p> : <div className="space-y-3">{onlineMembers.map(m => <div key={m.user_id} className="flex items-center gap-3"><Avatar profile={m.profile} size={32} online/><div className="text-sm font-medium flex-1 truncate text-slate-200">{m.profile?.rl_username || m.profile?.username}</div><RoleBadge role={m.role}/></div>)}</div>}
      </section>
    </div>
  </>
}
