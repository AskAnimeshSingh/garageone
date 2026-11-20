import { useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  listInspections,
  listRepairOrders,
  updateInspection,
  updateJobStatus,
} from '@/shared/api/workshopApi'
import { useAuthStore } from '@/shared/stores/authStore'
import { userCanOpenQcPortal } from '@/shared/utils/roleAccess'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Badge } from '@/shared/components/ui/Badge'
import { Button } from '@/shared/components/ui/Button'
import { JOB_STATUS_LABELS } from '@/shared/types'
import { getApiErrorMessage } from '@/shared/api/http'

export function QcPortalPage() {
  const user = useAuthStore((s) => s.user)
  const qcClient = useQueryClient()
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')

  const { data: orders = [], isLoading: loadingRo } = useQuery({
    queryKey: ['repair-orders', 'portal-qc'],
    queryFn: () => listRepairOrders(),
  })

  const { data: inspections = [], isLoading: loadingInsp } = useQuery({
    queryKey: ['inspections', 'portal-qc'],
    queryFn: listInspections,
  })

  const queue = useMemo(() => {
    const readyRos = orders.filter(
      (ro) =>
        ro.status === 'waiting_for_approval' ||
        ro.status === 'ready_for_delivery',
    )
    const pendingInsp = inspections.filter((i) => !i.signed)
    return { readyRos, pendingInsp }
  }, [orders, inspections])

  const passRo = useMutation({
    mutationFn: (id: string) => updateJobStatus(id, 'ready_for_delivery'),
    onSuccess: () => {
      void qcClient.invalidateQueries({ queryKey: ['repair-orders'] })
      setMsg('Repair order marked ready for delivery')
      setError('')
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const failRo = useMutation({
    mutationFn: (id: string) => updateJobStatus(id, 'ongoing'),
    onSuccess: () => {
      void qcClient.invalidateQueries({ queryKey: ['repair-orders'] })
      setMsg('Sent back to workshop floor')
      setError('')
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const signInspection = useMutation({
    mutationFn: ({ id, pass }: { id: string; pass: boolean }) =>
      updateInspection(id, { signed: pass }),
    onSuccess: () => {
      void qcClient.invalidateQueries({ queryKey: ['inspections'] })
      setMsg('Inspection QC recorded')
      setError('')
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  if (!userCanOpenQcPortal(user)) {
    return <Navigate to="/" replace />
  }

  const loading = loadingRo || loadingInsp

  return (
    <div>
      <PageHeader
        title="QC portal"
        subtitle="Quality checks for inspections and delivery-ready jobs"
      />
      {error && <p className="mb-2 text-sm text-danger-500">{error}</p>}
      {msg && <p className="mb-2 text-sm text-emerald-600">{msg}</p>}

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Repair orders for QC">
          {loading ? (
            <p className="text-sm text-steel-500">Loading…</p>
          ) : queue.readyRos.length === 0 ? (
            <p className="text-sm text-steel-500">No ROs waiting for QC.</p>
          ) : (
            <ul className="divide-y divide-steel-100">
              {queue.readyRos.map((ro) => (
                <li
                  key={ro.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <Link
                      to={`/repair-orders/${ro.id}`}
                      className="font-medium text-[var(--app-primary)] hover:underline"
                    >
                      {ro.roNumber}
                    </Link>
                    <p className="text-xs text-steel-500">
                      <Badge>{JOB_STATUS_LABELS[ro.status]}</Badge>
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      type="button"
                      disabled={passRo.isPending}
                      onClick={() => passRo.mutate(ro.id)}
                    >
                      Pass
                    </Button>
                    <Button
                      size="sm"
                      type="button"
                      variant="secondary"
                      disabled={failRo.isPending}
                      onClick={() => failRo.mutate(ro.id)}
                    >
                      Fail
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Inspections awaiting sign-off">
          {loading ? (
            <p className="text-sm text-steel-500">Loading…</p>
          ) : queue.pendingInsp.length === 0 ? (
            <p className="text-sm text-steel-500">All inspections signed.</p>
          ) : (
            <ul className="divide-y divide-steel-100">
              {queue.pendingInsp.map((insp) => (
                <li
                  key={insp.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <Link
                      to={`/inspections/${insp.id}`}
                      className="font-medium text-[var(--app-primary)] hover:underline"
                    >
                      {insp.inspectionNumber}
                    </Link>
                    <p className="text-xs text-steel-500">RO {insp.repairOrderId}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      type="button"
                      disabled={signInspection.isPending}
                      onClick={() => signInspection.mutate({ id: insp.id, pass: true })}
                    >
                      Pass
                    </Button>
                    <Button
                      size="sm"
                      type="button"
                      variant="secondary"
                      disabled={signInspection.isPending}
                      onClick={() =>
                        signInspection.mutate({ id: insp.id, pass: false })
                      }
                    >
                      Fail
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}