import { useEffect, useMemo, useState } from 'react'
import { GripVertical, Trophy, Activity, Save, Shield } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useTeam } from '../lib/Team'
import { useAuth } from '../lib/Auth'
import { Avatar, Empty, PageHeader } from '../components/ui'

type Scrim = { id:string; title:string; opponent:string|null; starts_at:string; result:string|null }
type Stat = { id:string; event_id:string; user_id:string; goals:number; assists:number; saves:number; shots:number; score:number|null }
export default function PlayerHub() {
 const {team,members,online,isManager,reload}=useTeam(); const {session}=useAuth()
 const [scrims,setScrims]=useState<Scrim[]>([]); const [stats,setStats]=useState<Stat[]>([])
 const [dragged,setDragged]=useState<string|null>(null); const [busy,setBusy]=useState(false)
 const [error,setError]=useState(''); const [notice,setNotice]=useState(''); const [schemaMissing,setSchemaMissing]=useState(false)
 const [eventId,setEventId]=useState(''); const [playerId,setPlayerId]=useState('')
 const [goals,setGoals]=useState('0'); const [assists,setAssists]=useState('0'); const [saves,setSaves]=useState('0'); const [shots,setShots]=useState('0'); const [score,setScore]=useState('')
 useEffect(()=>{ if(!team)return; let live=true; (async()=>{
  const {data:events,error:eventError}=await supabase.from('team_events').select('id,title,opponent,starts_at,result').eq('team_id',team.id).eq('event_type','scrim').order('starts_at',{ascending:false}).limit(5)
  if(!live)return; if(eventError){setError(eventError.message);return}
  const list=(events??[]) as Scrim[]; setScrims(list); if(list.length&&!eventId)setEventId(list[0].id)
  if(!list.length){setStats([]);return}
  const {data,error:statError}=await supabase.from('scrim_player_stats').select('*').eq('team_id',team.id).in('event_id',list.map(x=>x.id))
  if(!live)return
  if(statError){setSchemaMissing(statError.code==='42P01'||statError.message.includes('scrim_player_stats'));setStats([])}
  else{setSchemaMissing(false);setStats((data??[]) as Stat[])}
 })(); return()=>{live=false} },[team?.id,members.length,eventId])
 const starters=useMemo(()=>members.filter(x=>x.is_starter).sort((a,b)=>(a.lineup_position??99)-(b.lineup_position??99)),[members]); const bench=useMemo(()=>members.filter(x=>!x.is_starter),[members])
 const totals=(id:string)=>{const rows=stats.filter(x=>x.user_id===id);return {games:rows.length,g:rows.reduce((n,x)=>n+Number(x.goals||0),0),a:rows.reduce((n,x)=>n+Number(x.assists||0),0),s:rows.reduce((n,x)=>n+Number(x.saves||0),0)}}
 async function saveLineup(ids:string[]){
  if(!team||!isManager)return;setBusy(true);setError('');setNotice('')
  const selected=ids.slice(0,3);const clear=await supabase.from('team_members').update({is_starter:false,lineup_position:null}).eq('team_id',team.id)
  if(clear.error){setError(clear.error.message);setBusy(false);setDragged(null);return}
  let failure:string|null=null
  for(let i=0;i<selected.length;i++){const result=await supabase.from('team_members').update({is_starter:true,lineup_position:i}).eq('team_id',team.id).eq('user_id',selected[i]);if(result.error){failure=result.error.message;break}}
  if(failure)setError(failure);else{setNotice('Starting lineup synced to the team.');await reload()}
  setBusy(false);setDragged(null)
 }
 function dropSlot(index:number){
  if(!dragged||!isManager)return;const ids=starters.map(x=>x.user_id)
  if(ids.includes(dragged)){const old=ids.indexOf(dragged);const swap=ids[index];ids[index]=dragged;if(swap)ids[old]=swap}
  else if(ids.length<3)ids.splice(Math.min(index,ids.length),0,dragged);else ids[index]=dragged
  void saveLineup(ids)
 }
 async function recordStats(){
  if(!team||!eventId||!playerId||!session)return;const vals=[goals,assists,saves,shots].map(Number)
  if(vals.some(x=>!Number.isInteger(x)||x<0||x>99)|| (score&&(!Number.isFinite(Number(score))||Number(score)<0))){setError('Enter valid non-negative stats.');return}
  setBusy(true);setError('');const {error:e}=await supabase.from('scrim_player_stats').upsert({team_id:team.id,event_id:eventId,user_id:playerId,created_by:session.user.id,goals:vals[0],assists:vals[1],saves:vals[2],shots:vals[3],score:score?Number(score):null},{onConflict:'event_id,user_id'})
  if(e)setError(e.message);else{setNotice('Player stats saved.');const {data}=await supabase.from('scrim_player_stats').select('*').eq('team_id',team.id).in('event_id',scrims.map(x=>x.id));setStats((data??[]) as Stat[])}
  setBusy(false)
 }
 return <>
  <PageHeader title="Player hub" sub="Drag your roster into a starting three, manage substitutes, and track recent scrim stats."/>
  {error&&<div className="mb-4 rounded-lg border border-red-900 bg-red-950/40 p-3 text-sm text-red-300">{error}</div>}
  {notice&&<div className="mb-4 rounded-lg border border-emerald-900 bg-emerald-950/30 p-3 text-sm text-emerald-300">{notice}</div>}
  <section className="panel p-5 md:p-6 mb-5">
   <div className="flex justify-between items-center mb-5"><div><h2 className="font-display text-xl font-bold text-white">Starting lineup</h2><p className="text-xs text-slate-500 mt-1">Drag a player onto a slot. Drop a starter into the bench to remove them.</p></div><span className="text-xs text-sky-200 rounded-full bg-sky-400/10 px-3 py-1.5">{starters.length}/3 starters</span></div>
   <div className="grid md:grid-cols-3 gap-3">{[0,1,2].map(i=>{const m=starters[i];return <div key={i} onDragOver={e=>{if(isManager)e.preventDefault()}} onDrop={e=>{e.preventDefault();dropSlot(i)}} className="min-h-44 rounded-2xl border border-dashed border-sky-400/30 bg-sky-400/[0.04] p-4 hover:border-sky-300/70 transition"><div className="text-[10px] uppercase tracking-widest text-sky-300/70 mb-4">Starting {i+1}</div>{m?<div draggable={isManager} onDragStart={()=>setDragged(m.user_id)} onDragEnd={()=>setDragged(null)} className="cursor-grab"><div className="flex items-center gap-3"><Avatar profile={m.profile} size={46} online={online.has(m.user_id)}/><div className="min-w-0 flex-1"><div className="font-bold text-white truncate">{m.profile?.rl_username||m.profile?.username}</div><div className="text-xs text-slate-400">{m.profile?.current_rank||'Rank not set'}</div></div><GripVertical size={16} className="text-slate-600"/></div><div className="grid grid-cols-4 gap-1.5 mt-4">{[['G',totals(m.user_id).g],['A',totals(m.user_id).a],['S',totals(m.user_id).s],['GP',totals(m.user_id).games]].map(([k,v])=><div key={k} className="rounded-lg bg-slate-950/50 p-2 text-center"><div className="font-bold text-white">{v}</div><div className="text-[9px] text-slate-500">{k}</div></div>)}</div></div>:<div className="h-24 grid place-items-center text-xs text-slate-600">Drop player here</div>}</div>})}</div>
   <div className="mt-5 rounded-xl border border-line bg-ink/70 p-4" onDragOver={e=>{if(isManager)e.preventDefault()}} onDrop={e=>{e.preventDefault();if(dragged)void saveLineup(starters.filter(x=>x.user_id!==dragged).map(x=>x.user_id))}}><div className="text-sm font-semibold text-white mb-3">Bench · {bench.length}</div>{bench.length?<div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">{bench.map(m=><div key={m.user_id} draggable={isManager} onDragStart={()=>setDragged(m.user_id)} onDragEnd={()=>setDragged(null)} className="flex items-center gap-3 rounded-xl border border-line bg-slate-950/40 p-3 cursor-grab"><Avatar profile={m.profile} size={36} online={online.has(m.user_id)}/><div className="min-w-0 flex-1"><div className="text-sm font-semibold text-white truncate">{m.profile?.rl_username||m.profile?.username}</div><div className="text-[11px] text-slate-500">{m.profile?.current_rank||'Rank not set'} · {m.role}</div></div><GripVertical size={15} className="text-slate-600"/></div>)}</div>:<div className="text-xs text-slate-600">Everyone is in the starting three.</div>}</div>
   {isManager?<div className="flex justify-between items-center mt-4"><span className="text-[11px] text-slate-500">Changes sync across the team.</span><button className="btn-ghost" disabled={busy} onClick={()=>void saveLineup(starters.map(x=>x.user_id))}><Save size={14}/>Save lineup</button></div>:<div className="text-xs text-slate-500 mt-3 flex items-center gap-2"><Shield size={13}/>Only captains and managers can edit the lineup.</div>}
  </section>
  <div className="grid lg:grid-cols-2 gap-5">
   <section className="panel p-5"><div className="flex items-center gap-2 mb-1"><Activity size={17} className="text-sky-300"/><h2 className="font-display text-lg font-bold text-white">Last five scrims</h2></div><p className="text-xs text-slate-500 mb-4">Recent team results and opponent history.</p>{scrims.length?<div className="space-y-2">{scrims.map(s=><div key={s.id} className="flex items-center gap-3 rounded-xl border border-line bg-ink p-3"><Trophy size={16} className="text-sky-300"/><div className="min-w-0 flex-1"><div className="text-sm font-semibold text-white truncate">{s.title}</div><div className="text-xs text-slate-500">{s.opponent||'Opponent TBD'} · {new Date(s.starts_at).toLocaleDateString()}</div></div><div className="text-xs text-slate-300">{s.result||'No result'}</div></div>)}</div>:<Empty title="No scrims recorded">Add confirmed scrims in Scrim Finder.</Empty>}</section>
   <section className="panel p-5"><h2 className="font-display text-lg font-bold text-white mb-1">Player stats</h2><p className="text-xs text-slate-500 mb-4">Goals, assists and saves across the last five scrims with stats entered.</p>{schemaMissing&&<div className="rounded-lg border border-amber-900/60 bg-amber-950/20 p-3 text-xs text-amber-200 mb-3">Run the included Supabase migration once to enable shared player stat tracking.</div>}<div className="space-y-2">{members.map(m=>{const t=totals(m.user_id);return <div key={m.user_id} className="flex items-center gap-3 rounded-xl bg-ink border border-line p-3"><Avatar profile={m.profile} size={34}/><div className="min-w-0 flex-1"><div className="text-sm font-semibold text-white truncate">{m.profile?.rl_username||m.profile?.username}</div><div className="text-[10px] text-slate-500">{t.games} recorded scrims</div></div><div className="text-right text-xs text-slate-300">G {t.g} · A {t.a} · S {t.s}</div></div>})}</div>
   {isManager&&!schemaMissing&&scrims.length>0&&<div className="border-t border-line mt-4 pt-4 space-y-3"><div className="text-sm font-semibold text-white">Record scrim stats</div><select className="input" value={eventId} onChange={e=>setEventId(e.target.value)}>{scrims.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select><select className="input" value={playerId} onChange={e=>setPlayerId(e.target.value)}><option value="">Select player</option>{members.map(m=><option key={m.user_id} value={m.user_id}>{m.profile?.rl_username||m.profile?.username}</option>)}</select><div className="grid grid-cols-4 gap-2">{[['Goals',goals,setGoals],['Assists',assists,setAssists],['Saves',saves,setSaves],['Shots',shots,setShots]].map(([label,value,setter])=><label key={label as string}><span className="label block mb-1">{label as string}</span><input className="input !px-2" type="number" min="0" max="99" value={value as string} onChange={e=>(setter as (v:string)=>void)(e.target.value)}/></label>)}</div><input className="input" type="number" min="0" step="0.1" placeholder="Rocket League score (optional)" value={score} onChange={e=>setScore(e.target.value)}/><button className="btn-primary w-full" disabled={busy||!playerId} onClick={()=>void recordStats()}><Save size={14}/>{busy?'Saving…':'Save player stats'}</button></div>}
   </section>
  </div>
 </>
}
