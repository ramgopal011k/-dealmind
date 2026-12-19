import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell,
  ChevronsUpDown,
  ClipboardCheck,
  Command,
  Database,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { cx, formatCompact, formatRelative, statusTone } from '../lib/format'
import { useConnection } from '../lib/useConnection'
import { getDeals } from '../services/api'
import { resetDemoData } from '../services/demo'
import { Avatar, Badge, useToast } from './primitives'
import { useAuth } from '../auth/context'

/* -------------------------------------------------------------------- logo */

function LogoMark({ size = 26 }) {
  return (
    <span
      className="relative inline-flex items-center justify-center rounded-[7px] border border-[#34317a] bg-[#12111f]"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} fill="none">
        <path
          d="M6 18V6h5.1c4 0 6.4 2.3 6.4 6s-2.4 6-6.4 6H6Z"
          stroke="#c9c6ff"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path d="M20 6v12" stroke="#7b77ff" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
    </span>
  )
}

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/deals', label: 'Deals', icon: Users },
  { to: '/tasks', label: 'Tasks', icon: ClipboardCheck },
  { to: '/intelligence', label: 'AI Intelligence', icon: Sparkles },
]

/* ----------------------------------------------------------------- sidebar */

function SidebarContent({ onNavigate }) {
  const { isDemo, isLive, isConnecting, baseUrl, configured, retry } = useConnection()
  const { user } = useAuth()
  const accountName = user?.email || 'Guest'

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center px-3.5">
        <Link to="/" onClick={onNavigate} className="group flex items-center gap-2.5 rounded-md">
          <LogoMark />
          <span className="text-[13.5px] font-semibold tracking-[-0.015em] text-ink">DealMind</span>
        </Link>
      </div>

      <div className="px-2.5">
        <button
          type="button"
          className="flex w-full items-center gap-2.5 rounded-lg border border-line bg-[#0e1013] px-2 py-1.5 text-left transition-colors hover:border-line-2 hover:bg-[#121519]"
          aria-label="Workspace: Northstar Sales"
        >
          <span className="flex size-6 items-center justify-center rounded-[5px] bg-[#1c1f26] text-[10px] font-semibold text-ink-2">
            NS
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[12px] font-medium text-ink">Northstar Sales</span>
            <span className="block truncate text-[10.5px] text-ink-3">Enterprise workspace</span>
          </span>
          <ChevronsUpDown className="size-3.5 shrink-0 text-ink-3" />
        </button>
      </div>

      <nav className="mt-5 px-2.5" aria-label="Primary">
        <p className="eyebrow px-2 pb-1.5">Workspace</p>
        <ul className="space-y-0.5">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cx(
                    'group flex h-8 items-center gap-2.5 rounded-md px-2 text-[12.5px] transition-colors',
                    isActive
                      ? 'bg-[#191c21] font-medium text-ink'
                      : 'text-ink-2 hover:bg-[#121519] hover:text-ink',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className={cx('size-[15px]', isActive ? 'text-brand-2' : 'text-ink-3')} />
                    <span className="flex-1">{label}</span>
                    {label === 'AI Intelligence' && (
                      <span className="rounded border border-[#33306b] bg-[#1b1a33] px-1 py-px text-[9px] font-semibold tracking-wide text-brand-2">
                        AI
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-5 px-2.5">
        <p className="eyebrow px-2 pb-1.5">Account</p>
        <NavLink
          to="/settings"
          onClick={onNavigate}
          className={({ isActive }) =>
            cx(
              'flex h-8 items-center gap-2.5 rounded-md px-2 text-[12.5px] transition-colors',
              isActive ? 'bg-[#191c21] font-medium text-ink' : 'text-ink-2 hover:bg-[#121519] hover:text-ink',
            )
          }
        >
          <Settings className="size-[15px] text-ink-3" />
          Settings
        </NavLink>
      </div>

      <div className="mt-auto space-y-2 p-2.5">
        <div className="rounded-lg border border-line bg-[#0e1013] p-2.5">
          <div className="flex items-center gap-1.5">
            <span
              className={cx(
                'size-1.5 rounded-full',
                isLive ? 'bg-good' : isDemo ? 'bg-warn' : 'animate-pulse bg-ink-3',
              )}
            />
            <span className="text-[11px] font-medium text-ink-2">
              {isLive ? 'Live API connected' : isDemo ? 'Interactive demo' : 'Connecting…'}
            </span>
          </div>
          <p className="mt-1 truncate font-mono text-[10px] text-ink-3" title={baseUrl || undefined}>
            {isLive ? baseUrl.replace(/^https?:\/\//, '') : isDemo ? (configured ? 'backend unreachable' : 'sample data in this browser') : baseUrl}
          </p>
          {!isLive && configured && (
            <button
              type="button"
              onClick={() => retry()}
              className="mt-2 inline-flex items-center gap-1 text-[10.5px] font-medium text-brand-2 transition-opacity hover:opacity-80"
            >
              <RefreshCw className={cx('size-3', isConnecting && 'animate-spin')} />
              Retry connection
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 rounded-lg px-1 py-1">
          <Avatar name={accountName} size={26} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11.5px] font-medium text-ink">{accountName}</p>
            <p className="truncate text-[10px] text-ink-3">{user ? 'Supabase account' : 'Demo · not signed in'}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ topbar */

function GlobalSearch() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [deals, setDeals] = useState([])
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState(null)
  const inputRef = useRef(null)
  const wrapRef = useRef(null)
  const navigate = useNavigate()

  useEffect(() => {
    const onKey = (e) => {
      const tag = document.activeElement?.tagName
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault()
        inputRef.current?.focus()
      }
    }
    const onClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [])

  const load = async () => {
    if (deals.length || loading) return
    setLoading(true)
    setLoadError(null)
    try {
      setDeals(await getDeals())
    } catch (error) {
      setLoadError(error?.message || 'Could not load deals. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const results = query.trim()
    ? deals
        .filter((d) => d.company.toLowerCase().includes(query.trim().toLowerCase()))
        .slice(0, 5)
    : deals.slice(0, 4)

  const submit = (e) => {
    e.preventDefault()
    setOpen(false)
    navigate(query.trim() ? `/deals?search=${encodeURIComponent(query.trim())}` : '/deals')
  }

  return (
    <div ref={wrapRef} className="relative w-full max-w-sm">
      <form onSubmit={submit} role="search">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-3" />
          <input
            ref={inputRef}
            value={query}
            onFocus={() => {
              setOpen(true)
              load()
            }}
            onChange={(e) => {
              setQuery(e.target.value)
              setOpen(true)
            }}
            onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
            placeholder="Search deals, companies…"
            aria-label="Search deals"
            className="h-8 w-full rounded-md border border-line bg-[#0e1013] pr-14 pl-8 text-[12px] text-ink placeholder:text-ink-3 transition-colors hover:border-line-2 focus:border-[#3b3a7a] focus:bg-[#101317] focus:outline-none"
          />
          <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-line bg-[#15181c] px-1 py-px font-mono text-[9.5px] text-ink-3">
            ⌘K
          </kbd>
        </div>
      </form>

      {open && (
        <div className="animate-fade-up absolute top-10 left-0 z-50 w-full overflow-hidden rounded-lg border border-line-2 bg-[#101215] shadow-[0_30px_80px_-30px_rgba(0,0,0,1)]">
          <div className="flex items-center justify-between border-b border-line px-3 py-2">
            <span className="eyebrow">{query ? 'Results' : 'Recently active'}</span>
            <span className="text-[10px] text-ink-3">{loading ? 'Loading…' : `${results.length} deals`}</span>
          </div>
          {loadError ? (
            <div className="flex items-center justify-between gap-3 px-3 py-3" role="alert">
              <p className="text-[11.5px] text-[#fb9aa6]">{loadError}</p>
              <button
                type="button"
                onClick={load}
                className="shrink-0 text-[11px] font-medium text-brand-2 hover:underline"
              >
                Retry
              </button>
            </div>
          ) : results.length === 0 ? (
            <p className="px-3 py-4 text-[12px] text-ink-3">
              {loading ? 'Loading deals…' : 'No deals match that search.'}
            </p>
          ) : (
            <ul className="max-h-72 overflow-y-auto py-1">
              {results.map((d) => (
                <li key={d.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false)
                      setQuery('')
                      navigate(`/deals/${d.id}`)
                    }}
                    className="row-hover flex w-full items-center gap-2.5 px-3 py-2 text-left"
                  >
                    <span className="flex size-6 items-center justify-center rounded border border-line bg-[#161a1f] text-[9.5px] font-semibold text-ink-2">
                      {d.company.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] text-ink">{d.company}</span>
                      <span className="block truncate text-[10.5px] text-ink-3">
                        {d.stage} · {formatCompact(d.value)} · {formatRelative(d.lastInteractionAt)}
                      </span>
                    </span>
                    <Badge tone={statusTone(d.status)} dot>
                      {d.status}
                    </Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={submit}
            className="flex w-full items-center justify-between border-t border-line px-3 py-2 text-[11px] text-ink-3 transition-colors hover:bg-[#14171b] hover:text-ink-2"
          >
            <span>Search all deals</span>
            <span className="font-mono text-[10px]">↵</span>
          </button>
        </div>
      )}
    </div>
  )
}

function Notifications() {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative flex size-8 items-center justify-center rounded-md border border-transparent text-ink-2 transition-colors hover:border-line hover:bg-[#14171b] hover:text-ink"
      >
        <Bell className="size-4" />
      </button>
      {open && (
        <div className="animate-fade-up absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-lg border border-line-2 bg-[#101215] shadow-[0_30px_80px_-30px_rgba(0,0,0,1)]">
          <div className="flex items-center justify-between border-b border-line px-3 py-2">
            <span className="eyebrow">Notifications</span>
            <span className="text-[10px] text-ink-3">Not connected</span>
          </div>
          <div className="px-3 py-4">
            <p className="text-[12px] font-medium text-ink">Alerts are not wired to the backend yet</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-ink-3">
              Deal-risk and memory-sync alerts will appear here once the notifications endpoint ships. Deal
              signals are available today on the dashboard.
            </p>
            <Link
              to="/intelligence"
              onClick={() => setOpen(false)}
              className="mt-3 inline-flex text-[11.5px] font-medium text-brand-2 hover:underline"
            >
              View pipeline signals
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

function UserMenu() {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const navigate = useNavigate()
  const { push } = useToast()
  const { isDemo } = useConnection()
  const { user, signOut } = useAuth()
  const accountName = user?.email || 'Guest'

  useEffect(() => {
    if (!open) return
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Account menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-md border border-transparent p-0.5 transition-colors hover:border-line"
      >
        <Avatar name={accountName} size={27} />
      </button>
      {open && (
        <div className="animate-fade-up absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-lg border border-line-2 bg-[#101215] shadow-[0_30px_80px_-30px_rgba(0,0,0,1)]">
          <div className="flex items-center gap-2.5 border-b border-line px-3 py-3">
            <Avatar name={accountName} size={32} />
            <div className="min-w-0">
              <p className="truncate text-[12px] font-medium text-ink">{accountName}</p>
              <p className="truncate text-[10.5px] text-ink-3">{user ? 'Signed in with Supabase' : 'Demo · not signed in'}</p>
            </div>
          </div>
          <div className="p-1">
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                navigate('/settings')
              }}
              className="row-hover flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[12px] text-ink-2 hover:text-ink"
            >
              <Settings className="size-3.5" />
              Workspace settings
            </button>
            {isDemo && (
              <button
                type="button"
                onClick={() => {
                  resetDemoData()
                  push({ title: 'Demo data reset', description: 'Sample deals restored.', tone: 'info' })
                  window.location.reload()
                }}
                className="row-hover flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[12px] text-ink-2 hover:text-ink"
              >
                <Database className="size-3.5" />
                Reset demo data
              </button>
            )}
            {user && (
              <button
                type="button"
                onClick={async () => {
                  const { error } = await signOut()
                  if (error) {
                    push({ title: 'Could not sign out', description: error.message, tone: 'error' })
                    return
                  }
                  setOpen(false)
                  navigate('/login', { replace: true })
                }}
                className="row-hover flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[12px] text-ink-2 hover:text-ink"
              >
                <LogOut className="size-3.5" />
                Sign out
              </button>
            )}
          </div>
          <div className="border-t border-line px-3 py-2 text-[10.5px] text-ink-3" role="status">
            {user ? 'Session secured by Supabase' : 'Interactive demo · no account signed in'}
          </div>
        </div>
      )}
    </div>
  )
}

function Topbar({ onOpenMenu, title }) {
  const navigate = useNavigate()
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-[#08090a]/85 backdrop-blur-md">
      <div className="flex h-14 items-center gap-3 px-4 lg:px-6">
        <button
          type="button"
          onClick={onOpenMenu}
          className="-ml-1 flex size-8 items-center justify-center rounded-md text-ink-2 hover:bg-[#14171b] hover:text-ink lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="size-4.5" />
        </button>

        <div className="hidden min-w-0 items-center gap-2 lg:flex">
          <span className="text-[12.5px] font-medium text-ink-2">Northstar Sales</span>
          <span className="text-ink-3">/</span>
          <span className="truncate text-[12.5px] font-medium text-ink">{title}</span>
        </div>

        <div className="ml-auto flex flex-1 items-center justify-end gap-2 lg:flex-none">
          <div className="w-full max-w-[220px] sm:max-w-sm">
            <GlobalSearch />
          </div>
          <button type="button" onClick={() => navigate('/deals?new=1')} className="btn btn-soft hidden sm:inline-flex">
            <Plus className="size-3.5" />
            New deal
          </button>
          <Notifications />
          <UserMenu />
        </div>
      </div>
    </header>
  )
}

/* ------------------------------------------------------------------- shell */

function DemoBar() {
  const { isDemo, reason, retry, mode, configured } = useConnection()
  const { push } = useToast()
  const [retrying, setRetrying] = useState(false)

  if (!isDemo) return null

  return (
    <div className="border-b border-line bg-[#0d0f12]">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-1.5 lg:px-6">
        <span className="text-[11px] font-medium text-brand-2">Interactive demo</span>
        <span className="text-[11px] text-ink-3">
          {configured && reason
            ? 'Backend unreachable — showing sample data saved in this browser.'
            : 'Sample data is stored in this browser only.'}
        </span>
        <button
          type="button"
          onClick={() => {
            resetDemoData()
            push({ title: 'Demo data reset', description: 'Sample deals restored.', tone: 'info' })
            setTimeout(() => window.location.reload(), 250)
          }}
          className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-ink-2 transition-colors hover:text-ink"
        >
          <Database className="size-3" />
          Reset demo data
        </button>
        {configured && (
          <button
            type="button"
            disabled={retrying}
            onClick={async () => {
              setRetrying(true)
              await retry()
              setRetrying(false)
            }}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-2 hover:text-ink disabled:opacity-60"
          >
            <RefreshCw className={cx('size-3', (retrying || mode === 'connecting') && 'animate-spin')} />
            Retry backend
          </button>
        )}
      </div>
    </div>
  )
}

const MOBILE_NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/deals', label: 'Deals', icon: Users },
  { to: '/tasks', label: 'Tasks', icon: ClipboardCheck },
  { to: '/intelligence', label: 'AI', icon: Sparkles },
  { to: '/settings', label: 'Settings', icon: Settings },
]

function MobileNav() {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 border-t border-line bg-[#0a0b0d]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      {MOBILE_NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cx(
              'flex h-14 flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium transition-colors',
              isActive ? 'text-brand-2' : 'text-ink-3 hover:text-ink',
            )
          }
        >
          <Icon className="size-4" />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}

const TITLES = [
  { match: /^\/$/, title: 'Dashboard' },
  { match: /^\/deals\/[^/]+/, title: 'Deal details' },
  { match: /^\/deals/, title: 'Deals' },
  { match: /^\/tasks/, title: 'Tasks' },
  { match: /^\/intelligence/, title: 'AI Intelligence' },
  { match: /^\/settings/, title: 'Settings' },
]

export default function Shell() {
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const title = TITLES.find((t) => t.match.test(location.pathname))?.title ?? 'DealMind'

  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo({ top: 0 })
  }, [location.pathname])

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[236px_1fr]">
      <aside className="sticky top-0 hidden h-dvh border-r border-line bg-[#0a0b0d] lg:block">
        <SidebarContent />
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div className="animate-fade-in absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={() => setMenuOpen(false)} />
          <div className="animate-fade-up absolute inset-y-0 left-0 w-[260px] border-r border-line-2 bg-[#0a0b0d]">
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="absolute top-3.5 right-2.5 z-10 rounded-md p-1 text-ink-3 hover:bg-[#16191d] hover:text-ink"
              aria-label="Close navigation"
            >
              <X className="size-4" />
            </button>
            <SidebarContent onNavigate={() => setMenuOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-h-dvh min-w-0 flex-col">
        <Topbar onOpenMenu={() => setMenuOpen(true)} title={title} />
        <DemoBar />
        <main className="min-w-0 flex-1 px-4 pt-5 pb-24 lg:px-6 lg:pt-6 lg:pb-10">
          <Outlet />
        </main>
        <footer className="hidden border-t border-line px-4 py-3 lg:block lg:px-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-ink-3">
            <span className="flex items-center gap-1.5">
              <Command className="size-3" />
              DealMind · hackathon build
            </span>
            <span className="text-[#2b3138]">·</span>
            <span>Interactions, objections and briefings are AI-assisted. Verify before external use.</span>
          </div>
        </footer>
      </div>
      <MobileNav />
    </div>
  )
}
