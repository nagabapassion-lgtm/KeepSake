import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Download, Eye, Inbox, Link2, LoaderCircle, Pencil, Plus, Power, Trash2, Upload, X,
} from 'lucide-react'
import { useRepo } from '../../lib/repository'
import { useToast } from '../shared/Toast'
import type { FriendReply, WrappedRecord } from '../../types/wrapped'
import { THEMES } from '../../lib/themes'
import { copyText, downloadJson, fmtDate, shareLink } from '../../lib/utils'

export default function DashboardList() {
  const { repo, userId } = useRepo()
  const toast = useToast()
  const navigate = useNavigate()
  const [records, setRecords] = useState<WrappedRecord[] | null>(null)
  const [replies, setReplies] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [replyLoadError, setReplyLoadError] = useState('')
  const [deleting, setDeleting] = useState<WrappedRecord | null>(null)
  const [repliesOf, setRepliesOf] = useState<WrappedRecord | null>(null)
  const [replyList, setReplyList] = useState<FriendReply[] | null>(null)
  const [replyError, setReplyError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const list = await repo.list()
      setRecords(list)
      const counts: Record<string, number> = {}
      const replyErrors: string[] = []
      await Promise.all(
        list.map(async (r) => {
          try {
            counts[r.id] = (await repo.listReplies(r.id)).length
          } catch (e) {
            counts[r.id] = 0
            replyErrors.push(e instanceof Error ? e.message : 'Could not load replies')
          }
        }),
      )
      setReplies(counts)
      setReplyLoadError(replyErrors.length ? `Could not load reply counts: ${replyErrors[0]}` : '')
    } catch (e) {
      setRecords(null)
      setLoadError(e instanceof Error ? e.message : 'Could not load keepsakes')
    } finally {
      setLoading(false)
    }
  }, [repo])

  useEffect(() => {
    if (userId) void reload()
  }, [reload, userId])

  async function togglePublish(rec: WrappedRecord) {
    try {
      await repo.save({ ...rec, status: rec.status === 'published' ? 'draft' : 'published' })
      await reload()
      toast(rec.status === 'published' ? 'Moved to drafts' : 'Published')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Save failed', 'err')
    }
  }

  async function remove(rec: WrappedRecord) {
    try {
      await repo.remove(rec.id)
      setDeleting(null)
      await reload()
      toast('Deleted')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Delete failed', 'err')
    }
  }

  async function importBackup(file: File) {
    try {
      const data = JSON.parse(await file.text()) as Partial<WrappedRecord>
      if (!data.payload || !data.slug) throw new Error('Not a keepsake backup')
      const rec: WrappedRecord = {
        id: crypto.randomUUID(),
        slug: data.slug,
        friendName: data.friendName ?? data.payload.friendName ?? 'friend',
        status: 'draft',
        hasPasscode: false,
        passcodeHash: null,
        payload: data.payload,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      await repo.save(rec)
      await reload()
      toast('Backup imported — it is a draft now')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Import failed', 'err')
    }
  }

  async function openReplies(rec: WrappedRecord) {
    setRepliesOf(rec)
    setReplyList(null)
    setReplyError('')
    try {
      setReplyList(await repo.listReplies(rec.id))
    } catch (e) {
      setReplyError(e instanceof Error ? e.message : 'Could not load replies')
    }
  }

  function ActionRow({ rec }: { rec: WrappedRecord }) {
    const stop = (e: React.MouseEvent) => e.stopPropagation()
    return (
      <>
        <Link
          to={`/admin/edit/${rec.id}`}
          title="Edit"
          onClick={stop}
          className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-700"
        >
          <Pencil className="h-4 w-4" />
        </Link>
        <a
          href={`/w/${rec.slug}`}
          target="_blank"
          rel="noreferrer"
          title="Preview"
          onClick={stop}
          className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-700"
        >
          <Eye className="h-4 w-4" />
        </a>
        <button
          title="Copy share link"
          onClick={async (e) => {
            e.stopPropagation()
            if (await copyText(shareLink(rec.slug))) toast('Share link copied')
          }}
          className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-700"
        >
          <Link2 className="h-4 w-4" />
        </button>
        <button
          title={rec.status === 'published' ? 'Move to draft' : 'Publish'}
          onClick={(e) => {
            e.stopPropagation()
            togglePublish(rec)
          }}
          className={'rounded-lg p-2 hover:bg-blue-50 ' + (rec.status === 'published' ? 'text-emerald-500 hover:text-emerald-700' : 'text-slate-400 hover:text-blue-700')}
        >
          <Power className="h-4 w-4" />
        </button>
        <button
          title="Export JSON backup"
          onClick={(e) => {
            e.stopPropagation()
            downloadJson(`${rec.slug}-backup.json`, rec)
          }}
          className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-700"
        >
          <Download className="h-4 w-4" />
        </button>
        <button
          title="Delete"
          onClick={(e) => {
            e.stopPropagation()
            setDeleting(rec)
          }}
          className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </>
    )
  }

  if (records === null && loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-400">
        <LoaderCircle className="h-5 w-5 animate-spin" />
      </div>
    )
  }

  if (records === null && loadError) {
    return (
      <div className="mx-auto mt-12 max-w-lg rounded-2xl border border-red-200 bg-white p-8 text-center">
        <p className="text-sm font-medium text-red-700">Could not load your keepsakes</p>
        <p className="mt-2 break-words text-xs text-red-600">{loadError}</p>
        <button
          type="button"
          onClick={() => void reload()}
          className="wv-btn-primary mt-5 h-9 rounded-full px-5 text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    )
  }

  if (records === null) return null

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Your keepsakes</h1>
          <p className="font-mono text-[11px] text-slate-400">
            {records.length} total · {records.filter((r) => r.status === 'published').length} published
          </p>
        </div>

        {replyLoadError ? (
          <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">{replyLoadError}</p>
        ) : null}
        <div className="flex items-center gap-2">
          <button
            onClick={() => fileRef.current?.click()}
            className="wv-btn-ghost flex h-9 items-center gap-2 rounded-full px-4 text-xs font-medium"
          >
            <Upload className="h-3.5 w-3.5" /> Import JSON backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && importBackup(e.target.files[0])}
          />
          <Link
            to="/admin/new"
            className="wv-btn-primary flex h-9 items-center gap-2 rounded-full px-4 text-xs font-semibold no-underline"
          >
            <Plus className="h-4 w-4" /> New keepsake
          </Link>
        </div>
      </div>

      {records.length === 0 ? (
        <div className="wv-glass mt-8 rounded-3xl border-dashed p-12 text-center">
          <p className="text-sm font-medium text-slate-700">No keepsakes yet.</p>
          <p className="mt-1 text-xs text-slate-400">Create one from a WhatsApp chat export.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link to="/admin/new" className="wv-btn-primary flex h-9 items-center gap-2 rounded-full px-5 text-xs font-semibold no-underline">
              <Plus className="h-4 w-4" /> New keepsake
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* mobile: stacked glass cards — tapping anywhere opens the editor */}
          <div className="mt-6 space-y-3 md:hidden">
            {records.map((rec) => (
              <div key={rec.id} className="wv-glass rounded-2xl p-4">
                <Link to={`/admin/edit/${rec.id}`} className="block no-underline">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-semibold text-slate-900">{rec.friendName || '—'}</p>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400">/w/{rec.slug}</p>
                    </div>
                    <span
                      title={THEMES[rec.payload.theme].label}
                      className="mt-1 h-4 w-4 flex-none rounded-full border border-slate-200"
                      style={{ background: `linear-gradient(135deg, ${THEMES[rec.payload.theme].bg} 55%, ${THEMES[rec.payload.theme].accent} 55%)` }}
                    />
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <span
                      className={
                        'inline-flex items-center rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider ' +
                        (rec.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500')
                      }
                    >
                      {rec.status}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">{fmtDate(rec.updatedAt.slice(0, 10), 'short')}</span>
                  </div>
                </Link>
                <div className="mt-3 flex items-center justify-between gap-1 border-t border-slate-100 pt-3">
                  {replies[rec.id] ? (
                    <button onClick={() => openReplies(rec)} className="flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 font-mono text-[10px] text-rose-600">
                      <Inbox className="h-3 w-3" /> {replies[rec.id]}
                    </button>
                  ) : (
                    <span className="font-mono text-[10px] text-slate-300">tap to edit</span>
                  )}
                  <ActionRow rec={rec} />
                </div>
              </div>
            ))}
          </div>

          {/* md+: table */}
          <div className="wv-glass mt-6 hidden overflow-hidden rounded-2xl md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] uppercase tracking-[0.15em] text-slate-400">
                  <th className="px-5 py-3 font-medium">Friend</th>
                  <th className="px-3 py-3 font-medium">Link</th>
                  <th className="px-3 py-3 font-medium">Theme</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium">Replies</th>
                  <th className="px-3 py-3 font-medium">Updated</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.map((rec) => (
                  <tr
                    key={rec.id}
                    onClick={() => navigate(`/admin/edit/${rec.id}`)}
                    className="group cursor-pointer border-b border-slate-50 last:border-b-0 hover:bg-blue-50/40"
                  >
                    <td className="px-5 py-3.5">
                      <span className="font-medium text-slate-900">{rec.friendName || '—'}</span>
                    </td>
                    <td className="px-3 py-3.5">
                      <span className="font-mono text-[11px] text-slate-400">/w/{rec.slug}</span>
                    </td>
                    <td className="px-3 py-3.5">
                      <span
                        title={THEMES[rec.payload.theme].label}
                        className="inline-block h-4 w-4 rounded-full border border-slate-200"
                        style={{ background: `linear-gradient(135deg, ${THEMES[rec.payload.theme].bg} 55%, ${THEMES[rec.payload.theme].accent} 55%)` }}
                      />
                    </td>
                    <td className="px-3 py-3.5">
                      <span
                        className={
                          'inline-flex items-center rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider ' +
                          (rec.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500')
                        }
                      >
                        {rec.status}
                      </span>
                    </td>
                    <td className="px-3 py-3.5">
                      {replies[rec.id] ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            openReplies(rec)
                          }}
                          className="flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 font-mono text-[10px] text-rose-600"
                        >
                          <Inbox className="h-3 w-3" /> {replies[rec.id]}
                        </button>
                      ) : (
                        <span className="font-mono text-[11px] text-slate-300">0</span>
                      )}
                    </td>
                    <td className="px-3 py-3.5 font-mono text-[11px] text-slate-400">{fmtDate(rec.updatedAt.slice(0, 10), 'short')}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <ActionRow rec={rec} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* delete confirmation */}
      {deleting ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="wv-pop w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900">Delete this keepsake?</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              &ldquo;{deleting.friendName}&rdquo; and its link <span className="font-mono text-xs">/w/{deleting.slug}</span> will be removed permanently, along with any replies.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setDeleting(null)} className="wv-btn-ghost h-9 rounded-full px-4 text-xs font-medium">
                Cancel
              </button>
              <button onClick={() => remove(deleting)} className="h-9 rounded-full bg-red-600 px-4 text-xs font-semibold text-white">
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* replies inbox */}
      {repliesOf ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="wv-pop flex max-h-[80vh] w-full max-w-md flex-col rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Replies · {repliesOf.friendName}
              </h2>
              <button onClick={() => setRepliesOf(null)} className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="wv-scroll overflow-y-auto px-6 py-4">
              {replyList === null ? (
                replyError ? (
                  <p className="py-6 text-center text-xs text-red-600">{replyError}</p>
                ) : (
                  <div className="flex justify-center py-6 text-slate-400">
                  <LoaderCircle className="h-5 w-5 animate-spin" />
                  </div>
                )
              ) : replyList.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-400">No replies yet.</p>
              ) : (
                <ul className="space-y-3">
                  {replyList.map((r) => (
                    <li key={r.id} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                      <p className="text-sm leading-relaxed text-slate-800">{r.message}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="font-mono text-[10px] text-slate-400">
                          {new Date(r.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <button
                          onClick={async () => {
                            try {
                              await repo.removeReply(r)
                              setReplyList(await repo.listReplies(repliesOf.id))
                              setReplyError('')
                              void reload()
                            } catch (e) {
                              toast(e instanceof Error ? e.message : 'Could not delete reply', 'err')
                            }
                          }}
                          className="text-[10px] font-medium text-slate-400 hover:text-red-600"
                        >
                          delete
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
