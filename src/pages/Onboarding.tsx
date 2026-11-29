import { useState } from 'react'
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
    <div className="h-full grid place-items-center p-8 bg-[radial-gradient(ellipse_at_top,#12203a_0%,#0b0d10_60%)]">
      <div className="w-full max-w-3xl animate-rise">
        <div className="text-center mb-8">
          <h1 className="font-display text-3xl font-bold text-white">Join your team's workspace</h1>
          <p className="text-slate-500 text-sm mt-1">Create a new team as captain, or enter an invitation code from your captain.</p>
        </div>
        {err && <div className="mb-4 text-sm rounded-lg px-3 py-2 border border-red-900 bg-red-950/40 text-red-300">{err}</div>}
        <div className="grid grid-cols-2 gap-5">
          <form className="panel p-6 space-y-3" onSubmit={e => { e.preventDefault(); void run(() => supabase.rpc('create_team', { team_name: name })) }}>
            <div className="font-display text-lg font-bold">Create a team</div>
            <p className="text-xs text-slate-500">You become the Captain with full management permissions.</p>
            <input className="input" placeholder="Team name" required minLength={2} maxLength={60} value={name} onChange={e => setName(e.target.value)} />
            <button className="btn-primary w-full" disabled={busy}>Create team</button>
          </form>
          <form className="panel p-6 space-y-3" onSubmit={e => { e.preventDefault(); void run(() => supabase.rpc('join_team', { invite_code: code })) }}>
            <div className="font-display text-lg font-bold">Join with a code</div>
            <p className="text-xs text-slate-500">Ask your captain for an invitation code.</p>
            <input className="input font-mono tracking-widest uppercase" placeholder="INVITE CODE" required value={code} onChange={e => setCode(e.target.value)} />
            <button className="btn-primary w-full" disabled={busy}>Join team</button>
          </form>
        </div>
        <button className="block mx-auto mt-6 text-sm text-slate-500 hover:text-white" onClick={() => void signOut()}>Sign out</button>
      </div>
    </div>
  )
}
