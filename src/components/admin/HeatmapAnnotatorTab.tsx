import { useState } from 'react'
import { ImagePlus, Trash2, X } from 'lucide-react'
import type { SpikeAnnotation, WrappedPayload } from '../../types/wrapped'
import { HeatGrid } from '../viewer/CommitHeatmap'
import ThemeScope from '../shared/ThemeScope'
import { compressImage } from '../../lib/imageCompress'
import { restoreAutoHighlights } from '../../lib/autoSeed'
import { getChatSource } from '../../lib/chatSession'
import { useToast } from '../shared/Toast'
import { fmtDate, fmtNumber } from '../../lib/utils'
import type { Repository } from '../../lib/repository'

interface Props {
  recordId: string
  payload: WrappedPayload
  update: (patch: Partial<WrappedPayload>) => void
  repo: Repository
}

export default function HeatmapAnnotatorTab({ recordId, payload, update, repo }: Props) {
  const stats = payload.stats
  const toast = useToast()
  const [selected, setSelected] = useState<string | null>(null)

  if (!stats) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-white/60 p-8 text-center">
        <p className="text-sm font-medium text-slate-600">No calendar yet</p>
        <p className="mt-1 text-xs text-slate-400">Import a chat in step 1 to fill your memory calendar.</p>
      </div>
    )
  }

  const annotationMap: Record<string, SpikeAnnotation> = {}
  for (const a of payload.annotations) annotationMap[a.date] = a

  const autoPicks = payload.annotations.filter((a) => a.auto)
  const manualAnnotations = payload.annotations.filter((a) => !a.auto)
  const selectedAnnotation = selected ? annotationMap[selected] : undefined
  const selectedCount = selected ? stats.dailyCounts[selected] ?? 0 : 0

  function restoreAuto() {
    const source = getChatSource(recordId)
    if (!source) {
      toast('No chat source in this browser tab — re-import the chat first', 'err')
      return
    }
    const merged = restoreAutoHighlights(source, payload)
    if (!merged) {
      toast('Could not restore auto-picked messages from this chat', 'err')
      return
    }
    const added = merged.length - payload.annotations.length
    if (added <= 0) {
      toast('Every active day already has a message')
      return
    }
    update({ annotations: merged })
    toast(`${added} auto-picked day messages restored`)
  }

  function clearAutoPicks() {
    update({ annotations: payload.annotations.filter((a) => !a.auto) })
  }

  function saveAnnotation(patch: Partial<SpikeAnnotation> & { date: string }) {
    const existing = annotationMap[patch.date]
    const next: SpikeAnnotation = {
      date: patch.date,
      title: patch.title ?? existing?.title ?? '',
      caption: patch.caption ?? existing?.caption,
      photoUrl: 'photoUrl' in patch ? patch.photoUrl : existing?.photoUrl,
    }
    const others = payload.annotations.filter((a) => a.date !== patch.date)
    update({ annotations: [...others, next].sort((a, b) => (a.date < b.date ? -1 : 1)) })
  }

  async function uploadPhoto(file: File, date: string) {
    try {
      const { blob, type } = await compressImage(file)
      const url = await repo.uploadPhoto(blob, type)
      saveAnnotation({ date, photoUrl: url })
      toast('Photo added to ' + fmtDate(date, 'short'))
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Upload failed', 'err')
    }
  }

  return (
    <div className="space-y-4">
      {/* calendar grid */}
      <ThemeScope theme={payload.theme} className="rounded-2xl border border-slate-200 p-4">
        <HeatGrid dailyCounts={stats.dailyCounts} annotations={annotationMap} onDayClick={(d) => setSelected(d)} compact />
        <p className="mt-2 text-[11px] text-[var(--wv-muted)]">Tap any day to add a memory. Dec 31 unlocks the finale.</p>
      </ThemeScope>

      {/* compact one-line auto-highlights status */}
      <div className="flex items-center justify-between gap-3 px-1 text-xs text-slate-500">
        <span>
          {autoPicks.length > 0
            ? `${autoPicks.length} auto-picked day messages`
            : 'Auto-picked day messages are off'}
        </span>
        {autoPicks.length > 0 ? (
          <button
            type="button"
            onClick={clearAutoPicks}
            className="font-medium text-slate-500 underline hover:text-red-600"
          >
            Clear
          </button>
        ) : (
          <button
            type="button"
            onClick={restoreAuto}
            className="font-medium text-blue-600 underline hover:text-blue-800"
          >
            Restore
          </button>
        )}
      </div>

      {/* quick jump: busiest days (helpful on mobile) */}
      {stats.topSpikeDays.length > 0 ? (
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">Busiest days</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {stats.topSpikeDays.map((d) => (
              <button
                key={d.date}
                type="button"
                onClick={() => setSelected(d.date)}
                className={
                  'rounded-full border px-3 py-1 font-mono text-[11px] transition-colors ' +
                  (selected === d.date
                    ? 'border-blue-600 bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300')
                }
              >
                {fmtDate(d.date, 'short')} · {d.count}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* selected day editor */}
      {selected ? (
        <div className="wv-fade-up space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-slate-900">{fmtDate(selected)}</p>
              <p className="text-[11px] text-slate-400">{fmtNumber(selectedCount)} messages</p>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-label="Close day editor"
              className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {selectedAnnotation?.auto ? (
            <p className="text-[11px] italic text-slate-400">Auto-picked from chat — edit or remove below.</p>
          ) : null}

          <label className="block">
            <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-slate-400">Title</span>
            <input
              defaultValue={selectedAnnotation?.title ?? ''}
              key={'title-' + selected + (selectedAnnotation?.title ?? '')}
              placeholder="A birthday, trip, or funny moment"
              onChange={(e) => saveAnnotation({ date: selected, title: e.target.value })}
              className="wv-input mt-1 h-10 w-full px-3 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-slate-400">Note</span>
            <input
              defaultValue={selectedAnnotation?.caption ?? ''}
              key={'caption-' + selected + (selectedAnnotation?.caption ?? '')}
              placeholder="Write a short memory or quote"
              onChange={(e) => saveAnnotation({ date: selected, caption: e.target.value })}
              className="wv-input mt-1 h-10 w-full px-3 text-sm"
            />
          </label>

          {selectedAnnotation?.photoUrl ? (
            <div className="relative">
              <img src={selectedAnnotation.photoUrl} alt="" className="aspect-[4/3] w-full rounded-xl border border-slate-200 object-cover" />
              <button
                type="button"
                onClick={() => saveAnnotation({ date: selected, photoUrl: undefined })}
                aria-label="Remove photo"
                className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 text-red-600 shadow"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <label className="flex h-20 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 text-xs text-slate-400 hover:border-blue-300 hover:text-blue-600">
              <ImagePlus className="h-4 w-4" /> Add photo
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && uploadPhoto(e.target.files[0], selected)}
              />
            </label>
          )}

          {selectedAnnotation ? (
            <button
              type="button"
              onClick={() => update({ annotations: payload.annotations.filter((a) => a.date !== selected) })}
              className="text-xs font-medium text-red-600 hover:underline"
            >
              Remove memory
            </button>
          ) : null}
        </div>
      ) : null}

      {/* only show owner-written memories here (no 180-item auto wall) */}
      {manualAnnotations.length > 0 ? (
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">
            Your memories ({manualAnnotations.length})
          </p>
          <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {manualAnnotations.map((a) => (
              <li key={a.date} className="flex items-center justify-between gap-2 px-4 py-2.5">
                <button type="button" onClick={() => setSelected(a.date)} className="min-w-0 flex-1 text-left">
                  <span className="font-mono text-[11px] text-slate-400">{fmtDate(a.date, 'short')}</span>
                  <span className="ml-2 truncate text-sm font-medium text-slate-700">
                    {a.title || a.caption || 'Memory'}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label="Delete memory"
                  onClick={() => update({ annotations: payload.annotations.filter((x) => x.date !== a.date) })}
                  className="rounded-lg p-1.5 text-slate-300 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
