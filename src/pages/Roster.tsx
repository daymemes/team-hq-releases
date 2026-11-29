import { useEffect, useState } from 'react'
import { Search, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useTeam } from '../lib/Team'
import PlayerCard from '../components/PlayerCard'
import { Empty, PageHeader } from '../components/ui'
import { ROLE_LABEL, type Member, type Role } from '../lib/types'

function EditModal({ m, onClose }: { m: Member; onClose: () => void }) {
  const { reload } = useTeam()
  const [role, setRole] = useState<Role>(m.role)
  const [starter, setStarter] = useState(m.is_starter)
  const [notes, setNotes] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const isCap = m.role === 'captain'

  useEffect(() => {
    supabase.from('member_notes').select('notes').eq('team_id', m.team_id).eq('user_id', m.user_id).maybeSingle()
      .then(({ data }) => { setNotes(data?.notes ?? ''); setLoaded(true) })
  }, [m])

  async function save() {
    setBusy(true); setErr(null)
    const upd = await supabase.from('team_members').update({ role, is_starter: starter })
      .eq('team_id', m.team_id).eq('user_id', m.user_id)
    if (upd.error) { setErr(upd.error.message); setBusy(false); return }
    const n = await supabase.from('member_notes').upsert({ team_id: m.team_id, user_id: m.user_id, notes, updated_at: new Date().toISOString() })
    if (n.error) { setErr(n.error.message); setBusy(false); return }
    await reload(); onClose()
  }
  async function remove() {
    if (!confirm(`Remove ${m.profile?.rl_username || m.profile?.username} from the team?`)) return
    setBusy(true)
    const { error } = await supabase.from('team_members').delete().eq('team_id', m.team_id).eq('user_id', m.user_id)
    if (error) { setErr(error.message); setBusy(false); return }
    await reload(); onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm grid place-items-center z-50" onClick={onClose}>
      <div className="panel w-[460px] p-6 animate-rise space-y-4" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center">
          <div className="font-display text-xl font-bold">Manage {m.profile?.rl_username || m.profile?.username}</div>
          <button onClick={onClose} className="text-slate-500 hover:text-white"><X size={18} /></button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><div className="label mb-1.5">Role</div>
            <select className="input" value={role} disabled={isCap} onChange={e => setRole(e.target.value as Role)}>
              {(isCap ? ['captain'] : ['player', 'substitute', 'coach']).map(r => <option key={r} value={r}>{ROLE_LABEL[r as Role]}</option>)}
            </select></div>
          <label className="flex items-end gap-2 pb-2 text-sm cursor-pointer"><input type="checkbox" className="accent-blue-500 w-4 h-4" checked={starter} onChange={e => setStarter(e.target.checked)} />Starting lineup</label>
        </div>
        <div><div className="label mb-1.5">Private management notes <span className="normal-case tracking-normal text-slate-600">(captains / managers)</span></div>
          <textarea className="input h-24 resize-none" value={notes} disabled={!loaded} onChange={e => setNotes(e.target.value)} /></div>
        {err && <div className="text-sm rounded-lg px-3 py-2 border border-red-900 bg-red-950/40 text-red-300">{err}</div>}
        <div className="flex justify-between pt-1">
          {isCap ? <span /> : <button className="btn-danger" disabled={busy} onClick={() => void remove()}>Remove from team</button>}
          <button className="btn-primary" disabled={busy || !loaded} onClick={() => void save()}>{busy ? 'Saving…' : 'Save changes'}</button>
        </div>
      </div>
    </div>
  )
}

export default function Roster() {
  const { members, online, isManager } = useTeam()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | Role>('all')
  const [editing, setEditing] = useState<Member | null>(null)
  const shown = members.filter(m => (filter === 'all' || m.role === filter) &&
    `${m.profile?.username} ${m.profile?.rl_username}`.toLowerCase().includes(q.toLowerCase()))

  return (
    <>
      <PageHeader title="Team roster" sub={`${members.length} member${members.length === 1 ? '' : 's'} · updates live`} />
      <div className="flex gap-3 mb-5">
        <div className="relative flex-1"><Search size={15} className="absolute left-3 top-3 text-slate-500" /><input className="input pl-9" placeholder="Search players" value={q} onChange={e => setQ(e.target.value)} /></div>
        <select className="input w-48" value={filter} onChange={e => setFilter(e.target.value as 'all' | Role)}>
          <option value="all">All roles</option>{(Object.keys(ROLE_LABEL) as Role[]).map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </select>
      </div>
      {shown.length === 0 ? <Empty title="No players match">Adjust your search or filter.</Empty>
        : <div className="grid grid-cols-3 gap-4">{shown.map(m => <PlayerCard key={m.user_id} m={m} online={online.has(m.user_id)} onEdit={isManager ? () => setEditing(m) : undefined} />)}</div>}
      {editing && <EditModal m={editing} onClose={() => setEditing(null)} />}
    </>
  )
}
