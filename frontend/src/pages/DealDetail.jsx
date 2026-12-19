import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Building2,
  CalendarClock,
  CircleAlert,
  CircleCheck,
  CircleDot,
  Globe,
  MapPin,
  MessageSquarePlus,
  Pencil,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserRound,
  Users,
} from 'lucide-react'
import { useAsync } from '../lib/useAsync'
import { useConnection } from '../lib/useConnection'
import { deleteDeal, generateBriefing, getDeal, updateDeal } from '../services/api'
import {
  STAGES,
  STATUSES,
  cx,
  dealStatus,
  formatCompact,
  formatCurrency,
  formatDate,
  formatRelative,
  ownerName,
  severityTone,
  stageTone,
  statusTone,
} from '../lib/format'
import {
  Badge,
  EmptyState,
  ErrorState,
  Field,
  Modal,
  Skeleton,
  Spinner,
  useToast,
} from '../components/primitives'
import { CiteChip } from '../components/Cite'
import BriefingPanel from '../components/Briefing'
import Timeline from '../components/Timeline'
import AskPanel from '../components/AskPanel'

const SEV_DOT = {
  critical: 'bg-bad',
  high: 'bg-[#fb9aa6]',
  medium: 'bg-warn',
  low: 'bg-ink-3',
}

function HeaderSkeleton() {
  return (
    <div className="card p-5">
      <div className="flex items-start gap-3">
        <Skeleton className="size-11 rounded-lg" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-52" />
          <Skeleton className="h-3 w-72" />
        </div>
        <Skeleton className="h-8 w-28" />
      </div>
      <Skeleton className="mt-4 h-3 w-full max-w-2xl" />
      <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4 sm:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-9" />
        ))}
      </div>
    </div>
  )
}

function HealthRing({ score }) {
  const known = typeof score === 'number' && Number.isFinite(score)
  const pct = known ? Math.min(100, Math.max(0, score)) : 0
  const tone = !known ? 'text-ink-3' : score >= 70 ? 'text-good' : score >= 45 ? 'text-warn' : 'text-bad'
  return (
    <div className={cx('relative flex size-11 shrink-0 items-center justify-center', tone)}>
      <svg viewBox="0 0 40 40" className="size-11 -rotate-90" aria-hidden="true">
        <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="4" />
        <circle
          cx="20"
          cy="20"
          r="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          pathLength="100"
          strokeDasharray={`${known ? Math.max(2, pct) : 0} 100`}
        />
      </svg>
      <span className="num absolute text-[11px] font-semibold text-ink">{known ? Math.round(score) : '—'}</span>
    </div>
  )
}

function Stat({ label, value, hint, tone = 'neutral' }) {
  return (
    <div className="min-w-0">
      <p className="eyebrow">{label}</p>
      <p
        className={cx(
          'num mt-1 truncate text-[15px] font-semibold',
          tone === 'bad' ? 'text-[#fb9aa6]' : tone === 'good' ? 'text-[#6ee7b7]' : 'text-ink',
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 truncate text-[10px] text-ink-3">{hint}</p>}
    </div>
  )
}

function ConcernsCard({ concerns, onCite }) {
  const open = concerns.filter((c) => c.status === 'open').length
  return (
    <section className="card flex flex-col overflow-hidden">
      <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="size-3.5 text-[#fb9aa6]" />
          <h2 className="text-[12.5px] font-semibold text-ink">Customer concerns</h2>
          <span className="rounded border border-line bg-[#14171b] px-1.5 py-px font-mono text-[10px] text-ink-3">
            {open} open
          </span>
        </div>
      </header>
      {concerns.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No concerns extracted"
          description="Concerns appear here once interactions mention risks, blockers or compliance requirements."
        />
      ) : (
        <ul className="divide-y divide-line/70">
          {concerns.map((c) => (
            <li key={c.id} className="px-4 py-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2">
                  <span className={cx('mt-1.5 size-1.5 shrink-0 rounded-full', SEV_DOT[c.severity] ?? 'bg-ink-3')} />
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-ink">{c.label}</p>
                    {c.detail && <p className="mt-0.5 text-[11px] leading-relaxed text-ink-3">{c.detail}</p>}
                  </div>
                </div>
                <Badge tone={severityTone(c.severity)}>{c.severity}</Badge>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-3.5">
                {c.raisedAt && <span className="text-[9.5px] text-ink-3">raised {formatDate(c.raisedAt)}</span>}
                {(c.sourceInteractionIds ?? []).map((id) => (
                  <CiteChip key={id} id={id} onClick={onCite} />
                ))}
                {c.status !== 'open' && <Badge tone="good">resolved</Badge>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function ObjectionsCard({ objections, onCite }) {
  const sorted = [...objections].sort((a, b) => (a.status === 'open' ? -1 : 1) - (b.status === 'open' ? -1 : 1))
  const open = objections.filter((o) => o.status === 'open').length
  return (
    <section className="card flex flex-col overflow-hidden">
      <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <CircleAlert className="size-3.5 text-[#f7c46c]" />
          <h2 className="text-[12.5px] font-semibold text-ink">Objections</h2>
          <span className="rounded border border-line bg-[#14171b] px-1.5 py-px font-mono text-[10px] text-ink-3">
            {open} unresolved
          </span>
        </div>
      </header>
      {sorted.length === 0 ? (
        <EmptyState
          icon={CircleCheck}
          title="No objections on record"
          description="Objections raised in calls and emails are tracked here until they are resolved."
        />
      ) : (
        <ul className="divide-y divide-line/70">
          {sorted.map((o) => {
            const isOpen = o.status === 'open'
            return (
              <li key={o.id} className="px-4 py-2.5">
                <div className="flex items-start gap-2">
                  {isOpen ? (
                    <CircleDot className="mt-0.5 size-3.5 shrink-0 text-[#fb9aa6]" />
                  ) : (
                    <CircleCheck className="mt-0.5 size-3.5 shrink-0 text-[#6ee7b7]" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p
                      className={cx(
                        'text-[12px] leading-snug',
                        isOpen ? 'text-ink' : 'text-ink-3 line-through decoration-[#3a4048]',
                      )}
                    >
                      {o.label}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {isOpen ? <Badge tone="bad">unresolved</Badge> : <Badge tone="good">resolved</Badge>}
                      {o.owner && <span className="text-[9.5px] text-ink-3">owner {o.owner}</span>}
                      {(o.sourceInteractionIds ?? []).map((id) => (
                        <CiteChip key={id} id={id} onClick={onCite} />
                      ))}
                    </div>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function EditDealModal({ deal, onClose, onSaved }) {
  const { push } = useToast()
  const [values, setValues] = useState({
    company: deal.company || '',
    value: String(deal.value ?? ''),
    stage: deal.stage || 'Discovery',
    // Edit the recorded status, not the derived "At Risk" display status.
    status: deal.recordedStatus || deal.status || 'New',
  })
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    const company = values.company.trim()
    const numeric = Number(String(values.value).replace(/[,\s₹]/g, ''))
    if (!company) {
      setError('Company name is required.')
      return
    }
    if (!values.value || Number.isNaN(numeric) || numeric <= 0) {
      setError('Enter a deal value greater than zero.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await updateDeal(deal.id, {
        company,
        value: numeric,
        stage: values.stage,
        status: values.status,
      })
      push({ title: 'Deal updated', description: `${company} saved.`, tone: 'success' })
      onSaved?.()
    } catch (err) {
      setError(err?.message || 'Could not update the deal.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open onClose={() => !saving && onClose()} title="Edit deal" description="Update the recorded company, value, stage and status.">
      <form onSubmit={submit} noValidate>
        <div className="space-y-3.5">
          <Field label="Company name" htmlFor="edit-company">
            <input id="edit-company" className="field" value={values.company} onChange={set('company')} autoComplete="off" />
          </Field>
          <Field label="Deal value (INR)" htmlFor="edit-value">
            <input id="edit-value" className="field num" inputMode="numeric" value={values.value} onChange={set('value')} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Stage" htmlFor="edit-stage">
              <select id="edit-stage" className="field" value={values.stage} onChange={set('stage')}>
                {STAGES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Recorded status" htmlFor="edit-status">
              <select id="edit-status" className="field" value={values.status} onChange={set('status')}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {error && <p className="text-[11px] text-[#fb9aa6]">{error}</p>}
        </div>
        <div className="mt-5 flex items-center justify-end gap-2 border-t border-line pt-3.5">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? <Spinner className="size-3.5" /> : <Pencil className="size-3.5" />}
            {saving ? 'Saving…' : 'Save deal'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function DealDetailView({ id }) {
  const navigate = useNavigate()
  const { push } = useToast()
  const { isDemo, mode } = useConnection()
  const { status, data: deal, error, reload } = useAsync(() => getDeal(id), [id, mode])
  const [briefing, setBriefing] = useState({ status: 'idle', data: null, error: null })
  const [highlight, setHighlight] = useState({ id: null, key: 0 })
  const [question, setQuestion] = useState(null)
  const [tab, setTab] = useState('briefing')
  const [showEdit, setShowEdit] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const autoBriefing = useRef(false)

  const cite = useCallback((interactionId) => {
    setTab('timeline')
    setHighlight({ id: interactionId, key: Date.now() })
    setTimeout(() => document.getElementById('timeline')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
  }, [])

  const ask = useCallback((text) => {
    if (!text) return
    setQuestion({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, text })
    setTimeout(() => {
      document.getElementById('ask-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      document.querySelector('#ask-panel input')?.focus({ preventScroll: true })
    }, 60)
  }, [])

  const generate = useCallback(async () => {
    setBriefing((b) => ({ status: 'loading', data: b.data, error: null }))
    try {
      const data = await generateBriefing(id)
      setBriefing({ status: 'success', data, error: null })
    } catch (err) {
      setBriefing({ status: 'error', data: null, error: err })
    }
  }, [id])

  // In the demo workspace the local engine is instant enough to prepare the
  // briefing on arrival; live mode waits for an explicit Generate click.
  useEffect(() => {
    if (!isDemo || status !== 'success' || briefing.status !== 'idle' || autoBriefing.current) return
    autoBriefing.current = true
    generate()
  }, [isDemo, status, briefing.status, generate])

  const onSaved = useCallback(
    (saved) => {
      reload()
      if (saved?.id) {
        setTimeout(() => setHighlight({ id: saved.id, key: Date.now() }), 350)
      }
    },
    [reload],
  )

  const confirmDelete = async () => {
    setDeleting(true)
    try {
      await deleteDeal(id)
      push({ title: 'Deal deleted', description: `${deal?.company || 'Deal'} removed from the pipeline.`, tone: 'success' })
      navigate('/deals')
    } catch (err) {
      push({ title: 'Could not delete deal', description: err?.message || 'Please retry.', tone: 'error' })
      setDeleting(false)
    }
  }

  if (status === 'error' && error?.status === 404) {
    return (
      <div className="mx-auto max-w-xl pt-10">
        <div className="card">
          <EmptyState
            icon={Building2}
            title="Deal not found"
            description="This deal does not exist in the current workspace, or the backend has not seeded it yet."
            action={
              <Link to="/deals" className="btn btn-primary">
                Back to deals
              </Link>
            }
          />
        </div>
      </div>
    )
  }

  if (status === 'loading' && !deal) {
    return (
      <div className="mx-auto max-w-[1440px] space-y-3">
        <Skeleton className="h-4 w-24" />
        <HeaderSkeleton />
        <div className="grid gap-3 xl:grid-cols-12">
          <div className="space-y-3 xl:col-span-8">
            <Skeleton className="h-64" />
            <Skeleton className="h-72" />
          </div>
          <Skeleton className="h-[420px] xl:col-span-4" />
        </div>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="mx-auto max-w-xl pt-10">
        <div className="card">
          <ErrorState
            title="Could not load this deal"
            message={error?.message || 'The backend did not respond.'}
            onRetry={reload}
          />
        </div>
      </div>
    )
  }

  const interactions = deal.interactions ?? []
  const concerns = deal.concerns ?? []
  const objections = deal.objections ?? []
  const openConcerns = concerns.filter((c) => c.status === 'open').length
  const openObjections = objections.filter((o) => o.status === 'open').length
  const synced = interactions.filter((i) => i.memoryStatus === 'synced').length
  const effectiveStatus = dealStatus(deal)
  const recordedDiffers = deal.recordedStatus && deal.recordedStatus !== effectiveStatus

  const tabs = [
    { id: 'briefing', label: 'Briefing' },
    { id: 'timeline', label: 'Timeline', count: interactions.length },
    { id: 'signals', label: 'Concerns & objections', count: openConcerns + openObjections },
  ]

  return (
    <div className="mx-auto max-w-[1440px] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/deals"
          className="inline-flex items-center gap-1.5 text-[11.5px] text-ink-3 transition-colors hover:text-ink"
        >
          <ArrowLeft className="size-3.5" />
          Deals
        </Link>
        <div className="flex flex-wrap items-center gap-1.5">
          {isDemo && (
            <span className="rounded border border-line-2 bg-[#14171b] px-1.5 py-px text-[10px] font-medium tracking-wide text-ink-2 uppercase">
              Sample data
            </span>
          )}
          <span className="text-[10.5px] text-ink-3">Deal {deal.id}</span>
          <button type="button" className="btn btn-ghost h-7 px-2 text-[11px]" onClick={() => setShowEdit(true)}>
            <Pencil className="size-3" />
            Edit
          </button>
          <button
            type="button"
            className="btn btn-ghost h-7 px-2 text-[11px] text-[#fb9aa6] hover:border-[#4d2229] hover:bg-[#2a1417] hover:text-[#fb9aa6]"
            onClick={() => setShowDelete(true)}
          >
            <Trash2 className="size-3" />
            Delete
          </button>
        </div>
      </div>

      {/* header */}
      <header className="card overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4 px-4 py-4 lg:px-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-line bg-[#15181c] text-[13px] font-semibold text-ink-2">
              {deal.company.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h1 className="text-[20px] leading-tight font-semibold tracking-[-0.025em] text-ink">
                  {deal.company}
                </h1>
                <Badge tone={stageTone(deal.stage)}>{deal.stage}</Badge>
                <Badge tone={statusTone(effectiveStatus)} dot>
                  {effectiveStatus}
                </Badge>
                {recordedDiffers && (
                  <span className="text-[10px] text-ink-3" title="Stored status is not overwritten by derived risk">
                    recorded as {deal.recordedStatus}
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-3">
                {deal.industry && deal.industry !== '—' && (
                  <span className="flex items-center gap-1">
                    <Building2 className="size-3" />
                    {deal.industry}
                  </span>
                )}
                {deal.location && deal.location !== '—' && (
                  <span className="flex items-center gap-1">
                    <MapPin className="size-3" />
                    {deal.location}
                  </span>
                )}
                {deal.employees && deal.employees !== '—' && (
                  <span className="flex items-center gap-1">
                    <Users className="size-3" />
                    {deal.employees}
                  </span>
                )}
                {deal.website && (
                  <span className="flex items-center gap-1">
                    <Globe className="size-3" />
                    {deal.website}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            <p className="eyebrow">Deal value</p>
            <p className="num text-[22px] leading-none font-semibold tracking-[-0.03em] text-ink">
              {formatCurrency(deal.value, deal.currency)}
            </p>
            <div className="flex items-center gap-1.5 text-[10.5px] text-ink-3">
              <UserRound className="size-3" />
              {ownerName(deal.owner)}
            </div>
          </div>
        </div>

        {deal.summary && (
          <p className="border-t border-line px-4 py-2.5 text-[12px] leading-relaxed text-ink-2 lg:px-5">
            {deal.summary}
          </p>
        )}

        <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line px-4 py-3 sm:grid-cols-3 lg:grid-cols-5 lg:px-5">
          <div className="min-w-0">
            <p className="eyebrow">Deal health</p>
            <div className="mt-1 flex items-center gap-2">
              <HealthRing score={deal.healthScore} />
              <p className="text-[10px] leading-snug text-ink-3">
                {typeof deal.healthScore === 'number' ? 'of 100' : 'not scored yet'}
              </p>
            </div>
          </div>
          <Stat label="Interactions" value={interactions.length} hint={`${synced} synced to memory`} />
          <Stat
            label="Open concerns"
            value={openConcerns}
            hint={`${concerns.length} tracked`}
            tone={openConcerns ? 'bad' : 'good'}
          />
          <Stat
            label="Open objections"
            value={openObjections}
            hint={`${objections.length} total`}
            tone={openObjections ? 'bad' : 'good'}
          />
          <Stat
            label="Last interaction"
            value={formatRelative(deal.lastInteractionAt)}
            hint={deal.lastInteractionAt ? formatDate(deal.lastInteractionAt) : 'None recorded'}
          />
        </div>
      </header>

      {/* tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label="Deal sections" className="flex flex-wrap items-center gap-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cx(
                'inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[12px] font-medium transition-colors',
                tab === t.id
                  ? 'border-[#34317a] bg-[#1b1a33] text-brand-2'
                  : 'border-transparent text-ink-3 hover:bg-[#14171b] hover:text-ink-2',
              )}
            >
              {t.label}
              {typeof t.count === 'number' && (
                <span className="num rounded border border-line bg-[#14171b] px-1 text-[10px] text-ink-3">{t.count}</span>
              )}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            document.getElementById('ask-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            setTimeout(() => document.querySelector('#ask-panel input')?.focus({ preventScroll: true }), 250)
          }}
          className="btn btn-accent h-8 px-2.5 text-[11.5px] xl:hidden"
        >
          <Sparkles className="size-3.5" />
          Ask AI
        </button>
      </div>

      {/* body */}
      <div className="grid gap-3 xl:grid-cols-12">
        <div className="min-w-0 space-y-3 xl:col-span-8">
          {tab === 'briefing' && (
            <BriefingPanel
              deal={{ ...deal, interactions }}
              briefing={briefing.data}
              status={briefing.status}
              error={briefing.error}
              onGenerate={generate}
              onAsk={ask}
              onCite={cite}
            />
          )}

          {tab === 'timeline' && (
            <div id="timeline" className="scroll-mt-20">
              <Timeline
                dealId={deal.id}
                interactions={interactions}
                highlightId={highlight.id}
                highlightKey={highlight.key}
                onSaved={onSaved}
              />
            </div>
          )}

          {tab === 'signals' && (
            <>
              {openObjections === 0 && openConcerns === 0 && (
                <p className="flex items-center gap-1.5 px-1 text-[11.5px] text-[#6ee7b7]">
                  <CircleCheck className="size-3.5" /> No open concerns or objections on record.
                </p>
              )}
              <div className="grid gap-3 md:grid-cols-2">
                <ConcernsCard concerns={concerns} onCite={cite} />
                <ObjectionsCard objections={objections} onCite={cite} />
              </div>
            </>
          )}

          {tab !== 'briefing' && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[10.5px] text-ink-3">
              <span className="flex items-center gap-1.5">
                <CalendarClock className="size-3" />
                Created {formatDate(deal.createdAt)} · {interactions.length} interactions ·{' '}
                {formatCompact(deal.value, deal.currency)} pipeline
              </span>
              <button
                type="button"
                onClick={() => {
                  setTab('timeline')
                  setTimeout(() => {
                    document.getElementById('timeline')?.scrollIntoView({ behavior: 'smooth' })
                    document.querySelector('#timeline textarea')?.focus({ preventScroll: true })
                  }, 60)
                }}
                className="inline-flex items-center gap-1 text-ink-2 hover:text-ink"
              >
                <MessageSquarePlus className="size-3" />
                Log another interaction
              </button>
            </div>
          )}
        </div>

        <div className="min-w-0 xl:col-span-4">
          <div id="ask-panel" className="scroll-mt-20">
            <AskPanel
              key={deal.id}
              dealId={deal.id}
              company={deal.company}
              interactionCount={interactions.length}
              suggestedQuestions={briefing.data?.suggestedQuestions ?? []}
              question={question}
              onQuestionHandled={() => setQuestion(null)}
              onCite={cite}
            />
          </div>
        </div>
      </div>

      <p className="flex items-center gap-1.5 px-1 text-[10.5px] text-ink-3">
        <Sparkles className="size-3" />
        Briefings and answers are generated from recorded interactions and cite their sources. Confirm with the
        customer before acting.
      </p>

      {showEdit && (
        <EditDealModal
          deal={deal}
          onClose={() => setShowEdit(false)}
          onSaved={() => {
            setShowEdit(false)
            reload()
          }}
        />
      )}

      <Modal
        open={showDelete}
        onClose={() => !deleting && setShowDelete(false)}
        title="Delete deal"
        description="This removes the deal, its interactions and extracted signals. This cannot be undone."
        size="sm"
      >
        <p className="text-[12px] leading-relaxed text-ink-2">
          Delete <span className="font-medium text-ink">{deal.company}</span> and its {interactions.length}{' '}
          interaction{interactions.length === 1 ? '' : 's'}?
        </p>
        <div className="mt-5 flex items-center justify-end gap-2 border-t border-line pt-3.5">
          <button type="button" className="btn btn-ghost" onClick={() => setShowDelete(false)} disabled={deleting}>
            Cancel
          </button>
          <button
            type="button"
            className="btn"
            style={{ background: '#2a1417', color: '#fb9aa6', borderColor: '#4d2229' }}
            onClick={confirmDelete}
            disabled={deleting}
          >
            {deleting ? <Spinner className="size-3.5" /> : <Trash2 className="size-3.5" />}
            {deleting ? 'Deleting…' : 'Delete deal'}
          </button>
        </div>
      </Modal>
    </div>
  )
}

export default function DealDetail() {
  const { id } = useParams()
  // Keyed so tabs, briefing and composer state reset when navigating between deals.
  return <DealDetailView key={id} id={id} />
}
