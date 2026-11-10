import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { CheckCheck, Trash2 } from 'lucide-react'
import {
  clearAllNotifications,
  clearNotification,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/shared/api/notificationsApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { cn } from '@/shared/utils/cn'

function formatWhen(iso: string) {
  try {
    return new Date(iso).toLocaleString()
  } catch {
    return iso
  }
}

export function NotificationsPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()

  const { data, isLoading, error } = useQuery({
    queryKey: ['notifications', 'all'],
    queryFn: () => listNotifications({ limit: 100, offset: 0 }),
  })

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['notifications'] })
  }

  const markAllMut = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: invalidate,
  })
  const clearAllMut = useMutation({
    mutationFn: clearAllNotifications,
    onSuccess: invalidate,
  })
  const markOneMut = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: invalidate,
  })
  const clearOneMut = useMutation({
    mutationFn: clearNotification,
    onSuccess: invalidate,
  })

  const items = data?.items ?? []
  const unread = data?.unreadCount ?? 0

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle={
          unread > 0
            ? `${unread} unread · ${data?.total ?? 0} total`
            : `${data?.total ?? 0} total`
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={unread === 0 || markAllMut.isPending}
              onClick={() => markAllMut.mutate()}
            >
              <CheckCheck className="h-4 w-4" />
              Mark all read
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={!items.length || clearAllMut.isPending}
              onClick={() => {
                if (confirm('Clear all notifications?')) clearAllMut.mutate()
              }}
            >
              <Trash2 className="h-4 w-4" />
              Clear all
            </Button>
          </div>
        }
      />

      {isLoading && <p className="text-sm text-steel-500">Loading notifications…</p>}
      {error && (
        <p className="text-sm text-danger-500">{getApiErrorMessage(error)}</p>
      )}
      {!isLoading && !error && items.length === 0 && (
        <p className="rounded-lg border border-dashed border-steel-200 bg-white px-4 py-10 text-center text-sm text-steel-500">
          No notifications
        </p>
      )}

      <ul className="space-y-2">
        {items.map((n) => (
          <li
            key={n.id}
            className={cn(
              'rounded-lg border bg-white px-4 py-3 transition',
              n.read ? 'border-steel-200' : 'border-amber-200 bg-amber-50/40',
            )}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <button
                type="button"
                className="min-w-0 flex-1 text-left"
                onClick={() => {
                  if (!n.read) markOneMut.mutate(n.id)
                  if (n.link) navigate(n.link)
                }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <p
                    className={cn(
                      'text-sm',
                      n.read ? 'font-medium text-steel-800' : 'font-semibold text-steel-950',
                    )}
                  >
                    {n.title}
                  </p>
                  {!n.read && <Badge tone="amber">Unread</Badge>}
                  <Badge tone="slate">{n.type}</Badge>
                </div>
                {n.body && <p className="mt-1 text-sm text-steel-600">{n.body}</p>}
                <p className="mt-2 text-xs text-steel-400">{formatWhen(n.createdAt)}</p>
              </button>
              <div className="flex shrink-0 gap-1">
                {!n.read && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => markOneMut.mutate(n.id)}
                  >
                    Mark read
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => clearOneMut.mutate(n.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
