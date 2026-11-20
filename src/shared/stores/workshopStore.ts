import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** `all` = whole-tenant monitoring for Garage Owner / Super Admin */
export type WorkshopSelection = 'all' | string

interface WorkshopState {
  selectedWorkshopId: WorkshopSelection
  setSelectedWorkshopId: (id: WorkshopSelection) => void
  reset: () => void
}

export const useWorkshopStore = create<WorkshopState>()(
  persist(
    (set) => ({
      selectedWorkshopId: 'all',
      setSelectedWorkshopId: (id) => set({ selectedWorkshopId: id }),
      reset: () => set({ selectedWorkshopId: 'all' }),
    }),
    { name: 'garageone-workshop-scope' },
  ),
)
