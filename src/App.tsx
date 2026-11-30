import { useEffect, useState } from 'react'
import { isConfigured, saveConfig, SUPABASE_URL, SUPABASE_ANON_KEY } from './lib/supabase'
import { useAuth } from './lib/Auth'
import MatchHistory from './pages/MatchHistory'
import TeamPerformance from './pages/TeamPerformance'
import ReplayImports from './pages/ReplayImports'
import OpponentScouting from './pages/OpponentScouting'
import Development from './pages/Development'
import { TeamProvider, useTeam } from './lib/Team'
import Sidebar, { type Page } from './components/Sidebar'
import Login from './pages/Login'
import Onboarding from './pages/Onboarding'
import Dashboard from './pages/Dashboard'
import Roster from './pages/Roster'
import PlayerHub from './pages/PlayerHub'
import PlaytimeRequests from './pages/PlaytimeRequests'
import ScrimFinder from './pages/ScrimFinder'
import ProfilePage from './pages/Settings'
import Operations from './pages/Operations'
import TeamSettings from './pages/TeamSettings'
import UpdateControl from './components/UpdateControl'

function Splash({ text }: { text: string }) {
  return <div className="h-full grid place-items-center text-slate-500 font-display tracking-widest uppercase text-sm animate-pulse">{text}</div>
}

function Connect() {
  const [url, setUrl] = useState('')
  const [key, setKey] = useState('')
  return (
    <div className="h-full grid place-items-center p-8 bg-[radial-gradient(ellipse_at_top,#12203a_0%,#0b0d10_60%)]">
      <form className="panel w-[460px] p-8 space-y-4 animate-rise" onSubmit={e => { e.preventDefault(); saveConfig(url, key) }}>
        <div className="font-display text-2xl font-bold text-white">Connect to your team server</div>
        <p className="text-sm text-slate-500">Paste the Supabase Project URL and anon key from your captain. This is saved on this computer only.</p>
        <div><div className="label mb-1.5">Project URL</div><input className="input" required placeholder="https://xxxx.supabase.co" value={url} onChange={e => setUrl(e.target.value)} /></div>
        <div><div className="label mb-1.5">Anon public key</div><input className="input" required value={key} onChange={e => setKey(e.target.value)} /></div>
        <button className="btn-primary w-full">Connect</button>
      </form>
    </div>
  )
}

function Shell() {
  const { teams, team, members, error } = useTeam()
  const { profile, session } = useAuth()
  const [page, setPage] = useState<Page>('dashboard')
  useEffect(() => {
    if (!session || !team) { void window.teamHqReplays?.setSession(null); return }
    void window.teamHqReplays?.setSession({
      supabaseUrl: SUPABASE_URL,
      anonKey: SUPABASE_ANON_KEY,
      accessToken: session.access_token,
      teamId: team.id,
      userId: session.user.id,
      // Only competitive roster roles count. Coaches and app display names are
      // deliberately excluded; RL usernames are the identity source for replay matching.
      playerNames: members
        .filter(m => ['captain', 'player', 'substitute'].includes(m.role))
        .map(m => m.profile?.rl_username)
        .filter((v): v is string => Boolean(v && v.trim())),
    })
  }, [session?.access_token, session?.user.id, team?.id, members])
  useEffect(() => {
    void window.teamHqDiscord?.setContext({ page, teamName: team?.name || 'your team', playerName: profile?.rl_username || profile?.username || 'A player' })
  }, [page, team?.name, profile?.rl_username, profile?.username])
  if (teams === null) return <Splash text="Loading workspace" />
  if (!team) return <Onboarding />
  return (
    <div className="h-full min-h-0 flex flex-col overflow-hidden">
      <div
        className="h-9 shrink-0 flex items-center px-5 border-b border-slate-700/20 bg-[#07060b]/95 select-none"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
        aria-hidden="true"
      >
        <span className="text-[10px] font-black tracking-[.24em] text-slate-600">TEAM HQ</span>
      </div>
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <Sidebar page={page} onNav={setPage} />
        <main className="flex-1 overflow-y-auto p-8">
        <div className="max-w-6xl mx-auto flex justify-end mb-4"><UpdateControl /></div>
        {error && <div className="mb-4 rounded-lg border border-red-900 bg-red-950/50 text-red-300 text-sm px-4 py-3">Sync problem: {error}</div>}
        <div key={page} className="animate-rise max-w-6xl mx-auto">
          {page === 'dashboard' && <Dashboard onNav={setPage} />}
          {page === 'roster' && <Roster />}
          {page === 'playerhub' && <PlayerHub />}
          {page === 'playtime' && <PlaytimeRequests />}
          {page === 'scrims' && <ScrimFinder />}
          {page === 'matches' && <MatchHistory />}
          {page === 'performance' && <TeamPerformance />}
          {page === 'imports' && <ReplayImports />}
          {page === 'scouting' && <OpponentScouting />}
          {page === 'development' && <Development />}
          {page === 'availability' && <Operations page={page} />}
          {page === 'schedule' && <Operations page={page} />}
          {page === 'tasks' && <Operations page={page} />}
          {page === 'announcements' && <Operations page={page} />}
          {page === 'profile' && <ProfilePage />}
          {page === 'settings' && <TeamSettings />}
        </div>
        </main>
      </div>
    </div>
  )
}

export default function App() {
  const { session } = useAuth()
  if (!isConfigured) return <Connect />
  if (session === undefined) return <Splash text="Starting" />
  if (!session) return <Login />
  return <TeamProvider><Shell /></TeamProvider>
}
