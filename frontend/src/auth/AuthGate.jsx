import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Shell from '../components/Shell'
import { ToastProvider } from '../components/primitives'
import { useConnection } from '../lib/useConnection'
import Dashboard from '../pages/Dashboard'
import Deals from '../pages/Deals'
import DealDetail from '../pages/DealDetail'
import Tasks from '../pages/Tasks'
import Intelligence from '../pages/Intelligence'
import Settings from '../pages/Settings'
import NotFound from '../pages/NotFound'
import AuthPage from '../pages/Auth'
import { connect, setAccessToken } from '../services/api'
import { supabase, supabaseConfigured, supabaseInitError } from './supabase'
import { AuthContext } from './context'

function Startup({ message = 'Preparing your workspace…' }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-5" aria-live="polite">
      <div className="text-center">
        <span className="mx-auto mb-4 block size-7 animate-spin rounded-full border-2 border-line-2 border-t-brand" />
        <p className="text-sm text-ink-2">{message}</p>
      </div>
    </main>
  )
}

function ConfigurationError() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-5 py-10">
      <section className="card w-full max-w-lg p-6 sm:p-8" role="alert">
        <p className="eyebrow text-bad">Setup required</p>
        <h1 className="mt-2 text-xl font-semibold text-ink">Supabase authentication is not configured</h1>
        <p className="mt-3 text-sm leading-6 text-ink-2">
          {supabaseInitError
            ? 'The Supabase URL or anon key could not initialize the authentication client. Verify both values, then restart or rebuild the app.'
            : 'The live API is reachable, but this app has no Supabase credentials. DealMind has not requested any protected data. Set both frontend environment variables and restart or rebuild the app.'}
        </p>
        <pre className="mt-5 overflow-x-auto rounded-lg border border-line bg-[#090a0c] p-3 font-mono text-xs leading-6 text-ink-2">
          VITE_SUPABASE_URL=https://your-project.supabase.co{'\n'}
          VITE_SUPABASE_ANON_KEY=your-public-anon-key
        </pre>
      </section>
    </main>
  )
}

function InitializationError({ onRetry }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-5">
      <section className="card w-full max-w-md p-6" role="alert">
        <h1 className="text-lg font-semibold">Could not restore your session</h1>
        <p className="mt-2 text-sm leading-6 text-ink-2">
          Supabase could not confirm your sign-in state. Check your connection and try again.
        </p>
        <button type="button" className="btn btn-primary mt-5" onClick={onRetry}>Try again</button>
      </section>
    </main>
  )
}

function ProtectedRoutes({ session }) {
  const location = useLocation()
  if (!session) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Dashboard />} />
        <Route path="deals" element={<Deals />} />
        <Route path="deals/:id" element={<DealDetail />} />
        <Route path="tasks" element={<Tasks />} />
        <Route path="intelligence" element={<Intelligence />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

function AppRoutes({ session, recovery, clearRecovery }) {
  const location = useLocation()
  const { mode } = useConnection()

  if (supabaseConfigured && recovery) {
    return <AuthPage screen="update" onRecoveryComplete={clearRecovery} />
  }
  if (!supabaseConfigured && mode === 'connecting') return <Startup />
  if (!supabaseConfigured && mode === 'live') return <ConfigurationError />
  if (supabaseConfigured && session && mode === 'connecting') return <Startup />

  if (supabaseConfigured && !session) {
    return location.pathname === '/login'
      ? <AuthPage />
      : <Navigate to="/login" replace state={{ from: location }} />
  }

  if (!supabaseConfigured && location.pathname === '/login') return <Navigate to="/" replace />
  if (supabaseConfigured && location.pathname === '/login' && session) return <Navigate to="/" replace />
  return <ProtectedRoutes session={supabaseConfigured ? session : true} />
}

function AuthCoordinator() {
  const [auth, setAuth] = useState({
    loading: supabaseConfigured,
    session: null,
    error: false,
    recovery: false,
  })

  useEffect(() => {
    connect()
  }, [])

  useEffect(() => {
    if (!supabase) {
      setAccessToken(null)
      return undefined
    }

    let active = true
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return
      setAccessToken(session?.access_token)
      setAuth((current) => ({
        ...current,
        loading: false,
        session,
        error: false,
        recovery: event === 'PASSWORD_RECOVERY' ? true : event === 'SIGNED_OUT' ? false : current.recovery,
      }))
    })

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) {
        setAuth((current) => ({ ...current, loading: false, error: true }))
        return
      }
      setAccessToken(data.session?.access_token)
      setAuth((current) => current.loading
        ? { ...current, loading: false, session: data.session, error: false }
        : current)
    }).catch(() => {
      if (active) setAuth((current) => ({ ...current, loading: false, error: true }))
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const retrySession = async () => {
    setAuth((current) => ({ ...current, loading: true, error: false }))
    const { data, error } = await supabase.auth.getSession()
    if (error) {
      setAuth((current) => ({ ...current, loading: false, error: true }))
      return
    }
    setAccessToken(data.session?.access_token)
    setAuth((current) => ({ ...current, loading: false, session: data.session, error: false }))
  }

  const signOut = async () => {
    if (!supabase) return { error: null }
    const result = await supabase.auth.signOut()
    if (!result.error) setAccessToken(null)
    return result
  }

  if (supabaseConfigured && supabaseInitError) return <ConfigurationError />
  if (supabaseConfigured && auth.loading) return <Startup message="Confirming your Supabase session…" />
  if (supabaseConfigured && auth.error) return <InitializationError onRetry={retrySession} />

  return (
    <AuthContext.Provider
      value={{
        session: auth.session,
        user: auth.session?.user ?? null,
        signOut,
        recovery: auth.recovery,
        clearRecovery: () => setAuth((current) => ({ ...current, recovery: false })),
      }}
    >
      <AppRoutes
        session={auth.session}
        recovery={auth.recovery}
        clearRecovery={() => setAuth((current) => ({ ...current, recovery: false }))}
      />
    </AuthContext.Provider>
  )
}

export default function AuthGate() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthCoordinator />
      </ToastProvider>
    </BrowserRouter>
  )
}
