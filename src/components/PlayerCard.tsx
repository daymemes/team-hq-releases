import { Pencil, Trophy } from 'lucide-react'
import type { Member } from '../lib/types'
import { Avatar, RoleBadge } from './ui'

export default function PlayerCard({ m, online, onEdit }: { m: Member; online: boolean; onEdit?: () => void }) {
  const p = m.profile
  const cap = m.role === 'captain'
  return (
    <div className={`panel p-5 animate-rise relative overflow-hidden group ${cap ? 'border-amber-400/30' : ''}`}>
      <div className={`absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent ${cap ? 'via-amber-300/80' : 'via-sky-300/40'} to-transparent`}/>
      <div className="absolute -right-12 -top-12 w-32 h-32 rounded-full bg-sky-400/5 blur-2xl group-hover:bg-sky-400/10 transition-colors"/>
      {onEdit && <button onClick={onEdit} title="Manage player" className="absolute top-4 right-4 text-slate-500 hover:text-white opacity-0 group-hover:opacity-100 transition"><Pencil size={15}/></button>}
      <div className="relative flex items-center gap-4"><Avatar profile={p} size={58} online={online}/><div className="min-w-0"><div className="font-display text-lg font-bold text-white truncate">{p?.rl_username || p?.username}</div><div className="text-xs text-slate-500 truncate">@{p?.username}</div><div className="mt-2 flex flex-wrap items-center gap-2"><RoleBadge role={m.role}/>{m.is_starter && <span className="text-[9px] font-bold uppercase tracking-widest text-sky-300 inline-flex items-center gap-1"><Trophy size={10}/>Starter</span>}</div></div></div>
      <dl className="relative grid grid-cols-2 gap-3 mt-5 text-sm"><div className="rounded-xl bg-slate-950/35 border border-slate-700/40 p-3"><dt className="label">Current rank</dt><dd className="text-slate-200 mt-1 font-semibold">{p?.current_rank || '—'}</dd></div><div className="rounded-xl bg-slate-950/35 border border-slate-700/40 p-3"><dt className="label">Peak rank</dt><dd className="text-slate-200 mt-1 font-semibold">{p?.peak_rank || '—'}</dd></div></dl>
      {p?.bio && <p className="text-xs text-slate-400 mt-4 leading-relaxed">{p.bio}</p>}
    </div>
  )
}
