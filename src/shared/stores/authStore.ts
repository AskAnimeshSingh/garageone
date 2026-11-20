import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AuthUser } from '@/shared/types'
import { fetchCurrentUser, loginRequest } from '@/shared/api/workshopApi'
import { ApiError } from '@/shared/api/http'
import { useWorkshopStore } from '@/shared/stores/workshopStore'
import { userCanSwitchWorkshops } from '@/shared/utils/workshopAccess'

interface AuthState {
  user: AuthUser | null
  token: string | null
  isAuthenticated: boolean
  login: (email: string, password: string, totp?: string) => Promise<void>
  logout: () => void
  setUser: (user: AuthUser) => void
  /** Refresh /auth/me so workshop list + canSwitch survive stale localStorage sessions. */
  refreshSession: () => Promise<AuthUser | null>
}

function applyWorkshopDefault(user: AuthUser) {
  if (userCanSwitchWorkshops(user)) {
    const current = useWorkshopStore.getState().selectedWorkshopId
    const known =
      current === 'all' ||
      (user.workshops ?? []).some((w) => w.id === current) ||
      current === user.branchId
    if (!known) {
      useWorkshopStore.getState().setSelectedWorkshopId('all')
    }
  } else {
    useWorkshopStore.getState().setSelectedWorkshopId(user.branchId)
  }
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      login: async (email, password, totp) => {
        const { accessToken, user } = await loginRequest(email, password, totp)
        useWorkshopStore.getState().setSelectedWorkshopId(
          userCanSwitchWorkshops(user) ? 'all' : user.branchId,
        )
        set({
          user,
          token: accessToken,
          isAuthenticated: true,
        })
      },
      logout: () => {
        useWorkshopStore.getState().reset()
        set({ user: null, token: null, isAuthenticated: false })
      },
      setUser: (user) => set({ user }),
      refreshSession: async () => {
        if (!get().token) return null
        try {
          const user = await fetchCurrentUser()
          applyWorkshopDefault(user)
          set({ user, isAuthenticated: true })
          return user
        } catch {
          get().logout()
          return null
        }
      },
    }),
    { name: 'garageone-auth' },
  ),
)

export function isTwoFactorRequired(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.message.toLowerCase().includes('2fa')
  }
  return false
}
