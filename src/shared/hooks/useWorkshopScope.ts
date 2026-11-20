import { useWorkshopStore } from '@/shared/stores/workshopStore'

/** Current workshop scope for React Query keys / UI labels. */
export function useWorkshopScope() {
  return useWorkshopStore((s) => s.selectedWorkshopId)
}
