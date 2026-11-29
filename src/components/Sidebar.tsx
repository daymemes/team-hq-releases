import { useEffect, useState } from 'react'
import { LayoutDashboard, LogOut, Users, CalendarDays, CalendarClock, ClipboardList, Megaphone, UserRound, Trophy, Swords, Settings2, Orbit, ClipboardCheck, History, BarChart3, UploadCloud, BookOpen, Target } from 'lucide-react'
import { useAuth } from '../lib/Auth'
import { useTeam } from '../lib/Team'
import { Avatar, RoleBadge } from './ui'

export type Page = 'dashboard' | 'roster' | 'playerhub' | 'playtime' | 'scrims' | 'matches' | 'performance' | 'imports' | 'scouting' | 'development' | 'availability' | 'schedule' | 'tasks' | 'announcements' | 'profile' | 'settings'
const NAV = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard, group: 'Workspace' },
  { id: 'roster', label: 'Team roster', icon: Users, group: 'Workspace' },
  { id: 'playerhub', label: 'Player hub', icon: Trophy, group: 'Workspace' },
  { id: 'playtime', label: 'Playtime requests', icon: ClipboardCheck, group: 'Workspace' },
  { id: 'scrims', label: 'Scrim finder', icon: Swords, group: 'Operations' },
  { id: 'matches', label: 'Match history', icon: History, group: 'Performance' },
  { id: 'performance', label: 'Team performance', icon: BarChart3, group: 'Performance' },
  { id: 'imports', label: 'Replay imports', icon: UploadCloud, group: 'Performance' },
  { id: 'scouting', label: 'Opponent scouting', icon: BookOpen, group: 'Team growth' },
  { id: 'development', label: 'Player development', icon: Target, group: 'Team growth' },
  { id: 'availability', label: 'Availability', icon: CalendarClock, group: 'Operations' },
  { id: 'schedule', label: 'Schedule', icon: CalendarDays, group: 'Operations' },
  { id: 'tasks', label: 'Team tasks', icon: ClipboardList, group: 'Operations' },
  { id: 'announcements', label: 'Announcements', icon: Megaphone, group: 'Operations' },
] as const

export default function Sidebar({ page, onNav }: { page: Page; onNav: (p: Page) => void }) {
  const { profile, signOut } = useAuth()
  const { team, teams, me, setActiveTeam, isManager } = useTeam()
  const [navOrder, setNavOrder] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem('teamhq.sidebarOrder')
      const parsed = saved ? JSON.parse(saved) : []
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []
    } catch { return [] }
  })
  useEffect(() => {
    try { window.localStorage.setItem('teamhq.sidebarOrder', JSON.stringify(navOrder)) } catch { /* storage may be unavailable */ }
  }, [navOrder])
  const orderedNav = [...NAV].sort((a, b) => {
    const ai = navOrder.indexOf(a.id)
    const bi = navOrder.indexOf(b.id)
    return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi)
  })
  const moveNavItem = (sourceId: string, targetId: string) => {
    if (!sourceId || sourceId === targetId) return
    setNavOrder(current => {
      const order = current.length ? [...current] : NAV.map(item => item.id)
      const from = order.indexOf(sourceId)
      const to = order.indexOf(targetId)
      if (from < 0 || to < 0) return order
      order.splice(from, 1)
      order.splice(to, 0, sourceId)
      return order
    })
  }
  return (
    <aside className="h-full min-h-0 max-h-full w-[258px] shrink-0 flex flex-col overflow-hidden border-r border-slate-700/40 bg-[#080f1d]/90 backdrop-blur-2xl">
      <div className="px-5 pt-6 pb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-sky-400 grid place-items-center shadow-lg shadow-blue-500/20"><Orbit size={22} className="text-white"/></div>
          <div><div className="font-display text-[19px] font-black tracking-[.16em] text-white leading-none">TEAM<span className="text-sky-400">HQ</span></div><div className="text-[9px] text-slate-500 uppercase tracking-[.24em] mt-1.5">Competitive operations</div></div>
        </div>
        <div className="mt-6 rounded-xl border border-slate-700/50 bg-slate-900/60 p-3">
          <div className="label mb-2">Active workspace</div>
          {teams && teams.length > 1 ? <select aria-label="Active team" className="input !py-2" value={team?.id} onChange={e => setActiveTeam(e.target.value)}>{teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select> : <div className="flex items-center gap-2 text-sm font-semibold text-slate-100 truncate"><span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_9px_rgba(52,211,153,.8)]"/>{team?.name || 'Loading team'}</div>}
        </div>
      </div>
      <nav aria-label="Main navigation" className="px-3 flex-1 min-h-0 overflow-y-auto overscroll-y-contain space-y-1 [scrollbar-gutter:stable] touch-pan-y">
        {orderedNav.map((n, i) => <div key={n.id}>
          {(i === 0 || orderedNav[i - 1].group !== n.group) && <div className="label px-3 pt-3 pb-2">{n.group}</div>}
          <button
            draggable
            onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', n.id) }}
            onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move' }}
            onDrop={e => { e.preventDefault(); moveNavItem(e.dataTransfer.getData('text/plain'), n.id) }}
            title="Drag to rearrange this tab"
            onClick={() => onNav(n.id)}
            className={`nav-item cursor-grab active:cursor-grabbing ${page === n.id ? 'nav-item-active' : ''}`}
          >            <n.icon size={17} className={page === n.id ? 'text-sky-300' : 'text-slate-500'}/><span className="flex-1 text-left">{n.label}</span>{page === n.id && <span className="w-1.5 h-1.5 rounded-full bg-sky-300 shadow-[0_0_8px_rgba(125,211,252,.8)]"/>}
          </button>
        </div>)}
      </nav>
      <div className="p-3 border-t border-slate-700/40 space-y-2">
        <button onClick={() => onNav('settings')} className={`nav-item ${page === 'settings' ? 'nav-item-active' : ''}`}><Settings2 size={17}/><span className="flex-1 text-left">Settings</span>{isManager && <span className="text-[9px] uppercase tracking-wider text-amber-300">Admin</span>}</button>
        <button onClick={() => onNav('profile')} className={`w-full flex items-center gap-3 text-left rounded-xl p-3 border transition ${page === 'profile' ? 'border-sky-400/30 bg-sky-400/10' : 'border-transparent hover:bg-slate-800/70'}`}>
          <Avatar profile={profile} size={38}/>
          <div className="min-w-0 flex-1"><div className="text-sm font-semibold truncate text-white">{profile?.rl_username || profile?.username}</div>{me && <RoleBadge role={me.role}/>}</div><UserRound size={15} className="text-slate-500"/>
        </button>
        <button title="Sign out" onClick={() => void signOut()} className="w-full text-xs text-slate-500 hover:text-red-300 flex items-center gap-2 px-3 py-2 transition-colors"><LogOut size={14}/>Sign out</button>
      </div>
    </aside>
  )
}
