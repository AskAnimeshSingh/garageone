import axios, { type AxiosError } from 'axios'
import { useAuthStore } from '@/shared/stores/authStore'
import { useWorkshopStore } from '@/shared/stores/workshopStore'
import { userCanSwitchWorkshops } from '@/shared/utils/workshopAccess'

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'

export const http = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
})

http.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  const user = useAuthStore.getState().user
  if (userCanSwitchWorkshops(user)) {
    const workshopId = useWorkshopStore.getState().selectedWorkshopId
    config.headers['X-Workshop-Id'] = workshopId || 'all'
  }
  return config
})

http.interceptors.response.use(
  (res) => res,
  (error: AxiosError<{ message?: string | string[] }>) => {
    if (error.response?.status === 401) {
      const url = error.config?.url ?? ''
      if (!url.includes('/auth/login')) {
        useAuthStore.getState().logout()
        if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
          window.location.assign('/login')
        }
      }
    }
    return Promise.reject(error)
  },
)

export function getApiErrorMessage(error: unknown, fallback = 'Request failed'): string {
  if (axios.isAxiosError(error)) {
    const msg = error.response?.data?.message
    if (Array.isArray(msg)) return msg.join(', ')
    if (typeof msg === 'string') return msg
    return error.message || fallback
  }
  return error instanceof Error ? error.message : fallback
}

export class ApiError extends Error {
  status?: number

  constructor(message: string, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function unwrap<T>(promise: Promise<{ data: T }>): Promise<T> {
  try {
    const { data } = await promise
    return data
  } catch (e) {
    if (axios.isAxiosError(e)) {
      throw new ApiError(getApiErrorMessage(e), e.response?.status)
    }
    throw e
  }
}
