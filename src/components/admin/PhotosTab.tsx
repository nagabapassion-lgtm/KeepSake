import { ImagePlus, RefreshCw, Trash2 } from 'lucide-react'
import type { PhotoAsset, WrappedPayload } from '../../types/wrapped'
import { compressImage } from '../../lib/imageCompress'
import type { Repository } from '../../lib/repository'
import { useToast } from '../shared/Toast'

interface Props {
  payload: WrappedPayload
  update: (patch: Partial<WrappedPayload>) => void
  repo: Repository
}

export default function PhotosTab({ payload, update, repo }: Props) {
  const toast = useToast()

  async function upload(file: File, slot: 'hero' | 'closing') {
    try {
      const { blob, type, dataUrl } = await compressImage(file)
      const url = await repo.uploadPhoto(blob, type).catch(() => dataUrl) // local mode returns dataUrl anyway
      const asset: PhotoAsset = { url }
      const existing = slot === 'hero' ? payload.photos.hero : payload.photos.closing
      if (existing?.caption) asset.caption = existing.caption
      update({ photos: { ...payload.photos, [slot]: asset } })
      toast('Photo added — it stays compressed (~1200px)')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Upload failed', 'err')
    }
  }

  const Slot = ({ slot, title, hint }: { slot: 'hero' | 'closing'; title: string; hint: string }) => {
    const asset = slot === 'hero' ? payload.photos.hero : payload.photos.closing
    return (
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-neutral-400">{title}</p>
        <p className="mt-0.5 text-[11px] text-neutral-400">{hint}</p>
        {asset ? (
          <div className="mt-2">
            <img src={asset.url} alt={slot} className={slot === 'hero' ? 'aspect-[4/5] w-full rounded-xl border border-neutral-200 object-cover' : 'aspect-square w-full rounded-xl border border-neutral-200 object-cover'} />
            <input
              defaultValue={asset.caption ?? ''}
              key={slot + 'caption'}
              onBlur={(e) =>
                update({
                  photos: {
                    ...payload.photos,
                    [slot]: { ...asset, caption: e.target.value || undefined },
                  },
                })
              }
              placeholder="caption (e.g. the Lisbon run)"
              className="mt-2 h-9 w-full rounded-lg border border-neutral-200 px-3 text-sm"
            />
            <div className="mt-2 flex gap-2">
              <label className="flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-neutral-200 text-[11px] font-medium text-neutral-600">
                <RefreshCw className="h-3 w-3" /> replace
                <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], slot)} />
              </label>
              <button
                onClick={() => update({ photos: { ...payload.photos, [slot]: undefined } })}
                className="flex h-8 items-center gap-1.5 rounded-full border border-red-200 px-4 text-[11px] font-medium text-red-600"
              >
                <Trash2 className="h-3 w-3" /> remove
              </button>
            </div>
          </div>
        ) : (
          <label className="mt-2 flex h-44 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral-200 text-neutral-400">
            <ImagePlus className="h-5 w-5" />
            <span className="font-mono text-[10px] uppercase tracking-widest">upload photo</span>
            <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], slot)} />
          </label>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Slot slot="hero" title="hero photo — both of you" hint="cover screen; shown first, cropped 4:5" />
      <Slot slot="closing" title="closing photo" hint="appears beside the letter; square crop" />

      <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white px-4 py-3">
        <div>
          <p className="text-sm font-medium text-neutral-800">Friend&apos;s keepsake card</p>
          <p className="mt-0.5 text-[11px] text-neutral-400">lets them add their own photo and save a PNG — entirely in their browser</p>
        </div>
        <button
          onClick={() => update({ keepsakeEnabled: !payload.keepsakeEnabled })}
          className={'relative h-6 w-11 rounded-full transition-colors ' + (payload.keepsakeEnabled ? 'bg-neutral-900' : 'bg-neutral-200')}
          aria-label="Toggle keepsake card"
        >
          <span className={'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ' + (payload.keepsakeEnabled ? 'left-[22px]' : 'left-0.5')} />
        </button>
      </div>
    </div>
  )
}
