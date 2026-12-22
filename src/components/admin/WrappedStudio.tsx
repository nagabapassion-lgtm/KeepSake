import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { BarChart3, CalendarHeart, ChevronLeft, FileUp, ImageIcon, ListChecks, LoaderCircle, Send } from 'lucide-react'
import { useRepo } from '../../lib/repository'
import { useToast } from '../shared/Toast'
import { createEmptyPayload, mapParsedStats } from '../../lib/statsMap'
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
  { id: 'grid', label: 'Commit grid', icon: CalendarHeart },
  { id: 'quiz', label: 'Who said it?', icon: ListChecks },
  { id: 'photos', label: 'Photos', icon: ImageIcon },
  { id: 'publish', label: 'Letter & publish', icon: Send },
]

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
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)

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
    setRecord((rec) => ({ ...rec, payload: { ...rec.payload, ...patch } }))
    setDirty(true)
  }, [])

  const updateRecord = useCallback((patch: Partial<WrappedRecord>) => {
    setRecord((rec) => {
      const next = { ...rec, ...patch }
      if (patch.slug !== undefined || patch.status !== undefined) {
        return next
      }
      return next
    })
    setDirty(true)
  }, [])

  // apply a fresh parse to the payload
  const applyParsed = useCallback(
    ({ parsed: p, meName: me, friendName: friend, year }: AppliedParse) => {
      const stats = mapParsedStats(p, me, friend, year)
      const friendDisplay = record.payload.friendName || friend.split(' ')[0] || 'friend'
      setRecord((rec) => ({
        ...rec,
        friendName: friendDisplay,
        payload: {
          ...rec.payload,
          friendName: friendDisplay,
          meNickname: me.split(' ')[0] || 'Me',
          friendNickname: friend.split(' ')[0] || 'friend',
          stats,
          quiz: [], // quotes belong to this import — reset curation
        },
      }))
      setParsed(p)
      setMeName(me)
      setFriendName(friend)
      setDirty(true)
      setTab('stats')
      toast('Stats applied — now shape the story')
    },
    [record.payload.friendName, toast],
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
      // client-side slug collision check
      if (!isNew) {
        const others = await repo.list()
        if (others.some((r) => r.slug === final.slug && r.id !== final.id)) {
          final.slug = generateSlug(final.payload.friendName)
        }
      }
      await repo.save(final)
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

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32 text-neutral-400">
        <LoaderCircle className="h-6 w-6 animate-spin" />
      </div>
    )
  }

  return (
    <div>
      {/* header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/admin" className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 text-neutral-500 no-underline">
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-neutral-900">
              {record.payload.friendName || 'New wrapped'}
            </h1>
            <p className="font-mono text-[10px] text-neutral-400">
              {dirty ? 'unsaved changes' : 'saved'} · {record.status}
            </p>
          </div>
        </div>
        <button
          onClick={save}
          disabled={saving}
          className="flex h-9 items-center gap-2 rounded-full bg-neutral-900 px-5 text-xs font-semibold text-white disabled:opacity-50"
        >
          {saving ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : null}
          Save
        </button>
      </div>

      <div className="mt-6 grid gap-8 xl:grid-cols-[1fr_400px]">
        {/* left: tabs */}
        <div>
          <div className="wv-scroll flex gap-1.5 overflow-x-auto pb-1">
            {TABS.map((t, i) => {
              const Icon = t.icon
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={
                    'flex h-9 flex-none items-center gap-2 rounded-full px-4 text-xs font-medium transition-colors ' +
                    (tab === t.id ? 'bg-neutral-900 text-white' : 'border border-neutral-200 bg-white text-neutral-500 hover:border-neutral-400')
                  }
                >
                  <span className="font-mono text-[9px] opacity-60">{i + 1}</span>
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              )
            })}
          </div>

          <div className="mt-4">
            {tab === 'import' ? <ChatImportTab onApplied={applyParsed} hasStats={!!record.payload.stats} /> : null}
            {tab === 'stats' ? <StatsTab payload={record.payload} update={updatePayload} /> : null}
            {tab === 'grid' ? <HeatmapAnnotatorTab payload={record.payload} update={updatePayload} repo={repo} /> : null}
            {tab === 'quiz' ? (
              <QuizCuratorTab payload={record.payload} update={updatePayload} parsed={parsed} meName={meName} friendName={friendName} />
            ) : null}
            {tab === 'photos' ? <PhotosTab payload={record.payload} update={updatePayload} repo={repo} /> : null}
            {tab === 'publish' ? (
              <PublishTab
                record={record}
                slugTouched={slugTouched}
                onField={updateRecord}
                onSlugTouched={setSlugTouched}
                passcodePlain={passcodePlain}
                onPasscodePlain={setPasscodePlain}
                onClearProtection={() => {
                  setRecord((rec) => ({ ...rec, hasPasscode: false, passcodeHash: null }))
                  setDirty(true)
                  toast('Protection removed on next save')
                }}
                onSave={save}
                saving={saving}
              />
            ) : null}
          </div>
        </div>

        {/* right: live phone preview */}
        <div className="hidden xl:block">
          <PhonePreview record={previewRecord} />
        </div>
      </div>
    </div>
  )
}
