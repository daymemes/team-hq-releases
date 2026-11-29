import { Pencil } from 'lucide-react'
import type { Member } from '../lib/types'
import { Avatar, RoleBadge } from './ui'

export default function PlayerCard({ m, online, onEdit }: { m: Member; online: boolean; onEdit?: () => void }) {
  const p = m.profile
  const cap = m.role === 'captain'
  return (
    <div className={`panel p-5 animate-rise relative overflow-hidden group ${cap ? 'border-amber-500/40' : ''}`}>
      {cap && <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-amber-400/0 via-amber-400 to-amber-400/0" />}
      {onEdit && <button onClick={onEdit} title="Manage" className="absolute top-3 right-3 text-slate-500 hover:text-white opacity-0 group-hover:opacity-100 transition"><Pencil size={15} /></button>}
      <div className="flex items-center gap-4">
        <Avatar profile={p} size={56} online={online} />
        <div className="min-w-0">
          <div className="font-display text-lg font-bold text-white truncate">{p?.rl_username || p?.username}</div>
          <div className="text-xs text-slate-500 truncate">@{p?.username}</div>
          <div className="mt-1.5 flex items-center gap-2"><RoleBadge role={m.role} />{m.is_starter && <span className="text-[10px] font-bold uppercase tracking-widest text-accent-glow">Starter</span>}</div>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3 mt-5 text-sm">
        <div><dt className="label">Current</dt><dd>{p?.current_rank || '—'}</dd></div>
        <div><dt className="label">Peak</dt><dd>{p?.peak_rank || '—'}</dd></div>
      </dl>
      {p?.bio && <p className="text-xs text-slate-400 mt-4 line-clamp-3">{p.bio}</p>}
    </div>
  )
}
