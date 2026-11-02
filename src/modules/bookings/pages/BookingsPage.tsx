import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import {
  convertBookingToRo,
  listBookings,
} from '@/shared/api/workshopApi'
import { useCustomerVehicleMaps } from '@/shared/hooks/useCustomerVehicleMaps'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { useAuthStore } from '@/shared/stores/authStore'
import { fullName } from '@/shared/utils/format'
import { useState } from 'react'

export function BookingsPage() {
  const user = useAuthStore((s) => s.user)!
  const qc = useQueryClient()
  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ['bookings'],
    queryFn: listBookings,
  })
  const { getCustomer, getVehicle } = useCustomerVehicleMaps()
  const [message, setMessage] = useState('')

  const convert = useMutation({
    mutationFn: (bookingId: string) =>
      convertBookingToRo(bookingId, {
        paymentType: 'cash',
        customerWaiting: false,
        creator: user,
      }),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['bookings'] })
      qc.invalidateQueries({ queryKey: ['repair-orders'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      const wip =
        result.wipWarnings.length > 0
          ? ` WIP warning: ${result.wipWarnings.map((w) => w.roNumber).join(', ')} still open.`
          : ''
      setMessage(`Converted to ${result.repairOrder.roNumber}.${wip}`)
    },
    onError: (e: Error) => setMessage(e.message),
  })

  return (
    <div>
      <PageHeader
        title="Bookings"
        subtitle="Search customer/vehicle, schedule with advisor, then convert to RO after customer presence is confirmed."
        actions={
          <Link to="/bookings/new">
            <Button>
              <Plus className="h-4 w-4" />
              New booking
            </Button>
          </Link>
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
              <th className="px-4 py-3 font-medium">Customer / Vehicle</th>
              <th className="px-4 py-3 font-medium">Schedule</th>
              <th className="px-4 py-3 font-medium">Advisor</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-steel-100">
            {isLoading && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-steel-500">
                  Loading…
                </td>
              </tr>
            )}
            {bookings.map((b) => {
              const c = getCustomer(b.customerId)
              const v = getVehicle(b.vehicleId)
              return (
                <tr key={b.id}>
                  <td className="px-4 py-3">
                    <p className="font-mono text-xs font-medium">{b.bookingNumber}</p>
                    <p className="text-xs text-steel-500">{b.notes || '—'}</p>
                  </td>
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
                  <td className="px-4 py-3">
                    {b.status !== 'converted' && b.status !== 'cancelled' ? (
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
                    ) : (
                      <span className="text-xs text-steel-400">—</span>
                    )}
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
