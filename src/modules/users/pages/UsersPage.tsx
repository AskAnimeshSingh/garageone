import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { createStaffUser, listStaffUsers, updateStaffUser } from '@/shared/api/adminApi'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { ROLE_LABELS, type UserRole } from '@/shared/types'
import { permissionsForRole } from '@/shared/rbac/permissions'
import { getApiErrorMessage } from '@/shared/api/http'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { useState } from 'react'

const ASSIGNABLE_ROLES: UserRole[] = [
  'garage_owner',
  'service_advisor',
  'controller',
  'parts_manager',
  'accountant',
  'hr_admin',
]

const API_ROLE: Record<UserRole, string> = {
  super_admin: 'SUPER_ADMIN',
  garage_owner: 'GARAGE_OWNER',
  service_advisor: 'SERVICE_ADVISOR',
  controller: 'CONTROLLER',
  parts_manager: 'PARTS_MANAGER',
  accountant: 'ACCOUNTANT',
  hr_admin: 'HR_ADMIN',
}

export function UsersPage() {
  const qc = useQueryClient()
  const { can } = usePermissions()
  const [error, setError] = useState('')
  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: listStaffUsers,
  })

  const form = useForm({
    defaultValues: {
      name: '',
      email: '',
      password: '',
      role: 'service_advisor' as UserRole,
    },
  })

  const create = useMutation({
    mutationFn: createStaffUser,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      form.reset({ name: '', email: '', password: '', role: 'service_advisor' })
      setError('')
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const update = useMutation({
    mutationFn: ({ id, ...body }: { id: string; role?: string; isActive?: boolean }) =>
      updateStaffUser(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  return (
    <div>
      <PageHeader
        title="Staff users & roles"
        subtitle="Create admin accounts and assign roles. Permissions are granted automatically from the role matrix."
      />

      {can('users:write') && (
        <Card title="Invite staff user" className="mb-6">
          <form
            className="grid gap-3 md:grid-cols-2"
            onSubmit={form.handleSubmit((v) =>
              create.mutate({
                name: v.name,
                email: v.email,
                password: v.password,
                role: API_ROLE[v.role],
              }),
            )}
          >
            <Input label="Full name" {...form.register('name', { required: true })} />
            <Input label="Email" type="email" {...form.register('email', { required: true })} />
            <Input
              label="Temporary password"
              type="password"
              hint="Min 6 characters"
              {...form.register('password', { required: true, minLength: 6 })}
            />
            <Select
              label="Role"
              options={ASSIGNABLE_ROLES.map((r) => ({
                value: r,
                label: ROLE_LABELS[r],
              }))}
              {...form.register('role')}
            />
            <div className="md:col-span-2 rounded-md border border-steel-100 bg-steel-50 p-3 text-xs text-steel-600">
              <p className="mb-1 font-medium text-steel-800">
                Permissions for {ROLE_LABELS[form.watch('role')]}:
              </p>
              <p className="font-mono leading-relaxed">
                {permissionsForRole(form.watch('role')).join(' · ')}
              </p>
            </div>
            {error && <p className="md:col-span-2 text-sm text-danger-500">{error}</p>}
            <div className="md:col-span-2">
              <Button type="submit" disabled={create.isPending}>
                {create.isPending ? 'Creating…' : 'Create user'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card title="Branch staff">
        {isLoading ? (
          <p className="text-sm text-steel-500">Loading…</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs tracking-wide text-steel-500 uppercase">
                <tr>
                  <th className="pb-2 font-medium">User</th>
                  <th className="pb-2 font-medium">Role</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-steel-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{u.name}</p>
                        {u.isProtected && <Badge tone="orange">Protected</Badge>}
                      </div>
                      <p className="text-xs text-steel-500">{u.email}</p>
                    </td>
                    <td className="py-3">
                      {can('users:write') && !u.isProtected ? (
                        <Select
                          className="w-48"
                          value={u.role}
                          options={ASSIGNABLE_ROLES.map((r) => ({
                            value: r,
                            label: ROLE_LABELS[r],
                          }))}
                          onChange={(e) =>
                            update.mutate({
                              id: u.id,
                              role: API_ROLE[e.target.value as UserRole],
                            })
                          }
                        />
                      ) : (
                        <Badge>{ROLE_LABELS[u.role] ?? u.role}</Badge>
                      )}
                    </td>
                    <td className="py-3">
                      <Badge tone={u.isActive ? 'green' : 'slate'}>
                        {u.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="py-3">
                      {can('users:write') && !u.isProtected ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            update.mutate({ id: u.id, isActive: !u.isActive })
                          }
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      ) : u.isProtected ? (
                        <span className="text-xs text-steel-400">Not deletable</span>
                      ) : null}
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
