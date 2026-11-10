import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, X } from 'lucide-react'
import { listRepairOrders, updateJobStatus } from '@/shared/api/workshopApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Badge } from '@/shared/components/ui/Badge'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import { Textarea } from '@/shared/components/ui/Textarea'
import { useRealtime } from '@/shared/hooks/useRealtime'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { JOB_STATUS_LABELS, type JobCardStatus, type RepairOrder } from '@/shared/types'
import { cn } from '@/shared/utils/cn'

const COLUMNS: JobCardStatus[] = [
  'not_started',
  'ongoing',
  'waiting_for_parts',
  'waiting_for_approval',
  'ready_for_delivery',
  'delivered',
]

const NOTE_REQUIRED: JobCardStatus[] = ['waiting_for_parts', 'waiting_for_approval']
const BILLING_STATUSES: JobCardStatus[] = ['ready_for_delivery', 'delivered']

function columnId(status: JobCardStatus) {
  return `col:${status}`
}

function parseColumnId(id: string | number | null | undefined): JobCardStatus | null {
  if (typeof id !== 'string' || !id.startsWith('col:')) return null
  const status = id.slice(4) as JobCardStatus
  return COLUMNS.includes(status) ? status : null
}

function defaultPercent(status: JobCardStatus, current: number) {
  if (status === 'not_started') return 0
  if (status === 'ongoing') return Math.max(current, 40)
  if (status === 'waiting_for_parts') return Math.max(current, 35)
  if (status === 'waiting_for_approval') return Math.max(current, 70)
  return 100
}

type PendingMove = {
  ro: RepairOrder
  toStatus: JobCardStatus
}

export function JobBoardPage() {
  useRealtime()
  const { can } = usePermissions()
  const canWrite = can('repair_orders:write')
  const qc = useQueryClient()
  const [activeId, setActiveId] = useState<string | null>(null)
  const [overColumn, setOverColumn] = useState<JobCardStatus | null>(null)
  const [pending, setPending] = useState<PendingMove | null>(null)
  const [percent, setPercent] = useState(0)
  const [note, setNote] = useState('')
  const [odometerOut, setOdometerOut] = useState('')
  const [formError, setFormError] = useState('')
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')

  const { data = [], isLoading, error: loadError } = useQuery({
    queryKey: ['repair-orders'],
    queryFn: () => listRepairOrders(),
  })

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
  )

  const byStatus = useMemo(() => {
    const map = Object.fromEntries(COLUMNS.map((s) => [s, [] as RepairOrder[]])) as Record<
      JobCardStatus,
      RepairOrder[]
    >
    for (const ro of data) {
      if (map[ro.status]) map[ro.status].push(ro)
      else map.not_started.push(ro)
    }
    return map
  }, [data])

  const activeRo = activeId ? data.find((r) => r.id === activeId) : undefined
  const rosById = useMemo(() => new Map(data.map((r) => [r.id, r])), [data])

  useEffect(() => {
    if (!pending) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPending(null)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [pending])

  const statusMut = useMutation({
    mutationFn: ({
      id,
      status,
      percentComplete,
      note: statusNote,
      odometerOut: odo,
    }: {
      id: string
      status: JobCardStatus
      percentComplete: number
      note?: string
      odometerOut?: number
    }) =>
      updateJobStatus(id, status, {
        percentComplete,
        note: statusNote,
        odometerOut: odo,
      }),
    onMutate: async ({ id, status, percentComplete }) => {
      await qc.cancelQueries({ queryKey: ['repair-orders'] })
      const prev = qc.getQueryData<RepairOrder[]>(['repair-orders'])
      qc.setQueryData<RepairOrder[]>(['repair-orders'], (old = []) =>
        old.map((ro) => (ro.id === id ? { ...ro, status, percentComplete } : ro)),
      )
      return { prev }
    },
    onError: (e, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(['repair-orders'], ctx.prev)
      setError(getApiErrorMessage(e, 'Could not update job status'))
      setMsg('')
      setPending(null)
    },
    onSuccess: (ro) => {
      setError('')
      setPending(null)
      const billing = ro.billing
      if (billing?.created && billing?.emailed) {
        setMsg(`${ro.roNumber} → ${JOB_STATUS_LABELS[ro.status]} · invoice emailed`)
      } else if (billing?.created) {
        setMsg(`${ro.roNumber} → ${JOB_STATUS_LABELS[ro.status]} · invoice created`)
      } else {
        setMsg(`${ro.roNumber} moved to ${JOB_STATUS_LABELS[ro.status]}`)
      }
      void qc.invalidateQueries({ queryKey: ['repair-orders'] })
      void qc.invalidateQueries({ queryKey: ['invoices'] })
      void qc.invalidateQueries({ queryKey: ['accounting-summary'] })
    },
  })

  function resolveTargetStatus(
    overId: string | number | null | undefined,
    overData: Record<string, unknown> | undefined,
  ): JobCardStatus | null {
    const fromCol = parseColumnId(overId)
    if (fromCol) return fromCol
    if (overData?.type === 'column' && typeof overData.status === 'string') {
      return overData.status as JobCardStatus
    }
    if (typeof overData?.status === 'string' && COLUMNS.includes(overData.status as JobCardStatus)) {
      return overData.status as JobCardStatus
    }
    // Dropped on another card → use that card's column
    if (typeof overId === 'string' && rosById.has(overId)) {
      return rosById.get(overId)!.status
    }
    return null
  }

  function openMoveModal(ro: RepairOrder, toStatus: JobCardStatus) {
    setPending({ ro, toStatus })
    setPercent(defaultPercent(toStatus, ro.percentComplete))
    setNote('')
    setOdometerOut(ro.odometerOut != null ? String(ro.odometerOut) : '')
    setFormError('')
  }

  function onDragStart(event: DragStartEvent) {
    if (!canWrite) return
    setError('')
    setMsg('')
    setActiveId(String(event.active.id))
  }

  function onDragOver(event: DragOverEvent) {
    setOverColumn(
      resolveTargetStatus(event.over?.id, event.over?.data.current as Record<string, unknown>),
    )
  }

  function onDragEnd(event: DragEndEvent) {
    const draggingId = String(event.active.id)
    const from = rosById.get(draggingId)
    const toStatus = resolveTargetStatus(
      event.over?.id,
      event.over?.data.current as Record<string, unknown>,
    )

    setActiveId(null)
    setOverColumn(null)

    if (!canWrite || !from || !toStatus || from.status === toStatus) return
    openMoveModal(from, toStatus)
  }

  function onDragCancel() {
    setActiveId(null)
    setOverColumn(null)
  }

  function submitMove() {
    if (!pending) return
    const pct = Number(percent)
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      setFormError('Progress must be between 0 and 100')
      return
    }
    if (NOTE_REQUIRED.includes(pending.toStatus) && !note.trim()) {
      setFormError('A reason / note is required for this status')
      return
    }
    if (pending.toStatus === 'delivered') {
      const odo = odometerOut.trim()
      if (!odo) {
        setFormError('Odometer out is required when marking delivered')
        return
      }
      if (!Number.isFinite(Number(odo)) || Number(odo) < 0) {
        setFormError('Enter a valid odometer reading')
        return
      }
    }

    statusMut.mutate({
      id: pending.ro.id,
      status: pending.toStatus,
      percentComplete: Math.round(pct),
      note: note.trim() || undefined,
      odometerOut:
        pending.toStatus === 'delivered' ? Number(odometerOut) : undefined,
    })
  }

  return (
    <div>
      <PageHeader
        title="Job board"
        subtitle={
          canWrite
            ? 'Drag cards between columns. A confirmation modal collects required fields before status changes.'
            : 'Live repair-order board (read-only for your role).'
        }
      />

      {msg && <p className="mb-3 text-sm text-emerald-700">{msg}</p>}
      {(error || loadError) && (
        <p className="mb-3 text-sm text-danger-500">
          {error || (loadError as Error)?.message}
        </p>
      )}
      {isLoading && <p className="text-sm text-steel-500">Loading…</p>}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={onDragCancel}
      >
        <div className="flex gap-3 overflow-x-auto pb-4">
          {COLUMNS.map((status) => (
            <BoardColumn
              key={status}
              status={status}
              cards={byStatus[status]}
              canWrite={canWrite}
              isOver={overColumn === status}
              draggingId={activeId}
            />
          ))}
        </div>

        <DragOverlay dropAnimation={null}>
          {activeRo ? <JobCard ro={activeRo} overlay /> : null}
        </DragOverlay>
      </DndContext>

      {pending &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <button
              type="button"
              className="absolute inset-0 bg-steel-950/45"
              aria-label="Cancel status change"
              onClick={() => setPending(null)}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Confirm status change"
              className="relative z-10 w-full max-w-md overflow-hidden rounded-xl border border-steel-200 bg-white shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-steel-100 px-5 py-4">
                <div>
                  <p className="font-mono text-xs text-steel-500">{pending.ro.roNumber}</p>
                  <h2 className="mt-1 text-lg font-semibold text-steel-950">
                    Move to {JOB_STATUS_LABELS[pending.toStatus]}
                  </h2>
                  <p className="mt-1 text-sm text-steel-500">
                    From {JOB_STATUS_LABELS[pending.ro.status]}
                  </p>
                </div>
                <button
                  type="button"
                  className="rounded-md p-1 text-steel-500 hover:bg-steel-100"
                  onClick={() => setPending(null)}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3 px-5 py-4">
                {BILLING_STATUSES.includes(pending.toStatus) && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
                    This status may <strong>auto-generate an invoice</strong> and{' '}
                    <strong>email the customer</strong> if SMTP is configured.
                  </div>
                )}

                <Input
                  label="Progress % *"
                  type="number"
                  min={0}
                  max={100}
                  value={percent}
                  onChange={(e) => setPercent(Number(e.target.value))}
                />

                <Textarea
                  label={
                    NOTE_REQUIRED.includes(pending.toStatus)
                      ? 'Reason / note *'
                      : 'Note (optional)'
                  }
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    pending.toStatus === 'waiting_for_parts'
                      ? 'Which parts are pending?'
                      : pending.toStatus === 'waiting_for_approval'
                        ? 'What approval is needed?'
                        : 'Optional workshop note'
                  }
                />

                {pending.toStatus === 'delivered' && (
                  <Input
                    label="Odometer out *"
                    type="number"
                    min={0}
                    value={odometerOut}
                    onChange={(e) => setOdometerOut(e.target.value)}
                    placeholder="Reading at delivery"
                  />
                )}

                {formError && <p className="text-sm text-danger-500">{formError}</p>}
              </div>

              <div className="flex justify-end gap-2 border-t border-steel-100 px-5 py-3">
                <Button
                  variant="secondary"
                  type="button"
                  onClick={() => setPending(null)}
                  disabled={statusMut.isPending}
                >
                  Cancel
                </Button>
                <Button type="button" onClick={submitMove} disabled={statusMut.isPending}>
                  {statusMut.isPending ? 'Updating…' : 'Confirm move'}
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}

function BoardColumn({
  status,
  cards,
  canWrite,
  isOver,
  draggingId,
}: {
  status: JobCardStatus
  cards: RepairOrder[]
  canWrite: boolean
  isOver: boolean
  draggingId: string | null
}) {
  const { setNodeRef, isOver: isDroppableOver } = useDroppable({
    id: columnId(status),
    data: { type: 'column', status },
    disabled: !canWrite,
  })

  const highlight = isOver || isDroppableOver

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex w-72 shrink-0 flex-col rounded-lg border bg-steel-50/80 p-3 transition',
        highlight
          ? 'border-accent-500 bg-amber-50/70 ring-2 ring-accent-500/30'
          : 'border-steel-200',
      )}
    >
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-steel-600">
          {JOB_STATUS_LABELS[status]}
        </p>
        <Badge tone="slate">{cards.length}</Badge>
      </div>
      <div className="min-h-24 flex-1 space-y-2">
        {cards.map((ro) => (
          <DraggableJobCard
            key={ro.id}
            ro={ro}
            canWrite={canWrite}
            isDragging={draggingId === ro.id}
          />
        ))}
        {cards.length === 0 && (
          <p
            className={cn(
              'rounded-md border border-dashed px-3 py-6 text-center text-xs',
              highlight
                ? 'border-accent-500 text-amber-800'
                : 'border-steel-200 text-steel-400',
            )}
          >
            {canWrite ? 'Drop jobs here' : 'No jobs'}
          </p>
        )}
      </div>
    </div>
  )
}

function DraggableJobCard({
  ro,
  canWrite,
  isDragging,
}: {
  ro: RepairOrder
  canWrite: boolean
  isDragging: boolean
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging: dragging } =
    useDraggable({
      id: ro.id,
      data: { type: 'card', status: ro.status, ro },
      disabled: !canWrite,
    })

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(isDragging || dragging ? 'opacity-30' : 'opacity-100')}
    >
      <JobCard
        ro={ro}
        canWrite={canWrite}
        dragHandleProps={{ ...listeners, ...attributes }}
      />
    </div>
  )
}

function JobCard({
  ro,
  canWrite,
  dragHandleProps,
  overlay,
}: {
  ro: RepairOrder
  canWrite?: boolean
  dragHandleProps?: Record<string, unknown>
  overlay?: boolean
}) {
  return (
    <div
      className={cn(
        'rounded-md border border-steel-200 bg-white p-3 shadow-sm',
        overlay && 'scale-[1.02] shadow-xl ring-2 ring-accent-500/40',
      )}
    >
      <div className="flex items-start gap-2">
        {canWrite && (
          <button
            type="button"
            className="mt-0.5 cursor-grab touch-none rounded p-0.5 text-steel-400 hover:bg-steel-100 hover:text-steel-700 active:cursor-grabbing"
            aria-label={`Drag ${ro.roNumber}`}
            {...dragHandleProps}
          >
            <GripVertical className="h-4 w-4" />
          </button>
        )}
        <Link
          to={`/repair-orders/${ro.id}`}
          className="min-w-0 flex-1 no-underline"
          onClick={(e) => {
            if (overlay) e.preventDefault()
          }}
        >
          <p className="font-mono text-xs text-steel-500">{ro.roNumber}</p>
          <p className="mt-1 text-sm font-medium text-steel-900">
            {ro.advisorName || 'Unassigned advisor'}
          </p>
          <p className="mt-1 text-xs text-steel-500">
            {ro.serviceType || 'Service'} · {ro.percentComplete}%
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {ro.customerWaiting && <Badge tone="orange">Waiting</Badge>}
            {ro.isWarranty && <Badge tone="blue">Warranty</Badge>}
            {ro.isBackJob && <Badge tone="orange">Comeback</Badge>}
            {ro.priority && ro.priority !== 'normal' && (
              <Badge
                tone={
                  ro.priority === 'urgent' || ro.priority === 'high' ? 'red' : 'slate'
                }
              >
                {ro.priority}
              </Badge>
            )}
          </div>
        </Link>
      </div>
    </div>
  )
}
