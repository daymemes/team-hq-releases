import { useState } from 'react'
import { ArrowRight, KeyRound, Plus, Users } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useTeam } from '../lib/Team'
import { useAuth } from '../lib/Auth'

export default function Onboarding() {
  const { reload } = useTeam()
  const { signOut } = useAuth()
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function run(fn: () => PromiseLike<{ error: { message: string } | null }>) {
    setBusy(true); setErr(null)
    const { error } = await fn()
    if (error) setErr(error.message); else await reload()
    setBusy(false)
  }

  return (
    <div className="h-full overflow-y-auto grid place-items-center p-8 relative">
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_50%_0%,rgba(37,99,235,.2),transparent_48%)]"/>
      <div className="relative w-full max-w-3xl animate-rise">
        <div className="text-center mb-8"><div className="mx-auto w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-sky-400 grid place-items-center shadow-lg shadow-blue-500/25 mb-4"><Users size={23}/></div><div className="label text-sky-300 mb-2">Workspace setup</div><h1 className="font-display text-3xl font-bold text-white">Get your team connected</h1><p className="text-slate-400 text-sm mt-2">Create a new workspace as captain, or join your existing team with an invite code.</p></div>
        {err && <div className="mb-4 text-sm rounded-xl px-4 py-3 border border-red-400/20 bg-red-400/5 text-red-200">{err}</div>}
        <div className="grid md:grid-cols-2 gap-5">
          <form className="panel p-6 md:p-7 space-y-4" onSubmit={e => { e.preventDefault(); void run(() => supabase.rpc('create_team', { team_name: name })) }}>
            <div className="w-10 h-10 rounded-xl bg-sky-400/10 text-sky-300 grid place-items-center"><Plus size={19}/></div><div><div className="font-display text-xl font-bold text-white">Create a team</div><p className="text-xs text-slate-500 mt-1">Start a new workspace. You become its captain with full management permissions.</p></div>
            <input className="input" placeholder="Your team name" required minLength={2} maxLength={60} value={name} onChange={e => setName(e.target.value)}/>
            <button className="btn-primary w-full" disabled={busy}>{busy ? 'Creating…' : 'Create workspace'}<ArrowRight size={15}/></button>
          </form>
          <form className="panel p-6 md:p-7 space-y-4" onSubmit={e => { e.preventDefault(); void run(() => supabase.rpc('join_team', { invite_code: code })) }}>
            <div className="w-10 h-10 rounded-xl bg-violet-400/10 text-violet-300 grid place-items-center"><KeyRound size={19}/></div><div><div className="font-display text-xl font-bold text-white">Join with a code</div><p className="text-xs text-slate-500 mt-1">Enter the invitation code your captain or manager shared with you.</p></div>
            <input className="input font-mono tracking-[.18em] uppercase" placeholder="INVITE CODE" required value={code} onChange={e => setCode(e.target.value)}/>
            <button className="btn-ghost w-full" disabled={busy}>{busy ? 'Joining…' : 'Join workspace'}<ArrowRight size={15}/></button>
          </form>
        </div>
        <button className="block mx-auto mt-7 text-sm text-slate-500 hover:text-white transition-colors" onClick={() => void signOut()}>Sign out</button>
      </div>
    </div>
  )
}
