import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  BarChart3,
  CalendarHeart,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileUp,
  ImageIcon,
  ListChecks,
  LoaderCircle,
  Save,
  Send,
} from 'lucide-react'
import { useRepo } from '../../lib/repository'
import { useToast } from '../shared/Toast'
import { createEmptyPayload, mapParsedStats, seedDayAnnotations } from '../../lib/statsMap'
import { restoreAutoHighlights } from '../../lib/autoSeed'
import { getChatSource } from '../../lib/chatSession'
import { generateSlug } from '../../lib/utils'
import type { ParsedChatResult, WrappedPayload, WrappedRecord } from '../../types/wrapped'
import ChatImportTab, { type AppliedParse } from './ChatImportTab'
import StatsTab from './StatsTab'
import HeatmapAnnotatorTab from './HeatmapAnnotatorTab'
import QuizCuratorTab from './QuizCuratorTab'
import PhotosTab from './PhotosTab'
import PublishTab from './PublishTab'
import PhonePreview from './PhonePreview'

type TabId = 'import' | 'stats' | 'grid' | 'quiz' | 'photos' | 'publish'

const TABS: Array<{ id: TabId; label: string; icon: typeof FileUp }> = [
  { id: 'import', label: 'Chat import', icon: FileUp },
  { id: 'stats', label: 'Wrapped stats', icon: BarChart3 },
  { id: 'grid', label: 'Memory calendar', icon: CalendarHeart },
  { id: 'quiz', label: 'Who said it?', icon: ListChecks },
  { id: 'photos', label: 'Photos', icon: ImageIcon },
  { id: 'publish', label: 'Letter & share', icon: Send },
]

/** One-line guidance per step — shown in the step banner above the tabs. */
const STEP_GUIDE: Record<TabId, string> = {
  import: '',
  stats: 'The numbers become their story cards — tweak only what you want.',
  grid: 'Tap a day to write the memories that matter.',
  quiz: 'Pick the quotes for the who-said-it game.',
  photos: 'Add a photo of you both and a photo of your friend.',
  publish: 'Write the letter, lock it if you want, then share the link.',
}

function newRecord(): WrappedRecord {
  return {
    id: crypto.randomUUID(),
    slug: generateSlug(''),
    friendName: '',
    status: 'draft',
    hasPasscode: false,
    passcodeHash: null,
    payload: createEmptyPayload(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}

/** PostgREST unique-violation detector (23505) — slugs are unique across ALL owners. */
function isUniqueViolation(e: unknown): boolean {
  const err = e as { code?: string; message?: string } | null
  const msg = (err?.message ?? '').toLowerCase()
  return err?.code === '23505' || msg.includes('duplicate key') || msg.includes('unique constraint') || msg.includes('wrappeds_slug_key')
}

export default function WrappedStudio() {
  const { id } = useParams()
  const isNew = !id
  const { repo } = useRepo()
  const toast = useToast()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(!isNew)
  const [record, setRecord] = useState<WrappedRecord>(() => newRecord())
  const [slugTouched, setSlugTouched] = useState(!isNew)
  const [passcodePlain, setPasscodePlain] = useState('')
  const [parsed, setParsed] = useState<ParsedChatResult | null>(null)
  const [meName, setMeName] = useState('')
  const [friendName, setFriendName] = useState('')
  const [tab, setTab] = useState<TabId>('import')
  const [stepMenuOpen, setStepMenuOpen] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const healedRef = useRef<string | null>(null)

  // load existing record
  useEffect(() => {
    if (isNew) return
    let cancelled = false
    async function loadRecord() {
      setLoading(true)
      try {
        const list = await repo.list()
        if (cancelled) return
        const found = list.find((r) => r.id === id)
        if (!found) {
          toast('Wrapped not found', 'err')
          navigate('/admin')
          return
        }
        setRecord(found)
        setSlugTouched(true)
        // self-heal: wrappeds saved before the auto-highlight feature (or with
        // auto picks cleared) get their automatic grid messages back — once per
        // record, never blocking the load, save still stays in the owner's hands.
        // The raw chat text is re-parsed from THIS browser tab only (nothing is
        // stored in the database), so this works while the import is in the tab.
        if (found.payload.stats && !found.payload.annotations.some((a) => a.auto) && healedRef.current !== found.id) {
          healedRef.current = found.id
          const source = getChatSource(found.id)
          if (source) {
            const merged = restoreAutoHighlights(source, found.payload)
            if (merged && !cancelled) {
              const added = merged.length - found.payload.annotations.length
              if (added > 0) {
                setRecord((rec) => (rec.id === found.id ? { ...rec, payload: { ...rec.payload, annotations: merged } } : rec))
                setDirty(true)
                toast(`${added} auto-picked day messages restored — press Save to keep them`)
              }
            }
          }
        }
      } catch (e) {
        if (!cancelled) {
          toast(e instanceof Error ? e.message : 'Load failed', 'err')
          navigate('/admin')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void loadRecord()
    return () => {
      cancelled = true
    }
  }, [id, isNew, repo, toast, navigate])

  const updatePayload = useCallback((patch: Partial<WrappedPayload>) => {
    setRecord((rec) => ({
      ...rec,
      ...(patch.friendName !== undefined ? { friendName: patch.friendName } : {}),
      payload: { ...rec.payload, ...patch },
    }))
    setDirty(true)
  }, [])

  const updateRecord = useCallback((patch: Partial<WrappedRecord>) => {
    setRecord((rec) => ({ ...rec, ...patch }))
    setDirty(true)
  }, [])

  // apply a fresh parse to the payload
  const applyParsed = useCallback(
    ({ parsed: p, meName: me, friendName: friend, year }: AppliedParse) => {
      const stats = mapParsedStats(p, me, friend, year)
      const friendDisplay = record.payload.friendName || friend.split(' ')[0] || 'friend'
      const meNick = me.split(' ')[0] || 'Me'
      const friendNick = friend.split(' ')[0] || 'friend'
      // auto-pick one nice message per day (owner edits/clears them in the grid tab)
      const seeded = seedDayAnnotations(p, me, friend, meNick, friendNick, record.payload.annotations)
      setRecord((rec) => ({
        ...rec,
        friendName: friendDisplay,
        payload: {
          ...rec.payload,
          friendName: friendDisplay,
          meNickname: meNick,
          friendNickname: friendNick,
          stats,
          annotations: seeded,
          quiz: [], // quotes belong to this import — reset curation
        },
      }))
      setParsed(p)
      setMeName(me)
      setFriendName(friend)
      setDirty(true)
      setTab('stats')
      toast('Stats applied — a highlight message was auto-picked for each day')
    },
    [record.payload.friendName, record.payload.annotations, toast],
  )

  // auto slug from friend name until manually edited
  useEffect(() => {
    if (!slugTouched && record.payload.friendName) {
      setRecord((rec) => ({ ...rec, slug: generateSlug(rec.payload.friendName) }))
    }
  }, [slugTouched, record.payload.friendName])

  async function save() {
    setSaving(true)
    try {
      const hash = passcodePlain ? await repo.hashPasscode(passcodePlain) : (record.hasPasscode ? record.passcodeHash : null)
      const final: WrappedRecord = {
        ...record,
        friendName: record.payload.friendName || record.friendName,
        hasPasscode: !!hash,
        passcodeHash: hash ?? null,
        updatedAt: new Date().toISOString(),
      }
      final.payload = { ...final.payload, generatedAt: new Date().toISOString() }
      // client-side slug collision check (own records; cross-user collisions
      // are caught by the DB's unique constraint below)
      if (!isNew) {
        const others = await repo.list()
        if (others.some((r) => r.slug === final.slug && r.id !== final.id)) {
          final.slug = generateSlug(final.payload.friendName)
        }
      }
      try {
        await repo.save(final)
      } catch (e) {
        // multi-user: slugs are unique across ALL owners — someone else may
        // hold this link. Re-roll and retry once instead of a raw DB error.
        if (!isUniqueViolation(e)) throw e
        final.slug = generateSlug(final.payload.friendName)
        await repo.save(final)
        toast(`The link was already taken — re-rolled to /w/${final.slug}`)
      }
      setRecord(final)
      setDirty(false)
      if (passcodePlain) setPasscodePlain('')
      toast('Saved')
      if (isNew) navigate(`/admin/edit/${final.id}`, { replace: true })
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Save failed', 'err')
    } finally {
      setSaving(false)
    }
  }

  // warn before leaving with unsaved changes
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault()
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty])

  const previewRecord = useMemo<WrappedRecord>(() => ({ ...record, slug: record.slug || 'preview' }), [record])
  const stepIndex = TABS.findIndex((t) => t.id === tab)
  const currentTab = TABS[stepIndex]
  const prevTab = TABS[stepIndex - 1]
  const nextTab = TABS[stepIndex + 1]

  function goToTab(id: TabId) {
    setTab(id)
    setStepMenuOpen(false)
    if (window.innerWidth < 1024) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  useEffect(() => {
    if (!stepMenuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setStepMenuOpen(false)
    }
    const onClick = () => setStepMenuOpen(false)
    window.addEventListener('keydown', onKey)
    window.addEventListener('click', onClick)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('click', onClick)
    }
  }, [stepMenuOpen])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32 text-slate-400">
        <LoaderCircle className="h-6 w-6 animate-spin" />
      </div>
    )
  }

  return (
    <div className="pb-24 lg:pb-0">
      {/* header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link to="/admin" className="wv-btn-ghost flex h-8 w-8 flex-none items-center justify-center rounded-full">
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold tracking-tight text-slate-900">
              {record.payload.friendName || 'New wrapped'}
            </h1>
            <p className="font-mono text-[10px] text-slate-400">
              {dirty ? 'unsaved changes' : 'saved'} · {record.status === 'published' ? 'shared' : 'still editing'}
            </p>
          </div>
        </div>
        <button
          onClick={save}
          disabled={saving}
          className="wv-btn-primary flex h-9 items-center gap-2 rounded-full px-5 text-xs font-semibold disabled:opacity-50"
        >
          {saving ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          Save
        </button>
      </div>

      {/* editor + live phone preview (preview stacks below on small screens) */}
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[1fr_400px]">
        {/* left: step navigation + active step panel */}
        <div className="min-w-0">
          {/* Mobile step picker + segmented progress bar (replaces horizontal scroll) */}
          <div className="lg:hidden">
            <div className="relative">
              <button
                type="button"
                aria-expanded={stepMenuOpen}
                onClick={(e) => {
                  e.stopPropagation()
                  setStepMenuOpen((v) => !v)
                }}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-left shadow-[0_6px_20px_-14px_rgba(15,23,42,0.18)]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-[#1E40AF] text-xs font-semibold text-white">
                    {stepIndex + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-slate-400">
                      Step {stepIndex + 1} of {TABS.length}
                    </p>
                    <p className="truncate text-sm font-semibold text-slate-900">{currentTab.label}</p>
                  </div>
                </div>
                <span className="flex flex-none items-center gap-1 text-xs font-medium text-slate-500">
                  Steps
                  <ChevronDown className={'h-4 w-4 transition-transform ' + (stepMenuOpen ? 'rotate-180' : '')} />
                </span>
              </button>

              {stepMenuOpen ? (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute inset-x-0 top-[calc(100%+8px)] z-30 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.22)]"
                >
                  {TABS.map((t, i) => {
                    const Icon = t.icon
                    const active = t.id === tab
                    const done = i < stepIndex
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => goToTab(t.id)}
                        className={
                          'flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ' +
                          (active ? 'bg-blue-50 text-[#1E40AF]' : 'text-slate-700 hover:bg-slate-50')
                        }
                      >
                        <span className="flex items-center gap-3">
                          <span
                            className={
                              'flex h-6 w-6 flex-none items-center justify-center rounded-full text-[11px] font-semibold ' +
                              (active
                                ? 'bg-[#1E40AF] text-white'
                                : done
                                  ? 'bg-emerald-50 text-emerald-600'
                                  : 'bg-slate-100 text-slate-500')
                            }
                          >
                            {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                          </span>
                          <Icon className="h-4 w-4 opacity-75" />
                          <span className="text-sm font-medium">{t.label}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              ) : null}
            </div>

            {/* 6-segment progress indicator */}
            <div className="mt-3 grid grid-cols-6 gap-1.5" aria-hidden="true">
              {TABS.map((t, i) => (
                <button
                  key={t.id}
                  type="button"
                  tabIndex={-1}
                  onClick={() => goToTab(t.id)}
                  className={
                    'h-1.5 rounded-full transition-colors ' +
                    (i <= stepIndex ? 'bg-[#1E40AF]' : 'bg-slate-200')
                  }
                />
              ))}
            </div>
            {STEP_GUIDE[tab] ? <p className="mt-2.5 text-xs text-slate-500">{STEP_GUIDE[tab]}</p> : null}
          </div>

          {/* Desktop step strip */}
          <div className="hidden lg:block">
            <div className="flex items-center gap-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Step {stepIndex + 1} of {TABS.length}
              </p>
              {STEP_GUIDE[tab] ? <p className="min-w-0 flex-1 text-xs font-medium text-slate-600">{STEP_GUIDE[tab]}</p> : <span className="min-w-0 flex-1" />}
              {nextTab ? (
                <button
                  type="button"
                  onClick={() => goToTab(nextTab.id)}
                  className="inline-flex h-7 flex-none items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-3 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                >
                  Next: {nextTab.label}
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {TABS.map((t, i) => {
                const Icon = t.icon
                const active = tab === t.id
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => goToTab(t.id)}
                    className={
                      'flex h-9 flex-none items-center gap-2 rounded-full px-4 text-xs font-medium transition-colors ' +
                      (active
                        ? 'bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] text-white shadow-[0_8px_18px_-10px_rgba(29,78,216,0.8)]'
                        : 'wv-btn-ghost text-slate-500')
                    }
                  >
                    <span className="font-mono text-[10px] opacity-60">{i + 1}</span>
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-4">
            {tab === 'import' ? (
              <ChatImportTab recordId={record.id} onApplied={applyParsed} hasStats={!!record.payload.stats} />
            ) : null}
            {tab === 'stats' ? <StatsTab payload={record.payload} update={updatePayload} /> : null}
            {tab === 'grid' ? <HeatmapAnnotatorTab recordId={record.id} payload={record.payload} update={updatePayload} repo={repo} /> : null}
            {tab === 'quiz' ? (
              <QuizCuratorTab payload={record.payload} update={updatePayload} parsed={parsed} meName={meName} friendName={friendName} />
            ) : null}
            {tab === 'photos' ? <PhotosTab payload={record.payload} update={updatePayload} repo={repo} /> : null}
            {tab === 'publish' ? (
              <PublishTab
                record={record}
                onField={updateRecord}
                passcodePlain={passcodePlain}
                onPasscodePlain={setPasscodePlain}
                onClearProtection={() => {
                  setRecord((rec) => ({ ...rec, hasPasscode: false, passcodeHash: null }))
                  setDirty(true)
                  toast('Secret password removed on next save')
                }}
                onSave={save}
                saving={saving}
              />
            ) : null}
          </div>
        </div>

        {/* right: live phone preview — always rendered, sticky on large screens */}
        <PhonePreview record={previewRecord} />
      </div>

      {/* Mobile sticky Back / Next bar (thumb-friendly, no scrolling back to top) */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur-xl lg:hidden pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          {prevTab ? (
            <button
              type="button"
              onClick={() => goToTab(prevTab.id)}
              className="wv-btn-ghost inline-flex h-10 items-center gap-1 rounded-full px-4 text-xs font-medium text-slate-700"
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </button>
          ) : (
            <span className="h-10 w-16" aria-hidden="true" />
          )}

          <span className="text-[11px] font-medium text-slate-400">
            {stepIndex + 1} / {TABS.length}
          </span>

          {nextTab ? (
            <button
              type="button"
              onClick={() => goToTab(nextTab.id)}
              className="wv-btn-primary inline-flex h-10 items-center gap-1 rounded-full px-5 text-xs font-semibold"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="wv-btn-primary inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-xs font-semibold disabled:opacity-50"
            >
              {saving ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Save
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
