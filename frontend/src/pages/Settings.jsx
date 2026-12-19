import { useState } from 'react'
import {
  BellOff,
  Check,
  CircleAlert,
  Database,
  Keyboard,
  RefreshCw,
  Server,
  Trash2,
  Users,
} from 'lucide-react'
import { useConnection } from '../lib/useConnection'
import { resetDemoData } from '../services/demo'
import { cx } from '../lib/format'
import { Badge, SectionCard, Spinner, useToast } from '../components/primitives'
import { useAuth } from '../auth/context'

function Row({ label, value, mono = false }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 px-4 py-2.5 last:border-b-0">
      <span className="text-[11.5px] text-ink-3">{label}</span>
      <span className={cx('text-[12px] text-ink-2', mono && 'font-mono text-[11px]')}>{value}</span>
    </div>
  )
}

export default function Settings() {
  const { mode, isDemo, isLive, configured, baseUrl, reason, retry } = useConnection()
  const { user } = useAuth()
  const { push } = useToast()
  const [testing, setTesting] = useState(false)

  const test = async () => {
    setTesting(true)
    const result = await retry()
    setTesting(false)
    push({
      title: result === 'live' ? 'Backend connected' : 'Still in interactive demo',
      description:
        result === 'live'
          ? 'Live data is now served from the API.'
          : configured
            ? 'The backend did not respond. Check that the API is running and CORS allows this origin.'
            : 'No backend URL is configured for this build; sample data stays active.',
      tone: result === 'live' ? 'success' : 'info',
    })
  }

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <div>
        <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-ink">Settings</h1>
        <p className="mt-0.5 text-[12px] text-ink-3">
          Workspace, account, data source and keyboard shortcuts.
        </p>
      </div>

      <SectionCard title="Workspace">
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="flex size-9 items-center justify-center rounded-lg border border-line bg-[#15181c] text-[11px] font-semibold text-ink-2">
            NS
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-medium text-ink">Northstar Sales</p>
            <p className="text-[11px] text-ink-3">Local workspace · sample data</p>
          </div>
          <Badge tone="neutral">Local demo</Badge>
        </div>
        <div className="border-t border-line">
          <Row label="Signed in as" value={user?.email || 'Not signed in · interactive demo'} />
          <Row label="Seats" value="Not tracked" />
          <Row label="Authentication" value={user ? 'Supabase email/password' : 'Not signed in · demo only'} />
        </div>
      </SectionCard>

      <SectionCard
        title="Backend connection"
        action={
          <Badge tone={isLive ? 'good' : isDemo ? 'warn' : 'neutral'} dot>
            {isLive ? 'Live' : isDemo ? 'Interactive demo' : 'Connecting'}
          </Badge>
        }
      >
        <div className="space-y-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <Server className="size-3.5 text-ink-3" />
            <code className="min-w-0 flex-1 truncate rounded border border-line bg-[#0a0c0e] px-2 py-1 font-mono text-[11px] text-ink-2">
              {baseUrl || 'Not configured — interactive demo'}
            </code>
            <button type="button" onClick={test} disabled={testing} className="btn btn-soft h-7 px-2 text-[11px]">
              {testing ? <Spinner className="size-3" /> : <RefreshCw className={cx('size-3', mode === 'connecting' && 'animate-spin')} />}
              Test
            </button>
          </div>

          <p className="text-[11.5px] leading-relaxed text-ink-3">
            {isLive
              ? 'Every screen is reading from the backend API. Mutations are persisted server-side.'
              : isDemo
                ? configured
                  ? `${reason || 'The API did not respond'}. The app is running on labelled fictional sample data stored in this browser, so the demo keeps working without a backend.`
                  : 'No backend URL is configured for this build, so the app is running on labelled fictional sample data stored in this browser. Set VITE_API_BASE_URL to connect a live backend.'
                : 'Checking whether the backend is reachable…'}
          </p>

          <div className="rounded-md border border-line bg-[#0a0c0e] p-2.5">
            <p className="mb-1 text-[10px] font-medium tracking-wide text-ink-3 uppercase">Frontend environment settings</p>
            <pre className="overflow-x-auto font-mono text-[10.5px] leading-relaxed text-ink-2">
              {`# frontend/.env\nVITE_API_BASE_URL=http://localhost:8000\nVITE_SUPABASE_URL=https://your-project.supabase.co\nVITE_SUPABASE_ANON_KEY=your-public-anon-key\n# optional, when the backend sets API_KEY\nVITE_API_KEY=\n\n# then restart\nnpm run dev`}
            </pre>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Demo data">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-ink">Reset sample workspace</p>
            <p className="mt-0.5 max-w-md text-[11px] leading-relaxed text-ink-3">
              Restores the sample deals, follow-ups, interactions, concerns and objections. Only affects
              demo data in this browser — the backend is never touched.
            </p>
          </div>
          <button
            type="button"
            disabled={!isDemo}
            onClick={() => {
              resetDemoData()
              push({ title: 'Demo data reset', description: 'Reloading sample workspace…', tone: 'info' })
              setTimeout(() => window.location.reload(), 400)
            }}
            className="btn btn-ghost"
          >
            <Trash2 className="size-3.5" />
            {isDemo ? 'Reset demo data' : 'Available in demo mode'}
          </button>
        </div>
      </SectionCard>

      <SectionCard title="Not implemented yet">
        <ul className="divide-y divide-line/70">
          {[
            { icon: BellOff, label: 'Notifications & alerts', detail: 'No notifications endpoint yet. The bell shows an honest empty state.' },
            { icon: Users, label: 'Team management', detail: 'Invites, roles and seat billing are out of scope for this build.' },
            { icon: CircleAlert, label: 'Manual objection resolution', detail: 'Objections are derived from interaction notes; log a resolution note ("approved", "resolved") to clear them.' },
            { icon: Database, label: 'Attachments & file storage', detail: 'Only text interactions are stored today.' },
          ].map(({ icon: Icon, label, detail }) => (
            <li key={label} className="flex items-start gap-2.5 px-4 py-2.5">
              <Icon className="mt-0.5 size-3.5 shrink-0 text-ink-3" />
              <div>
                <p className="text-[12px] text-ink-2">{label}</p>
                <p className="mt-0.5 text-[11px] text-ink-3">{detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </SectionCard>

      <SectionCard title="Keyboard shortcuts" action={<Keyboard className="size-3.5 text-ink-3" />}>
        <div className="divide-y divide-line/70">
          {[
            ['Search deals', '⌘K / Ctrl K or /'],
            ['Submit interaction', '⌘↵ / Ctrl ↵'],
            ['Close dialogs', 'Esc'],
          ].map(([label, keys]) => (
            <div key={label} className="flex items-center justify-between px-4 py-2">
              <span className="text-[11.5px] text-ink-2">{label}</span>
              <kbd className="rounded border border-line bg-[#14171b] px-1.5 py-0.5 font-mono text-[10px] text-ink-3">
                {keys}
              </kbd>
            </div>
          ))}
        </div>
      </SectionCard>

      <p className="flex items-center gap-1.5 px-1 pb-2 text-[10.5px] text-ink-3">
        <Check className="size-3" />
        DealMind frontend · React + Vite + Tailwind · API contract in docs/API_CONTRACT.md
      </p>
    </div>
  )
}
