import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { Pencil } from 'lucide-react'
import {
  createStaffUser,
  deleteStaffUser,
  listRoles,
  listStaffUsers,
  updateStaffUser,
  type RoleDefinition,
  type StaffUser,
} from '@/shared/api/adminApi'
import { listBranches } from '@/shared/api/platformApi'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { ROLE_LABELS, type UserRole } from '@/shared/types'
import { getApiErrorMessage } from '@/shared/api/http'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { useAuthStore } from '@/shared/stores/authStore'

type CreateForm = {
  name: string
  email: string
  password: string
  roleId: string
  branchId: string
}

type EditForm = {
  name: string
  email: string
  password: string
  roleId: string
  branchId: string
  isActive: string
}

function roleLabel(role: RoleDefinition | undefined, fallbackRole?: UserRole) {
  if (role) return role.name
  if (fallbackRole) return ROLE_LABELS[fallbackRole] ?? fallbackRole
  return '—'
}

export function UsersPage() {
  const qc = useQueryClient()
  const { can } = usePermissions()
  const actor = useAuthStore((s) => s.user)
  const actorRole = actor?.role
  const isSuperAdmin = actorRole === 'super_admin'
  const isBranchAdmin = actorRole === 'garage_owner'

  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)

  const { data: usersRaw = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: listStaffUsers,
  })
  const users = isSuperAdmin
    ? usersRaw
    : usersRaw.filter((u) => u.role !== 'super_admin')

  const { data: roles = [] } = useQuery({
    queryKey: ['roles'],
    queryFn: listRoles,
  })

  const assignableRoles = useMemo(() => {
    if (isSuperAdmin) {
      return roles.filter((r) => r.key === 'GARAGE_OWNER')
    }
    // Branch admin: system staff roles + custom (not Super Admin / Branch Admin)
    return roles.filter(
      (r) =>
        r.key !== 'SUPER_ADMIN' &&
        r.key !== 'GARAGE_OWNER' &&
        r.isActive,
    )
  }, [roles, isSuperAdmin])

  const editingUser = users.find((u) => u.id === editingId) ?? null

  const { data: branches = [] } = useQuery({
    queryKey: ['platform', 'branches'],
    queryFn: listBranches,
    enabled: isSuperAdmin && can('platform:admin'),
  })

  const form = useForm<CreateForm>({
    defaultValues: {
      name: '',
      email: '',
      password: '',
      roleId: '',
      branchId: '',
    },
  })

  const editForm = useForm<EditForm>({
    defaultValues: {
      name: '',
      email: '',
      password: '',
      roleId: '',
      branchId: '',
      isActive: 'true',
    },
  })

  useEffect(() => {
    if (!assignableRoles.length) return
    const current = form.getValues('roleId')
    if (!current || !assignableRoles.some((r) => r.id === current)) {
      form.setValue('roleId', assignableRoles[0].id)
    }
  }, [assignableRoles, form])

  useEffect(() => {
    if (!editingUser) return
    editForm.reset({
      name: editingUser.name,
      email: editingUser.email,
      password: '',
      roleId: editingUser.roleId ?? '',
      branchId: editingUser.branchId,
      isActive: editingUser.isActive ? 'true' : 'false',
    })
  }, [editingUser, editForm])

  const create = useMutation({
    mutationFn: createStaffUser,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['users'] })
      void qc.invalidateQueries({ queryKey: ['roles'] })
      form.reset({
        name: '',
        email: '',
        password: '',
        roleId: assignableRoles[0]?.id ?? '',
        branchId: '',
      })
      setError('')
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const update = useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: string
      name?: string
      email?: string
      roleId?: string
      branchId?: string
      isActive?: boolean
      password?: string
    }) => updateStaffUser(id, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['users'] })
      void qc.invalidateQueries({ queryKey: ['roles'] })
      setEditingId(null)
      setError('')
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const remove = useMutation({
    mutationFn: deleteStaffUser,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['users'] })
      void qc.invalidateQueries({ queryKey: ['roles'] })
      if (editingId) setEditingId(null)
      setError('')
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  function canEditUser(u: StaffUser) {
    if (!can('users:write') || u.isProtected) return false
    if (u.role === 'super_admin') return false
    if (isSuperAdmin) return true
    if (isBranchAdmin) {
      if (u.id === actor?.id) return true
      return u.role !== 'garage_owner'
    }
    return false
  }

  function canDeleteUser(u: StaffUser) {
    if (!can('users:write') || u.isProtected) return false
    if (u.id === actor?.id) return false
    if (u.role === 'super_admin') return false
    if (isSuperAdmin) return true
    if (isBranchAdmin) return u.role !== 'garage_owner'
    return false
  }

  const branchOptions = [
    { value: '', label: 'Select branch…' },
    ...(branches as Array<{ id: string; name: string; code?: string }>).map(
      (b) => ({
        value: b.id,
        label: b.code ? `${b.name} (${b.code})` : b.name,
      }),
    ),
  ]

  const selectedCreateRole = roles.find((r) => r.id === form.watch('roleId'))
  const selectedEditRole = roles.find((r) => r.id === editForm.watch('roleId'))

  return (
    <div>
      <PageHeader
        title={isSuperAdmin ? 'Branch admins & staff' : 'Staff users'}
        subtitle={
          isSuperAdmin
            ? 'Create and edit Branch Admins. You can view staff across branches.'
            : 'Assign system or custom roles. Create custom roles under Roles & permissions.'
        }
        actions={
          !isSuperAdmin ? (
            <Link to="/roles">
              <Button variant="secondary" type="button">
                Roles & permissions
              </Button>
            </Link>
          ) : undefined
        }
      />

      {error && <p className="mb-3 text-sm text-danger-500">{error}</p>}

      {can('users:write') && editingUser && (
        <Card title={`Edit ${editingUser.name}`} className="mb-6">
          <form
            className="grid gap-3 md:grid-cols-2"
            onSubmit={editForm.handleSubmit((v) => {
              const patch: {
                id: string
                name: string
                email: string
                isActive: boolean
                roleId?: string
                branchId?: string
                password?: string
              } = {
                id: editingUser.id,
                name: v.name.trim(),
                email: v.email.trim().toLowerCase(),
                isActive: v.isActive === 'true',
              }
              if (isSuperAdmin) {
                patch.branchId = v.branchId
              } else if (editingUser.id !== actor?.id) {
                patch.roleId = v.roleId
              }
              if (v.password.trim()) patch.password = v.password.trim()
              update.mutate(patch)
            })}
          >
            <Input
              label="Full name"
              {...editForm.register('name', { required: true })}
            />
            <Input
              label="Email"
              type="email"
              {...editForm.register('email', { required: true })}
            />
            <Input
              label="New password"
              type="password"
              hint="Leave blank to keep current password (min 6 if set)"
              {...editForm.register('password')}
            />
            {isSuperAdmin ? (
              <Select
                label="Branch"
                options={branchOptions.filter((o) => o.value)}
                {...editForm.register('branchId', { required: true })}
              />
            ) : editingUser.id !== actor?.id ? (
              <Select
                label="Role"
                options={assignableRoles.map((r) => ({
                  value: r.id,
                  label: r.isSystem ? r.name : `${r.name} (custom)`,
                }))}
                {...editForm.register('roleId', { required: true })}
              />
            ) : (
              <div className="flex items-end">
                <Badge>
                  {editingUser.roleName ??
                    ROLE_LABELS[editingUser.role] ??
                    editingUser.role}
                </Badge>
              </div>
            )}
            <Select
              label="Status"
              options={[
                { value: 'true', label: 'Active' },
                { value: 'false', label: 'Inactive' },
              ]}
              {...editForm.register('isActive')}
            />
            {!isSuperAdmin && editingUser.id !== actor?.id && selectedEditRole && (
              <div className="md:col-span-2 rounded-md border border-steel-100 bg-steel-50 p-3 text-xs text-steel-600">
                <p className="mb-1 font-medium text-steel-800">
                  {selectedEditRole.name} — {selectedEditRole.permissions.length}{' '}
                  permissions
                </p>
                <p className="text-steel-500">
                  Change checkboxes on the Roles page; they apply to everyone with this
                  role.
                </p>
              </div>
            )}
            <div className="flex flex-wrap gap-2 md:col-span-2">
              <Button type="submit" disabled={update.isPending}>
                {update.isPending ? 'Saving…' : 'Save changes'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setEditingId(null)}
              >
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}

      {can('users:write') && !editingId && (
        <Card
          title={isSuperAdmin ? 'Create Branch Admin' : 'Invite staff user'}
          className="mb-6"
        >
          <form
            className="grid gap-3 md:grid-cols-2"
            onSubmit={form.handleSubmit((v) =>
              create.mutate({
                name: v.name,
                email: v.email,
                password: v.password,
                roleId: isSuperAdmin
                  ? assignableRoles[0]?.id ?? v.roleId
                  : v.roleId,
                branchId: isSuperAdmin ? v.branchId : undefined,
              }),
            )}
          >
            <Input label="Full name" {...form.register('name', { required: true })} />
            <Input
              label="Email"
              type="email"
              {...form.register('email', { required: true })}
            />
            <Input
              label="Temporary password"
              type="password"
              hint="Min 6 characters"
              {...form.register('password', { required: true, minLength: 6 })}
            />
            {isSuperAdmin ? (
              <Select
                label="Branch *"
                options={branchOptions}
                {...form.register('branchId', { required: true })}
              />
            ) : (
              <Select
                label="Role"
                options={assignableRoles.map((r) => ({
                  value: r.id,
                  label: r.isSystem ? r.name : `${r.name} (custom)`,
                }))}
                {...form.register('roleId', { required: true })}
              />
            )}
            {isSuperAdmin && (
              <div className="md:col-span-2 rounded-md border border-steel-100 bg-steel-50 p-3 text-xs text-steel-600">
                Role is fixed to <strong>Branch Admin (Workshop Admin)</strong>.
              </div>
            )}
            {!isSuperAdmin && selectedCreateRole && (
              <div className="md:col-span-2 rounded-md border border-steel-100 bg-steel-50 p-3 text-xs text-steel-600">
                <p className="mb-1 font-medium text-steel-800">
                  {selectedCreateRole.name} — {selectedCreateRole.permissions.length}{' '}
                  permissions
                </p>
                {!selectedCreateRole.isSystem && (
                  <p>
                    Custom role — edit permissions on{' '}
                    <Link className="underline" to="/roles">
                      Roles & permissions
                    </Link>
                    .
                  </p>
                )}
              </div>
            )}
            <div className="md:col-span-2">
              <Button type="submit" disabled={create.isPending || !assignableRoles.length}>
                {create.isPending
                  ? 'Creating…'
                  : isSuperAdmin
                    ? 'Create Branch Admin'
                    : 'Create user'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card title={isSuperAdmin ? 'All staff' : 'Branch staff'}>
        {isLoading ? (
          <p className="text-sm text-steel-500">Loading…</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs tracking-wide text-steel-500 uppercase">
                <tr>
                  <th className="pb-2 font-medium">User</th>
                  <th className="pb-2 font-medium">Branch</th>
                  <th className="pb-2 font-medium">Role</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-steel-100">
                {users.map((u) => {
                  const roleDef = roles.find((r) => r.id === u.roleId)
                  return (
                    <tr
                      key={u.id}
                      className={editingId === u.id ? 'bg-amber-50/60' : undefined}
                    >
                      <td className="py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium">{u.name}</p>
                          {u.isProtected && <Badge tone="orange">Protected</Badge>}
                          {u.id === actor?.id && <Badge tone="blue">You</Badge>}
                        </div>
                        <p className="text-xs text-steel-500">{u.email}</p>
                      </td>
                      <td className="py-3 text-steel-700">{u.branchName || '—'}</td>
                      <td className="py-3">
                        <Badge>
                          {u.roleName ?? roleLabel(roleDef, u.role)}
                        </Badge>
                      </td>
                      <td className="py-3">
                        <Badge tone={u.isActive ? 'green' : 'slate'}>
                          {u.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="py-3">
                        <div className="flex flex-wrap gap-1">
                          {canEditUser(u) && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setError('')
                                setEditingId(u.id)
                                window.scrollTo({ top: 0, behavior: 'smooth' })
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                          )}
                          {canDeleteUser(u) && (
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={remove.isPending}
                              onClick={() => {
                                if (
                                  confirm(
                                    `Delete ${u.name} (${u.email}) permanently? This cannot be undone.`,
                                  )
                                ) {
                                  remove.mutate(u.id)
                                }
                              }}
                            >
                              Delete
                            </Button>
                          )}
                          {u.isProtected && (
                            <span className="text-xs text-steel-400">Protected</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
