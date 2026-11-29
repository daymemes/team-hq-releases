import { LayoutDashboard, LogOut, Users, CalendarDays, CalendarClock, ClipboardList, Megaphone, UserRound, Settings2 } from 'lucide-react'
import { useAuth } from '../lib/Auth'
import { useTeam } from '../lib/Team'
import { Avatar, RoleBadge } from './ui'

export type Page = 'dashboard' | 'roster' | 'availability' | 'schedule' | 'tasks' | 'announcements' | 'profile' | 'settings'
const NAV = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'roster', label: 'Team roster', icon: Users },
  { id: 'availability', label: 'Availability planner', icon: CalendarClock },
  { id: 'schedule', label: 'Schedule', icon: CalendarDays },
  { id: 'tasks', label: 'Team tasks', icon: ClipboardList },
  { id: 'announcements', label: 'Announcements', icon: Megaphone },
] as const

export default function Sidebar({ page, onNav }: { page: Page; onNav: (p: Page) => void }) {
  const { profile, signOut } = useAuth()
  const { team, teams, me, setActiveTeam, isManager } = useTeam()
  return (
    <aside className="w-64 shrink-0 bg-ink border-r border-line flex flex-col">
      <div className="px-5 pt-6 pb-5">
        <div className="font-display text-2xl font-bold tracking-[0.2em] text-white">TEAM<span className="text-accent">HQ</span></div>
        {teams && teams.length > 1 ? <select aria-label="Active team" className="input mt-3" value={team?.id} onChange={e => setActiveTeam(e.target.value)}>{teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select> : <div className="label mt-2 truncate">{team?.name}</div>}
      </div>
      <nav className="px-3 flex-1 space-y-1">
        {NAV.map(n => <button key={n.id} onClick={() => onNav(n.id)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition relative ${page === n.id ? 'bg-accent/10 text-white' : 'text-slate-400 hover:text-white hover:bg-raised'}`}>
          {page === n.id && <span className="absolute left-0 top-2 bottom-2 w-0.5 bg-accent rounded" />}
          <n.icon size={18} className={page === n.id ? 'text-accent-glow' : ''} />{n.label}
        </button>)}
      </nav>
      <div className="p-4 border-t border-line space-y-2">
        <button onClick={() => onNav('settings')} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm ${page === 'settings' ? 'bg-accent/10 text-white' : 'text-slate-400 hover:text-white hover:bg-raised'}`}>
          <Settings2 size={17} /> Settings {isManager && <span className="ml-auto text-[9px] uppercase tracking-wider text-amber-300">Admin</span>}
        </button>
        <button onClick={() => onNav('profile')} className={`w-full flex items-center gap-3 text-left rounded-lg p-2 ${page === 'profile' ? 'bg-raised' : 'hover:bg-raised/70'}`}>
          <Avatar profile={profile} size={36} />
          <div className="min-w-0 flex-1"><div className="text-sm font-semibold truncate">{profile?.rl_username || profile?.username}</div>{me && <RoleBadge role={me.role} />}</div>
          <UserRound size={15} className="text-slate-500" />
        </button>
        <button title="Sign out" onClick={() => void signOut()} className="text-xs text-slate-500 hover:text-white flex items-center gap-2 px-2"><LogOut size={15} /> Sign out</button>
      </div>
    </aside>
  )
}
