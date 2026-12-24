import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { FriendReply, PublicMeta, ThemeId, WrappedPayload, WrappedRecord } from '../types/wrapped'
import { isSupabaseConfigured, requireSupabase } from './supabase'
import { THEME_LIST } from './themes'
import { randomToken } from './utils'

export interface UnlockResult {
  ok: boolean
  wrongPasscode?: boolean
  payload?: WrappedPayload | null
  wrappedId?: string
}

export interface ChatUploadInfo {
  wrappedId: string
  filename: string
  messages: number
  savedAt: string
}

export interface Repository {
  // auth
  signIn(email: string, password: string): Promise<Session>
  /**
   * Create a new owner account. Returns the session when the project signs
   * users in immediately, or null when the Supabase project requires email
   * confirmation (the caller shows the "check your inbox" state).
   */
  signUp(email: string, password: string): Promise<Session | null>
  signOut(): Promise<void>
  getSession(): Promise<Session | null>
  resetPassword(email: string): Promise<void>
  updatePassword(password: string): Promise<void>
  // owner crud
  list(): Promise<WrappedRecord[]>
  save(record: WrappedRecord): Promise<void>
  remove(id: string): Promise<void>
  // raw chat source vault (owner-only)
  saveChatUpload(wrappedId: string, filename: string, content: string, messages: number): Promise<ChatUploadInfo>
  getChatUpload(wrappedId: string): Promise<ChatUploadInfo | null>
  /** full raw text of the stored source (owner-only) — used to restore auto highlights */
  getChatSource(wrappedId: string): Promise<string | null>
  deleteChatUpload(wrappedId: string): Promise<void>
  // public viewer
  getMeta(slug: string): Promise<PublicMeta>
  unlock(slug: string, passcode: string | null): Promise<UnlockResult>
  submitReply(slug: string, passcode: string | null, message: string): Promise<void>
  // replies inbox (owner)
  listReplies(wrappedId: string): Promise<FriendReply[]>
  removeReply(reply: FriendReply): Promise<void>
  // media
  uploadPhoto(blob: Blob, type: string): Promise<string>
  hashPasscode(plain: string): Promise<string>
}

// ------------------------------ supabase -----------------------------------

interface WrappedRow {
  id: string
  slug: string
  friend_name: string
  status: 'draft' | 'published'
  has_passcode: boolean
  passcode_hash: string | null
  payload: WrappedPayload
  created_at: string
  updated_at: string
}

function rowToRecord(row: WrappedRow): WrappedRecord {
  return {
    id: row.id,
    slug: row.slug,
    friendName: row.friend_name,
    status: row.status,
    hasPasscode: row.has_passcode,
    passcodeHash: row.passcode_hash,
    payload: row.payload,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

// The SQL RPCs return snake_case keys (`requires_passcode`, `friend_name`, …).
// Older rows and future schemas may drift, so accept both spellings and
// normalize here — this is the single place the wire format is translated.
interface MetaWire {
  exists?: boolean
  requires_passcode?: boolean
  requiresPasscode?: boolean
  friend_name?: string
  friendName?: string
  theme?: string
  hero_teaser?: string
  heroTeaser?: string
  hero_photo?: string | null
  heroPhoto?: string | null
}

interface UnlockWire {
  exists?: boolean
  payload?: WrappedPayload | null
  wrapped_id?: string
  wrappedId?: string
  wrong?: boolean
}

const KNOWN_THEMES = new Set<string>(THEME_LIST.map((t) => t.id))

function pick<T>(a: T | undefined, b: T | undefined, fallback: T): T {
  return a !== undefined ? a : b !== undefined ? b : fallback
}

export class SupabaseRepository implements Repository {
  async signIn(email: string, password: string): Promise<Session> {
    const { data, error } = await requireSupabase().auth.signInWithPassword({ email, password })
    if (error) throw error
    if (!data.session) throw new Error('Sign-in completed without a session')
    return data.session
  }
  async signUp(email: string, password: string): Promise<Session | null> {
    const { data, error } = await requireSupabase().auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/admin` },
    })
    if (error) throw error
    return data.session
  }
  async signOut(): Promise<void> {
    const { error } = await requireSupabase().auth.signOut()
    if (error) throw error
  }
  async getSession(): Promise<Session | null> {
    const { data, error } = await requireSupabase().auth.getSession()
    if (error) throw error
    return data.session
  }
  async resetPassword(email: string): Promise<void> {
    const { error } = await requireSupabase().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/admin`,
    })
    if (error) throw error
  }
  async updatePassword(password: string): Promise<void> {
    const { error } = await requireSupabase().auth.updateUser({ password })
    if (error) throw error
  }
  async list(): Promise<WrappedRecord[]> {
    const { data, error } = await requireSupabase()
      .from('wrappeds')
      .select('id, slug, friend_name, status, has_passcode, passcode_hash, payload, created_at, updated_at')
      .order('updated_at', { ascending: false })
    if (error) throw error
    return (data ?? []).map(rowToRecord)
  }

  async save(record: WrappedRecord): Promise<void> {
    const client = requireSupabase()
    const { data: user, error: userError } = await client.auth.getUser()
    if (userError) throw userError
    if (!user.user) throw new Error('Not signed in')
    const { error } = await client.from('wrappeds').upsert(
      {
        id: record.id,
        owner_id: user.user.id,
        slug: record.slug.toLowerCase(),
        friend_name: record.friendName,
        status: record.status,
        has_passcode: record.hasPasscode,
        passcode_hash: record.passcodeHash ?? null,
        payload: record.payload,
        created_at: record.createdAt,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' },
    )
    if (error) throw error
  }

  async remove(id: string): Promise<void> {
    await this.deleteChatUpload(id).catch(() => undefined)
    const { error } = await requireSupabase().from('wrappeds').delete().eq('id', id)
    if (error) throw error
  }

  // raw chat source vault — private table, owner-only via RLS
  async saveChatUpload(wrappedId: string, filename: string, content: string, messages: number): Promise<ChatUploadInfo> {
    const client = requireSupabase()
    const { data: user, error: userError } = await client.auth.getUser()
    if (userError) throw userError
    if (!user.user) throw new Error('Not signed in')
    const { data, error } = await client
      .from('chat_uploads')
      .upsert(
        {
          wrapped_id: wrappedId,
          owner_id: user.user.id,
          filename,
          content,
          messages,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'wrapped_id' },
      )
      .select('filename, messages, updated_at')
      .single()
    if (error) throw error
    return { wrappedId, filename: data.filename, messages: data.messages, savedAt: data.updated_at }
  }

  async getChatUpload(wrappedId: string): Promise<ChatUploadInfo | null> {
    const { data, error } = await requireSupabase()
      .from('chat_uploads')
      .select('wrapped_id, filename, messages, updated_at')
      .eq('wrapped_id', wrappedId)
      .maybeSingle()
    if (error) throw error
    return data ? { wrappedId: data.wrapped_id, filename: data.filename, messages: data.messages, savedAt: data.updated_at } : null
  }

  async getChatSource(wrappedId: string): Promise<string | null> {
    const { data, error } = await requireSupabase()
      .from('chat_uploads')
      .select('content')
      .eq('wrapped_id', wrappedId)
      .maybeSingle()
    if (error) throw error
    return data?.content ?? null
  }

  async deleteChatUpload(wrappedId: string): Promise<void> {
    const { error } = await requireSupabase().from('chat_uploads').delete().eq('wrapped_id', wrappedId)
    if (error) throw error
  }

  async getMeta(slug: string): Promise<PublicMeta> {
    const { data, error } = await requireSupabase().rpc('get_wrapped_meta', { p_slug: slug.toLowerCase() })
    if (error) throw error
    const w = (data ?? {}) as MetaWire
    const rawTheme = typeof w.theme === 'string' ? w.theme : ''
    const theme = (KNOWN_THEMES.has(rawTheme) ? rawTheme : 'aurora') as ThemeId
    return {
      exists: w.exists === true,
      requiresPasscode: pick(w.requiresPasscode, w.requires_passcode, false) === true,
      friendName: pick(w.friendName, w.friend_name, ''),
      theme,
      heroTeaser: pick(w.heroTeaser, w.hero_teaser, ''),
      heroPhoto: pick(w.heroPhoto, w.hero_photo, null) ?? null,
    }
  }

  async unlock(slug: string, passcode: string | null): Promise<UnlockResult> {
    const { data, error } = await requireSupabase().rpc('unlock_wrapped', {
      p_slug: slug.toLowerCase(),
      p_passcode: passcode ?? null,
    })
    if (error) throw error
    const w = (data ?? {}) as UnlockWire
    if (w.exists !== true) return { ok: false }
    const payload = w.payload ?? null
    if (!payload) {
      return { ok: true, wrongPasscode: w.wrong === true, payload: null, wrappedId: pick(w.wrappedId, w.wrapped_id, '') }
    }
    return { ok: true, payload, wrappedId: pick(w.wrappedId, w.wrapped_id, '') }
  }

  async submitReply(slug: string, passcode: string | null, message: string): Promise<void> {
    const { data, error } = await requireSupabase().rpc('submit_wrapped_reply', {
      p_slug: slug.toLowerCase(),
      p_message: message,
      p_passcode: passcode ?? null,
    })
    if (error) throw error
    const res = (data ?? {}) as { ok?: boolean }
    if (!res?.ok) throw new Error('Could not send reply')
  }

  async listReplies(wrappedId: string): Promise<FriendReply[]> {
    const { data, error } = await requireSupabase()
      .from('replies')
      .select('id, wrapped_id, message, created_at')
      .eq('wrapped_id', wrappedId)
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data ?? []).map((r: { id: string; wrapped_id: string; message: string; created_at: string }) => ({
      id: r.id,
      wrappedId: r.wrapped_id,
      message: r.message,
      createdAt: r.created_at,
    }))
  }

  async removeReply(reply: FriendReply): Promise<void> {
    const { error } = await requireSupabase().from('replies').delete().eq('id', reply.id)
    if (error) throw error
  }

  async uploadPhoto(blob: Blob, type: string): Promise<string> {
    const client = requireSupabase()
    const { data: userData, error: userError } = await client.auth.getUser()
    if (userError) throw userError
    if (!userData.user) throw new Error('Not signed in')
    const ext = type.includes('webp') ? 'webp' : 'jpg'
    const path = `${userData.user.id}/${Date.now()}-${randomToken(6)}.${ext}`
    const { error } = await client.storage.from('wrapped-photos').upload(path, blob, { contentType: type })
    if (error) throw error
    const { data } = client.storage.from('wrapped-photos').getPublicUrl(path)
    return data.publicUrl
  }

  async hashPasscode(plain: string): Promise<string> {
    const { data, error } = await requireSupabase().rpc('hash_passcode', { p_plain: plain })
    if (error) throw error
    return data as string
  }
}

// ------------------------------ provider -----------------------------------

export interface RepoContextValue {
  repo: Repository
  session: Session | null
  userId: string | null
  email: string | null
  authed: boolean
  authLoading: boolean
  recoveryMode: boolean
  setSession(session: Session | null): void
  refreshAuth(): Promise<void>
  signOut(): Promise<void>
  clearRecovery(): void
}

const RepoContext = createContext<RepoContextValue | null>(null)

/** Shown instead of the app when the Supabase env vars are missing. */
function NotConfigured() {
  return (
    <div
      className="flex min-h-[100dvh] items-center justify-center px-6"
      style={{ background: 'radial-gradient(circle at 50% 20%, #1b2a4a 0%, #0c1220 75%)' }}
    >
      <div className="wv-glass w-full max-w-md rounded-3xl p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] shadow-[0_10px_22px_-10px_rgba(29,78,216,0.8)]">
          <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
          </svg>
        </div>
        <h1 className="mt-4 text-lg font-semibold tracking-tight text-slate-900">The app needs its backend</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          Supabase is not configured on this deployment. Create the env vars below and restart — everything else is already wired.
        </p>
        <div className="mt-5 rounded-xl border border-slate-200 bg-white/70 p-4 text-left font-mono text-[11px] leading-relaxed text-slate-600">
          VITE_SUPABASE_URL=<span className="text-slate-400">https://&lt;project&gt;.supabase.co</span>
          <br />
          VITE_SUPABASE_ANON_KEY=<span className="text-slate-400">your anon key</span>
        </div>
        <p className="mt-4 text-[10px] font-medium uppercase tracking-[0.2em] text-slate-400">
          see README + GO-LIVE-CHECKLIST.md
        </p>
      </div>
    </div>
  )
}

export function RepoProvider({ children }: { children: ReactNode }) {
  const repo = useMemo(() => new SupabaseRepository(), [])
  const [session, setSession] = useState<Session | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [recoveryMode, setRecoveryMode] = useState(false)

  useEffect(() => {
    if (!isSupabaseConfigured) return
    let active = true

    const client = requireSupabase()
    const { data } = client.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      setAuthLoading(false)
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true)
    })

    const params = new URLSearchParams(window.location.search)
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    if (params.get('type') === 'recovery' || hash.get('type') === 'recovery') {
      setRecoveryMode(true)
    }

    void client.auth
      .getSession()
      .then(({ data: sessionData, error }) => {
        if (!active) return
        setSession(error ? null : sessionData.session)
      })
      .catch(() => {
        if (active) setSession(null)
      })
      .finally(() => {
        if (active) setAuthLoading(false)
      })

    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [repo])

  const refreshAuth = useCallback(async () => {
    const nextSession = await repo.getSession()
    setSession(nextSession)
  }, [repo])

  const signOut = useCallback(async () => {
    await repo.signOut()
    setSession(null)
    setRecoveryMode(false)
  }, [repo])

  const clearRecovery = useCallback(() => setRecoveryMode(false), [])

  const userId = session?.user.id ?? null
  const email = session?.user.email ?? null
  const value: RepoContextValue = {
    repo,
    session,
    userId,
    email,
    authed: session !== null,
    authLoading,
    recoveryMode,
    setSession,
    refreshAuth,
    signOut,
    clearRecovery,
  }
  return <RepoContext.Provider value={value}>{children}</RepoContext.Provider>
}

export function useRepo(): RepoContextValue {
  const ctx = useContext(RepoContext)
  if (!ctx) {
    if (!isSupabaseConfigured) throw new Error('Supabase is not configured')
    throw new Error('useRepo must be used inside RepoProvider')
  }
  return ctx
}

/** Gate used by main.tsx: renders children only when the backend is wired. */
export function RequireSupabase({ children }: { children: ReactNode }) {
  if (!isSupabaseConfigured) return <NotConfigured />
  return <>{children}</>
}
