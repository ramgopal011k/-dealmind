import { useState } from 'react'
import { ArrowRight, CheckCircle2, Eye, EyeOff, Fingerprint, LockKeyhole, Mail, ShieldCheck } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../auth/supabase'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function authErrorMessage(error) {
  const message = error?.message || 'Something went wrong. Please try again.'
  if (/invalid login credentials/i.test(message)) return 'That email and password combination was not recognized.'
  if (/email not confirmed/i.test(message)) return 'Confirm your email using the link we sent before signing in.'
  if (/user already registered/i.test(message)) return 'An account already exists for this email. Try signing in instead.'
  if (/password should be at least/i.test(message)) return 'Choose a longer password that meets your Supabase password policy.'
  return message
}

export default function AuthPage({ screen: forcedScreen, onRecoveryComplete }) {
  const [screen, setScreen] = useState(forcedScreen ?? 'signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const navigate = useNavigate()
  const currentScreen = forcedScreen ?? screen

  const chooseScreen = (next) => {
    setScreen(next)
    setError('')
    setNotice('')
    setPassword('')
  }

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    const cleanEmail = email.trim()
    if (currentScreen !== 'update' && !EMAIL_PATTERN.test(cleanEmail)) {
      setError('Enter a valid email address.')
      return
    }
    if (currentScreen === 'signin' && !password) {
      setError('Enter your password.')
      return
    }
    if ((currentScreen === 'signup' || currentScreen === 'update') && password.length < 8) {
      setError('Your password must be at least 8 characters.')
      return
    }

    setBusy(true)
    try {
      if (currentScreen === 'signin') {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: cleanEmail, password })
        if (authError) throw authError
        setNotice('Signed in. Opening your workspace…')
      } else if (currentScreen === 'signup') {
        const { data, error: authError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { emailRedirectTo: `${window.location.origin}/login` },
        })
        if (authError) throw authError
        if (!data.session) {
          setNotice('Account created. Check your email to confirm your address, then sign in.')
        } else {
          setNotice('Account created. Opening your workspace…')
        }
      } else if (currentScreen === 'reset') {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/login`,
        })
        if (authError) throw authError
        setNotice('If an account exists for this address, a password reset link is on its way.')
      } else {
        const { error: authError } = await supabase.auth.updateUser({ password })
        if (authError) throw authError
        onRecoveryComplete?.()
        navigate('/', { replace: true })
      }
    } catch (authError) {
      setError(authErrorMessage(authError))
    } finally {
      setBusy(false)
    }
  }

  const title = currentScreen === 'signup'
    ? 'Create your account'
    : currentScreen === 'reset'
      ? 'Reset your password'
      : currentScreen === 'update'
        ? 'Choose a new password'
        : 'Welcome back'
  const subtitle = currentScreen === 'signup'
    ? 'Start making every deal easier to understand.'
    : currentScreen === 'reset'
      ? 'We’ll email you a secure link to reset your password.'
      : currentScreen === 'update'
        ? 'Set a new password for your DealMind account.'
        : 'Sign in to pick up where your team left off.'

  return (
    <main className="relative flex min-h-dvh overflow-hidden bg-canvas">
      <div className="pointer-events-none absolute inset-0 hairline-grid opacity-40" aria-hidden="true" />
      <div className="pointer-events-none absolute -top-56 left-1/4 size-[560px] rounded-full bg-brand/10 blur-[130px]" aria-hidden="true" />
      <div className="relative mx-auto grid min-h-dvh w-full max-w-7xl items-center gap-12 px-5 py-10 md:grid-cols-[1fr_440px] md:px-12 lg:gap-20">
        <section className="hidden max-w-xl md:block">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl border border-[#34317a] bg-[#12111f] text-lg font-semibold text-brand-2">D</span>
            <span className="text-sm font-semibold tracking-tight text-ink">DealMind</span>
          </div>
          <p className="eyebrow mt-16 text-brand-2">A clearer view of every deal</p>
          <h1 className="mt-4 text-5xl font-semibold leading-[1.08] tracking-[-0.045em] text-ink lg:text-6xl">
            The next move,
            <br />
            <span className="text-ink-3">made obvious.</span>
          </h1>
          <p className="mt-6 max-w-md text-sm leading-7 text-ink-2">
            Keep customer context, risks and follow-ups together so your team can move forward with confidence.
          </p>
          <div className="mt-12 space-y-4">
            {[
              [ShieldCheck, 'Your workspace stays private'],
              [Fingerprint, 'Secure Supabase sign-in'],
              [CheckCircle2, 'A shared source of deal truth'],
            ].map(([Icon, text]) => (
              <div key={text} className="flex items-center gap-3 text-[13px] text-ink-2">
                <Icon className="size-4 text-brand-2" />
                {text}
              </div>
            ))}
          </div>
        </section>

        <section className="card relative mx-auto w-full max-w-md p-6 sm:p-8">
          <div className="mb-8 flex items-center gap-2.5 md:hidden">
            <span className="flex size-8 items-center justify-center rounded-lg border border-[#34317a] bg-[#12111f] font-semibold text-brand-2">D</span>
            <span className="text-sm font-semibold text-ink">DealMind</span>
          </div>
          <p className="eyebrow">Secure account</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-ink">{title}</h2>
          <p className="mt-2 text-[13px] leading-5 text-ink-3">{subtitle}</p>

          <form className="mt-7 space-y-4" onSubmit={submit} noValidate>
            {currentScreen !== 'update' && (
              <div>
                <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-ink-2">Email address</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoFocus
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@company.com"
                    className="field h-11 pl-10"
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'auth-feedback' : undefined}
                  />
                </div>
              </div>
            )}

            {currentScreen !== 'reset' && (
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label htmlFor="auth-password" className="text-xs font-medium text-ink-2">
                    {currentScreen === 'update' ? 'New password' : 'Password'}
                  </label>
                  {currentScreen === 'signin' && (
                    <button type="button" onClick={() => chooseScreen('reset')} className="text-[11px] font-medium text-brand-2 hover:underline">
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
                  <input
                    id="auth-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={currentScreen === 'signin' ? 'current-password' : 'new-password'}
                    required
                    minLength={currentScreen === 'signin' ? undefined : 8}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="At least 8 characters"
                    className="field h-11 pr-10 pl-10"
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'auth-feedback' : 'password-hint'}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-ink-3 hover:text-ink"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                <p id="password-hint" className="mt-1.5 text-[10.5px] text-ink-3">
                  {currentScreen === 'signin' ? 'Enter your account password.' : 'Use at least 8 characters.'}
                </p>
              </div>
            )}

            {error && <p id="auth-feedback" role="alert" className="rounded-md border border-bad/30 bg-bad/10 px-3 py-2 text-xs leading-5 text-[#ff9da8]">{error}</p>}
            {notice && <p role="status" className="rounded-md border border-good/25 bg-good/10 px-3 py-2 text-xs leading-5 text-[#75e7b5]">{notice}</p>}

            <button type="submit" disabled={busy} className="btn btn-primary h-11 w-full text-[13px]">
              {busy ? 'Please wait…' : currentScreen === 'signin' ? 'Sign in' : currentScreen === 'signup' ? 'Create account' : currentScreen === 'reset' ? 'Send reset link' : 'Save new password'}
              {!busy && <ArrowRight className="size-4" />}
            </button>
          </form>

          <div className="mt-6 border-t border-line pt-5 text-center text-xs text-ink-3">
            {currentScreen === 'signup' ? (
              <>Already have an account? <button type="button" onClick={() => chooseScreen('signin')} className="font-medium text-brand-2 hover:underline">Sign in</button></>
            ) : currentScreen === 'reset' ? (
              <button type="button" onClick={() => chooseScreen('signin')} className="font-medium text-brand-2 hover:underline">Back to sign in</button>
            ) : currentScreen === 'update' ? (
              <span>Your password will be updated securely.</span>
            ) : (
              <>New to DealMind? <button type="button" onClick={() => chooseScreen('signup')} className="font-medium text-brand-2 hover:underline">Create an account</button></>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
