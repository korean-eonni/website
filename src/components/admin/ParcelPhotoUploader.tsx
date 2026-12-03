'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { upload } from '@vercel/blob/client'

/**
 * Uploads parcel photos straight from the browser to Vercel Blob (a Server
 * Action body is capped at 4.5 MB — one phone photo can be bigger), then saves
 * each resulting URL to the order through `onUploaded`.
 */
export default function ParcelPhotoUploader({
  orderId,
  onUploaded,
}: {
  orderId: string
  onUploaded: (url: string) => Promise<void>
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(0)
  const [done, setDone] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (!files.length) return
    setError(null)
    setDone(0)
    setBusy(files.length)
    let failed = 0
    for (const file of files) {
      try {
        const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
        const safeId = orderId.replace(/[^A-Za-z0-9-]/g, '')
        const blob = await upload(`parcels/${safeId}/parcel.${ext}`, file, {
          access: 'public',
          handleUploadUrl: '/api/admin/blob-upload',
        })
        await onUploaded(blob.url)
        setDone((n) => n + 1)
      } catch (err) {
        console.error('[ParcelPhotoUploader] upload failed:', err)
        failed++
      }
    }
    setBusy(0)
    if (failed) setError(`Не вдалося завантажити ${failed} фото. Спробуйте ще раз.`)
    router.refresh()
  }

  return (
    <div>
      <label
        className={`inline-flex items-center justify-center h-12 px-6 rounded-lg text-[15px] font-semibold cursor-pointer transition-colors ${
          busy ? 'bg-[#9CA0D8] text-white cursor-wait' : 'bg-[#4348AE] text-white hover:bg-[#373B8A]'
        }`}
      >
        {busy ? `Завантаження… ${done}/${busy}` : '+ Додати фото'}
        <input
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          disabled={!!busy}
          onChange={onPick}
        />
      </label>
      <p className="mt-2 text-[12px] text-[#999]">Можна вибрати одразу кілька фото.</p>
      {error && <p className="mt-2 text-[13px] text-red-600">{error}</p>}
    </div>
  )
}
