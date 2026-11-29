import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/Auth'
import { Avatar, PageHeader } from '../components/ui'
import { RANKS } from '../lib/types'

function ProfileSection() {
  const { session, profile, refreshProfile } = useAuth()
  const [f, setF] = useState({ username: '', rl_username: '', current_rank: '', peak_rank: '', bio: '' })
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (profile) setF({ username: profile.username, rl_username: profile.rl_username ?? '', current_rank: profile.current_rank ?? '', peak_rank: profile.peak_rank ?? '', bio: profile.bio ?? '' })
  }, [profile])

  async function save() {
    if (!session) return
    setBusy(true); setMsg(null)
    const { error } = await supabase.from('profiles').update({
      username: f.username.trim(), rl_username: f.rl_username.trim() || null,
      current_rank: f.current_rank || null, peak_rank: f.peak_rank || null, bio: f.bio.trim(),
    }).eq('id', session.user.id)
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: 'Profile saved.' })
    if (!error) await refreshProfile()
    setBusy(false)
  }

  async function upload(file: File) {
    if (!session) return
    if (file.size > 2_000_000) { setMsg({ ok: false, text: 'Image must be under 2 MB.' }); return }
    const path = `${session.user.id}/avatar-${Date.now()}`
    const up = await supabase.storage.from('avatars').upload(path, file, { contentType: file.type })
    if (up.error) { setMsg({ ok: false, text: up.error.message }); return }
    const url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl
    const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', session.user.id)
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: 'Profile picture updated.' })
    await refreshProfile()
  }

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  const rankSel = (k: 'current_rank' | 'peak_rank') => <select className="input" value={f[k]} onChange={set(k)}><option value="">Not set</option>{RANKS.map(r => <option key={r}>{r}</option>)}</select>

  return <section className="panel p-6 md:p-7">
    <div className="label mb-4">Your player identity</div>
    <div className="flex flex-col md:flex-row gap-6">
      <div className="text-center space-y-2 shrink-0"><Avatar profile={profile} size={104}/><label className="btn-ghost cursor-pointer text-xs">Change picture<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e => e.target.files?.[0] && void upload(e.target.files[0])}/></label><p className="text-[10px] text-slate-600">PNG, JPG, or WebP · 2 MB max</p></div>
      <div className="flex-1 grid grid-cols-2 gap-3">
        <label><span className="label block mb-1.5">Display name</span><input className="input" value={f.username} onChange={set('username')}/></label>
        <label><span className="label block mb-1.5">Rocket League username</span><input className="input" value={f.rl_username} onChange={set('rl_username')}/></label>
        <label><span className="label block mb-1.5">Current rank</span>{rankSel('current_rank')}</label>
        <label><span className="label block mb-1.5">Peak rank</span>{rankSel('peak_rank')}</label>
        <label className="col-span-2"><span className="label block mb-1.5">Player bio</span><textarea className="input min-h-28 resize-y" maxLength={500} placeholder="Playstyle, experience, goals, or anything teammates should know…" value={f.bio} onChange={e => setF({ ...f, bio: e.target.value })}/><span className="text-[10px] text-slate-600 block text-right mt-1">{f.bio.length}/500</span></label>
      </div>
    </div>
    <div className="flex items-center gap-4 mt-5"><button className="btn-primary" disabled={busy || f.username.trim().length < 2} onClick={() => void save()}>{busy ? 'Saving…' : 'Save profile'}</button>{msg && <span className={`text-sm ${msg.ok ? 'text-emerald-400' : 'text-red-400'}`}>{msg.text}</span>}</div>
  </section>
}

export default function ProfilePage() {
  return <><PageHeader title="Player profile" sub="Manage your player identity, avatar, Rocket League details, and bio."/><ProfileSection/></>
}
