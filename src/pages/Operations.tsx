import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Clock3, Plus, Trash2, CalendarDays, Swords, Film, Trophy, CheckCircle2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useTeam } from '../lib/Team'
import { useAuth } from '../lib/Auth'
import { Empty, PageHeader } from '../components/ui'
import type { Page } from '../components/Sidebar'

type Row = Record<string, any>
type AvailabilitySlot = {
  id: string; team_id: string; user_id: string; week_start: string; day: string
  start_time: string; end_time: string; status: 'available' | 'limited'; note: string
}
const dateOnly = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const monday = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x }
const hhmm = (value: string) => value.slice(0, 5)
const prettyTime = (value: string) => new Date(`2000-01-01T${hhmm(value)}:00`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
const eventMeta: Record<string, { label: string; icon: typeof Swords; tone: string }> = {
  replay_review: { label: 'Replay review', icon: Film, tone: 'text-violet-300 bg-violet-400/10 border-violet-400/20' },
  practice: { label: 'Practice', icon: CalendarDays, tone: 'text-emerald-300 bg-emerald-400/10 border-emerald-400/20' },
  scrim: { label: 'Scrim', icon: Swords, tone: 'text-sky-300 bg-sky-400/10 border-sky-400/20' },
  tournament_day: { label: 'Tournament day', icon: Trophy, tone: 'text-amber-300 bg-amber-400/10 border-amber-400/20' },
}

export default function Operations({ page }: { page: Page }) {
  const { team, members, isManager } = useTeam()
  const { session } = useAuth()
  const [rows, setRows] = useState<Row[]>([])
  const [slots, setSlots] = useState<AvailabilitySlot[]>([])
  const [attendance, setAttendance] = useState<Row[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [kind, setKind] = useState('scrim')
  const [when, setWhen] = useState('')
  const [opponent, setOpponent] = useState('')
  const [editingEventId, setEditingEventId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editKind, setEditKind] = useState('scrim')
  const [editWhen, setEditWhen] = useState('')
  const [editOpponent, setEditOpponent] = useState('')
  const [editBody, setEditBody] = useState('')
  const [assignee, setAssignee] = useState('')
  const [due, setDue] = useState('')
  const [eventFilter, setEventFilter] = useState('all')
  const [weekOffset, setWeekOffset] = useState(0)
  const [selectedDay, setSelectedDay] = useState('')
  const [startTime, setStartTime] = useState('16:00')
  const [endTime, setEndTime] = useState('20:00')
  const [slotStatus, setSlotStatus] = useState<'available' | 'limited'>('available')
  const [slotNote, setSlotNote] = useState('')

  const weekStartDate = useMemo(() => { const d = monday(new Date()); d.setDate(d.getDate() + weekOffset * 7); return d }, [weekOffset])
  const weekStart = dateOnly(weekStartDate)
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => { const d = new Date(weekStartDate); d.setDate(d.getDate() + i); return d }), [weekStart])
  const selectedDate = days.find(d => dateOnly(d) === selectedDay) ?? days[0]
  const table = page === 'schedule' ? 'team_events' : page === 'tasks' ? 'team_tasks' : 'team_announcements'
  const realtimeTable = page === 'availability' ? 'weekly_availability_slots' : table

  async function load() {
    if (!team) return
    if (page === 'availability') {
      const { data, error } = await supabase.from('weekly_availability_slots').select('*').eq('team_id', team.id).eq('week_start', weekStart).order('day').order('start_time')
      if (error) setError(error.message)
      else { setSlots((data ?? []) as AvailabilitySlot[]); setError('') }
      return
    }
    let q = supabase.from(table).select('*').eq('team_id', team.id)
    if (page === 'schedule') q = q.order('starts_at')
    if (page === 'tasks') q = q.order('created_at', { ascending: false })
    if (page === 'announcements') q = q.order('pinned', { ascending: false }).order('created_at', { ascending: false })
    const { data, error } = await q
    if (error) setError(error.message)
    else { setRows(data ?? []); setError('') }
  }
  useEffect(() => { if (!selectedDay || !days.some(d => dateOnly(d) === selectedDay)) setSelectedDay(weekStart) }, [weekStart, selectedDay])
  useEffect(() => { void load() }, [team?.id, page, refresh, weekStart])
  useEffect(() => {
    let alive = true
    if (page !== 'schedule' || !team || rows.length === 0) { setAttendance([]); return }
    void supabase.from('team_event_attendance').select('*').eq('team_id', team.id).in('event_id', rows.map(r => r.id))
      .then(({ data, error }) => { if (!alive) return; if (error) setError(error.message); else setAttendance(data || []) })
    return () => { alive = false }
  }, [page, team?.id, rows])
  useEffect(() => {
    if (!team) return
    const channel = supabase.channel(`ops-${team.id}-${page}-${weekStart}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: realtimeTable, filter: `team_id=eq.${team.id}` }, () => setRefresh(x => x + 1))
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [team?.id, page, realtimeTable, weekStart])

  async function addAvailability() {
    if (!team || !session) return
    setError(''); setNotice('')
    if (!startTime || !endTime || startTime >= endTime) { setError('Choose an end time later than the start time.'); return }
    const sameDay = slots.filter(s => s.user_id === session.user.id && s.day === dateOnly(selectedDate))
    const overlaps = sameDay.some(s => s.start_time.slice(0, 5) < endTime && s.end_time.slice(0, 5) > startTime)
    if (overlaps) { setError('That time overlaps an availability window you already added.'); return }
    setBusy(true)
    const { error } = await supabase.from('weekly_availability_slots').insert({
      team_id: team.id, user_id: session.user.id, week_start: weekStart, day: dateOnly(selectedDate),
      start_time: startTime, end_time: endTime, status: slotStatus, note: slotNote.trim(),
    })
    if (error) setError(error.message)
    else { setSlotNote(''); setNotice('Availability window saved.'); setRefresh(x => x + 1) }
    setBusy(false)
  }
  async function deleteAvailability(slot: AvailabilitySlot) {
    if (!confirm('Remove this availability window?')) return
    const { error } = await supabase.from('weekly_availability_slots').delete().eq('id', slot.id)
    if (error) setError(error.message); else setRefresh(x => x + 1)
  }

  async function create() {
    if (!team || !session) return
    setBusy(true); setError(''); setNotice('')
    let payload: Row = { team_id: team.id, created_by: session.user.id, title: title.trim() }
    if (page === 'schedule') payload = { ...payload, event_type: kind, starts_at: new Date(when).toISOString(), opponent: opponent.trim(), description: body.trim() }
    if (page === 'tasks') payload = { ...payload, description: body.trim(), assigned_to: assignee || null, due_at: due ? new Date(due).toISOString() : null }
    if (page === 'announcements') payload = { ...payload, body: body.trim() }
    const { error } = await supabase.from(table).insert(payload)
    if (error) setError(error.message)
    else { setTitle(''); setBody(''); setWhen(''); setOpponent(''); setDue(''); setAssignee(''); setNotice('Published successfully.'); setRefresh(x => x + 1) }
    setBusy(false)
  }
  async function saveAttendance(eventId: string, status: string) {
    if (!team || !session) return
    setError(''); setNotice('')
    if (!status) {
      const { error } = await supabase.from('team_event_attendance').delete().eq('event_id', eventId).eq('user_id', session.user.id)
      if (error) setError(error.message); else { setNotice('RSVP cleared.'); setRefresh(x => x + 1) }
      return
    }
    const { error } = await supabase.from('team_event_attendance').upsert({
      team_id: team.id, event_id: eventId, user_id: session.user.id, status, updated_at: new Date().toISOString(),
    }, { onConflict: 'event_id,user_id' })
    if (error) setError(error.message); else { setNotice('Your attendance response was saved.'); setRefresh(x => x + 1) }
  }
  async function update(id: string, patch: Row) {
    const { error } = await supabase.from(table).update(patch).eq('id', id)
    if (error) setError(error.message); else setRefresh(x => x + 1)
  }
  function beginEditEvent(event: Row) {
    const localDate = new Date(event.starts_at)
    const localValue = new Date(localDate.getTime() - localDate.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
    setEditingEventId(event.id)
    setEditTitle(event.title ?? '')
    setEditKind(event.event_type ?? 'scrim')
    setEditWhen(localValue)
    setEditOpponent(event.opponent ?? '')
    setEditBody(event.description ?? '')
    setError('')
    setNotice('')
  }
  async function saveEvent(id: string) {
    if (!editTitle.trim() || !editWhen) {
      setError('Add an event name and date/time before saving.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    const { error } = await supabase.from('team_events').update({
      title: editTitle.trim(),
      event_type: editKind,
      starts_at: new Date(editWhen).toISOString(),
      opponent: editOpponent.trim(),
      description: editBody.trim(),
    }).eq('id', id)
    if (error) setError(error.message)
    else {
      setEditingEventId(null)
      setNotice('Event updated successfully.')
      setRefresh(x => x + 1)
    }
    setBusy(false)
  }
  async function remove(id: string) {
    if (!confirm('Delete this item?')) return
    const { error } = await supabase.from(table).delete().eq('id', id)
    if (error) setError(error.message); else setRefresh(x => x + 1)
  }

  const headings: Record<string, string> = { availability: 'Weekly availability', schedule: 'Team schedule', tasks: 'Team tasks', announcements: 'Announcements' }
  const mySlots = slots.filter(s => s.user_id === session?.user.id && s.day === dateOnly(selectedDate)).sort((a, b) => a.start_time.localeCompare(b.start_time))
  const weekLabel = `${weekStartDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${days[6].toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`
  const isCurrentWeek = weekOffset === 0

  return <>
    <PageHeader title={headings[page] || 'Team'} sub={page === 'availability' ? 'Build your week around real time windows, not a single yes/no status.' : 'The competitive calendar, tasks, and team updates in one place.'}>
      {page === 'availability' && <div className="flex items-center gap-1 rounded-lg border border-line bg-ink p-1"><button className="btn-ghost !px-2 !py-1.5" title="Previous week" onClick={() => setWeekOffset(x => x - 1)}><ChevronLeft size={16} /></button><span className="px-2 text-xs font-semibold text-slate-300 min-w-32 text-center">{weekLabel}</span><button className="btn-ghost !px-2 !py-1.5" title="Next week" onClick={() => setWeekOffset(x => x + 1)}><ChevronRight size={16} /></button>{!isCurrentWeek && <button className="btn-ghost !px-2 !py-1.5 text-xs" onClick={() => setWeekOffset(0)}>Today</button>}</div>}
    </PageHeader>
    {error && <div className="mb-4 text-sm text-red-300 bg-red-950/40 border border-red-900 rounded-lg p-3">{error}</div>}
    {notice && <div className="mb-4 text-sm text-emerald-300 bg-emerald-950/30 border border-emerald-900/60 rounded-lg p-3">{notice}</div>}

    {page === 'availability' && <div className="space-y-5">
      <section className="panel p-5 md:p-6">
        <div className="flex items-start justify-between gap-4 mb-5"><div><div className="font-display text-xl font-bold text-white">Plan your availability</div><p className="text-sm text-slate-500 mt-1">Select a day, add one or more time windows, and tell the team whether it is fully open or limited.</p></div><div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-500"><span className="w-2 h-2 rounded-full bg-emerald-400"/> Available <span className="w-2 h-2 rounded-full bg-amber-400 ml-2"/> Limited</div></div>
        <div className="grid grid-cols-7 gap-2 mb-5">
          {days.map(d => {
            const key = dateOnly(d); const count = slots.filter(s => s.user_id === session?.user.id && s.day === key).length; const active = key === dateOnly(selectedDate)
            return <button key={key} onClick={() => setSelectedDay(key)} className={`rounded-xl border p-3 text-left transition ${active ? 'bg-accent/15 border-accent/60 shadow-[0_0_0_1px_rgba(59,130,246,0.12)]' : 'bg-ink border-line hover:border-slate-600'}`}>
              <div className={`text-[10px] uppercase tracking-widest ${active ? 'text-sky-200' : 'text-slate-500'}`}>{d.toLocaleDateString(undefined, { weekday: 'short' })}</div>
              <div className={`font-display text-2xl font-bold mt-1 ${active ? 'text-white' : 'text-slate-200'}`}>{d.getDate()}</div>
              <div className="text-[10px] text-slate-500 mt-2">{count ? `${count} window${count === 1 ? '' : 's'}` : 'No times yet'}</div>
            </button>
          })}
        </div>
        <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-5">
          <div className="rounded-xl bg-ink border border-line p-4 md:p-5">
            <div className="flex items-center gap-2 mb-4"><CalendarDays size={17} className="text-sky-300"/><div><div className="font-semibold text-white">{selectedDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</div><div className="text-[11px] text-slate-500">Add a time window for this day</div></div></div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label><span className="label block mb-1.5">Start time</span><input className="input" type="time" step={900} value={startTime} onChange={e => setStartTime(e.target.value)} /></label>
              <label><span className="label block mb-1.5">End time</span><input className="input" type="time" step={900} value={endTime} onChange={e => setEndTime(e.target.value)} /></label>
              <label><span className="label block mb-1.5">Availability type</span><select className="input" value={slotStatus} onChange={e => setSlotStatus(e.target.value as 'available' | 'limited')}><option value="available">Available — can scrim / play</option><option value="limited">Limited — might be available</option></select></label>
              <label><span className="label block mb-1.5">Note (optional)</span><input className="input" maxLength={100} placeholder="e.g. after school, can play 2 series" value={slotNote} onChange={e => setSlotNote(e.target.value)} /></label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 mt-4"><div className="text-xs text-slate-500 inline-flex items-center gap-1.5"><Clock3 size={14}/> {startTime && endTime && startTime < endTime ? `${prettyTime(startTime)} – ${prettyTime(endTime)}` : 'Set a valid time range'}</div><button className="btn-primary" disabled={busy || !startTime || !endTime || startTime >= endTime} onClick={() => void addAvailability()}><Plus size={16}/>{busy ? 'Saving…' : 'Add time window'}</button></div>
          </div>
          <div className="rounded-xl bg-ink border border-line p-4 md:p-5">
            <div className="font-semibold text-white mb-1">Your windows</div><p className="text-xs text-slate-500 mb-4">Add multiple blocks to show exactly when you can play.</p>
            {mySlots.length === 0 ? <div className="rounded-lg border border-dashed border-line p-6 text-center text-sm text-slate-500">No availability added for this day yet.</div> : <div className="space-y-2">{mySlots.map(slot => <div key={slot.id} className="flex items-center gap-3 border border-line bg-raised rounded-lg p-3"><span className={`w-2 h-9 rounded-full ${slot.status === 'available' ? 'bg-emerald-400' : 'bg-amber-400'}`} /><div className="min-w-0 flex-1"><div className="font-semibold text-sm text-white">{prettyTime(slot.start_time)} – {prettyTime(slot.end_time)}</div><div className={`text-[10px] uppercase tracking-widest mt-0.5 ${slot.status === 'available' ? 'text-emerald-300' : 'text-amber-300'}`}>{slot.status === 'available' ? 'Available' : 'Limited'}{slot.note ? ` · ${slot.note}` : ''}</div></div><button className="text-slate-500 hover:text-red-300 p-1" title="Remove window" onClick={() => void deleteAvailability(slot)}><Trash2 size={15}/></button></div>)}</div>}
          </div>
        </div>
      </section>
      <section className="panel p-5 md:p-6">
        <div className="flex items-center justify-between mb-4"><div><div className="font-display text-xl font-bold text-white">Team availability</div><p className="text-xs text-slate-500 mt-1">A shared view of each player's time windows for {weekLabel}.</p></div><span className="text-[10px] uppercase tracking-widest text-slate-500">{members.length} teammates</span></div>
        <div className="space-y-3">
          {members.map(member => {
            const playerSlots = slots.filter(s => s.user_id === member.user_id).sort((a, b) => a.day.localeCompare(b.day) || a.start_time.localeCompare(b.start_time))
            return <div key={member.user_id} className="rounded-xl border border-line bg-ink p-4">
              <div className="flex items-center justify-between gap-3 mb-3"><div className="font-semibold text-white">{member.profile?.rl_username || member.profile?.username || 'Player'}</div><div className="text-[10px] text-slate-500">{playerSlots.length} window{playerSlots.length === 1 ? '' : 's'} this week</div></div>
              {playerSlots.length === 0 ? <div className="text-xs text-slate-600">No times submitted yet.</div> : <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2">{playerSlots.map(slot => <div key={slot.id} className="flex items-center gap-2 rounded-lg bg-raised border border-line px-3 py-2"><div className={`w-1.5 h-7 rounded-full ${slot.status === 'available' ? 'bg-emerald-400' : 'bg-amber-400'}`} /><div className="min-w-0"><div className="text-xs font-semibold text-slate-200">{new Date(`${slot.day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' })} · {prettyTime(slot.start_time)}–{prettyTime(slot.end_time)}</div><div className="text-[10px] text-slate-500 truncate">{slot.status === 'available' ? 'Available' : 'Limited'}{slot.note ? ` · ${slot.note}` : ''}</div></div></div>)}</div>}
            </div>
          })}
        </div>
      </section>
    </div>}

    {page === 'schedule' && <div className="space-y-5">
      {isManager && <section className="panel p-5 md:p-6">
        <div className="font-display text-xl font-bold text-white mb-1">Build the schedule</div><p className="text-xs text-slate-500 mb-4">Keep the calendar focused on competitive team activities.</p>
        <div className="grid md:grid-cols-2 gap-3"><label><span className="label block mb-1.5">Event name</span><input className="input" placeholder="e.g. vs. Nova Academy" value={title} onChange={e => setTitle(e.target.value)}/></label><label><span className="label block mb-1.5">Event type</span><select className="input" value={kind} onChange={e => setKind(e.target.value)}><option value="scrim">Scrim</option><option value="practice">Practice</option><option value="replay_review">Replay review</option><option value="tournament_day">Tournament day</option></select></label><label><span className="label block mb-1.5">Date and start time</span><input className="input" type="datetime-local" value={when} onChange={e => setWhen(e.target.value)}/></label><label><span className="label block mb-1.5">Opponent / event</span><input className="input" placeholder="Opponent, qualifier, bracket…" value={opponent} onChange={e => setOpponent(e.target.value)}/></label></div>
        <label className="block mt-3"><span className="label block mb-1.5">Details</span><textarea className="input min-h-20" placeholder="Lobby details, format, links, replay IDs…" value={body} onChange={e => setBody(e.target.value)}/></label>
        <div className="flex justify-end mt-4"><button className="btn-primary" disabled={busy || !title.trim() || !when} onClick={() => void create()}><Plus size={15}/>{busy ? 'Adding…' : 'Add to schedule'}</button></div>
      </section>}
      <div className="flex flex-wrap items-center gap-2">{[['all', 'All'], ['scrim', 'Scrims'], ['practice', 'Practice'], ['replay_review', 'Replay reviews'], ['tournament_day', 'Tournament days']].map(([value, label]) => <button key={value} onClick={() => setEventFilter(value)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${eventFilter === value ? 'bg-accent/15 border-accent/50 text-sky-200' : 'border-line text-slate-500 hover:text-white'}`}>{label}</button>)}</div>
      {rows.filter(r => eventFilter === 'all' || r.event_type === eventFilter).length === 0 ? <Empty title="Nothing on the calendar">{isManager ? 'Add your next scrim, replay review, or tournament day above.' : 'Your managers have not added any events yet.'}</Empty> : <div className="space-y-3">{rows.filter(r => eventFilter === 'all' || r.event_type === eventFilter).map(r => {
        const meta = eventMeta[r.event_type] ?? eventMeta.scrim; const Icon = meta.icon
        return <article key={r.id} className="panel p-5 flex gap-4 items-start">
          <div className="w-[66px] shrink-0 rounded-xl bg-ink border border-line p-2 text-center"><div className="text-[10px] uppercase tracking-widest text-slate-500">{new Date(r.starts_at).toLocaleDateString(undefined, { month: 'short' })}</div><div className="font-display text-3xl font-bold text-white leading-tight">{new Date(r.starts_at).getDate()}</div><div className="text-[10px] text-slate-500">{new Date(r.starts_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</div></div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2"><span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${meta.tone}`}><Icon size={12}/>{meta.label}</span>{r.status === 'completed' && <span className="text-[10px] text-emerald-300 inline-flex items-center gap-1"><CheckCircle2 size={12}/> Completed</span>}</div>
            {editingEventId === r.id ? <div className="mt-3 space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <label><span className="label block mb-1.5">Event name</span><input className="input" value={editTitle} onChange={e => setEditTitle(e.target.value)} placeholder="Event name"/></label>
                <label><span className="label block mb-1.5">Event type</span><select className="input" value={editKind} onChange={e => setEditKind(e.target.value)}><option value="scrim">Scrim</option><option value="replay_review">Replay review</option><option value="tournament_day">Tournament day</option></select></label>
                <label><span className="label block mb-1.5">Date and start time</span><input className="input" type="datetime-local" value={editWhen} onChange={e => setEditWhen(e.target.value)}/></label>
                <label><span className="label block mb-1.5">Opponent / event</span><input className="input" value={editOpponent} onChange={e => setEditOpponent(e.target.value)} placeholder="Opponent, qualifier, bracket…"/></label>
              </div>
              <label className="block"><span className="label block mb-1.5">Details</span><textarea className="input min-h-20" value={editBody} onChange={e => setEditBody(e.target.value)} placeholder="Lobby details, format, links, replay IDs…"/></label>
              <div className="flex flex-wrap justify-end gap-2"><button className="btn-ghost" onClick={() => setEditingEventId(null)}>Cancel</button><button className="btn-primary" disabled={busy || !editTitle.trim() || !editWhen} onClick={() => void saveEvent(r.id)}>{busy ? 'Saving…' : 'Save changes'}</button></div>
            </div> : <>
              <h3 className="font-display text-lg font-bold text-white mt-2">{r.title}</h3><div className="text-sm text-slate-400">{r.opponent || 'Team event'}{r.description ? ` · ${r.description}` : ''}</div>{r.result && <div className="text-xs text-emerald-300 mt-2">Result / notes: {r.result}</div>}
            </>}
          </div>
          {isManager && <div className="w-36 shrink-0 space-y-2">
            {editingEventId !== r.id && <><button className="btn-ghost w-full text-xs" onClick={() => beginEditEvent(r)}>Edit event</button><input className="input text-xs" placeholder="Result / score" defaultValue={r.result} onBlur={e => { if (e.target.value !== r.result) void update(r.id, { result: e.target.value, status: e.target.value ? 'completed' : 'scheduled' }) }}/><button className="text-xs text-red-400 hover:text-red-300" onClick={() => void remove(r.id)}>Delete event</button></>}
          </div>}
        </article>
      })}</div>}
    </div>}

    {page === 'tasks' && <>
      {isManager && <section className="panel p-5 mb-5 space-y-3"><div className="font-display text-xl font-bold text-white">Assign a team task</div><input className="input" placeholder="Task title" value={title} onChange={e => setTitle(e.target.value)}/><textarea className="input" placeholder="Details / instructions" value={body} onChange={e => setBody(e.target.value)}/><div className="grid md:grid-cols-2 gap-3"><select className="input" value={assignee} onChange={e => setAssignee(e.target.value)}><option value="">Unassigned</option>{members.map(m => <option key={m.user_id} value={m.user_id}>{m.profile?.rl_username || m.profile?.username}</option>)}</select><input className="input" type="datetime-local" value={due} onChange={e => setDue(e.target.value)}/></div><button className="btn-primary" disabled={busy || !title.trim()} onClick={() => void create()}><Plus size={15}/>Assign task</button></section>}
      {rows.length === 0 ? <Empty title="No team tasks">{isManager ? 'Create tasks for replay reviews, practice, roster prep, and tournament registration.' : 'No tasks have been assigned.'}</Empty> : <div className="space-y-2">{rows.map(r => <div key={r.id} className="panel p-4 flex items-center gap-3"><input type="checkbox" className="w-4 h-4 accent-blue-500" checked={r.completed} onChange={e => void update(r.id, { completed: e.target.checked })}/><div className="flex-1 min-w-0"><div className={`font-medium ${r.completed ? 'line-through text-slate-500' : 'text-white'}`}>{r.title}</div><div className="text-xs text-slate-500">{r.description} {r.assigned_to ? ` · Assigned: ${members.find(m => m.user_id === r.assigned_to)?.profile?.rl_username || members.find(m => m.user_id === r.assigned_to)?.profile?.username || 'Player'}` : ' · Unassigned'}{r.due_at ? ` · Due ${new Date(r.due_at).toLocaleString()}` : ''}</div></div>{isManager && <button className="text-xs text-red-400" onClick={() => void remove(r.id)}>Delete</button>}</div>)}</div>}
    </>}

    {page === 'announcements' && <>
      {isManager && <section className="panel p-5 mb-5 space-y-3"><div className="font-display text-xl font-bold text-white">Team announcement</div><input className="input" placeholder="Announcement title" value={title} onChange={e => setTitle(e.target.value)}/><textarea className="input min-h-24" placeholder="Message for the team" value={body} onChange={e => setBody(e.target.value)}/><button className="btn-primary" disabled={busy || !title.trim() || !body.trim()} onClick={() => void create()}><Plus size={15}/>Publish announcement</button></section>}
      {rows.length === 0 ? <Empty title="No announcements">Team updates and important information will appear here.</Empty> : <div className="space-y-3">{rows.map(r => <article key={r.id} className="panel p-5"><div className="flex justify-between gap-4"><div><div className="font-semibold text-white">{r.title}</div><div className="text-xs text-slate-500 mt-1">{new Date(r.created_at).toLocaleString()}</div></div>{isManager && <div className="flex gap-3 text-xs shrink-0"><button className="text-accent-glow" onClick={() => void update(r.id, { pinned: !r.pinned })}>{r.pinned ? 'Unpin' : 'Pin'}</button><button className="text-red-400" onClick={() => void remove(r.id)}>Delete</button></div>}</div><p className="text-sm text-slate-300 whitespace-pre-wrap mt-4">{r.body}</p></article>)}</div>}
    </>}
  </>
}
