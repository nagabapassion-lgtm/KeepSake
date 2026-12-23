import { Copy, ExternalLink, LinkIcon, LoaderCircle, RefreshCw, Save, Trash2 } from 'lucide-react'
import type { WrappedRecord } from '../../types/wrapped'
import { copyText, shareLink, slugifyEditable } from '../../lib/utils'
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
}: Props) {
  const toast = useToast()
  const payload = record.payload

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
            <Copy className="h-3.5 w-3.5" /> copy share link
          </button>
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
        {saving ? 'saving…' : 'Save wrapped'}
      </button>

      <p className="flex items-center justify-center gap-1.5 font-mono text-[9px] text-slate-400">
        <LinkIcon className="h-3 w-3" />
        {shareLink(record.slug)}
      </p>
    </div>
  )
}
