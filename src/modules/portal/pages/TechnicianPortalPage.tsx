import { useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  listRepairOrders,
  listTechnicians,
  updateJobStatus,
} from '@/shared/api/workshopApi'
import { useAuthStore } from '@/shared/stores/authStore'
import { userCanOpenTechnicianPortal } from '@/shared/utils/roleAccess'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Badge } from '@/shared/components/ui/Badge'
import { JOB_STATUS_LABELS, type JobCardStatus, type Technician } from '@/shared/types'
import { getApiErrorMessage } from '@/shared/api/http'
const TECH_STATUSES: JobCardStatus[] = [
  'not_started',
  'ongoing',
  'waiting_for_parts',
  'waiting_for_approval',
]

function matchTechnician(techs: Technician[], user: { email: string; name: string }) {
  const email = user.email.toLowerCase().trim()
  const byEmail = techs.find(
    (t) => (t.email ?? '').toLowerCase().trim() === email,
  )
  if (byEmail) return byEmail
  const name = user.name.toLowerCase().trim()
  return techs.find((t) => t.name.toLowerCase().trim() === name)
}

export function TechnicianPortalPage() {
  const user = useAuthStore((s) => s.user)
  const qc = useQueryClient()
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')

  const { data: techs = [] } = useQuery({
    queryKey: ['technicians', 'portal'],
    queryFn: () => listTechnicians(true),
  })

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['repair-orders', 'portal-tech'],
    queryFn: () => listRepairOrders(),
  })

  const technician = useMemo(
    () => (user ? matchTechnician(techs, user) : undefined),
    [techs, user],
  )

  const myJobs = useMemo(() => {
    if (!technician) return []
    return orders.filter(
      (ro) =>
        ro.technicianIds?.includes(technician.id) &&
        TECH_STATUSES.includes(ro.status),
    )
  }, [orders, technician])

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: JobCardStatus }) =>
      updateJobStatus(id, status),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['repair-orders'] })
      setMsg('Status updated')
      setError('')
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  if (!userCanOpenTechnicianPortal(user)) {
    return <Navigate to="/" replace />
  }

  return (
    <div>
      <PageHeader
        title="Technician portal"
        subtitle="Your assigned jobs from the workshop job board"
      />
      {error && <p className="mb-2 text-sm text-danger-500">{error}</p>}
      {msg && <p className="mb-2 text-sm text-emerald-600">{msg}</p>}

      {!technician && (
        <Card title="Technician profile">
          <p className="text-sm text-steel-600">
            No technician record matches your account email or name. Ask your
            workshop admin to link a Technician entry with{' '}
            <strong>{user?.email}</strong>.
          </p>
        </Card>
      )}

      {technician && (
        <Card title={`Hello, ${technician.name}`} className="mb-4">
          <p className="text-sm text-steel-600">
            Specialty: {technician.specialty || '—'} · Status:{' '}
            <Badge>{technician.status.replace(/_/g, ' ')}</Badge>
          </p>
        </Card>
      )}

      <Card title="My repair orders">
        {isLoading ? (
          <p className="text-sm text-steel-500">Loading…</p>
        ) : !technician ? null : myJobs.length === 0 ? (
          <p className="text-sm text-steel-500">No active jobs assigned to you.</p>
        ) : (
          <ul className="divide-y divide-steel-100">
            {myJobs.map((ro) => (
              <li key={ro.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <Link
                    to={`/repair-orders/${ro.id}`}
                    className="font-medium text-[var(--app-primary)] hover:underline"
                  >
                    {ro.roNumber}
                  </Link>
                  <p className="text-xs text-steel-500">
                    {ro.vehicleId ? `Vehicle · ${ro.percentComplete}%` : ''} ·{' '}
                    {JOB_STATUS_LABELS[ro.status]}
                  </p>
                </div>
                <div className="flex min-w-[11rem] items-center gap-2">
                  <select
                    className="w-full rounded-md border border-steel-200 bg-white px-2 py-1.5 text-sm"
                    value={ro.status}
                    onChange={(e) => {
                      const status = e.target.value as JobCardStatus
                      if (status === ro.status) return
                      statusMut.mutate({ id: ro.id, status })
                    }}
                  >
                    {TECH_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {JOB_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <p className="mt-4 text-xs text-steel-500">
        Changes sync with the main{' '}
        <Link to="/job-board" className="underline">
          job board
        </Link>
        .
      </p>
    </div>
  )
}