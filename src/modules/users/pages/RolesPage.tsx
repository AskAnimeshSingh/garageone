import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Copy, Pencil, Plus, Trash2 } from 'lucide-react'
import {
  createRole,
  deleteRole,
  duplicateRole,
  listRoles,
  updateRole,
  type RoleDefinition,
} from '@/shared/api/adminApi'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Input } from '@/shared/components/ui/Input'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { getApiErrorMessage } from '@/shared/api/http'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { useAuthStore } from '@/shared/stores/authStore'
import { PERMISSIONS, type Permission } from '@/shared/rbac/permissions'

const PERMISSION_LABELS: Record<Permission, string> = {
  'dashboard:view': 'Dashboard',
  'customers:read': 'Customers — view',
  'customers:write': 'Customers — create/edit',
  'vehicles:read': 'Vehicles — view',
  'vehicles:write': 'Vehicles — create/edit',
  'bookings:read': 'Bookings — view',
  'bookings:write': 'Bookings — create/edit',
  'repair_orders:read': 'Repair orders — view',
  'repair_orders:write': 'Repair orders — create/edit',
  'estimations:read': 'Estimations — view',
  'estimations:write': 'Estimations — create/edit',
  'inspections:read': 'Inspections — view',
  'inspections:write': 'Inspections — create/edit',
  'technicians:read': 'Mechanics — view',
  'technicians:write': 'Mechanics — create/edit',
  'parts:read': 'Parts — view',
  'parts:write': 'Parts — create/edit',
  'suppliers:read': 'Suppliers — view',
  'suppliers:write': 'Suppliers — create/edit',
  'purchase_orders:read': 'Purchase orders — view',
  'purchase_orders:write': 'Purchase orders — create/edit',
  'accounting:read': 'Accounting — view',
  'accounting:write': 'Accounting — create/edit',
  'hr:read': 'HR — view',
  'hr:write': 'HR — create/edit',
  'crm:read': 'CRM — view',
  'crm:write': 'CRM — create/edit',
  'users:read': 'Staff users — view',
  'users:write': 'Staff users — create/edit',
  'settings:security': 'Security settings',
  'platform:admin': 'Workshops & platform',
  'catalog:manage': 'Catalogs (platform)',
  'integrations:manage': 'Integrations (platform)',
  'notifications:manage': 'Notification admin',
  'privacy:manage': 'Privacy admin',
}

const PLATFORM_ONLY: Permission[] = [
  'platform:admin',
  'catalog:manage',
  'integrations:manage',
  'notifications:manage',
  'privacy:manage',
]

export function RolesPage() {
  const qc = useQueryClient()
  const { can } = usePermissions()
  const actor = useAuthStore((s) => s.user)
  const isSuperAdmin = actor?.role === 'super_admin'
  const canWrite = can('users:write')

  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const { data: roles = [], isLoading } = useQuery({
    queryKey: ['roles'],
    queryFn: listRoles,
  })

  const editablePerms = useMemo(
    () =>
      PERMISSIONS.filter((p) => {
        if (isSuperAdmin) return true
        return !PLATFORM_ONLY.includes(p)
      }),
    [isSuperAdmin],
  )

  const editing = roles.find((r) => r.id === editingId) ?? null

  useEffect(() => {
    if (editing) {
      setName(editing.name)
      setDescription(editing.description)
      setSelected(new Set(editing.permissions))
      setCreating(false)
    }
  }, [editing])

  function startCreate() {
    setEditingId(null)
    setCreating(true)
    setName('')
    setDescription('')
    setSelected(new Set(['dashboard:view', 'settings:security']))
    setError('')
  }

  function startEdit(role: RoleDefinition) {
    setCreating(false)
    setEditingId(role.id)
    setError('')
  }

  function cancelForm() {
    setCreating(false)
    setEditingId(null)
    setError('')
  }

  function togglePerm(perm: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(perm)) next.delete(perm)
      else next.add(perm)
      return next
    })
  }

  const createMut = useMutation({
    mutationFn: createRole,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['roles'] })
      cancelForm()
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const updateMut = useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: string
      name?: string
      description?: string
      permissions?: string[]
      isActive?: boolean
    }) => updateRole(id, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['roles'] })
      cancelForm()
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const duplicateMut = useMutation({
    mutationFn: duplicateRole,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['roles'] })
      setError('')
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: deleteRole,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['roles'] })
      cancelForm()
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  function submitForm(e: React.FormEvent) {
    e.preventDefault()
    const permissions = [...selected]
    if (!name.trim()) {
      setError('Role name is required')
      return
    }
    if (!permissions.length) {
      setError('Select at least one permission')
      return
    }
    if (creating) {
      createMut.mutate({
        name: name.trim(),
        description: description.trim(),
        permissions,
      })
    } else if (editingId) {
      updateMut.mutate({
        id: editingId,
        name: name.trim(),
        description: description.trim(),
        permissions,
      })
    }
  }

  const showForm = creating || Boolean(editing)

  return (
    <div>
      <PageHeader
        title="Roles & permissions"
        subtitle="Create your own roles and tick exactly what each role can do. Then assign roles on Staff users."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/users">
              <Button variant="secondary" type="button">
                Staff users
              </Button>
            </Link>
            {canWrite && !isSuperAdmin && (
              <Button type="button" onClick={startCreate}>
                <Plus className="h-4 w-4" />
                New role
              </Button>
            )}
          </div>
        }
      />

      {error && <p className="mb-3 text-sm text-danger-500">{error}</p>}

      {isSuperAdmin && (
        <p className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Super Admin assigns Workshop Admins only. Custom roles are created by each Workshop Admin
          for their workshop staff.
        </p>
      )}

      {canWrite && showForm && (
        <Card
          title={creating ? 'Create role' : `Edit ${editing?.name ?? 'role'}`}
          className="mb-6"
        >
          <form className="space-y-4" onSubmit={submitForm}>
            <div className="grid gap-3 md:grid-cols-2">
              <Input
                label="Role name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                disabled={Boolean(editing?.isSystem)}
              />
              <Input
                label="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div>
              <p className="mb-2 text-sm font-medium text-steel-800">Permissions</p>
              <div className="grid max-h-80 gap-2 overflow-y-auto rounded-md border border-steel-200 p-3 sm:grid-cols-2 lg:grid-cols-3">
                {editablePerms.map((perm) => (
                  <label
                    key={perm}
                    className="flex cursor-pointer items-start gap-2 text-sm text-steel-700"
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={selected.has(perm)}
                      onChange={() => togglePerm(perm)}
                    />
                    <span>{PERMISSION_LABELS[perm]}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                disabled={createMut.isPending || updateMut.isPending}
              >
                {creating
                  ? createMut.isPending
                    ? 'Creating…'
                    : 'Create role'
                  : updateMut.isPending
                    ? 'Saving…'
                    : 'Save permissions'}
              </Button>
              <Button type="button" variant="secondary" onClick={cancelForm}>
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card title="Roles">
        {isLoading ? (
          <p className="text-sm text-steel-500">Loading…</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs tracking-wide text-steel-500 uppercase">
                <tr>
                  <th className="pb-2 font-medium">Role</th>
                  <th className="pb-2 font-medium">Permissions</th>
                  <th className="pb-2 font-medium">Users</th>
                  <th className="pb-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-steel-100">
                {roles.map((role) => (
                  <tr key={role.id}>
                    <td className="py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{role.name}</p>
                        {role.isSystem ? (
                          <Badge tone="blue">System</Badge>
                        ) : (
                          <Badge tone="green">Custom</Badge>
                        )}
                        {!role.isActive && <Badge tone="amber">Inactive</Badge>}
                      </div>
                      {role.description && (
                        <p className="text-xs text-steel-500">{role.description}</p>
                      )}
                    </td>
                    <td className="py-3 text-steel-700">
                      {role.permissions.length} selected
                    </td>
                    <td className="py-3">{role.userCount}</td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-1">
                        {canWrite && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => startEdit(role)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                        )}
                        {canWrite && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={duplicateMut.isPending}
                            onClick={() => duplicateMut.mutate(role.id)}
                          >
                            <Copy className="h-3.5 w-3.5" />
                            Duplicate
                          </Button>
                        )}
                        {canWrite && !role.isSystem && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={updateMut.isPending}
                            onClick={() =>
                              updateMut.mutate({
                                id: role.id,
                                isActive: !role.isActive,
                              })
                            }
                          >
                            {role.isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                        )}
                        {canWrite && !role.isSystem && (
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={deleteMut.isPending}
                            onClick={() => {
                              if (
                                confirm(
                                  `Delete role “${role.name}”? Users must be reassigned first.`,
                                )
                              ) {
                                deleteMut.mutate(role.id)
                              }
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
