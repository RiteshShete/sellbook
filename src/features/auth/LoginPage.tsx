import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Button, Input, Skeleton } from '../../components/ui'
import { AuthLayout, authFooterLink } from './components/AuthLayout'
import { signInWithId } from './authActions'
import { Captcha, captchaRequired } from './components/Captcha'
import { GoogleButton } from './components/GoogleButton'
import { parseLoginId, type LoginId } from './loginId'
import type { LoginErrors } from './schemas'
import { useAuth } from './useAuth'

/** Only allow in-app paths as a post-login target (no open redirects). */
function safeTarget(from: unknown): string {
  return typeof from === 'string' &&
    from.startsWith('/') &&
    !from.startsWith('//') &&
    from !== '/login'
    ? from
    : '/'
}

export function LoginPage() {
  const { status, client } = useAuth()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<LoginErrors>({})
  const [captcha, setCaptcha] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  const login = useMutation({
    mutationFn: (v: { id: LoginId; password: string }) => signInWithId(client, v.id, v.password, captcha ?? undefined),
    // A check token works once: get a fresh one after every try.
    onSettled: () => {
      setCaptcha(null)
      setAttempt((n) => n + 1)
    },
  })

  if (status === 'loading') {
    return (
      <div className="mx-auto max-w-sm p-6" role="status" aria-label="Loading">
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }
  if (status === 'signedIn') {
    const from: unknown = (location.state as { from?: unknown } | null)?.from
    return <Navigate to={safeTarget(from)} replace />
  }

  /** Typing in a field removes its error at once; Sign in re-validates and shows it again if needed. */
  function clearError(field: keyof LoginErrors) {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev))
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    // The first field takes an email or an Indian mobile number; its error key stays "email".
    const id = parseLoginId(email)
    const found: LoginErrors = {}
    if (!id) found.email = email.trim() ? 'Enter a valid email or mobile number' : 'Enter your email or mobile number'
    if (!password) found.password = 'Enter your password'
    if (captchaRequired && !captcha) found.captcha = 'Please complete the check first.'
    setErrors(found)
    if (id && password && (!captchaRequired || captcha)) login.mutate({ id, password })
  }

  return (
    <AuthLayout
      footer={
        <>
          Don’t have an account?&nbsp;
          <Link to="/signup" className={authFooterLink}>
            Sign up
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <Input
          inCard
          label="Email or mobile number"
          type="text"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            clearError('email')
          }}
          error={errors.email}
        />
        <div className="flex flex-col">
          <Input
            inCard
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              clearError('password')
            }}
            error={errors.password}
          />
          <Link to="/forgot" className="inline-flex min-h-11 items-center self-end text-sm font-medium underline underline-offset-4">
            Forgot password? Try resetting it.
          </Link>
        </div>
        <Captcha key={attempt} onToken={setCaptcha} />
        {errors.captcha && (
          <p role="alert" className="text-sm text-danger">
            {errors.captcha}
          </p>
        )}
        <Button type="submit" variant="lime" block disabled={login.isPending}>
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </Button>
        <GoogleButton returnTo="" />
      </form>
    </AuthLayout>
  )
}
