import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AuthUser } from '@/shared/types'
import { loginRequest } from '@/shared/api/workshopApi'
import { ApiError } from '@/shared/api/http'

interface AuthState {
  user: AuthUser | null
  token: string | null
  isAuthenticated: boolean
  login: (email: string, password: string, totp?: string) => Promise<void>
  logout: () => void
  setUser: (user: AuthUser) => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      login: async (email, password, totp) => {
        const { accessToken, user } = await loginRequest(email, password, totp)
        set({
          user,
          token: accessToken,
          isAuthenticated: true,
        })
      },
      logout: () => set({ user: null, token: null, isAuthenticated: false }),
      setUser: (user) => set({ user }),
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
