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
import { useBranding } from '@/shared/hooks/useBranding'

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
  totp: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

export function LoginPage() {
  const login = useAuthStore((s) => s.login)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const userRole = useAuthStore((s) => s.user?.role)
  const navigate = useNavigate()
  const {
    appName,
    tagline,
    loginLogoSrc,
    loginHeroSrc,
    branding,
    sloganWorkshop,
  } = useBranding()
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

  const homeForRole = (role?: string) =>
    role === 'super_admin' ? '/admin' : '/'

  if (isAuthenticated) return <Navigate to={homeForRole(userRole)} replace />

  const onSubmit = handleSubmit(async (values) => {
    setError('')
    setLoading(true)
    try {
      await login(
        values.email.trim().toLowerCase(),
        values.password,
        values.totp?.trim() || undefined,
      )
      const role = useAuthStore.getState().user?.role
      navigate(homeForRole(role), { replace: true })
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

  const heroSrc = loginHeroSrc || '/login-hero.jpg'

  return (
    <div className="relative min-h-screen bg-steel-50 text-steel-900">
      {branding.maintenanceMode && (
        <div className="relative z-20 border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">
          {branding.maintenanceMessage || 'System under maintenance.'}
        </div>
      )}

      <div className="grid min-h-screen lg:grid-cols-2">
        {/* Half-screen workshop photo */}
        <aside className="relative hidden min-h-[42vh] overflow-hidden lg:block lg:min-h-screen">
          <img
            src={heroSrc}
            alt=""
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-steel-950/85 via-steel-950/25 to-steel-950/20" />
          <div className="absolute inset-x-0 bottom-0 p-8 text-white xl:p-10">
            <p className="max-w-md text-lg font-semibold leading-snug tracking-tight xl:text-xl">
              {sloganWorkshop}
            </p>
          </div>
        </aside>

        {/* Half-screen login */}
        <main className="relative flex flex-col justify-center px-6 py-10 sm:px-10 lg:px-14 xl:px-20">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.035]"
            style={{
              backgroundImage:
                'radial-gradient(circle at 1px 1px, #16242f 1px, transparent 0)',
              backgroundSize: '22px 22px',
            }}
          />

          <div className="relative mx-auto w-full max-w-md">
            <div className="mb-8 flex items-center gap-4">
              {loginLogoSrc ? (
                <img
                  src={loginLogoSrc}
                  alt={appName}
                  className="h-20 w-20 rounded-xl object-contain bg-steel-100 p-1.5 sm:h-24 sm:w-24"
                />
              ) : (
                <span
                  className="flex h-20 w-20 items-center justify-center rounded-xl text-white sm:h-24 sm:w-24"
                  style={{ backgroundColor: branding.primaryColor || '#f59e0b' }}
                >
                  <Wrench className="h-10 w-10 sm:h-12 sm:w-12" />
                </span>
              )}
              <div className="min-w-0">
                <p
                  className="font-mono text-sm tracking-[0.2em] uppercase sm:text-base"
                  style={{ color: branding.primaryColor || '#b45309' }}
                >
                  {appName}
                </p>
                <p className="mt-1 text-base text-steel-600 sm:text-lg">{tagline}</p>
              </div>
            </div>

            <div className="mb-6 overflow-hidden rounded-xl lg:hidden">
              <div className="relative">
                <img
                  src={heroSrc}
                  alt=""
                  className="h-48 w-full object-cover object-center sm:h-56"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-steel-950/85 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                  <p className="text-sm font-semibold leading-snug">{sloganWorkshop}</p>
                </div>
              </div>
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-steel-950 sm:text-3xl">
              Sign in
            </h1>
            <p className="mt-1 text-sm text-steel-500">
              Use your registered email and password
            </p>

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
        </main>
      </div>
    </div>
  )
}
