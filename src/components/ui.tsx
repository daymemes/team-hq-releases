import { Crown, UserRound } from 'lucide-react'
import type { Availability, Profile, Role } from '../lib/types'
import { AVAIL_LABEL, ROLE_LABEL } from '../lib/types'

export function Avatar({ profile, size = 40, online }: { profile: Profile | null; size?: number; online?: boolean }) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      {profile?.avatar_url
        ? <img src={profile.avatar_url} alt={`${profile.username} profile`} className="w-full h-full rounded-full object-cover border border-sky-300/30 shadow-lg shadow-sky-950/30" />
        : <div className="w-full h-full rounded-full bg-gradient-to-br from-[#28518a] via-[#17345b] to-[#101c30] text-sky-100 grid place-items-center border border-sky-300/25 shadow-[inset_0_0_18px_rgba(56,189,248,0.16)]"><UserRound size={size * 0.48} strokeWidth={1.7} /></div>}
      {online !== undefined && <span className={`absolute -bottom-0.5 -right-0.5 rounded-full border-[3px] border-[#111c2d] ${online ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,.7)]' : 'bg-slate-600'}`} style={{ width: size * 0.29, height: size * 0.29 }} />}
    </div>
  )
}

const roleStyle: Record<Role, string> = {
  captain: 'bg-amber-400/10 text-amber-200 border-amber-300/25',
  player: 'bg-sky-400/10 text-sky-200 border-sky-300/25',
  substitute: 'bg-violet-400/10 text-violet-200 border-violet-300/25',
  coach: 'bg-emerald-400/10 text-emerald-200 border-emerald-300/25',
}
export function RoleBadge({ role }: { role: Role }) {
  return <span className={`inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-[.13em] border rounded-md px-2 py-1 ${roleStyle[role]}`}>{role === 'captain' && <Crown size={10}/ >}{ROLE_LABEL[role]}</span>
}

const availStyle: Record<Availability, string> = { available: 'text-emerald-300', limited: 'text-amber-300', unavailable: 'text-red-300' }
export function AvailTag({ a }: { a: Availability }) { return <span className={`text-xs font-semibold ${availStyle[a]}`}>● {AVAIL_LABEL[a]}</span> }

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="panel p-10 text-center text-slate-400"><div className="mx-auto mb-4 w-12 h-12 rounded-2xl border border-slate-700/60 bg-slate-900/70 grid place-items-center text-sky-300"><UserRound size={20}/></div><div className="font-display text-lg font-bold text-slate-100 mb-1">{title}</div><div className="text-sm text-slate-500">{children}</div></div>
}

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return <div className="flex items-end justify-between gap-4 mb-7 animate-float-in"><div><div className="label text-sky-400/80 mb-2">TEAM HQ / WORKSPACE</div><h1 className="font-display text-3xl font-bold tracking-tight text-white">{title}</h1>{sub && <p className="text-sm text-slate-400 mt-1.5">{sub}</p>}</div><div className="flex gap-2 shrink-0">{children}</div></div>
}
