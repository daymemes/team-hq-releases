import { useState } from 'react'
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

  return (
    <div className="h-full grid place-items-center bg-[radial-gradient(ellipse_at_top,#12203a_0%,#0b0d10_60%)]">
      <form onSubmit={submit} className="panel w-[380px] p-8 animate-rise space-y-4">
        <div className="text-center mb-2">
          <div className="font-display text-4xl font-bold tracking-[0.2em] text-white">TEAM<span className="text-accent">HQ</span></div>
          <div className="label mt-2">Rocket League team operations</div>
        </div>
        {mode === 'up' && <div><div className="label mb-1.5">Username</div><input className="input" required minLength={2} maxLength={24} value={username} onChange={e => setUsername(e.target.value)} /></div>}
        <div><div className="label mb-1.5">Email</div><input className="input" type="email" required value={email} onChange={e => setEmail(e.target.value)} /></div>
        <div><div className="label mb-1.5">Password</div><input className="input" type="password" required minLength={8} value={password} onChange={e => setPassword(e.target.value)} /></div>
        {msg && <div className={`text-sm rounded-lg px-3 py-2 border ${msg.ok ? 'border-emerald-900 bg-emerald-950/40 text-emerald-300' : 'border-red-900 bg-red-950/40 text-red-300'}`}>{msg.text}</div>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
        <button type="button" className="w-full text-sm text-slate-500 hover:text-white" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg(null) }}>
          {mode === 'in' ? 'New here? Create an account' : 'Have an account? Sign in'}
        </button>
      </form>
    </div>
  )
}
