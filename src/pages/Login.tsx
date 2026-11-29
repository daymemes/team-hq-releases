import { useState } from 'react'
import { Activity, ArrowRight, ShieldCheck, Swords, Users } from 'lucide-react'
import { supabase } from '../lib/supabase'

export default function Login() {
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setMsg(null)
    if (mode === 'in') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setMsg({ ok: false, text: error.message })
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { username: username.trim() } } })
      if (error) setMsg({ ok: false, text: error.message })
      else if (!data.session) setMsg({ ok: true, text: 'Account created. Check your email to confirm, then sign in.' })
    }
    setBusy(false)
  }

  const features = [{ icon: Users, label: 'Roster' }, { icon: Swords, label: 'Operations' }, { icon: ShieldCheck, label: 'Team control' }]

  return (
    <div className="h-full overflow-y-auto grid place-items-center p-6 relative">
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_15%_20%,rgba(37,99,235,.22),transparent_38%),radial-gradient(ellipse_at_90%_80%,rgba(14,165,233,.12),transparent_34%)]"/>
      <div className="relative w-full max-w-[900px] grid md:grid-cols-[1fr_410px] gap-8 items-center animate-rise">
        <div className="hidden md:block">
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-300/20 bg-sky-400/5 px-3 py-1.5 text-[10px] uppercase tracking-[.2em] font-bold text-sky-200"><Activity size={13}/> Competitive operations platform</div>
          <div className="font-display text-5xl font-black tracking-tight text-white mt-6 leading-[1.05]">Your team.<br/><span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300">One command center.</span></div>
          <p className="text-slate-400 text-sm leading-relaxed mt-5 max-w-md">Coordinate players, plan scrims, review availability, and keep every teammate aligned before match day.</p>
          <div className="grid grid-cols-3 gap-3 mt-8 max-w-lg">
            {features.map(({ icon: Icon, label }) => <div key={label} className="rounded-xl border border-slate-700/50 bg-slate-900/50 p-3"><div className="text-sky-300 mb-2"><Icon size={17}/></div><div className="text-xs font-semibold text-slate-300">{label}</div></div>)}
          </div>
        </div>
        <form onSubmit={submit} className="panel p-7 md:p-8 space-y-4">
          <div className="text-center mb-6">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-sky-400 grid place-items-center shadow-lg shadow-blue-500/25 mb-4"><Activity size={24} className="text-white"/></div>
            <div className="font-display text-3xl font-black tracking-[.13em] text-white">TEAM<span className="text-sky-400">HQ</span></div>
            <div className="label mt-2">Sign in to your workspace</div>
          </div>
          {mode === 'up' && <div><div className="label mb-1.5">Username</div><input className="input" required minLength={2} maxLength={24} value={username} onChange={e => setUsername(e.target.value)} placeholder="Your display name"/></div>}
          <div><div className="label mb-1.5">Email address</div><input className="input" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></div>
          <div><div className="label mb-1.5">Password</div><input className="input" type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required minLength={8} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters"/></div>
          {msg && <div className={`text-sm rounded-xl px-3 py-2.5 border ${msg.ok ? 'border-emerald-400/20 bg-emerald-400/5 text-emerald-200' : 'border-red-400/20 bg-red-400/5 text-red-200'}`}>{msg.text}</div>}
          <button className="btn-primary w-full !py-3" disabled={busy}>{busy ? 'Please wait…' : mode === 'in' ? 'Sign in to TEAM HQ' : 'Create account'}<ArrowRight size={16}/></button>
          <button type="button" className="w-full text-sm text-slate-500 hover:text-sky-300 transition-colors py-2" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg(null) }}>{mode === 'in' ? 'New to the team? Create an account' : 'Already have an account? Sign in'}</button>
        </form>
      </div>
    </div>
  )
}
