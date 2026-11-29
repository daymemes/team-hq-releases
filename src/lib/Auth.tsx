import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Profile } from './types'

interface Ctx {
  session: Session | null | undefined // undefined = still loading
  profile: Profile | null
  refreshProfile: () => Promise<void>
  signOut: () => Promise<void>
}
const C = createContext<Ctx>(null as never)
export const useAuth = () => useContext(C)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [profile, setProfile] = useState<Profile | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const uid = session?.user.id
  const refreshProfile = useCallback(async () => {
    if (!uid) { setProfile(null); return }
    const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle()
    setProfile(data as Profile | null)
  }, [uid])
  useEffect(() => { void refreshProfile() }, [refreshProfile])

  const signOut = async () => { await supabase.auth.signOut(); setProfile(null) }
  return <C.Provider value={{ session, profile, refreshProfile, signOut }}>{children}</C.Provider>
}
