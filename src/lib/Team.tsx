import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from './supabase'
import { useAuth } from './Auth'
import type { Member, Team } from './types'

interface Ctx {
  teams: Team[] | null
  team: Team | null
  members: Member[]
  online: Set<string>
  me: Member | null
  isCaptain: boolean
  isManager: boolean
  error: string | null
  reload: () => Promise<void>
  setActiveTeam: (id: string) => void
}
const C = createContext<Ctx>(null as never)
export const useTeam = () => useContext(C)

export function TeamProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const uid = session!.user.id
  const [teams, setTeams] = useState<Team[] | null>(null)
  const [activeId, setActiveId] = useState<string | null>(localStorage.getItem('teamhq.team'))
  const [members, setMembers] = useState<Member[]>([])
  const [online, setOnline] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)

  const loadTeams = useCallback(async () => {
    const { data, error } = await supabase.from('team_members').select('team:teams(id,name)').eq('user_id', uid)
    if (error) { setError(error.message); setTeams([]); return }
    const list = (data ?? []).map((r: any) => r.team).filter(Boolean) as Team[]
    setTeams(list)
    setActiveId(cur => list.find(t => t.id === cur)?.id ?? list[0]?.id ?? null)
  }, [uid])

  const loadMembers = useCallback(async () => {
    if (!activeId) { setMembers([]); return }
    const { data, error } = await supabase.from('team_members').select('*, profile:profiles(*)')
      .eq('team_id', activeId).order('joined_at')
    if (error) { setError(error.message); return }
    setError(null)
    const rows = (data ?? []) as unknown as Member[]
    setMembers(rows)
    if (!rows.some(m => m.user_id === uid)) void loadTeams() // removed from team
  }, [activeId, uid, loadTeams])

  useEffect(() => { void loadTeams() }, [loadTeams])
  useEffect(() => { if (activeId) localStorage.setItem('teamhq.team', activeId) }, [activeId])
  useEffect(() => { void loadMembers() }, [loadMembers])

  // Real-time sync: roster + profile changes, and presence for online status.
  useEffect(() => {
    if (!activeId) return
    const db = supabase.channel(`db-${activeId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'team_members', filter: `team_id=eq.${activeId}` }, () => void loadMembers())
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles' }, () => void loadMembers())
      .subscribe()
    const pres = supabase.channel(`presence-${activeId}`, { config: { presence: { key: uid } } })
    pres.on('presence', { event: 'sync' }, () => setOnline(new Set(Object.keys(pres.presenceState()))))
      .subscribe(async status => { if (status === 'SUBSCRIBED') await pres.track({ at: Date.now() }) })
    return () => { void supabase.removeChannel(db); void supabase.removeChannel(pres) }
  }, [activeId, uid, loadMembers])

  const team = teams?.find(t => t.id === activeId) ?? null
  const me = useMemo(() => members.find(m => m.user_id === uid) ?? null, [members, uid])
  const isCaptain = me?.role === 'captain'
  const isManager = isCaptain || me?.role === 'coach'
  const reload = useCallback(async () => { await loadTeams(); await loadMembers() }, [loadTeams, loadMembers])

  return (
    <C.Provider value={{ teams, team, members, online, me, isCaptain, isManager, error, reload, setActiveTeam: setActiveId }}>
      {children}
    </C.Provider>
  )
}
