import { useState } from 'react'
import { Copy, ExternalLink, ImagePlus, LoaderCircle, Save, Trash2 } from 'lucide-react'
import type { WrappedRecord } from '../../types/wrapped'
import { copyText, shareLink, slugifyEditable } from '../../lib/utils'
import { compressImage } from '../../lib/imageCompress'
import type { Repository } from '../../lib/repository'
import { useToast } from '../shared/Toast'

interface Props {
  record: WrappedRecord
  slugTouched: boolean
  onField: (patch: Partial<WrappedRecord>) => void
  onSlugTouched: (v: boolean) => void
  passcodePlain: string
  onPasscodePlain: (v: string) => void
  onClearProtection: () => void
  onSave: () => void
  saving: boolean
  repo: Repository
}

export default function PublishTab({
  record,
  onField,
  onSlugTouched,
  passcodePlain,
  onPasscodePlain,
  onClearProtection,
  onSave,
  saving,
  repo,
}: Props) {
  const toast = useToast()
  const payload = record.payload
  const [uploading, setUploading] = useState(false)
  const isPublished = record.status === 'published'

  async function uploadFriendPhoto(file: File) {
    setUploading(true)
    try {
      const { blob, type } = await compressImage(file)
      const url = await repo.uploadPhoto(blob, type)
      onField({ payload: { ...payload, photos: { ...payload.photos, friend: { url } } } })
      toast('Photo added — it fills the "you" polaroid on their card')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Upload failed', 'err')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* friend display name */}
      <div>
        <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">friend&apos;s display name</p>
        <input
          value={payload.friendName}
          onChange={(e) => onField({ friendName: e.target.value, payload: { ...payload, friendName: e.target.value } })}
          placeholder="Maya"
          className="wv-input mt-1 h-10 w-full px-3 text-sm"
        />
      </div>

      {/* letter */}
      <div>
        <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">the new year letter</p>
        <textarea
          value={payload.letter}
          onChange={(e) => onField({ payload: { ...payload, letter: e.target.value } })}
          rows={10}
          placeholder={'Write it like you would on paper…\n\nLeave a blank line between paragraphs — they will be typeset separately.'}
          className="wv-input mt-1 w-full resize-y px-4 py-3 text-[15px] leading-[1.7]"
        />
      </div>

      {/* photo for their card — the "you" polaroid on the keepsake */}
      <div>
        <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">photo for their card (optional)</p>
        {uploading ? (
          <div className="mt-1 flex h-20 items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 text-[11px] font-medium text-blue-700">
            <LoaderCircle className="h-4 w-4 animate-spin" /> uploading photo…
          </div>
        ) : payload.photos.friend ? (
          <div className="relative mt-1 w-32">
            <img src={payload.photos.friend.url} alt="their card photo" className="aspect-[4/5] w-full rounded-lg border border-slate-200 object-cover" />
            <button
              type="button"
              onClick={() => onField({ payload: { ...payload, photos: { ...payload.photos, friend: undefined } } })}
              title="Remove photo"
              className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1.5 text-red-600 shadow"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <label className="mt-1 flex h-20 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white/60 px-4 text-center text-xs text-slate-400 hover:border-blue-300 hover:text-blue-600">
            <ImagePlus className="h-4 w-4 flex-none" /> Upload a photo of them
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && uploadFriendPhoto(e.target.files[0])}
            />
          </label>
        )}
      </div>

      {/* song of the year */}
      <div>
        <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">song of the year (optional)</p>
        <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            value={payload.song?.title ?? ''}
            onChange={(e) => onField({ payload: { ...payload, song: { title: e.target.value, artist: payload.song?.artist ?? '', url: payload.song?.url ?? '' } } })}
            placeholder="Song title"
            className="wv-input h-10 px-3 text-sm"
          />
          <input
            value={payload.song?.artist ?? ''}
            onChange={(e) => onField({ payload: { ...payload, song: { title: payload.song?.title ?? '', artist: e.target.value, url: payload.song?.url ?? '' } } })}
            placeholder="Artist"
            className="wv-input h-10 px-3 text-sm"
          />
          <input
            value={payload.song?.url ?? ''}
            onChange={(e) => onField({ payload: { ...payload, song: { title: payload.song?.title ?? '', artist: payload.song?.artist ?? '', url: e.target.value } } })}
            placeholder="Spotify or YouTube link"
            className="wv-input h-10 px-3 text-sm sm:col-span-2"
          />
        </div>
        <p className="mt-1.5 text-[11px] text-slate-400">
          Add a Spotify or YouTube link so your friend can play it.
        </p>
      </div>

      {/* passcode */}
      <div>
        <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">passcode (optional)</p>
        {record.hasPasscode && !passcodePlain ? (
          <div className="mt-1 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
            <span className="text-xs font-medium text-emerald-700">Protected with a passcode</span>
            <button
              type="button"
              onClick={onClearProtection}
              className="flex items-center gap-1 text-xs font-medium text-emerald-700 underline"
            >
              <Trash2 className="h-3 w-3" /> Remove
            </button>
          </div>
        ) : (
          <input
            type="text"
            value={passcodePlain}
            onChange={(e) => onPasscodePlain(e.target.value)}
            placeholder="Leave blank for link-only access"
            className="wv-input mt-1 h-10 w-full px-3 text-sm"
          />
        )}
      </div>

      {/* publish toggle */}
      <div className="wv-glass-soft flex items-center justify-between rounded-2xl px-4 py-3.5">
        <div>
          <p className="text-sm font-semibold text-slate-800">{isPublished ? 'Published' : 'Draft'}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {isPublished ? 'Your friend can open this link.' : 'Only you can see this until you publish.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onField({ status: isPublished ? 'draft' : 'published' })}
          className={'relative h-6 w-11 flex-none rounded-full transition-colors ' + (isPublished ? 'bg-emerald-500' : 'bg-slate-300')}
          aria-label="Toggle published"
        >
          <span className={'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ' + (isPublished ? 'left-[22px]' : 'left-0.5')} />
        </button>
      </div>

      {/* save */}
      <button
        type="button"
        onClick={onSave}
        disabled={saving}
        className="wv-btn-primary flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold disabled:opacity-50"
      >
        {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        {saving ? 'Saving…' : 'Save wrapped'}
      </button>

      {/* share link — shown ONLY after publishing (no reroll button) */}
      {isPublished ? (
        <div className="wv-fade-up space-y-3 rounded-2xl border border-emerald-200/80 bg-black-50/60 p-4">
          <p className="text-xs font-semibold text-black-800">Ready to share</p>
          <div className="wv-input flex h-10 items-center bg-white px-3">
            <span className="font-mono text-xs text-slate-400">/w/</span>
            <input
              value={record.slug}
              onChange={(e) => {
                onField({ slug: slugifyEditable(e.target.value) })
                onSlugTouched(true)
              }}
              className="w-full bg-transparent font-mono text-xs text-slate-800 outline-none"
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={async () => (await copyText(shareLink(record.slug))) && toast('Share link copied')}
              className="wv-btn-ghost flex h-9 items-center justify-center gap-1.5 rounded-full bg-white text-xs font-medium"
            >
              <Copy className="h-3.5 w-3.5" /> Copy link
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`open your wrapped: ${shareLink(record.slug)}`)}`}
              target="_blank"
              rel="noreferrer"
              className="wv-btn-ghost flex h-9 items-center justify-center gap-1.5 rounded-full bg-white text-xs font-medium no-underline"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
                <path d="M12.04 2a9.9 9.9 0 0 0-8.57 14.87L2 22l5.27-1.38A9.9 9.9 0 1 0 12.04 2Zm0 1.8a8.1 8.1 0 1 1-4.1 15.09l-.3-.18-3.12.82.83-3.04-.2-.31A8.1 8.1 0 0 1 12.04 3.8Zm-3.1 4.06c-.18 0-.46.07-.7.32-.24.25-.92.9-.92 2.19 0 1.28.94 2.52 1.07 2.7.13.17 1.83 2.93 4.53 3.99 2.24.88 2.7.71 3.19.66.49-.04 1.57-.64 1.8-1.27.22-.62.22-1.16.16-1.27-.07-.11-.25-.18-.52-.31-.27-.14-1.57-.77-1.81-.86-.24-.09-.42-.13-.6.14-.17.24-.68.85-.83 1.03-.16.17-.31.19-.58.06-.27-.14-1.13-.42-2.15-1.32-.8-.71-1.33-1.59-1.49-1.86-.15-.27-.02-.42.12-.55.12-.12.27-.31.4-.47.14-.16.19-.27.28-.45.09-.17.05-.33-.02-.46-.07-.14-.6-1.44-.82-1.97-.22-.53-.44-.46-.6-.47h-.53Z" />
              </svg>
              WhatsApp
            </a>
            <a
              href={`/w/${record.slug}`}
              target="_blank"
              rel="noreferrer"
              className="wv-btn-ghost flex h-9 items-center justify-center gap-1.5 rounded-full bg-white text-xs font-medium no-underline"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Open gift
            </a>
          </div>
          <p className="text-[11px] text-emerald-700/80">
            Remember to press <strong>Save wrapped</strong> after publishing or changing the passcode.
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-200 bg-white/60 px-4 py-3">
          <p className="text-xs text-slate-500">Publish and save to get a shareable link for your friend.</p>
          <a
            href={`/w/${record.slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 no-underline hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Preview draft
          </a>
        </div>
      )}
    </div>
  )
}
