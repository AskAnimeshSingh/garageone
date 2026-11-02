import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { listParts } from '@/shared/api/adminApi'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { formatCurrency } from '@/shared/utils/format'

export function PartsPage() {
  const { data: parts = [], isLoading } = useQuery({
    queryKey: ['parts'],
    queryFn: listParts,
  })

  const lowStockCount = parts.filter((p) => p.quantity <= p.minReorderQty).length

  return (
    <div>
      <PageHeader
        title="Spare parts inventory"
        subtitle="Track stock levels, reorder points, and selling prices."
        actions={
          <Link to="/parts/new">
            <Button>
              <Plus className="h-4 w-4" />
              New part
            </Button>
          </Link>
        }
      />

      {lowStockCount > 0 && (
        <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {lowStockCount} part(s) at or below minimum reorder quantity.
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-steel-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-steel-50 text-xs tracking-wide text-steel-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Part</th>
              <th className="px-4 py-3 font-medium">Stock</th>
              <th className="px-4 py-3 font-medium">Location</th>
              <th className="px-4 py-3 font-medium">Purchase</th>
              <th className="px-4 py-3 font-medium">Selling</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-steel-100">
            {isLoading && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-steel-500">
                  Loading…
                </td>
              </tr>
            )}
            {parts.map((p) => (
              <tr key={p.id} className="hover:bg-steel-50/70">
                <td className="px-4 py-3">
                  <p className="font-medium">{p.name}</p>
                  <p className="font-mono text-xs text-steel-500">{p.partNumber}</p>
                </td>
                <td className="px-4 py-3">
                  <span className="font-medium">{p.quantity}</span>
                  {p.quantity <= p.minReorderQty && (
                    <Badge tone="orange" className="ml-2">
                      Low
                    </Badge>
                  )}
                  <p className="text-xs text-steel-500">Min {p.minReorderQty}</p>
                </td>
                <td className="px-4 py-3">{p.location}</td>
                <td className="px-4 py-3">{formatCurrency(p.purchasePrice)}</td>
                <td className="px-4 py-3">{formatCurrency(p.sellingPrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
