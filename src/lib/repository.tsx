import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { FriendReply, PublicMeta, WrappedPayload, WrappedRecord } from '../types/wrapped'
import { isSupabaseConfigured, requireSupabase } from './supabase'
import { randomToken } from './utils'

export type RepoMode = 'supabase' | 'local'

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
  mode: RepoMode
  // auth
  signIn(email: string, password: string): Promise<Session>
  signOut(): Promise<void>
  getSession(): Promise<Session | null>
  resetPassword(email: string): Promise<void>
  updatePassword(password: string): Promise<void>
  currentEmail(): string | null
  enterDemoAdmin(): void
  // owner crud
  list(): Promise<WrappedRecord[]>
  save(record: WrappedRecord): Promise<void>
  remove(id: string): Promise<void>
  // raw chat source vault (owner-only)
  saveChatUpload(wrappedId: string, filename: string, content: string, messages: number): Promise<ChatUploadInfo>
  getChatUpload(wrappedId: string): Promise<ChatUploadInfo | null>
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

// ------------------------------ local fallback ------------------------------

const LS_WRAPPEDS = 'wv:wrappeds'
const LS_REPLIES = 'wv:replies'
const LS_DEMO_ADMIN = 'wv:demo-admin'
const LS_CHAT_UPLOADS = 'wv:chat-uploads'

function lsRead<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}

async function sha256Hex(value: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`wv:${value}`))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error('Could not read file'))
    reader.readAsDataURL(blob)
  })
}

class LocalRepository implements Repository {
  mode = 'local' as const

  signIn(): Promise<Session> {
    return Promise.reject(new Error('Demo mode uses "Enter Demo Admin" instead of email login'))
  }
  signOut(): Promise<void> {
    localStorage.removeItem(LS_DEMO_ADMIN)
    return Promise.resolve()
  }
  currentEmail(): string | null {
    return localStorage.getItem(LS_DEMO_ADMIN) === '1' ? 'demo admin (this browser)' : null
  }
  async getSession(): Promise<Session | null> {
    return null
  }
  async resetPassword(): Promise<void> {
    throw new Error('Password reset is unavailable in demo mode')
  }
  async updatePassword(): Promise<void> {
    throw new Error('Password reset is unavailable in demo mode')
  }
  enterDemoAdmin(): void {
    localStorage.setItem(LS_DEMO_ADMIN, '1')
  }
  private readAll(): WrappedRecord[] {
    return lsRead<WrappedRecord[]>(LS_WRAPPEDS, [])
  }
  private writeAll(list: WrappedRecord[]): void {
    try {
      localStorage.setItem(LS_WRAPPEDS, JSON.stringify(list))
    } catch {
      throw new Error('Browser storage is full — remove a photo or a wrapped first.')
    }
  }

  async list(): Promise<WrappedRecord[]> {
    return this.readAll().sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
  }

  async save(record: WrappedRecord): Promise<void> {
    const list = this.readAll()
    const idx = list.findIndex((r) => r.id === record.id)
    if (idx >= 0) list[idx] = record
    else list.push(record)
    this.writeAll(list)
  }

  async remove(id: string): Promise<void> {
    this.writeAll(this.readAll().filter((r) => r.id !== id))
    const replies = lsRead<Record<string, FriendReply[]>>(LS_REPLIES, {})
    delete replies[id]
    localStorage.setItem(LS_REPLIES, JSON.stringify(replies))
    const uploads = lsRead<Record<string, { filename: string; content: string; messages: number; savedAt: string }>>(LS_CHAT_UPLOADS, {})
    delete uploads[id]
    localStorage.setItem(LS_CHAT_UPLOADS, JSON.stringify(uploads))
  }

  // raw chat source vault — localStorage, with a quota guard
  async saveChatUpload(wrappedId: string, filename: string, content: string, messages: number): Promise<ChatUploadInfo> {
    const uploads = lsRead<Record<string, { filename: string; content: string; messages: number; savedAt: string }>>(LS_CHAT_UPLOADS, {})
    const info = { filename, content, messages, savedAt: new Date().toISOString() }
    uploads[wrappedId] = info
    try {
      localStorage.setItem(LS_CHAT_UPLOADS, JSON.stringify(uploads))
    } catch {
      // too large for this browser — keep the session working, tell the caller
      throw new Error('This chat is too large to keep in browser storage — it is still parsed locally, just not re-loadable in demo mode. Connect Supabase to keep sources in the vault.')
    }
    return { wrappedId, filename, messages, savedAt: info.savedAt }
  }

  async getChatUpload(wrappedId: string): Promise<ChatUploadInfo | null> {
    const raw = lsRead<Record<string, { filename: string; content: string; messages: number; savedAt: string }>>(LS_CHAT_UPLOADS, {})[wrappedId]
    return raw ? { wrappedId, filename: raw.filename, messages: raw.messages, savedAt: raw.savedAt } : null
  }

  async deleteChatUpload(wrappedId: string): Promise<void> {
    const uploads = lsRead<Record<string, { filename: string; content: string; messages: number; savedAt: string }>>(LS_CHAT_UPLOADS, {})
    delete uploads[wrappedId]
    localStorage.setItem(LS_CHAT_UPLOADS, JSON.stringify(uploads))
  }

  private bySlug(slug: string): WrappedRecord | undefined {
    return this.readAll().find((r) => r.slug === slug.toLowerCase())
  }

  async getMeta(slug: string): Promise<PublicMeta> {
    const rec = this.bySlug(slug)
    if (!rec || rec.status !== 'published') return { exists: false, requiresPasscode: false, friendName: '', theme: rec?.payload.theme ?? 'aurora', heroTeaser: '' }
    return {
      exists: true,
      requiresPasscode: rec.hasPasscode,
      friendName: rec.friendName,
      theme: rec.payload.theme,
      heroTeaser: rec.payload.photos.hero?.caption ?? 'Made from our year',
      heroPhoto: rec.payload.photos.hero?.url ?? null,
    }
  }

  async unlock(slug: string, passcode: string | null): Promise<UnlockResult> {
    const rec = this.bySlug(slug)
    if (!rec || rec.status !== 'published') return { ok: false }
    if (rec.hasPasscode) {
      if (!passcode) return { ok: true, wrongPasscode: undefined, payload: null, wrappedId: rec.id }
      const hash = await sha256Hex(passcode)
      if (hash !== rec.passcodeHash) return { ok: true, wrongPasscode: true, payload: null, wrappedId: rec.id }
    }
    return { ok: true, payload: rec.payload, wrappedId: rec.id }
  }

  async submitReply(slug: string, passcode: string | null, message: string): Promise<void> {
    const rec = this.bySlug(slug)
    if (!rec || rec.status !== 'published') throw new Error('Wrapped not available')
    if (rec.hasPasscode) {
      const hash = passcode ? await sha256Hex(passcode) : ''
      if (!passcode || hash !== rec.passcodeHash) throw new Error('Wrong passcode')
    }
    const replies = lsRead<Record<string, FriendReply[]>>(LS_REPLIES, {})
    const list = replies[rec.id] ?? []
    list.push({ id: randomToken(10), wrappedId: rec.id, message: message.slice(0, 1000), createdAt: new Date().toISOString() })
    replies[rec.id] = list
    localStorage.setItem(LS_REPLIES, JSON.stringify(replies))
  }

  async listReplies(wrappedId: string): Promise<FriendReply[]> {
    return lsRead<Record<string, FriendReply[]>>(LS_REPLIES, {})[wrappedId] ?? []
  }

  async removeReply(reply: FriendReply): Promise<void> {
    const replies = lsRead<Record<string, FriendReply[]>>(LS_REPLIES, {})
    replies[reply.wrappedId] = (replies[reply.wrappedId] ?? []).filter((r) => r.id !== reply.id)
    localStorage.setItem(LS_REPLIES, JSON.stringify(replies))
  }

  async uploadPhoto(blob: Blob): Promise<string> {
    return blobToDataUrl(blob)
  }

  async hashPasscode(plain: string): Promise<string> {
    return sha256Hex(plain)
  }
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

class SupabaseRepository implements Repository {
  mode = 'supabase' as const

  async signIn(email: string, password: string): Promise<Session> {
    const { data, error } = await requireSupabase().auth.signInWithPassword({ email, password })
    if (error) throw error
    if (!data.session) throw new Error('Sign-in completed without a session')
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
  currentEmail(): string | null {
    return null // async session handled by the provider
  }
  enterDemoAdmin(): void {
    /* supabase mode: no demo admin */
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

  async deleteChatUpload(wrappedId: string): Promise<void> {
    const { error } = await requireSupabase().from('chat_uploads').delete().eq('wrapped_id', wrappedId)
    if (error) throw error
  }

  async getMeta(slug: string): Promise<PublicMeta> {
    const { data, error } = await requireSupabase().rpc('get_wrapped_meta', { p_slug: slug.toLowerCase() })
    if (error) throw error
    const meta = data as PublicMeta
    return meta ?? { exists: false, requiresPasscode: false, friendName: '', theme: 'aurora', heroTeaser: '' }
  }

  async unlock(slug: string, passcode: string | null): Promise<UnlockResult> {
    const { data, error } = await requireSupabase().rpc('unlock_wrapped', {
      p_slug: slug.toLowerCase(),
      p_passcode: passcode ?? null,
    })
    if (error) throw error
    const res = data as { exists?: boolean; requires_passcode?: boolean; payload?: WrappedPayload | null; wrapped_id?: string; wrong?: boolean } | null
    if (!res || !res.exists) return { ok: false }
    if (res.payload === null || res.payload === undefined) {
      return { ok: true, wrongPasscode: !!res.wrong, payload: null, wrappedId: res.wrapped_id }
    }
    return { ok: true, payload: res.payload, wrappedId: res.wrapped_id }
  }

  async submitReply(slug: string, passcode: string | null, message: string): Promise<void> {
    const { data, error } = await requireSupabase().rpc('submit_wrapped_reply', {
      p_slug: slug.toLowerCase(),
      p_message: message,
      p_passcode: passcode ?? null,
    })
    if (error) throw error
    const res = data as { ok?: boolean } | null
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

function createRepository(): Repository {
  return isSupabaseConfigured ? new SupabaseRepository() : new LocalRepository()
}

export interface RepoContextValue {
  repo: Repository
  mode: RepoMode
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

export function RepoProvider({ children }: { children: ReactNode }) {
  const repo = useMemo(createRepository, [])
  const [session, setSession] = useState<Session | null>(null)
  const [email, setEmail] = useState<string | null>(() => repo.currentEmail())
  const [authLoading, setAuthLoading] = useState(true)
  const [recoveryMode, setRecoveryMode] = useState(false)

  useEffect(() => {
    let active = true

    if (repo.mode === 'local') {
      setEmail(repo.currentEmail())
      setAuthLoading(false)
      const handler = () => {
        if (active) setEmail(repo.currentEmail())
      }
      window.addEventListener('storage', handler)
      return () => {
        active = false
        window.removeEventListener('storage', handler)
      }
    }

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
    if (repo.mode === 'local') {
      setEmail(repo.currentEmail())
      return
    }

    const nextSession = await repo.getSession()
    setSession(nextSession)
  }, [repo])

  const signOut = useCallback(async () => {
    await repo.signOut()
    setSession(null)
    setEmail(null)
    setRecoveryMode(false)
  }, [repo])

  const clearRecovery = useCallback(() => setRecoveryMode(false), [])

  const userId = session?.user.id ?? (repo.mode === 'local' ? 'local-demo' : null)
  const resolvedEmail = session?.user.email ?? email
  const value: RepoContextValue = {
    repo,
    mode: repo.mode,
    session,
    userId,
    email: resolvedEmail,
    authed: repo.mode === 'supabase' ? session !== null : email !== null,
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
  if (!ctx) throw new Error('useRepo must be used inside RepoProvider')
  return ctx
}
