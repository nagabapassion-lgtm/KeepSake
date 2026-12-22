import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, '')
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

/** null when env vars are missing -> the app runs in local demo mode. */
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null

export const isSupabaseConfigured = supabase !== null

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new Error('Supabase is not configured (demo mode)')
  return supabase
}
