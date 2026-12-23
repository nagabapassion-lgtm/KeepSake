import { useState } from 'react'
import { ImagePlus, Lock, Quote, RotateCcw, Trash2 } from 'lucide-react'
import type { SpikeAnnotation, WrappedPayload } from '../../types/wrapped'
import { HeatGrid } from '../viewer/CommitHeatmap'
import ThemeScope from '../shared/ThemeScope'
import { compressImage } from '../../lib/imageCompress'
import { restoreAutoHighlights } from '../../lib/autoSeed'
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
      <div className="rounded-xl border border-dashed border-neutral-200 p-8 text-center">
        <p className="text-sm font-medium text-neutral-600">No grid yet</p>
        <p className="mt-1 text-xs text-neutral-400">Import a chat in step 1 — the 2026 grid and top spike days appear here.</p>
      </div>
    )
  }

  const annotationMap: Record<string, SpikeAnnotation> = {}
  for (const a of payload.annotations) annotationMap[a.date] = a

  const autoPicks = payload.annotations.filter((a) => a.auto)
  const selectedAnnotation = selected ? annotationMap[selected] : undefined
  const selectedCount = selected ? stats.dailyCounts[selected] ?? 0 : 0
  const [restoring, setRestoring] = useState(false)

  async function restoreAuto() {
    setRestoring(true)
    try {
      const merged = await restoreAutoHighlights(repo, recordId, payload)
      if (!merged) {
        toast('No stored chat source to re-seed from — re-import the chat first', 'err')
        return
      }
      const added = merged.length - payload.annotations.length
      if (added <= 0) {
        toast('Every active day already has a message')
        return
      }
      update({ annotations: merged })
      toast(`${added} auto-picked day messages restored`)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Restore failed', 'err')
    } finally {
      setRestoring(false)
    }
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
    <div className="space-y-5">
      <ThemeScope theme={payload.theme} className="rounded-2xl border border-neutral-200 p-4">
        <HeatGrid dailyCounts={stats.dailyCounts} annotations={annotationMap} onDayClick={(d) => setSelected(d)} compact />
        <p className="mt-2 text-[10px] text-[var(--wv-muted)]">click any day to attach a memory</p>
      </ThemeScope>

      {/* auto-picked day highlights */}
      {autoPicks.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
          <p className="min-w-0 flex-1 text-[12px] leading-snug text-black-800">
            <Quote className="-mt-0.5 mr-1 inline h-3.5 w-3.5" />
            Every day ships with an auto-picked highlight message — {autoPicks.length} so far. Tap a day to rewrite or remove it.
          </p>
          <button
            onClick={clearAutoPicks}
            className="flex h-8 flex-none items-center gap-1.5 rounded-full border border-blue-300 bg-white px-3 text-[11px] font-medium text-blue-700"
          >
            <Trash2 className="h-3 w-3" /> clear auto picks
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="min-w-0 flex-1 text-[12px] leading-snug text-slate-600">
            <Quote className="-mt-0.5 mr-1 inline h-3.5 w-3.5" />
            No automatic day messages right now — the parser can re-pick one nice message per active day from your vaulted chat.
          </p>
          <button
            onClick={restoreAuto}
            disabled={restoring}
            className="flex h-8 flex-none items-center gap-1.5 rounded-full border border-blue-300 bg-white px-3 text-[11px] font-medium text-blue-700 disabled:opacity-50"
          >
            <RotateCcw className="h-3 w-3" /> restore auto messages
          </button>
        </div>
      )}

      {/* quick pick: top spike days */}
      <div>
        <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-neutral-400">top spike days</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {stats.topSpikeDays.map((d) => (
            <button
              key={d.date}
              onClick={() => setSelected(d.date)}
              className={
                'rounded-full border px-3 py-1.5 font-mono text-[11px] ' +
                (selected === d.date ? 'border-blue-600 bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] text-white' : 'border-slate-200 bg-white/70 text-slate-600 hover:border-blue-400')
              }
            >
              {fmtDate(d.date, 'short')} · {d.count}
            </button>
          ))}
        </div>
        <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-[10px] font-medium text-blue-700">
          <Lock className="h-3 w-3" /> dec 31 is the pinned New Year tile — the friend unlocks the finale from it
        </p>
      </div>

      {/* day editor */}
      {selected ? (
        <div className="wv-fade-up space-y-3 rounded-xl border border-neutral-200 bg-white p-4">
          <div className="flex items-baseline justify-between">
            <p className="text-sm font-semibold text-neutral-800">{fmtDate(selected)}</p>
            <p className="text-[11px] text-neutral-400">{fmtNumber(selectedCount)} messages</p>
          </div>
          {selectedAnnotation?.auto ? (
            <p className="rounded-lg bg-blue-50 px-3 py-2 text-[11px] italic leading-snug text-blue-700">
              auto-picked from your chat — rewrite it below, or remove the annotation
            </p>
          ) : null}
          <label className="block">
            <span className="text-[9px] uppercase tracking-widest text-neutral-400">memory title</span>
            <input
              defaultValue={selectedAnnotation?.title ?? ''}
              key={'title-' + selected + (selectedAnnotation?.title ?? '')}
              placeholder="the birthday that broke the chat"
              onChange={(e) => saveAnnotation({ date: selected, title: e.target.value })}
              className="mt-1 h-10 w-full rounded-lg border border-neutral-200 px-3 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-[9px] uppercase tracking-widest text-neutral-400">inside-joke caption</span>
            <input
              defaultValue={selectedAnnotation?.caption ?? ''}
              key={'caption-' + selected + (selectedAnnotation?.caption ?? '')}
              placeholder="she says the cake fell. history says otherwise."
              onChange={(e) => saveAnnotation({ date: selected, caption: e.target.value })}
              className="mt-1 h-10 w-full rounded-lg border border-neutral-200 px-3 text-sm"
            />
          </label>

          {selectedAnnotation?.photoUrl ? (
            <div className="relative">
              <img src={selectedAnnotation.photoUrl} alt="" className="aspect-[4/3] w-full rounded-lg border border-neutral-200 object-cover" />
              <button
                onClick={() => saveAnnotation({ date: selected, photoUrl: undefined })}
                className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 text-red-600 shadow"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <label className="flex h-24 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-neutral-300 text-xs text-neutral-400">
              <ImagePlus className="h-4 w-4" /> upload a photo for this day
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
              onClick={() => update({ annotations: payload.annotations.filter((a) => a.date !== selected) })}
              className="h-9 rounded-full border border-red-200 px-4 text-[11px] font-medium text-red-600"
            >
              Remove annotation
            </button>
          ) : null}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-neutral-200 p-6 text-center text-xs text-neutral-400">
          select a day above to annotate it
        </p>
      )}

      {/* annotated list */}
      {payload.annotations.length > 0 ? (
        <div>
          <p className="text-[10px] uppercase tracking-[0.15em] text-neutral-400">annotations ({payload.annotations.length})</p>
          <ul className="mt-2 divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-white">
            {payload.annotations.map((a) => (
              <li key={a.date} className="flex items-center justify-between px-4 py-2.5">
                <button onClick={() => setSelected(a.date)} className="min-w-0 flex-1 text-left">
                  <span className="text-[11px] text-neutral-400">{fmtDate(a.date, 'short')}</span>
                  {a.auto ? (
                    <span className="ml-2 truncate text-sm italic text-neutral-600">“{a.caption}”</span>
                  ) : (
                    <span className="ml-2 truncate text-sm text-neutral-700">{a.title}</span>
                  )}
                </button>
                <div className="flex flex-none items-center gap-2">
                  {a.auto ? (
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-medium uppercase tracking-wide text-blue-600">auto</span>
                  ) : null}
                  <button
                    onClick={() => update({ annotations: payload.annotations.filter((x) => x.date !== a.date) })}
                    className="rounded-lg p-1.5 text-neutral-300 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
