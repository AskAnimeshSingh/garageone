import { http, unwrap } from '@/shared/api/http'

export type InAppNotification = {
  id: string
  title: string
  body: string
  type: string
  link: string
  read: boolean
  readAt: string | null
  createdAt: string
}

export type NotificationListResponse = {
  items: InAppNotification[]
  total: number
  unreadCount: number
  limit: number
  offset: number
}

export async function listNotifications(params?: { limit?: number; offset?: number }) {
  return unwrap(
    http.get<NotificationListResponse>('/me/notifications', { params }),
  )
}

export async function getUnreadNotificationCount() {
  return unwrap(http.get<{ unreadCount: number }>('/me/notifications/unread-count'))
}

export async function markNotificationRead(id: string) {
  return unwrap(http.patch<InAppNotification>(`/me/notifications/${id}/read`))
}

export async function markAllNotificationsRead() {
  return unwrap(http.post<{ ok: boolean; updated: number }>('/me/notifications/read-all'))
}

export async function clearAllNotifications() {
  return unwrap(http.delete<{ ok: boolean; deleted: number }>('/me/notifications'))
}

export async function clearNotification(id: string) {
  return unwrap(http.delete<{ ok: boolean }>(`/me/notifications/${id}`))
}
