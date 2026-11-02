import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { io, type Socket } from 'socket.io-client'
import { API_BASE_URL } from '@/shared/api/http'
import { useAuthStore } from '@/shared/stores/authStore'

let socket: Socket | null = null

export function useRealtime() {
  const token = useAuthStore((s) => s.token)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const qc = useQueryClient()

  useEffect(() => {
    if (!isAuthenticated || !token) {
      socket?.disconnect()
      socket = null
      return
    }

    socket = io(`${API_BASE_URL}/realtime`, {
      transports: ['websocket'],
      auth: { token },
    })

    const invalidateJobs = () => {
      qc.invalidateQueries({ queryKey: ['repair-orders'] })
      qc.invalidateQueries({ queryKey: ['repair-order'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      qc.invalidateQueries({ queryKey: ['technicians'] })
    }

    const invalidateInventory = () => {
      qc.invalidateQueries({ queryKey: ['parts'] })
      qc.invalidateQueries({ queryKey: ['purchase-orders'] })
    }

    socket.on('job-status', invalidateJobs)
    socket.on('inventory-alert', invalidateInventory)

    return () => {
      socket?.off('job-status', invalidateJobs)
      socket?.off('inventory-alert', invalidateInventory)
      socket?.disconnect()
      socket = null
    }
  }, [isAuthenticated, token, qc])
}
