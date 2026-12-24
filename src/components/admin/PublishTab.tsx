import { useState } from 'react'
import { Copy, ExternalLink, ImagePlus, LinkIcon, LoaderCircle, RefreshCw, Save, Trash2 } from 'lucide-react'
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
  slugTouched,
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
          rows={12}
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
            <img src={payload.photos.friend.url} alt="their card photo" className="aspect-[4/5] w-full rounded-lg border border-neutral-200 object-cover" />
            <button
              onClick={() => onField({ payload: { ...payload, photos: { ...payload.photos, friend: undefined } } })}
              title="Remove photo"
              className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1.5 text-red-600 shadow"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <label className="mt-1 flex h-20 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-300 text-xs text-neutral-400">
            <ImagePlus className="h-4 w-4" /> upload a photo of them — it fills the "you" polaroid on the keepsake
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && uploadFriendPhoto(e.target.files[0])}
            />
          </label>
        )}
        <p className="mt-1.5 text-[9px] font-medium leading-relaxed text-slate-400">
          you pick the picture — your friend just opens the card and saves it
        </p>
      </div>

      {/* song */}
      <div>
        <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">the song of the year (optional)</p>
        <div className="mt-1 grid grid-cols-2 gap-2">
          <input
            value={payload.song?.title ?? ''}
            onChange={(e) => onField({ payload: { ...payload, song: { title: e.target.value, artist: payload.song?.artist ?? '', url: payload.song?.url ?? '' } } })}
            placeholder="Fairytale of New York"
            className="wv-input h-10 px-3 text-sm"
          />
          <input
            value={payload.song?.artist ?? ''}
            onChange={(e) => onField({ payload: { ...payload, song: { title: payload.song?.title ?? '', artist: e.target.value, url: payload.song?.url ?? '' } } })}
            placeholder="The Pogues"
            className="wv-input h-10 px-3 text-sm"
          />
          <input
            value={payload.song?.url ?? ''}
            onChange={(e) => onField({ payload: { ...payload, song: { title: payload.song?.title ?? '', artist: payload.song?.artist ?? '', url: e.target.value } } })}
            placeholder="spotify: or youtube: link"
            className="wv-input col-span-2 h-10 px-3 font-mono text-xs"
          />
        </div>
      </div>

      {/* slug + share link */}
      <div>
        <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">share link</p>
        <div className="mt-1 flex gap-2">
          <div className="wv-input flex h-10 flex-1 items-center px-3">
            <span className="font-mono text-xs text-slate-300">/w/</span>
            <input
              value={record.slug}
              onChange={(e) => {
                onField({ slug: slugifyEditable(e.target.value) })
                onSlugTouched(true)
              }}
              className="w-full bg-transparent font-mono text-xs text-slate-800 outline-none"
            />
          </div>
          <button
            title="Regenerate an unguessable tail"
            onClick={() => {
              onField({ slug: slugifyEditable(record.slug.replace(/-[a-z0-9]{2,8}$/, '')) + '-' + Math.random().toString(36).slice(2, 6) })
              onSlugTouched(true)
            }}
            className="wv-btn-ghost flex h-10 items-center gap-1.5 rounded-xl px-3 text-[11px] font-medium"
          >
            <RefreshCw className="h-3.5 w-3.5" /> reroll
          </button>
        </div>
        <div className="mt-2 flex gap-2">
          <button
            onClick={async () => (await copyText(shareLink(record.slug))) && toast('Share link copied')}
            className="wv-btn-ghost flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full text-xs font-medium"
          >
            <Copy className="h-3.5 w-3.5" /> copy link
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`open your keepsake: ${shareLink(record.slug)}`)}`}
            target="_blank"
            rel="noreferrer"
            className="wv-btn-ghost flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full text-xs font-medium no-underline"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
              <path d="M12.04 2a9.9 9.9 0 0 0-8.57 14.87L2 22l5.27-1.38A9.9 9.9 0 1 0 12.04 2Zm0 1.8a8.1 8.1 0 1 1-4.1 15.09l-.3-.18-3.12.82.83-3.04-.2-.31A8.1 8.1 0 0 1 12.04 3.8Zm-3.1 4.06c-.18 0-.46.07-.7.32-.24.25-.92.9-.92 2.19 0 1.28.94 2.52 1.07 2.7.13.17 1.83 2.93 4.53 3.99 2.24.88 2.7.71 3.19.66.49-.04 1.57-.64 1.8-1.27.22-.62.22-1.16.16-1.27-.07-.11-.25-.18-.52-.31-.27-.14-1.57-.77-1.81-.86-.24-.09-.42-.13-.6.14-.17.24-.68.85-.83 1.03-.16.17-.31.19-.58.06-.27-.14-1.13-.42-2.15-1.32-.8-.71-1.33-1.59-1.49-1.86-.15-.27-.02-.42.12-.55.12-.12.27-.31.4-.47.14-.16.19-.27.28-.45.09-.17.05-.33-.02-.46-.07-.14-.6-1.44-.82-1.97-.22-.53-.44-.46-.6-.47h-.53Z" />
            </svg>
            share on whatsapp
          </a>
          <a
            href={`/w/${record.slug}`}
            target="_blank"
            rel="noreferrer"
            className="wv-btn-ghost flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full text-xs font-medium no-underline"
          >
            <ExternalLink className="h-3.5 w-3.5" /> open preview
          </a>
        </div>
        <p className="mt-1.5 text-[9px] font-medium leading-relaxed text-slate-400">
          opens for you even as a draft (owner preview) · friends can open it only after you publish below
        </p>
        {!slugTouched ? <p className="mt-1 text-[9px] font-medium text-slate-300">the tail re-rolls automatically from the friend&apos;s name until you edit it</p> : null}
      </div>

      {/* passcode */}
      <div>
        <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">passcode (optional)</p>
        {record.hasPasscode && !passcodePlain ? (
          <div className="mt-1 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
            <span className="text-xs font-medium text-emerald-700">protected · a shared secret is required</span>
            <button onClick={onClearProtection} className="flex items-center gap-1 text-[10px] font-medium text-emerald-600 underline">
              <Trash2 className="h-3 w-3" /> remove protection
            </button>
          </div>
        ) : (
          <input
            type="text"
            value={passcodePlain}
            onChange={(e) => onPasscodePlain(e.target.value)}
            placeholder="a word, a date, a PIN — blank for link-only access"
            className="wv-input mt-1 h-10 w-full px-3 font-mono text-sm"
          />
        )}
        <p className="mt-1.5 text-[9px] font-medium leading-relaxed text-slate-400">
          press <span className="font-semibold text-slate-600">Save</span> before testing it — the gate checks the saved passcode, not what&apos;s in the box
        </p>
      </div>

      {/* status */}
      <div className="wv-glass-soft flex items-center justify-between rounded-xl px-4 py-3">
        <div>
          <p className="text-sm font-medium text-slate-800">{record.status === 'published' ? 'Published' : 'Draft'}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">{record.status === 'published' ? 'the link is live for your friend' : 'only you can see it until you publish'}</p>
        </div>
        <button
          onClick={() => onField({ status: record.status === 'published' ? 'draft' : 'published' })}
          className={'relative h-6 w-11 rounded-full transition-colors ' + (record.status === 'published' ? 'bg-emerald-500' : 'bg-slate-300')}
          aria-label="Toggle published"
        >
          <span className={'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ' + (record.status === 'published' ? 'left-[22px]' : 'left-0.5')} />
        </button>
      </div>

      {/* save */}
      <button
        onClick={onSave}
        disabled={saving}
        className="wv-btn-primary flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold disabled:opacity-50"
      >
        {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        {saving ? 'saving…' : 'Save keepsake'}
      </button>

      <p className="flex items-center justify-center gap-1.5 font-mono text-[9px] text-slate-400">
        <LinkIcon className="h-3 w-3" />
        {shareLink(record.slug)}
      </p>
    </div>
  )
}
