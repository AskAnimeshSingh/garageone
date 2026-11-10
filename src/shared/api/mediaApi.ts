import { API_BASE_URL, http, unwrap } from '@/shared/api/http'
import { useAuthStore } from '@/shared/stores/authStore'

export type MediaEntityType =
  | 'inspection'
  | 'repair_order'
  | 'vehicle'
  | 'customer'
  | 'campaign'
  | 'employee'
  | 'technician'
  | 'invoice'
  | 'booking'
  | 'estimation'

export type MediaAttachment = {
  id: string
  entityType: string
  entityId: string
  kind: 'image' | 'video' | 'document' | string
  originalName: string
  mimeType: string
  sizeBytes: number
  checksum: string
  uploadedBy?: string
  createdAt: string
  url: string
  isImage: boolean
}

export const MEDIA_ACCEPT =
  'image/jpeg,image/png,image/webp,image/gif,application/pdf,video/mp4,video/webm'

export async function listMedia(entityType: MediaEntityType, entityId: string) {
  return unwrap(
    http.get<MediaAttachment[]>('/media', {
      params: { entityType, entityId },
    }),
  )
}

export async function uploadMedia(
  entityType: MediaEntityType,
  entityId: string,
  files: File[],
) {
  if (!files.length) return [] as MediaAttachment[]
  const form = new FormData()
  for (const file of files) form.append('files', file)
  return unwrap(
    http.post<MediaAttachment[]>('/media/upload', form, {
      params: { entityType, entityId },
      // Let the browser set multipart boundary (do not force application/json)
      headers: { 'Content-Type': undefined as unknown as string },
      transformRequest: [
        (data, headers) => {
          if (data instanceof FormData && headers) {
            delete (headers as Record<string, unknown>)['Content-Type']
          }
          return data
        },
      ],
    }),
  )
}

export async function deleteMedia(id: string) {
  return unwrap(http.delete<{ ok: boolean }>(`/media/${id}`))
}

/** Authenticated blob URL for inline preview (revoke when done). */
export async function fetchMediaObjectUrl(mediaId: string): Promise<string> {
  const token = useAuthStore.getState().token
  const res = await fetch(`${API_BASE_URL}/media/${mediaId}/content`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!res.ok) throw new Error('Failed to load media')
  const blob = await res.blob()
  return URL.createObjectURL(blob)
}
