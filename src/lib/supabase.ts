import { createClient } from '@supabase/supabase-js'

const KEY = 'teamhq.config'
function stored(): { url?: string; key?: string } {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} }
}
const url = (stored().url || (import.meta.env.VITE_SUPABASE_URL as string | undefined))?.trim()
const key = (stored().key || (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined))?.trim()

export const isConfigured = Boolean(url && key && !url.includes('YOUR-PROJECT'))
export const SUPABASE_URL = url ?? ''
export const SUPABASE_ANON_KEY = key ?? ''

export function saveConfig(u: string, k: string) {
  localStorage.setItem(KEY, JSON.stringify({ url: u.trim(), key: k.trim() }))
  location.reload()
}
export function clearConfig() { localStorage.removeItem(KEY); location.reload() }

// The anon key is public by design; all access control is enforced by Postgres RLS.
export const supabase = createClient(url ?? 'http://localhost', key ?? 'missing', {
  auth: { persistSession: true, autoRefreshToken: true },
})
