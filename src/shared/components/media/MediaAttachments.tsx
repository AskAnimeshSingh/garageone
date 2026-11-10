import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileText, ImagePlus, Loader2, Trash2, Video } from 'lucide-react'
import {
  MEDIA_ACCEPT,
  deleteMedia,
  fetchMediaObjectUrl,
  listMedia,
  uploadMedia,
  type MediaAttachment,
  type MediaEntityType,
} from '@/shared/api/mediaApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { Button } from '@/shared/components/ui/Button'
import { cn } from '@/shared/utils/cn'

export type MediaAttachmentsHandle = {
  /** Upload any locally staged files against a newly created entity id. */
  flush: (newEntityId: string) => Promise<void>
  hasPending: () => boolean
}

type Props = {
  entityType: MediaEntityType
  entityId?: string
  readOnly?: boolean
  label?: string
  className?: string
  compact?: boolean
}

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}

async function openMediaInNewWindow(item: MediaAttachment) {
  const url = await fetchMediaObjectUrl(item.id)
  const win = window.open(url, '_blank', 'noopener,noreferrer')
  if (!win) {
    // Popup blocked — fall back to same-tab navigation
    window.location.assign(url)
    return
  }
  // Keep blob alive while the tab loads; revoke later
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

function Thumb({ item }: { item: MediaAttachment }) {
  const [src, setSrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!item.isImage) return
    let active = true
    let objectUrl: string | null = null
    fetchMediaObjectUrl(item.id)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url)
          return
        }
        objectUrl = url
        setSrc(url)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [item.id, item.isImage])

  if (!item.isImage) {
    return (
      <div className="flex h-20 w-full items-center justify-center bg-steel-100 text-steel-500">
        {item.kind === 'video' ? (
          <Video className="h-6 w-6" />
        ) : (
          <FileText className="h-6 w-6" />
        )}
      </div>
    )
  }

  if (failed) {
    return (
      <div className="flex h-20 w-full items-center justify-center bg-steel-100 text-steel-400">
        <ImagePlus className="h-5 w-5" />
      </div>
    )
  }

  if (!src) {
    return (
      <div className="flex h-20 w-full items-center justify-center bg-steel-100 text-steel-400">
        <Loader2 className="h-4 w-4 animate-spin" />
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={item.originalName}
      loading="lazy"
      decoding="async"
      className="h-20 w-full object-cover"
    />
  )
}

function OpenableMediaCard({
  item,
  readOnly,
  onRemove,
  removing,
}: {
  item: MediaAttachment
  readOnly: boolean
  onRemove: () => void
  removing: boolean
}) {
  const [opening, setOpening] = useState(false)

  async function handleOpen() {
    if (opening) return
    setOpening(true)
    try {
      await openMediaInNewWindow(item)
    } finally {
      setOpening(false)
    }
  }

  return (
    <li className="group relative overflow-hidden rounded-md border border-steel-200 bg-white">
      <button
        type="button"
        className="block w-full cursor-pointer text-left transition hover:bg-steel-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
        title={`Open ${item.originalName} in new window`}
        onClick={() => void handleOpen()}
        disabled={opening}
      >
        <div className="relative">
          <Thumb item={item} />
          {opening && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/70">
              <Loader2 className="h-5 w-5 animate-spin text-steel-600" />
            </div>
          )}
        </div>
        <div className="truncate px-2 py-1 text-[10px] text-steel-600">
          {item.originalName}
          <span className="block text-steel-400">
            {formatBytes(item.sizeBytes)} · click to open
          </span>
        </div>
      </button>
      {!readOnly && (
        <button
          type="button"
          className="absolute top-1 right-1 rounded bg-white/90 p-1 text-steel-600 opacity-0 shadow transition group-hover:opacity-100"
          title="Remove"
          disabled={removing}
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </li>
  )
}

export const MediaAttachments = forwardRef<MediaAttachmentsHandle, Props>(
  function MediaAttachments(
    {
      entityType,
      entityId,
      readOnly = false,
      label = 'Attachments (optional)',
      className,
      compact = false,
    },
    ref,
  ) {
    const qc = useQueryClient()
    const inputRef = useRef<HTMLInputElement>(null)
    const pendingRef = useRef<File[]>([])
    const [pending, setPending] = useState<File[]>([])
    const [error, setError] = useState<string | null>(null)
    const [uploading, setUploading] = useState(false)

    pendingRef.current = pending

    const queryKey = ['media', entityType, entityId]
    const { data: items = [], isLoading } = useQuery({
      queryKey,
      queryFn: () => listMedia(entityType, entityId!),
      enabled: Boolean(entityId),
      staleTime: 30_000,
    })

    const removeMutation = useMutation({
      mutationFn: deleteMedia,
      onSuccess: () => {
        void qc.invalidateQueries({ queryKey })
      },
      onError: (e) => setError(getApiErrorMessage(e)),
    })

    useImperativeHandle(ref, () => ({
      hasPending: () => pendingRef.current.length > 0,
      flush: async (newEntityId: string) => {
        const files = pendingRef.current
        if (!files.length) return
        setUploading(true)
        setError(null)
        try {
          await uploadMedia(entityType, newEntityId, files)
          setPending([])
          void qc.invalidateQueries({
            queryKey: ['media', entityType, newEntityId],
          })
        } finally {
          setUploading(false)
        }
      },
    }))

    async function onPick(files: FileList | null) {
      if (!files?.length || readOnly) return
      const list = Array.from(files)
      setError(null)

      if (!entityId) {
        setPending((prev) => [...prev, ...list].slice(0, 20))
        return
      }

      setUploading(true)
      try {
        await uploadMedia(entityType, entityId, list)
        void qc.invalidateQueries({ queryKey })
      } catch (e) {
        setError(getApiErrorMessage(e, 'Upload failed'))
      } finally {
        setUploading(false)
        if (inputRef.current) inputRef.current.value = ''
      }
    }

    return (
      <section
        className={cn(
          'rounded-md border border-dashed border-steel-200 bg-steel-50/40',
          compact ? 'p-3' : 'p-4',
          className,
        )}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-medium text-steel-800">{label}</p>
            <p className="text-xs text-steel-500">
              JPG, PNG, WebP, GIF, PDF, MP4, WebM · optional · max 20
            </p>
          </div>
          {!readOnly && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ImagePlus className="h-4 w-4" />
              )}
              Add files
            </Button>
          )}
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            accept={MEDIA_ACCEPT}
            multiple
            onChange={(e) => void onPick(e.target.files)}
          />
        </div>

        {error && <p className="mb-2 text-xs text-danger-500">{error}</p>}

        {entityId && isLoading && (
          <p className="text-xs text-steel-500">Loading attachments…</p>
        )}

        {!entityId && pending.length === 0 && (
          <p className="text-xs text-steel-500">
            Optional — selected files upload after you save.
          </p>
        )}

        {(items.length > 0 || pending.length > 0) && (
          <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {items.map((item) => (
              <OpenableMediaCard
                key={item.id}
                item={item}
                readOnly={readOnly}
                removing={removeMutation.isPending}
                onRemove={() => removeMutation.mutate(item.id)}
              />
            ))}
            {pending.map((file, idx) => (
              <li
                key={`pending-${file.name}-${idx}`}
                className="relative overflow-hidden rounded-md border border-amber-200 bg-amber-50"
              >
                <div className="flex h-20 items-center justify-center text-amber-700">
                  <ImagePlus className="h-5 w-5" />
                </div>
                <div className="truncate px-2 py-1 text-[10px] text-steel-700">
                  {file.name}
                  <span className="block text-steel-500">Pending save</span>
                </div>
                {!readOnly && (
                  <button
                    type="button"
                    className="absolute top-1 right-1 rounded bg-white/90 p-1 text-steel-600 shadow"
                    onClick={() =>
                      setPending((prev) => prev.filter((_, i) => i !== idx))
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    )
  },
)
