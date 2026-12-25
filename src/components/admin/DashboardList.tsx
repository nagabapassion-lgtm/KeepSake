import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Download,
  Eye,
  EyeOff,
  Globe,
  Link2,
  LoaderCircle,
  MessageSquareHeart,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  X,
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
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)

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
      setLoadError(e instanceof Error ? e.message : 'Could not load the wrapped list')
    } finally {
      setLoading(false)
    }
  }, [repo])

  useEffect(() => {
    if (userId) void reload()
  }, [reload, userId])

  // Close the card overflow menu on outside click or Escape
  useEffect(() => {
    if (!openMenuId) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null)
    }
    const onClick = () => setOpenMenuId(null)
    window.addEventListener('keydown', onKey)
    window.addEventListener('click', onClick)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('click', onClick)
    }
  }, [openMenuId])

  async function togglePublish(rec: WrappedRecord) {
    setOpenMenuId(null)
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
        <p className="text-sm font-medium text-red-700">Could not load the wrapped list</p>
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

  const publishedCount = records.filter((r) => r.status === 'published').length

  return (
    <div>
      {/* Page heading */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Your wrappeds</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {records.length === 0
              ? 'Create a private gift from a chat export.'
              : `${records.length} ${records.length === 1 ? 'gift' : 'gifts'} · ${publishedCount} published`}
          </p>
        </div>
        <Link
          to="/admin/new"
          className="wv-btn-primary inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold no-underline"
        >
          <Plus className="h-4 w-4" />
          New wrapped
        </Link>
      </div>

      {replyLoadError ? (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          {replyLoadError}
        </p>
      ) : null}

      {records.length === 0 ? (
        <div className="wv-glass mt-8 rounded-3xl border-dashed p-12 text-center">
          <p className="text-base font-medium text-slate-800">Nothing wrapped yet.</p>
          <p className="mt-1.5 text-sm text-slate-500">Start by uploading a WhatsApp chat export.</p>
          <div className="mt-6 flex justify-center">
            <Link
              to="/admin/new"
              className="wv-btn-primary inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold no-underline"
            >
              <Plus className="h-4 w-4" />
              New wrapped
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {records.map((rec) => {
            const theme = THEMES[rec.payload.theme] ?? THEMES.aurora
            const isPublished = rec.status === 'published'
            const replyCount = replies[rec.id] ?? 0
            const menuOpen = openMenuId === rec.id
            const updatedLabel = fmtDate(rec.updatedAt.slice(0, 10), 'short')

            return (
              <article
                key={rec.id}
                onClick={() => navigate(`/admin/edit/${rec.id}`)}
                className={
                  'group relative flex cursor-pointer flex-col rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_28px_-18px_rgba(15,23,42,0.18)] transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_16px_38px_-18px_rgba(30,64,175,0.22)]' +
                  (menuOpen ? ' z-20' : '')
                }
              >
                {/* Uniform solid top bar using the gift theme's major color */}
                <div
                  className="h-1.5 w-full rounded-t-2xl"
                  style={{ backgroundColor: theme.bgTop }}
                />

                {/* Card body */}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-semibold tracking-tight text-slate-900">
                        {rec.friendName || 'Untitled'}
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">Updated {updatedLabel}</p>
                    </div>

                    <span
                      className={
                        'flex-none pt-1 text-xs font-medium ' +
                        (isPublished ? 'text-emerald-600' : 'text-slate-400')
                      }
                    >
                      {isPublished ? 'Published' : 'Draft'}
                    </span>
                  </div>

                  {/* Replies pill only when there is at least one reply */}
                  {replyCount > 0 ? (
                    <div className="mt-4">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          void openReplies(rec)
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-100"
                      >
                        <MessageSquareHeart className="h-3.5 w-3.5" />
                        {replyCount} {replyCount === 1 ? 'reply' : 'replies'}
                      </button>
                    </div>
                  ) : null}

                  {/* Primary actions bar */}
                  <div className="mt-auto flex items-center justify-between gap-2 pt-5">
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/admin/edit/${rec.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-slate-900 px-4 text-xs font-semibold text-white no-underline transition-colors hover:bg-[#1E40AF]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Link>
                      <button
                        type="button"
                        onClick={async (e) => {
                          e.stopPropagation()
                          if (await copyText(shareLink(rec.slug))) {
                            toast('Share link copied')
                          }
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        Copy link
                      </button>
                    </div>

                    {/* Overflow menu for secondary actions */}
                    <div className="relative">
                      <button
                        type="button"
                        aria-label={`More actions for ${rec.friendName || 'wrapped'}`}
                        aria-expanded={menuOpen}
                        onClick={(e) => {
                          e.stopPropagation()
                          setOpenMenuId(menuOpen ? null : rec.id)
                        }}
                        className={
                          'inline-flex h-9 w-9 items-center justify-center rounded-full border text-slate-500 transition-colors ' +
                          (menuOpen
                            ? 'border-slate-300 bg-slate-100 text-slate-900'
                            : 'border-transparent hover:border-slate-200 hover:bg-slate-50 hover:text-slate-900')
                        }
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>

                      {menuOpen ? (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-0 top-11 z-30 w-56 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.22)]"
                        >
                          <a
                            href={`/w/${rec.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => setOpenMenuId(null)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 no-underline transition-colors hover:bg-slate-50"
                          >
                            <Eye className="h-4 w-4 text-slate-400" />
                            Preview gift
                          </a>

                          <button
                            type="button"
                            onClick={() => void togglePublish(rec)}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                          >
                            {isPublished ? (
                              <>
                                <EyeOff className="h-4 w-4 text-slate-400" />
                                Move to drafts
                              </>
                            ) : (
                              <>
                                <Globe className="h-4 w-4 text-emerald-600" />
                                Publish link
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null)
                              downloadJson(`${rec.slug}-backup.json`, rec)
                            }}
                            className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-slate-50"
                          >
                            <Download className="mt-0.5 h-4 w-4 flex-none text-slate-400" />
                            <span>
                              <span className="block text-xs font-medium text-slate-700">
                                Download backup
                              </span>
                              <span className="block text-[11px] text-slate-400">
                                Save a personal copy (.json)
                              </span>
                            </span>
                          </button>

                          <div className="my-1 border-t border-slate-100" />

                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null)
                              setDeleting(rec)
                            }}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-red-600 transition-colors hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                            Delete
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* delete confirmation */}
      {deleting ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="wv-pop w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900">Delete this wrapped?</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              &ldquo;{deleting.friendName || 'Untitled'}&rdquo; and its private link will be removed
              permanently, along with any replies.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setDeleting(null)}
                className="wv-btn-ghost h-9 rounded-full px-4 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                onClick={() => void remove(deleting)}
                className="h-9 rounded-full bg-red-600 px-4 text-xs font-semibold text-white"
              >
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
              <button
                onClick={() => setRepliesOf(null)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
              >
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
                          {new Date(r.createdAt).toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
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
