import { useState } from 'react'
import { ImagePlus, LoaderCircle, RefreshCw, Trash2 } from 'lucide-react'
import type { PhotoAsset, WrappedPayload } from '../../types/wrapped'
import { compressImage } from '../../lib/imageCompress'
import type { Repository } from '../../lib/repository'
import { useToast } from '../shared/Toast'

type PhotoSlot = 'hero' | 'friend'

interface Props {
  payload: WrappedPayload
  update: (patch: Partial<WrappedPayload>) => void
  repo: Repository
}

export default function PhotosTab({ payload, update, repo }: Props) {
  const toast = useToast()
  const [uploadingSlot, setUploadingSlot] = useState<PhotoSlot | null>(null)

  async function upload(file: File, slot: PhotoSlot) {
    setUploadingSlot(slot)
    try {
      const { blob, type } = await compressImage(file)
      const url = await repo.uploadPhoto(blob, type)
      const asset: PhotoAsset = { url }
      const existing = slot === 'hero' ? payload.photos.hero : payload.photos.friend
      if (existing?.caption) asset.caption = existing.caption
      update({ photos: { ...payload.photos, [slot]: asset } })
      toast('Photo added')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Upload failed', 'err')
    } finally {
      setUploadingSlot(null)
    }
  }

  function renderSlot(slot: PhotoSlot, title: string, hint: string, defaultAlt: string) {
    const asset = slot === 'hero' ? payload.photos.hero : payload.photos.friend
    const isUploading = uploadingSlot === slot
    return (
      <div key={slot}>
        <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">{title}</p>
        <p className="mt-0.5 text-xs text-slate-400">{hint}</p>
        {isUploading ? (
          <div className="mt-2 flex h-44 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 text-xs font-medium text-blue-700">
            <LoaderCircle className="h-4 w-4 animate-spin" /> Adding photo…
          </div>
        ) : asset ? (
          <div className="mt-2">
            <img
              src={asset.url}
              alt={asset.caption || defaultAlt}
              className="aspect-[4/5] w-full max-w-[260px] rounded-xl border border-slate-200 object-cover"
            />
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
              placeholder="Short caption (optional)"
              className="wv-input mt-2 h-9 w-full max-w-[260px] px-3 text-sm"
            />
            <div className="mt-2 flex max-w-[260px] gap-2">
              <label className="wv-btn-ghost flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full text-[11px] font-medium text-slate-600">
                <RefreshCw className="h-3 w-3" /> Replace
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], slot)}
                />
              </label>
              <button
                type="button"
                onClick={() => update({ photos: { ...payload.photos, [slot]: undefined } })}
                className="flex h-8 items-center gap-1.5 rounded-full border border-red-200 px-4 text-[11px] font-medium text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-3 w-3" /> Remove
              </button>
            </div>
          </div>
        ) : (
          <label className="mt-2 flex h-44 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-white/60 text-slate-400 transition-colors hover:border-blue-300 hover:text-blue-600">
            <ImagePlus className="h-5 w-5" />
            <span className="text-xs font-medium">Upload photo</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], slot)}
            />
          </label>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        {renderSlot(
          'hero',
          'Us — both of you',
          'Cover screen and the “us” photo on their memory card.',
          'Photo of both of you',
        )}
        {renderSlot(
          'friend',
          'You — your friend',
          'The “you” photo on their memory card and beside the letter.',
          'Photo of your friend',
        )}
      </div>

      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white/80 px-4 py-3">
        <div>
          <p className="text-sm font-medium text-slate-800">Saveable memory card</p>
          <p className="mt-0.5 text-xs text-slate-400">
            Lets them keep both photos and save the card as a picture.
          </p>
        </div>
        <button
          type="button"
          onClick={() => update({ keepsakeEnabled: !payload.keepsakeEnabled })}
          className={'relative h-6 w-11 flex-none rounded-full transition-colors ' + (payload.keepsakeEnabled ? 'bg-[#1E40AF]' : 'bg-slate-200')}
          aria-label="Toggle saveable memory card"
        >
          <span className={'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ' + (payload.keepsakeEnabled ? 'left-[22px]' : 'left-0.5')} />
        </button>
      </div>
    </div>
  )
}
