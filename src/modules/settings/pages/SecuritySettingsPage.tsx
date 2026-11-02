import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { enable2fa, setup2fa } from '@/shared/api/adminApi'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Input } from '@/shared/components/ui/Input'
import { Button } from '@/shared/components/ui/Button'
import { useAuthStore } from '@/shared/stores/authStore'
import { getApiErrorMessage } from '@/shared/api/http'

export function SecuritySettingsPage() {
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const [totp, setTotp] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const setup = useQuery({
    queryKey: ['2fa-setup'],
    queryFn: setup2fa,
    enabled: false,
  })

  const enable = useMutation({
    mutationFn: () => enable2fa(totp),
    onSuccess: () => {
      setMessage('Two-factor authentication enabled.')
      if (user) setUser({ ...user, twoFactorEnabled: true })
      setTotp('')
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  return (
    <div>
      <PageHeader
        title="Security"
        subtitle="Protect your account with TOTP two-factor authentication."
      />

      <Card title="Two-factor authentication (2FA)" className="max-w-lg">
        <p className="text-sm text-steel-600">
          Status:{' '}
          <strong>{user?.twoFactorEnabled ? 'Enabled' : 'Not enabled'}</strong>
        </p>

        {!user?.twoFactorEnabled && (
          <div className="mt-4 space-y-4">
            <Button
              type="button"
              variant="secondary"
              onClick={async () => {
                setError('')
                const result = await setup.refetch()
                if (result.error) setError(getApiErrorMessage(result.error))
              }}
              disabled={setup.isFetching}
            >
              {setup.isFetching ? 'Generating…' : 'Generate QR code'}
            </Button>

            {setup.data?.qrCodeDataUrl && (
              <div>
                <img
                  src={setup.data.qrCodeDataUrl}
                  alt="2FA QR code"
                  className="mx-auto h-48 w-48 rounded border border-steel-200"
                />
                <p className="mt-2 text-center font-mono text-xs text-steel-500">{setup.data.secret}</p>
              </div>
            )}

            <Input
              label="Verification code"
              inputMode="numeric"
              placeholder="000000"
              value={totp}
              onChange={(e) => setTotp(e.target.value)}
            />
            {error && <p className="text-sm text-danger-500">{error}</p>}
            {message && <p className="text-sm text-emerald-700">{message}</p>}
            <Button type="button" onClick={() => enable.mutate()} disabled={!totp || enable.isPending}>
              Enable 2FA
            </Button>
          </div>
        )}

        {user?.twoFactorEnabled && (
          <p className="mt-3 text-sm text-steel-500">
            2FA is active on your account. You will be prompted for a code at login.
          </p>
        )}
      </Card>
    </div>
  )
}
