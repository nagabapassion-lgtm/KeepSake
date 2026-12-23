import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, '')
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

/** null when the env vars are missing -> the app is not usable (setup screen). */
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null

export const isSupabaseConfigured = supabase !== null

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new Error('Supabase is not configured — add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY')
  return supabase
}
