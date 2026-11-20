import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { convertBookingToRo, deleteBooking, listBookings } from '@/shared/api/workshopApi'
import { useCustomerVehicleMaps } from '@/shared/hooks/useCustomerVehicleMaps'
import { useWorkshopScope } from '@/shared/hooks/useWorkshopScope'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { useAuthStore } from '@/shared/stores/authStore'
import { fullName } from '@/shared/utils/format'
import { getApiErrorMessage } from '@/shared/api/http'
import { userCanSwitchWorkshops } from '@/shared/utils/workshopAccess'
import { useState } from 'react'

export function BookingsPage() {
  const user = useAuthStore((s) => s.user)!
  const workshopScope = useWorkshopScope()
  const showWorkshopCol = userCanSwitchWorkshops(user) && workshopScope === 'all'
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { can } = usePermissions()
  const canWrite = can('bookings:write')
  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ['bookings', workshopScope],
    queryFn: listBookings,
  })
  const { getCustomer, getVehicle } = useCustomerVehicleMaps()
  const [message, setMessage] = useState('')

  const remove = useMutation({
    mutationFn: deleteBooking,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bookings'] }),
    onError: (e) => setMessage(getApiErrorMessage(e)),
  })

  const convert = useMutation({
    mutationFn: (bookingId: string) =>
      convertBookingToRo(bookingId, {
        paymentType: 'cash',
        customerWaiting: false,
        creator: user,
      }),
    onSuccess: (result) => {
      void qc.invalidateQueries({ queryKey: ['bookings'] })
      void qc.invalidateQueries({ queryKey: ['repair-orders'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
      const wip =
        result.wipWarnings.length > 0
          ? ` WIP warning: ${result.wipWarnings.map((w) => w.roNumber).join(', ')} still open.`
          : ''
      setMessage(`Converted to ${result.repairOrder.roNumber}.${wip}`)
    },
    onError: (e) => setMessage(getApiErrorMessage(e)),
  })

  const colSpan = showWorkshopCol ? 7 : 6

  return (
    <div>
      <PageHeader
        title="Bookings"
        subtitle={
          showWorkshopCol
            ? 'All workshops. Use Workshop scope in the header to filter one branch.'
            : 'Tap a row for full detail. Edit schedule before conversion to RO.'
        }
        actions={
          canWrite ? (
            <Link to="/bookings/new">
              <Button>
                <Plus className="h-4 w-4" />
                New booking
              </Button>
            </Link>
          ) : undefined
        }
      />

      {message && (
        <div className="mb-4 rounded-md border border-steel-200 bg-white px-4 py-3 text-sm text-steel-800">
          {message}
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-steel-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-steel-50 text-xs tracking-wide text-steel-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Booking</th>
              {showWorkshopCol && (
                <th className="px-4 py-3 font-medium">Workshop</th>
              )}
              <th className="px-4 py-3 font-medium">Customer / Vehicle</th>
              <th className="px-4 py-3 font-medium">Schedule</th>
              <th className="px-4 py-3 font-medium">Advisor</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-steel-100">
            {isLoading && (
              <tr>
                <td colSpan={colSpan} className="px-4 py-8 text-steel-500">
                  Loading…
                </td>
              </tr>
            )}
            {!isLoading && bookings.length === 0 && (
              <tr>
                <td colSpan={colSpan} className="px-4 py-8 text-steel-500">
                  No bookings in this workshop scope.
                </td>
              </tr>
            )}
            {bookings.map((b) => {
              const c = getCustomer(b.customerId)
              const v = getVehicle(b.vehicleId)
              const editable = b.status !== 'converted' && b.status !== 'cancelled'
              return (
                <tr
                  key={b.id}
                  className="cursor-pointer hover:bg-steel-50/80"
                  onClick={() => navigate(`/bookings/${b.id}`)}
                >
                  <td className="px-4 py-3">
                    <p className="font-mono text-xs font-medium">{b.bookingNumber}</p>
                    <p className="text-xs text-steel-500">{b.notes || '—'}</p>
                  </td>
                  {showWorkshopCol && (
                    <td className="px-4 py-3 text-xs text-steel-700">
                      {b.branchName || '—'}
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <p>{c ? fullName(c.firstName, c.secondName) : '—'}</p>
                    <p className="text-xs text-steel-500">
                      {v?.plateNumber} · {v?.manufacturer} {v?.model}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    {b.date} · {b.time}
                  </td>
                  <td className="px-4 py-3">{b.advisorName}</td>
                  <td className="px-4 py-3">
                    <Badge
                      tone={
                        b.status === 'converted'
                          ? 'green'
                          : b.status === 'confirmed'
                            ? 'blue'
                            : 'slate'
                      }
                    >
                      {b.status}
                    </Badge>
                  </td>
                  <td
                    className="px-4 py-3 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex flex-wrap justify-end gap-1">
                      <Link to={`/bookings/${b.id}`}>
                        <Button size="sm" variant="secondary">
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                      </Link>
                      {canWrite && editable && (
                        <Link to={`/bookings/${b.id}/edit`}>
                          <Button size="sm" variant="secondary">
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                        </Link>
                      )}
                      {canWrite && editable && (
                        <Button
                          size="sm"
                          variant="accent"
                          disabled={convert.isPending}
                          onClick={() => {
                            if (
                              confirm(
                                'Confirm customer is inside the workshop and convert this booking to a Repair Order?',
                              )
                            ) {
                              convert.mutate(b.id)
                            }
                          }}
                        >
                          Convert → RO
                        </Button>
                      )}
                      {canWrite && editable && (
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={remove.isPending}
                          onClick={() => {
                            if (confirm('Cancel this booking?')) remove.mutate(b.id)
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
