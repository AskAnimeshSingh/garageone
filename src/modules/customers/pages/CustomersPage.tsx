import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { deleteCustomer, listCustomers, listVehicles } from '@/shared/api/workshopApi'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { Input } from '@/shared/components/ui/Input'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { useWorkshopScope } from '@/shared/hooks/useWorkshopScope'
import { fullName, formatDate } from '@/shared/utils/format'
import { useState } from 'react'

export function CustomersPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const workshopScope = useWorkshopScope()
  const { can } = usePermissions()
  const canWrite = can('customers:write')
  const [q, setQ] = useState('')
  const remove = useMutation({
    mutationFn: deleteCustomer,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['customers'] }),
  })
  const { data: customers = [], isLoading } = useQuery({
    queryKey: ['customers', q, workshopScope],
    queryFn: () => listCustomers(q),
  })
  const { data: vehicles = [] } = useQuery({
    queryKey: ['vehicles', workshopScope],
    queryFn: () => listVehicles(),
  })

  return (
    <div>
      <PageHeader
        title="Customers"
        subtitle="Tap a row for full profile. Edit contact, status, and commercial details."
        actions={
          canWrite ? (
            <Link to="/customers/new">
              <Button>
                <Plus className="h-4 w-4" />
                New customer
              </Button>
            </Link>
          ) : undefined
        }
      />

      <div className="mb-4 max-w-sm">
        <Input
          placeholder="Search name, mobile, email, number…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      <div className="overflow-hidden rounded-lg border border-steel-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-steel-50 text-xs tracking-wide text-steel-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Contact</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Vehicles</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Created</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-steel-100">
            {isLoading && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-steel-500">
                  Loading…
                </td>
              </tr>
            )}
            {!isLoading && customers.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-steel-500">
                  No customers found.
                </td>
              </tr>
            )}
            {customers.map((c) => (
              <tr
                key={c.id}
                className="cursor-pointer hover:bg-steel-50/70"
                onClick={() => navigate(`/customers/${c.id}`)}
              >
                <td className="px-4 py-3">
                  <p className="font-medium text-steel-900">
                    {fullName(c.firstName, c.secondName)}
                  </p>
                  <p className="font-mono text-xs text-steel-500">{c.customerNumber}</p>
                </td>
                <td className="px-4 py-3">
                  <p>{c.mobile}</p>
                  <p className="text-xs text-steel-500">{c.email || '—'}</p>
                </td>
                <td className="px-4 py-3 capitalize">{c.type}</td>
                <td className="px-4 py-3">
                  {vehicles.filter((v) => v.customerId === c.id).length}
                </td>
                <td className="px-4 py-3">
                  <Badge
                    tone={
                      c.status === 'active'
                        ? 'green'
                        : c.status === 'blacklisted'
                          ? 'red'
                          : 'slate'
                    }
                  >
                    {c.status}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-steel-500">{formatDate(c.createdAt)}</td>
                <td
                  className="px-4 py-3 text-right"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="inline-flex gap-1">
                    <Link to={`/customers/${c.id}`}>
                      <Button size="sm" variant="secondary">
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </Button>
                    </Link>
                    {canWrite && (
                      <Link to={`/customers/${c.id}/edit`}>
                        <Button size="sm" variant="secondary">
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                      </Link>
                    )}
                    {canWrite && (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={remove.isPending}
                        onClick={() => {
                          if (
                            confirm(
                              `Deactivate customer ${fullName(c.firstName, c.secondName)}? They will be hidden from lists.`,
                            )
                          ) {
                            remove.mutate(c.id)
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
