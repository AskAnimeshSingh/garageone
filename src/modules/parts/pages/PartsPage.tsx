import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { deletePart, listParts } from '@/shared/api/adminApi'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { useWorkshopScope } from '@/shared/hooks/useWorkshopScope'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { formatCurrency } from '@/shared/utils/format'

export function PartsPage() {
  const navigate = useNavigate()
  const workshopScope = useWorkshopScope()
  const { can } = usePermissions()
  const canWrite = can('parts:write')
  const qc = useQueryClient()
  const remove = useMutation({
    mutationFn: deletePart,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['parts'] }),
  })
  const { data: parts = [], isLoading } = useQuery({
    queryKey: ['parts', workshopScope],
    queryFn: listParts,
  })

  const lowStockCount = parts.filter((p) => p.quantity <= p.minReorderQty).length

  return (
    <div>
      <PageHeader
        title="Spare parts inventory"
        subtitle="Track stock levels, reorder points, and selling prices."
        actions={
          canWrite ? (
            <Link to="/parts/new">
              <Button>
                <Plus className="h-4 w-4" />
                New part
              </Button>
            </Link>
          ) : undefined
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
              <th className="px-4 py-3 font-medium text-right">Actions</th>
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
            {parts.map((p) => (
              <tr
                key={p.id}
                className={canWrite ? 'cursor-pointer hover:bg-steel-50/70' : 'hover:bg-steel-50/70'}
                onClick={() => canWrite && navigate(`/parts/${p.id}/edit`)}
              >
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
                <td
                  className="px-4 py-3 text-right"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="inline-flex gap-1">
                    {canWrite && (
                      <>
                        <Link to={`/parts/${p.id}/edit`}>
                          <Button size="sm" variant="secondary">
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </Button>
                        </Link>
                        <Link to={`/parts/${p.id}/edit`}>
                          <Button size="sm" variant="secondary">
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                        </Link>
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={remove.isPending}
                          onClick={() => {
                            if (confirm(`Delete part ${p.partNumber}?`)) remove.mutate(p.id)
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </>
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
