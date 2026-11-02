import { Badge } from '@/shared/components/ui/Badge'
import { JOB_STATUS_LABELS, type JobCardStatus } from '@/shared/types'

const map: Record<JobCardStatus, 'slate' | 'blue' | 'amber' | 'orange' | 'violet' | 'green'> = {
  not_started: 'slate',
  ongoing: 'blue',
  waiting_for_parts: 'amber',
  waiting_for_approval: 'orange',
  ready_for_delivery: 'violet',
  delivered: 'green',
}

export function StatusBadge({ status }: { status: JobCardStatus }) {
  return <Badge tone={map[status]}>{JOB_STATUS_LABELS[status]}</Badge>
}
