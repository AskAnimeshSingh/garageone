import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck, Trash2, X } from 'lucide-react'
import {
  clearAllNotifications,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type InAppNotification,
} from '@/shared/api/notificationsApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { Button } from '@/shared/components/ui/Button'
import { cn } from '@/shared/utils/cn'

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60_000)
  if (m < 1) return 'Just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  return `${d}d ago`
}

function typeTone(type: string) {
  if (type === 'alert' || type === 'warning') return 'bg-amber-500'
  if (type === 'success') return 'bg-emerald-500'
  return 'bg-steel-400'
}

export function NotificationsBell() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const panelRef = useRef<HTMLDivElement>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['notifications', 'preview'],
    queryFn: () => listNotifications({ limit: 10, offset: 0 }),
    refetchInterval: open ? 15_000 : 60_000,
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

  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const unread = data?.unreadCount ?? 0
  const items = data?.items ?? []
  const total = data?.total ?? 0

  function openItem(n: InAppNotification) {
    if (!n.read) markOneMut.mutate(n.id)
    setOpen(false)
    if (n.link) navigate(n.link)
    else navigate('/notifications')
  }

  const modal =
    open &&
    createPortal(
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center p-4"
        role="presentation"
      >
        <button
          type="button"
          aria-label="Close notifications"
          className="absolute inset-0 bg-steel-950/45"
          onClick={() => setOpen(false)}
        />
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Notifications"
          className="relative z-10 flex max-h-[min(520px,calc(100dvh-2rem))] w-full max-w-[400px] flex-col overflow-hidden rounded-xl border border-steel-200 bg-white shadow-2xl"
        >
          <div className="flex items-start justify-between gap-3 border-b border-steel-100 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-steel-900">Notifications</p>
              <p className="text-xs text-steel-500">
                {unread > 0 ? `${unread} unread` : 'All caught up'}
              </p>
            </div>
            <button
              type="button"
              className="rounded-md p-1 text-steel-500 hover:bg-steel-100 hover:text-steel-800"
              onClick={() => setOpen(false)}
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2 border-b border-steel-100 px-3 py-2">
            <Button
              size="sm"
              variant="secondary"
              type="button"
              disabled={unread === 0 || markAllMut.isPending}
              onClick={() => markAllMut.mutate()}
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </Button>
            <Button
              size="sm"
              variant="ghost"
              type="button"
              disabled={total === 0 || clearAllMut.isPending}
              onClick={() => {
                if (confirm('Clear all notifications?')) clearAllMut.mutate()
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear all
            </Button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {isLoading && (
              <p className="px-4 py-8 text-center text-sm text-steel-500">Loading…</p>
            )}
            {error && (
              <p className="px-4 py-8 text-center text-sm text-danger-500">
                {getApiErrorMessage(error)}
              </p>
            )}
            {!isLoading && !error && items.length === 0 && (
              <p className="px-4 py-10 text-center text-sm text-steel-500">
                No notifications yet
              </p>
            )}
            <ul className="divide-y divide-steel-100">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => openItem(n)}
                    className={cn(
                      'flex w-full gap-3 px-4 py-3 text-start transition hover:bg-steel-50',
                      !n.read && 'bg-amber-50/40',
                    )}
                  >
                    <span
                      className={cn(
                        'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                        n.read ? 'bg-steel-200' : typeTone(n.type),
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span
                          className={cn(
                            'truncate text-sm',
                            n.read
                              ? 'font-medium text-steel-700'
                              : 'font-semibold text-steel-900',
                          )}
                        >
                          {n.title}
                        </span>
                        <span className="shrink-0 text-[11px] text-steel-400">
                          {timeAgo(n.createdAt)}
                        </span>
                      </span>
                      {n.body && (
                        <span className="mt-0.5 line-clamp-2 text-xs text-steel-500">
                          {n.body}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-steel-100 p-2">
            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              type="button"
              onClick={() => {
                setOpen(false)
                navigate('/notifications')
              }}
            >
              {total > 10
                ? `View all ${total} notifications`
                : 'View all notifications'}
            </Button>
          </div>
        </div>
      </div>,
      document.body,
    )

  return (
    <div className="relative">
      <Button
        data-notif-bell
        variant="secondary"
        size="sm"
        type="button"
        className="relative px-2.5"
        aria-label="Notifications"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -top-1 -end-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger-500 px-1 text-[10px] font-semibold text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </Button>
      {modal}
    </div>
  )
}
