import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/Auth'
import { useTeam } from '../lib/Team'
import { Avatar, PageHeader, RoleBadge } from '../components/ui'
import type { Page } from '../components/Sidebar'

function Stat({ label, value, tone = '' }: { label: string; value: number; tone?: string }) {
  return <div className="panel p-5"><div className="label">{label}</div><div className={`font-display text-4xl font-bold mt-1 ${tone}`}>{value}</div></div>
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

  return (
    <>
      <PageHeader title={`Welcome back, ${profile?.rl_username || profile?.username || ''}`} sub={team?.name} />
      <div className="grid grid-cols-4 gap-4 mb-6">
        <Stat label="Active players" value={players.length} />
        <Stat label="Substitutes" value={subs.length} tone="text-violet-300" />
        <Stat label="Availability submitted" value={availabilityCount} tone="text-sky-300" />
        <Stat label="Online now" value={onlineMembers.length} tone="text-emerald-400" />
      </div>

      <div className="grid grid-cols-3 gap-4 mb-4">
        <section className="panel p-5 col-span-2"><div className="flex items-center justify-between"><div className="label">Next scheduled event</div><button className="text-xs text-accent-glow" onClick={()=>onNav('schedule')}>Open schedule →</button></div>{nextEvent?<div className="mt-3"><div className="font-semibold text-white">{nextEvent.title}</div><div className="text-sm text-slate-400 mt-1">{new Date(nextEvent.starts_at).toLocaleString()} {nextEvent.opponent?` · ${nextEvent.opponent}`:''}</div></div>:<p className="text-sm text-slate-500 mt-3">No upcoming events scheduled.</p>}</section>
        <button className="panel p-5 text-left hover:border-accent/50" onClick={()=>onNav('tasks')}><div className="label">Open team tasks</div><div className="font-display text-4xl font-bold mt-1">{openTasks}</div><div className="text-xs text-slate-500 mt-1">View assignments →</div></button>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <section className="panel p-5 col-span-2">
          <div className="flex justify-between items-center mb-4">
            <div className="label">Starting lineup</div>
            {isManager && <button className="text-xs text-accent-glow hover:underline" onClick={() => onNav('roster')}>Edit in roster →</button>}
          </div>
          {starters.length === 0
            ? <p className="text-sm text-slate-500">No starters assigned yet.{isManager ? ' Set them from the Team roster page.' : ''}</p>
            : <div className="grid grid-cols-3 gap-3">{starters.map(m => (
                <div key={m.user_id} className="bg-raised border border-line rounded-lg p-3 flex items-center gap-3">
                  <Avatar profile={m.profile} size={40} online={online.has(m.user_id)} />
                  <div className="min-w-0"><div className="font-semibold truncate">{m.profile?.rl_username || m.profile?.username}</div><div className="text-xs text-slate-500">{m.profile?.current_rank || 'Rank not set'}</div></div>
                </div>))}</div>}
          <div className="label mt-6 mb-3">Substitutes</div>
          {subs.length === 0 ? <p className="text-sm text-slate-500">No substitutes on the roster.</p>
            : <div className="space-y-2">{subs.map(m => (
                <div key={m.user_id} className="flex items-center gap-3 text-sm"><Avatar profile={m.profile} size={28} online={online.has(m.user_id)} />
                  <span className="font-medium">{m.profile?.rl_username || m.profile?.username}</span></div>))}</div>}
        </section>

        <section className="panel p-5">
          <div className="label mb-4">Online team members</div>
          {onlineMembers.length === 0 ? <p className="text-sm text-slate-500">Nobody online.</p>
            : <div className="space-y-3">{onlineMembers.map(m => (
                <div key={m.user_id} className="flex items-center gap-3"><Avatar profile={m.profile} size={32} online />
                  <div className="text-sm font-medium flex-1 truncate">{m.profile?.rl_username || m.profile?.username}</div><RoleBadge role={m.role} /></div>))}</div>}
        </section>


      </div>
    </>
  )
}
