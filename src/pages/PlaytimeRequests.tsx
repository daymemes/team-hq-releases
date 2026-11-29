import { useEffect, useMemo, useState } from 'react'
import { Check, Clock3, MessageSquare, ShieldCheck, UserRound, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useTeam } from '../lib/Team'
import { useAuth } from '../lib/Auth'
import { Avatar, Empty, PageHeader, RoleBadge } from '../components/ui'

type RequestKind = 'starting_spot' | 'more_playtime' | 'step_down'
type RequestRow = {
  id: string
  team_id: string
  user_id: string
  request_type: RequestKind
  note: string
  status: 'pending' | 'approved' | 'declined'
  created_at: string
  reviewed_at: string | null
  reviewed_by: string | null
}

const requestLabels: Record<RequestKind, string> = {
  starting_spot: 'Request a starting spot',
  more_playtime: 'Request more playing time',
  step_down: 'Request to leave starting lineup',
}

export default function PlaytimeRequests() {
  const { team, members, isManager, reload } = useTeam()
  const { session } = useAuth()
  const [rows, setRows] = useState<RequestRow[]>([])
  const [kind, setKind] = useState<RequestKind>('starting_spot')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [filter, setFilter] = useState<'pending' | 'all'>('pending')
  const [refresh, setRefresh] = useState(0)

  const memberById = useMemo(() => new Map(members.map(m => [m.user_id, m])), [members])
  const minePending = rows.some(r => r.user_id === session?.user.id && r.status === 'pending')
  const visibleRows = rows.filter(r => (isManager || r.user_id === session?.user.id) && (!isManager || filter === 'all' || r.status === 'pending'))

  async function load() {
    if (!team) return
    let query = supabase.from('playtime_requests').select('*').eq('team_id', team.id)
    if (!isManager && session?.user.id) query = query.eq('user_id', session.user.id)
    const { data, error } = await query.order('created_at', { ascending: false })
    if (error) setError(error.message)
    else { setRows((data ?? []) as RequestRow[]); setError('') }
  }

  useEffect(() => { void load() }, [team?.id, refresh])
  useEffect(() => {
    if (!team) return
    const channel = supabase.channel(`playtime-${team.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'playtime_requests', filter: `team_id=eq.${team.id}` }, () => setRefresh(v => v + 1))
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [team?.id])

  async function submit() {
    if (!team || !session || busy) return
    setBusy(true); setError(''); setNotice('')
    const { error } = await supabase.from('playtime_requests').insert({
      team_id: team.id, user_id: session.user.id, request_type: kind, note: note.trim(),
    })
    if (error) setError(error.message)
    else { setNote(''); setNotice('Your request was sent to the captain and coaching staff.'); setRefresh(v => v + 1) }
    setBusy(false)
  }

  async function review(request: RequestRow, decision: 'approved' | 'declined') {
    if (!team || !session || !isManager || busy) return
    setBusy(true); setError(''); setNotice('')
    if (decision === 'approved' && request.request_type !== 'more_playtime') {
      const target = memberById.get(request.user_id)
      if (!target) { setError('That player is no longer on the roster.'); setBusy(false); return }
      const starters = members.filter(m => m.is_starter).sort((a, b) => (a.lineup_position ?? 99) - (b.lineup_position ?? 99))
      let selected = starters.map(m => m.user_id)
      if (request.request_type === 'step_down') selected = selected.filter(id => id !== request.user_id)
      if (request.request_type === 'starting_spot' && !selected.includes(request.user_id)) {
        if (selected.length >= 3) selected = [...selected.slice(0, 2), request.user_id]
        else selected.push(request.user_id)
      }
      const { error: clearError } = await supabase.from('team_members').update({ is_starter: false, lineup_position: null }).eq('team_id', team.id)
      if (clearError) { setError(clearError.message); setBusy(false); return }
      for (let i = 0; i < selected.length; i++) {
        const { error: lineupError } = await supabase.from('team_members').update({ is_starter: true, lineup_position: i })
          .eq('team_id', team.id).eq('user_id', selected[i])
        if (lineupError) { setError(lineupError.message); await reload(); setBusy(false); return }
      }
    }
    const { error } = await supabase.from('playtime_requests').update({
      status: decision, reviewed_at: new Date().toISOString(), reviewed_by: session.user.id,
    }).eq('id', request.id).eq('status', 'pending')
    if (error) setError(error.message)
    else { setNotice(decision === 'approved' ? 'Request approved.' : 'Request declined.'); setRefresh(v => v + 1); await reload() }
    setBusy(false)
  }

  return <>
    <PageHeader title="Playtime requests" sub="Players can speak up about their role. Captains and coaches can review requests and keep the lineup in sync." />
    {error && <div className="mb-4 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}
    {notice && <div className="mb-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">{notice}</div>}

    <div className="grid gap-5 lg:grid-cols-[.85fr_1.15fr]">
      <section className="panel p-5 md:p-6 h-fit">
        <div className="mb-1 flex items-center gap-2"><MessageSquare size={17} className="text-violet-300"/><h2 className="font-display text-xl font-bold text-white">Make a request</h2></div>
        <p className="mb-5 text-xs leading-relaxed text-slate-500">Your request is private. Only captains and coaches can review the team request queue. You can always see your own request status.</p>
        {minePending ? <div className="rounded-xl border border-amber-300/20 bg-amber-300/[.06] p-4 text-sm text-amber-100"><Clock3 size={16} className="mb-2"/>You already have a request waiting for review. You can submit another once it has been reviewed.</div> : <>
          <label className="mb-2 block"><span className="label mb-1.5 block">What would you like to request?</span>
            <select className="input" value={kind} onChange={e => setKind(e.target.value as RequestKind)}>
              <option value="starting_spot">I want to start</option>
              <option value="more_playtime">I'd like more playing time</option>
              <option value="step_down">Please take me out of the starting lineup</option>
            </select>
          </label>
          <label className="mb-4 block"><span className="label mb-1.5 block">Reason / note (optional)</span><textarea className="input min-h-28 resize-y" maxLength={500} placeholder="Let the captain or coaches know what you're thinking…" value={note} onChange={e => setNote(e.target.value)}/></label>
          <button className="btn-primary w-full" disabled={busy} onClick={() => void submit()}>{busy ? 'Sending…' : 'Submit request'}</button>
        </>}
        <div className="mt-5 rounded-xl border border-white/[.06] bg-black/20 p-3 text-[11px] leading-relaxed text-slate-500"><ShieldCheck size={14} className="mb-1 text-violet-300"/>Requests are private to team leadership. Only captain/coach approvals change the starting three.</div>
      </section>

      <section className="panel p-5 md:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-display text-xl font-bold text-white">{isManager ? 'Captain & coach inbox' : 'Your request status'}</h2><p className="mt-1 text-xs text-slate-500">{isManager ? 'Private team queue — only captains and coaches can see these requests.' : 'Only you and team leadership can see your request.'}</p></div>
          {isManager && <div className="flex rounded-lg border border-white/10 bg-black/20 p-1"><button onClick={() => setFilter('pending')} className={`rounded-md px-3 py-1.5 text-xs font-semibold ${filter === 'pending' ? 'bg-violet-400/15 text-violet-200' : 'text-slate-500'}`}>Pending</button><button onClick={() => setFilter('all')} className={`rounded-md px-3 py-1.5 text-xs font-semibold ${filter === 'all' ? 'bg-violet-400/15 text-violet-200' : 'text-slate-500'}`}>All</button></div>}
        </div>
        {visibleRows.length === 0 ? <Empty title={filter === 'pending' ? 'No pending requests' : 'No requests yet'}>{isManager ? 'New player requests will appear here.' : 'You have not submitted a request yet.'}</Empty> : <div className="space-y-3">
          {visibleRows.map(request => {
            const member = memberById.get(request.user_id)
            return <article key={request.id} className="rounded-xl border border-white/[.07] bg-black/20 p-4">
              <div className="flex items-start gap-3">
                <Avatar profile={member?.profile ?? null} size={42}/>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><span className="font-semibold text-white">{member?.profile?.rl_username || member?.profile?.username || 'Former player'}</span>{member && <RoleBadge role={member.role}/>}</div>
                  <div className="mt-1 text-sm font-semibold text-violet-200">{requestLabels[request.request_type]}</div>
                  {request.note && <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-400">{request.note}</p>}
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] text-slate-500"><UserRound size={12}/>{new Date(request.created_at).toLocaleString()}<span className="rounded-full border border-white/10 px-2 py-0.5 uppercase tracking-wider">{request.status}</span></div>
                </div>
              </div>
              {isManager && request.status === 'pending' && <div className="mt-4 flex justify-end gap-2 border-t border-white/[.06] pt-3"><button className="btn-ghost !py-2 text-xs text-red-300" disabled={busy} onClick={() => void review(request, 'declined')}><X size={14}/>Decline</button><button className="btn-primary !py-2 text-xs" disabled={busy} onClick={() => void review(request, 'approved')}><Check size={14}/>Approve</button></div>}
            </article>
          })}
        </div>}
      </section>
    </div>
  </>
}
