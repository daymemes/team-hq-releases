import { Crown, UserRound } from 'lucide-react'
import type { Availability, Profile, Role } from '../lib/types'
import { AVAIL_LABEL, ROLE_LABEL } from '../lib/types'

export function Avatar({ profile, size = 40, online }: { profile: Profile | null; size?: number; online?: boolean }) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      {profile?.avatar_url
        ? <img src={profile.avatar_url} alt={`${profile.username} profile`} className="w-full h-full rounded-full object-cover border border-sky-300/30 shadow-lg" />
        : <div className="w-full h-full rounded-full bg-gradient-to-br from-[#253c61] via-[#172b49] to-[#101722] text-sky-200 grid place-items-center border border-sky-400/25 shadow-[inset_0_0_18px_rgba(56,189,248,0.12)]"><UserRound size={size * 0.48} strokeWidth={1.7} /></div>}
      {online !== undefined && (
        <span className={`absolute -bottom-0.5 -right-0.5 rounded-full border-2 border-panel ${online ? 'bg-emerald-400' : 'bg-slate-600'}`} style={{ width: size * 0.3, height: size * 0.3 }} />
      )}
    </div>
  )
}

const roleStyle: Record<Role, string> = {
  captain: 'bg-amber-500/10 text-amber-300 border-amber-500/40',
  player: 'bg-accent/10 text-accent-glow border-accent/40',
  substitute: 'bg-violet-500/10 text-violet-300 border-violet-500/40',
  coach: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/40',
}
export function RoleBadge({ role }: { role: Role }) {
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest border rounded px-1.5 py-0.5 ${roleStyle[role]}`}>
      {role === 'captain' && <Crown size={10} />}{ROLE_LABEL[role]}
    </span>
  )
}

const availStyle: Record<Availability, string> = { available: 'text-emerald-400', limited: 'text-amber-400', unavailable: 'text-red-400' }
export function AvailTag({ a }: { a: Availability }) {
  return <span className={`text-xs font-medium ${availStyle[a]}`}>● {AVAIL_LABEL[a]}</span>
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="panel p-8 text-center text-slate-400"><div className="font-display text-lg text-slate-200 mb-1">{title}</div><div className="text-sm">{children}</div></div>
}

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between mb-6">
      <div><h1 className="font-display text-3xl font-bold tracking-tight text-white">{title}</h1>{sub && <p className="text-sm text-slate-500 mt-1">{sub}</p>}</div>
      <div className="flex gap-2">{children}</div>
    </div>
  )
}
