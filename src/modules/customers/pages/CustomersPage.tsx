import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { listCustomers, listVehicles } from '@/shared/api/workshopApi'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { Input } from '@/shared/components/ui/Input'
import { fullName, formatDate } from '@/shared/utils/format'
import { useState } from 'react'

export function CustomersPage() {
  const [q, setQ] = useState('')
  const { data: customers = [], isLoading } = useQuery({
    queryKey: ['customers', q],
    queryFn: () => listCustomers(q),
  })
  const { data: vehicles = [] } = useQuery({ queryKey: ['vehicles'], queryFn: () => listVehicles() })

  return (
    <div>
      <PageHeader
        title="Customers"
        subtitle="Customer profiles with mobile duplicate detection, types, tags, and linked vehicles."
        actions={
          <Link to="/customers/new">
            <Button>
              <Plus className="h-4 w-4" />
              New customer
            </Button>
          </Link>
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
            {!isLoading && customers.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-steel-500">
                  No customers found.
                </td>
              </tr>
            )}
            {customers.map((c) => (
              <tr key={c.id} className="hover:bg-steel-50/70">
                <td className="px-4 py-3">
                  <Link to={`/customers/${c.id}`} className="font-medium text-steel-900 hover:underline">
                    {fullName(c.firstName, c.secondName)}
                  </Link>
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
                  <Badge tone={c.status === 'active' ? 'green' : c.status === 'blacklisted' ? 'red' : 'slate'}>
                    {c.status}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-steel-500">{formatDate(c.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
