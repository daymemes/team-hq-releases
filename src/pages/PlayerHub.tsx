import { useMemo, useState } from 'react'
import { Crown, GripVertical, Plus, Shield, Sparkles, Users } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useTeam } from '../lib/Team'
import { Avatar, AvailTag, Empty, PageHeader, RoleBadge } from '../components/ui'

export default function PlayerHub() {
  const { team, members, online, isManager, reload } = useTeam()
  const [dragged, setDragged] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const starters = useMemo(
    () => members.filter(m => m.is_starter).sort((a, b) => (a.lineup_position ?? 99) - (b.lineup_position ?? 99)),
    [members]
  )
  const bench = useMemo(() => members.filter(m => !m.is_starter), [members])

  async function saveLineup(ids: string[]) {
    if (!team || !isManager || busy) return
    setBusy(true); setError(''); setNotice('')
    const selected = ids.slice(0, 3)
    const { error: clearError } = await supabase.from('team_members')
      .update({ is_starter: false, lineup_position: null }).eq('team_id', team.id)
    if (clearError) {
      setError(clearError.message); setBusy(false); setDragged(null); return
    }
    for (let i = 0; i < selected.length; i++) {
      const { error: updateError } = await supabase.from('team_members')
        .update({ is_starter: true, lineup_position: i }).eq('team_id', team.id).eq('user_id', selected[i])
      if (updateError) {
        setError(updateError.message); await reload(); setBusy(false); setDragged(null); return
      }
    }
    await reload()
    setNotice('Starting lineup saved and synced with your team.')
    setBusy(false); setDragged(null)
  }

  function dropSlot(index: number) {
    if (!dragged || !isManager || busy) return
    const ids = starters.map(m => m.user_id)
    if (ids.includes(dragged)) {
      const old = ids.indexOf(dragged)
      const swap = ids[index]
      ids[index] = dragged
      if (swap) ids[old] = swap
    } else if (ids.length < 3) ids.splice(Math.min(index, ids.length), 0, dragged)
    else ids[index] = dragged
    void saveLineup(ids)
  }

  function promote(userId: string) {
    if (!isManager || busy) return
    const ids = starters.map(m => m.user_id)
    if (ids.length < 3) ids.push(userId)
    else ids[2] = userId
    void saveLineup(ids)
  }

  return (
    <>
      <PageHeader title="Player hub" sub="Your roster, starting three, and player profiles — all in one place." />
      {error && <div className="mb-5 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}
      {notice && <div className="mb-5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">{notice}</div>}

      <section className="playerhub-hero relative mb-7 overflow-hidden rounded-3xl border border-violet-300/15 p-6 md:p-8">
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-5">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-violet-300/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.2em] text-violet-200"><Sparkles size={13} /> Team roster</div>
            <h2 className="font-display text-3xl font-black tracking-tight text-white md:text-4xl">{team?.name || 'Your team'}</h2>
            <p className="mt-2 max-w-xl text-sm text-slate-300/75">Meet the players behind the team. Set your active lineup and keep every teammate easy to find.</p>
          </div>
          <div className="flex gap-3">
            <div className="rounded-2xl border border-white/10 bg-black/20 px-5 py-3 backdrop-blur"><div className="text-2xl font-black text-white tabular-nums">{members.length}</div><div className="mt-0.5 text-[10px] font-bold uppercase tracking-[.16em] text-slate-400">Players</div></div>
            <div className="rounded-2xl border border-white/10 bg-black/20 px-5 py-3 backdrop-blur"><div className="text-2xl font-black text-emerald-300 tabular-nums">{online.size}</div><div className="mt-0.5 text-[10px] font-bold uppercase tracking-[.16em] text-slate-400">Online</div></div>
          </div>
        </div>
        <div className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full bg-violet-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-fuchsia-500/10 blur-3xl" />
      </section>

      <section className="mb-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div><div className="label mb-1 text-violet-300/80">Match day</div><h2 className="font-display text-2xl font-bold text-white">Starting lineup</h2><p className="mt-1 text-xs text-slate-500">Drag players to rearrange or swap them.</p></div>
          <span className="rounded-full border border-violet-300/20 bg-violet-300/10 px-3 py-1.5 text-xs font-semibold text-violet-200">{starters.length} / 3 starters</span>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map(index => {
            const member = starters[index]
            return <div key={index} onDragOver={e => { if (isManager) e.preventDefault() }} onDrop={e => { e.preventDefault(); dropSlot(index) }}
              className={`group relative min-h-[245px] overflow-hidden rounded-3xl border p-5 transition-all duration-200 ${member ? 'border-violet-300/20 bg-gradient-to-br from-[#211733] via-[#15111f] to-[#0d0b13] shadow-[0_16px_45px_rgba(0,0,0,.22)]' : 'border-dashed border-violet-300/25 bg-violet-300/[.035] hover:border-violet-300/50 hover:bg-violet-300/[.06]'}`}>
              <div className="mb-5 flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-[.2em] text-violet-200/70">Starter 0{index + 1}</span>{member?.role === 'captain' && <span className="inline-flex items-center gap-1 rounded-full bg-amber-300/10 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-amber-200"><Crown size={11}/> Captain</span>}</div>
              {member ? <div draggable={isManager} onDragStart={() => setDragged(member.user_id)} onDragEnd={() => setDragged(null)} className="cursor-grab active:cursor-grabbing">
                <div className="flex items-center gap-4"><Avatar profile={member.profile} size={68} online={online.has(member.user_id)}/><div className="min-w-0 flex-1"><div className="truncate text-xl font-black text-white">{member.profile?.rl_username || member.profile?.username || 'Unknown player'}</div><div className="mt-1 truncate text-xs text-slate-400">@{member.profile?.username || 'player'}</div><div className="mt-2 flex flex-wrap gap-2"><RoleBadge role={member.role}/><span className="rounded-md border border-white/10 bg-white/5 px-2 py-1 text-[9px] font-semibold text-slate-300">{member.profile?.current_rank || 'Rank not set'}</span></div></div>{isManager && <GripVertical size={18} className="text-slate-500"/>}</div>
                {member.profile?.bio && <p className="mt-5 line-clamp-2 text-xs leading-relaxed text-slate-400">{member.profile.bio}</p>}
                <div className="mt-5 flex items-center justify-between border-t border-white/[.07] pt-4"><AvailTag a={member.availability}/><span className="text-[10px] text-slate-500">{online.has(member.user_id) ? 'Online now' : 'Offline'}</span></div>
              </div> : <div className="grid min-h-[155px] place-items-center text-center"><div><div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl border border-violet-300/15 bg-violet-300/[.06] text-violet-200"><Plus size={20}/></div><div className="text-sm font-semibold text-slate-300">Open lineup slot</div><div className="mt-1 text-xs text-slate-600">{isManager ? 'Drop a player here' : 'No player assigned'}</div></div></div>}
            </div>
          })}
        </div>
        {isManager && <div className="mt-3 text-right text-[11px] text-slate-500">{busy ? 'Syncing lineup…' : 'Drag and drop to change the starting three.'}</div>}
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><div className="label mb-1 text-violet-300/80">Full squad</div><h2 className="font-display text-2xl font-bold text-white">Team roster</h2><p className="mt-1 text-xs text-slate-500">Player cards, in-game names, ranks and availability.</p></div><div className="flex items-center gap-2 text-xs text-slate-400"><Users size={15}/>{members.length} members</div></div>
        {members.length === 0 ? <Empty title="No players yet">Invite teammates to build your roster.</Empty> : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {members.map(member => {
            const displayName = member.profile?.rl_username || member.profile?.username || 'Unknown player'
            const rank = member.profile?.current_rank || 'UNRANKED'
            const peak = member.profile?.peak_rank || 'Not set'
            const isCaptain = member.role === 'captain'
            return <article key={member.user_id} draggable={isManager} onDragStart={() => setDragged(member.user_id)} onDragEnd={() => setDragged(null)}
              className={`group relative isolate min-h-[340px] overflow-hidden rounded-[26px] border p-4 transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_22px_55px_rgba(0,0,0,.38)] ${isCaptain ? 'border-amber-200/35 bg-gradient-to-br from-[#44351c] via-[#201b18] to-[#100e13]' : 'border-violet-200/25 bg-gradient-to-br from-[#35234d] via-[#1b1728] to-[#100e16]'}`}>
              <div className="pointer-events-none absolute inset-0 opacity-70" style={{backgroundImage:'radial-gradient(ellipse at 80% 18%, rgba(255,255,255,.15), transparent 42%), linear-gradient(145deg, transparent 30%, rgba(255,255,255,.035) 50%, transparent 70%)'}}/>
              <div className="relative flex items-center justify-between">
                <div><div className="text-[9px] font-black uppercase tracking-[.24em] text-white/65">TEAM HQ • PLAYER CARD</div><div className={`mt-1 text-[10px] font-bold uppercase tracking-[.2em] ${isCaptain ? 'text-amber-200' : 'text-violet-200'}`}>{isCaptain ? 'Captain' : member.role}</div></div>
                <div className="rounded-xl border border-white/15 bg-black/25 px-2.5 py-1.5 text-[9px] font-black uppercase tracking-widest text-white/80">{member.is_starter ? 'STARTING III' : 'SQUAD'}</div>
              </div>
              <div className="relative mt-4 flex min-h-[150px] items-center gap-3">
                <div className="relative shrink-0">
                  <div className={`absolute -inset-3 rounded-full blur-2xl ${isCaptain ? 'bg-amber-300/20' : 'bg-violet-300/20'}`}/>
                  <div className="relative rounded-full border-[3px] border-white/20 p-1 shadow-2xl"><Avatar profile={member.profile} size={112} online={online.has(member.user_id)}/></div>
                </div>
                <div className="min-w-0 flex-1 text-right">
                  <div className={`text-4xl font-black leading-none tracking-tight ${isCaptain ? 'text-amber-100' : 'text-violet-100'}`}>{rank === 'UNRANKED' ? '—' : rank}</div>
                  <div className="mt-2 text-[9px] font-black uppercase tracking-[.22em] text-white/55">Current rank</div>
                  <div className="mt-3 inline-flex items-center rounded-lg border border-white/15 bg-black/25 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white/80">{member.role}</div>
                </div>
              </div>
              <div className="relative mt-2 border-t border-white/15 pt-3">
                <div className="truncate text-xl font-black uppercase tracking-wide text-white">{displayName}</div>
                <div className="mt-0.5 truncate text-[11px] text-white/55">@{member.profile?.username || 'player'}</div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-white/10 bg-black/20 px-3 py-2"><div className="text-[8px] font-bold uppercase tracking-[.18em] text-white/45">Peak rank</div><div className="mt-1 truncate text-xs font-bold text-white/90">{peak}</div></div>
                  <div className="rounded-xl border border-white/10 bg-black/20 px-3 py-2"><div className="text-[8px] font-bold uppercase tracking-[.18em] text-white/45">Availability</div><div className="mt-1"><AvailTag a={member.availability}/></div></div>
                </div>
                {member.profile?.bio && <p className="mt-3 line-clamp-2 min-h-8 text-[10px] leading-relaxed text-white/60">{member.profile.bio}</p>}
                <div className="mt-3 flex items-center justify-between text-[9px] font-bold uppercase tracking-[.15em] text-white/45"><span>{online.has(member.user_id) ? '● Online' : '○ Offline'}</span><span>CLRTY / TEAM HQ</span></div>
              </div>
              {isManager && !member.is_starter && <button disabled={busy || starters.length >= 3} onClick={() => promote(member.user_id)} className="btn-ghost relative mt-3 w-full !py-2 text-xs disabled:opacity-40"><Plus size={13}/> Add to starting three</button>}
            </article>
          })}
        </div>}
      </section>
      {!isManager && <div className="mt-6 flex items-center gap-2 text-xs text-slate-500"><Shield size={14}/> Only captains and managers can edit the starting lineup.</div>}
    </>
  )
}
