import { useEffect, useState } from 'react'
import { Camera, Check, Gamepad2, Medal, PencilLine, Save, Shield, Sparkles, UserRound } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/Auth'
import { Avatar, PageHeader } from '../components/ui'
import { RANKS } from '../lib/types'

function ProfileSection() {
  const { session, profile, refreshProfile } = useAuth()
  const [f, setF] = useState({ username: '', rl_username: '', current_rank: '', peak_rank: '', bio: '' })
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)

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
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: 'Profile saved successfully.' })
    if (!error) await refreshProfile()
    setBusy(false)
  }

  async function upload(file: File) {
    if (!session) return
    if (file.size > 2_000_000) { setMsg({ ok: false, text: 'Image must be under 2 MB.' }); return }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { setMsg({ ok: false, text: 'Choose a PNG, JPG, or WebP image.' }); return }
    setUploading(true); setMsg(null)
    const path = `${session.user.id}/avatar-${Date.now()}`
    const up = await supabase.storage.from('avatars').upload(path, file, { contentType: file.type })
    if (up.error) { setMsg({ ok: false, text: up.error.message }); setUploading(false); return }
    const url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl
    const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', session.user.id)
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: 'Profile picture updated.' })
    await refreshProfile()
    setUploading(false)
  }

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF(current => ({ ...current, [k]: e.target.value }))
  const rankSel = (k: 'current_rank' | 'peak_rank') => <select className="input" value={f[k]} onChange={set(k)}><option value="">Not set</option>{RANKS.map(r => <option key={r}>{r}</option>)}</select>

  return <div className="space-y-5">
    <section className="relative overflow-hidden rounded-2xl border border-violet-300/15 bg-[#100d1d]">
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_18%_0%,rgba(124,58,237,.34),transparent_48%),radial-gradient(ellipse_at_92%_80%,rgba(56,189,248,.13),transparent_42%)]"/>
      <div className="relative p-6 md:p-8">
        <div className="flex flex-col md:flex-row md:items-center gap-5">
          <div className="relative shrink-0">
            <div className="rounded-full p-1 bg-gradient-to-br from-violet-400 via-sky-400 to-violet-700 shadow-[0_0_34px_rgba(139,92,246,.28)]"><Avatar profile={profile} size={104}/></div>
            <label className="absolute -bottom-1 -right-1 grid place-items-center w-9 h-9 rounded-full bg-violet-500 border-2 border-[#100d1d] text-white cursor-pointer hover:bg-violet-400 transition" title="Change profile picture">
              {uploading ? <span className="text-[9px]">...</span> : <Camera size={15}/>}
              <input type="file" accept="image/png,image/jpeg,image/webp" hidden disabled={uploading} onChange={e => { const file=e.target.files?.[0]; if(file) void upload(file); e.currentTarget.value='' }}/>
            </label>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-2"><span className="text-[10px] uppercase tracking-[.22em] font-bold text-violet-300">Player identity</span><span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-2 py-1 text-[9px] uppercase tracking-wider text-emerald-300"><Shield size={10}/> Account connected</span></div>
            <h2 className="font-display text-3xl md:text-4xl font-black tracking-tight text-white truncate">{profile?.username || 'Your profile'}</h2>
            <p className="mt-1 text-sm text-slate-400 flex items-center gap-2"><Gamepad2 size={14} className="text-sky-300"/>{profile?.rl_username || 'Add your Rocket League username'}</p>
            <p className="mt-3 text-xs text-slate-500">Make your player card recognizable to teammates and staff.</p>
          </div>
          <div className="flex flex-col gap-2 md:items-end shrink-0">
            <div className="rounded-xl border border-violet-300/15 bg-black/20 px-4 py-3 min-w-32"><div className="label mb-1">Current rank</div><div className="text-sm font-bold text-white">{profile?.current_rank || 'Not set'}</div></div>
            <div className="rounded-xl border border-sky-300/15 bg-black/20 px-4 py-3 min-w-32"><div className="label mb-1">Peak rank</div><div className="text-sm font-bold text-sky-200">{profile?.peak_rank || 'Not set'}</div></div>
          </div>
        </div>
      </div>
    </section>

    <section className="panel p-6 md:p-7">
      <div className="flex items-center justify-between gap-3 mb-5"><div><div className="label mb-1">Profile settings</div><h3 className="font-display text-lg font-bold text-white">Edit your player card</h3></div><div className="w-9 h-9 rounded-xl bg-violet-400/10 border border-violet-300/15 grid place-items-center text-violet-300"><PencilLine size={17}/></div></div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <label><span className="label block mb-1.5">Display name</span><input className="input" maxLength={40} value={f.username} onChange={set('username')} placeholder="What teammates call you"/></label>
        <label><span className="label block mb-1.5">Rocket League username</span><input className="input" maxLength={40} value={f.rl_username} onChange={set('rl_username')} placeholder="In-game name"/></label>
        <label><span className="label block mb-1.5">Current rank</span>{rankSel('current_rank')}</label>
        <label><span className="label block mb-1.5">Peak rank</span>{rankSel('peak_rank')}</label>
        <label className="md:col-span-2"><span className="label block mb-1.5">Player bio</span><textarea className="input min-h-32 resize-y" maxLength={500} placeholder="Playstyle, experience, goals, preferred role, or anything teammates should know..." value={f.bio} onChange={set('bio')}/><span className="text-[10px] text-slate-600 block text-right mt-1">{f.bio.length}/500</span></label>
      </div>
      <div className="flex flex-wrap items-center gap-3 mt-5 pt-5 border-t border-slate-700/40">
        <button className="btn-primary" disabled={busy || f.username.trim().length < 2} onClick={() => void save()}><Save size={15}/>{busy ? 'Saving...' : 'Save profile'}</button>
        {msg && <span className={`text-sm ${msg.ok ? 'text-emerald-300' : 'text-red-300'}`}>{msg.ok && <Check size={14} className="inline mr-1"/>}{msg.text}</span>}
        <span className="text-[10px] text-slate-600 md:ml-auto">Profile photo: PNG, JPG, or WebP · 2 MB max</span>
      </div>
    </section>
    <div className="flex items-start gap-3 rounded-xl border border-sky-300/10 bg-sky-400/[.04] p-4 text-xs text-slate-400"><Sparkles size={15} className="text-sky-300 shrink-0 mt-0.5"/><p>Your profile details are shared with members of your team. Keep your display name and Rocket League username recognizable.</p></div>
  </div>
}

export default function ProfilePage() {
  return <><PageHeader title="Player profile" sub="Your player card, Rocket League identity, rank, and profile details."/><ProfileSection/></>
}
