import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Navigate, useNavigate } from 'react-router-dom'
import { Wrench } from 'lucide-react'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import { useAuthStore, isTwoFactorRequired } from '@/shared/stores/authStore'
import { getApiErrorMessage } from '@/shared/api/http'

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
  totp: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

export function LoginPage() {
  const login = useAuthStore((s) => s.login)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [needsTotp, setNeedsTotp] = useState(false)

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '', totp: '' },
  })

  if (isAuthenticated) return <Navigate to="/" replace />

  const onSubmit = handleSubmit(async (values) => {
    setError('')
    setLoading(true)
    try {
      await login(
        values.email.trim().toLowerCase(),
        values.password,
        values.totp?.trim() || undefined,
      )
      navigate('/', { replace: true })
    } catch (e) {
      if (isTwoFactorRequired(e)) {
        setNeedsTotp(true)
        setError('Enter the 6-digit code from your authenticator app.')
      } else {
        setError(getApiErrorMessage(e, 'Invalid email or password'))
      }
    } finally {
      setLoading(false)
    }
  })

  return (
    <div className="relative min-h-screen overflow-hidden bg-steel-950 text-white">
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 20%, #487794 0%, transparent 40%), radial-gradient(circle at 80% 0%, #b45309 0%, transparent 35%), linear-gradient(160deg, #16242f 0%, #283947 55%, #16242f 100%)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'repeating-linear-gradient(90deg, transparent, transparent 24px, #fff 25px), repeating-linear-gradient(0deg, transparent, transparent 24px, #fff 25px)',
        }}
      />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col justify-center gap-10 px-6 py-12 lg:flex-row lg:items-center lg:gap-16">
        <div className="max-w-xl flex-1">
          <div className="mb-6 inline-flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-md bg-accent-500 text-white">
              <Wrench className="h-5 w-5" />
            </span>
            <div>
              <p className="font-mono text-xs tracking-[0.2em] text-steel-300 uppercase">GarageOne</p>
              <p className="text-sm text-steel-200">Workshop Management System</p>
            </div>
          </div>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            Admin control for the full workshop lifecycle
          </h1>
          <p className="mt-4 max-w-lg text-base text-steel-300">
            Sign in with your GarageOne account to manage bookings, repair orders, inventory, and
            workshop operations.
          </p>
        </div>

        <div className="w-full max-w-md rounded-xl border border-white/10 bg-white/95 p-6 text-steel-900 shadow-2xl backdrop-blur">
          <h2 className="text-xl font-semibold">Sign in</h2>
          <p className="mt-1 text-sm text-steel-500">Use your registered email and password</p>

          <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
            <Input
              label="Email"
              type="email"
              autoComplete="username"
              placeholder="you@company.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              error={errors.password?.message}
              {...register('password')}
            />
            {(needsTotp || Boolean(getValues('totp'))) && (
              <Input
                label="Authenticator code (2FA)"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                error={errors.totp?.message}
                {...register('totp')}
              />
            )}
            {error && <p className="text-sm text-danger-500">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
