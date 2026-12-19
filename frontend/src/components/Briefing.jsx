import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CircleDot,
  FileText,
  RefreshCw,
  Sparkles,
  Target,
} from 'lucide-react'
import { cx, formatDate, formatTime, interactionLabel } from '../lib/format'
import { Badge, ErrorState, Skeleton } from './primitives'
import { CiteChip } from './Cite'

const RISK = {
  high: { tone: 'bad', label: 'High risk' },
  medium: { tone: 'warn', label: 'Medium risk' },
  low: { tone: 'good', label: 'Low risk' },
}

const SEV_DOT = {
  critical: 'bg-bad',
  high: 'bg-[#fb9aa6]',
  medium: 'bg-warn',
  low: 'bg-ink-3',
}

const STEPS = [
  'Reading interactions…',
  'Linking concerns and objections…',
  'Checking what changed recently…',
  'Drafting recommendations…',
]

function Generating({ count }) {
  const [step, setStep] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setStep((s) => (s + 1) % STEPS.length), 1100)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="px-4 py-5">
      <div className="flex items-center gap-2 text-[11.5px] text-brand-2">
        <Sparkles className="size-3.5 animate-pulse" />
        <span className="font-medium">{STEPS[step]}</span>
      </div>
      <p className="mt-1 text-[10.5px] text-ink-3">
        Grounding on {count} recorded interaction{count === 1 ? '' : 's'}
      </p>
      <div className="mt-4 space-y-2.5">
        <Skeleton className="h-3 w-[88%]" />
        <Skeleton className="h-3 w-[72%]" />
        <Skeleton className="h-3 w-[80%]" />
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Skeleton className="h-2.5 w-24" />
          <Skeleton className="h-9" />
          <Skeleton className="h-9" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-2.5 w-24" />
          <Skeleton className="h-9" />
          <Skeleton className="h-9" />
        </div>
      </div>
    </div>
  )
}

function SectionLabel({ icon: Icon, children, count }) {
  return (
    <div className="mb-2 flex items-center gap-1.5">
      {Icon && <Icon className="size-3 text-ink-3" />}
      <h3 className="eyebrow">{children}</h3>
      {typeof count === 'number' && (
        <span className="rounded border border-line bg-[#14171b] px-1 py-px font-mono text-[9px] text-ink-3">
          {count}
        </span>
      )}
    </div>
  )
}

export default function BriefingPanel({ deal, briefing, status, error, onGenerate, onAsk, onCite }) {
  const loading = status === 'loading'
  const risk = RISK[(briefing?.riskLevel || '').toLowerCase()]
  const hasBriefing = status === 'success' && briefing
  // Map each cited interaction to its position in the numbered reference list.
  const refIndex = new Map((briefing?.references ?? []).map((ref, i) => [String(ref.interactionId), i + 1]))
  const citeLabel = (id) => {
    const number = refIndex.get(String(id))
    return number ? `[${number}]` : undefined
  }

  return (
    <section className="card relative overflow-hidden" aria-label="AI meeting briefing">
      <div
        className="pointer-events-none absolute -top-28 right-0 size-72 rounded-full bg-[#7b77ff]/8 blur-3xl"
        aria-hidden="true"
      />

      <header className="relative flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-7 items-center justify-center rounded-md border border-[#34317a] bg-[#17162b]">
            <Sparkles className="size-3.5 text-brand-2" />
          </span>
          <div>
            <h2 className="text-[12.5px] font-semibold text-ink">AI meeting briefing</h2>
            <p className="text-[10.5px] text-ink-3">
              {hasBriefing
                ? `Generated ${formatDate(briefing.generatedAt)}, ${formatTime(briefing.generatedAt)} · ${deal.interactions?.length ?? 0} interactions`
                : 'Grounded in this deal’s recorded memory'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasBriefing && risk && (
            <Badge tone={risk.tone} dot>
              {risk.label}
            </Badge>
          )}
          {hasBriefing && (
            <button type="button" onClick={onGenerate} disabled={loading} className="btn btn-ghost h-7 px-2 text-[11px]">
              <RefreshCw className={cx('size-3', loading && 'animate-spin')} />
              Regenerate
            </button>
          )}
        </div>
      </header>

      {status === 'error' ? (
        <ErrorState
          title="Briefing could not be generated"
          message={error?.message || 'The AI service did not respond.'}
          onRetry={onGenerate}
        />
      ) : loading ? (
        <Generating count={deal.interactions?.length ?? 0} />
      ) : !hasBriefing ? (
        <div className="relative px-5 py-9 text-center">
          <span className="mx-auto flex size-10 items-center justify-center rounded-lg border border-[#34317a] bg-[#17162b]">
            <Sparkles className="size-4.5 text-brand-2" />
          </span>
          <h3 className="mt-3 text-[15px] font-semibold tracking-[-0.015em] text-ink">
            Prepare me for tomorrow’s meeting
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-[12px] leading-relaxed text-ink-3">
            DealMind reads every recorded interaction on {deal.company} — concerns, postponements and open
            objections — and writes a briefing with supporting evidence.
          </p>
          <div className="mt-4 flex items-center justify-center gap-2">
            <button type="button" onClick={onGenerate} className="btn btn-primary">
              <Sparkles className="size-3.5" />
              Generate briefing
            </button>
            <button type="button" onClick={() => onAsk?.('What should I discuss in the next meeting?')} className="btn btn-ghost">
              Ask instead
              <ArrowRight className="size-3.5" />
            </button>
          </div>
          <p className="mt-3 text-[10.5px] text-ink-3">
            {deal.interactions?.length ?? 0} interactions · {deal.concerns?.length ?? 0} concerns ·{' '}
            {deal.objections?.filter((o) => o.status === 'open').length ?? 0} open objection
            {(deal.objections?.filter((o) => o.status === 'open').length ?? 0) === 1 ? '' : 's'} in memory
          </p>
        </div>
      ) : (
        <div className="relative space-y-4 px-4 py-4">
          {briefing.headline && (
            <p className="rounded-md border border-[#2b2a52] bg-[#12111f] px-3 py-2 text-[12.5px] leading-relaxed font-medium text-[#d6d4ff]">
              {briefing.headline}
            </p>
          )}

          {briefing.customerOverview && (
            <div>
              <SectionLabel icon={FileText}>Customer overview</SectionLabel>
              <p className="text-[12px] leading-[1.7] text-ink-2">{briefing.customerOverview}</p>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <SectionLabel icon={AlertTriangle} count={briefing.previousConcerns?.length}>
                Previous concerns
              </SectionLabel>
              {briefing.previousConcerns?.length ? (
                <ul className="space-y-2">
                  {briefing.previousConcerns.map((c, i) => (
                    <li key={`${c.label}-${i}`} className="rounded-md border border-line bg-[#0d0f12] px-2.5 py-2">
                      <div className="flex items-start gap-1.5">
                        <span
                          className={cx('mt-1.5 size-1.5 shrink-0 rounded-full', SEV_DOT[(c.severity || '').toLowerCase()] ?? 'bg-ink-3')}
                        />
                        <div className="min-w-0">
                          <p className="text-[11.5px] font-medium text-ink">{c.label}</p>
                          {c.detail && <p className="mt-0.5 text-[11px] leading-relaxed text-ink-3">{c.detail}</p>}
                          <div className="mt-1 flex flex-wrap items-center gap-1">
                            {(c.sourceInteractionIds ?? []).map((id) => (
                              <CiteChip key={id} id={id} label={citeLabel(id)} onClick={onCite} />
                            ))}
                            {c.status && c.status !== 'open' && <Badge tone="good">resolved</Badge>}
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11.5px] text-ink-3">No concerns have been extracted yet.</p>
              )}
            </div>

            <div>
              <SectionLabel icon={CircleDot} count={briefing.recentDevelopments?.length}>
                Recent developments
              </SectionLabel>
              {briefing.recentDevelopments?.length ? (
                <ul className="space-y-2">
                  {briefing.recentDevelopments.map((d, i) => (
                    <li key={i} className="flex gap-2 text-[11.5px] leading-relaxed text-ink-2">
                      <span className="mt-1.5 size-1 shrink-0 rounded-full bg-ink-3" />
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11.5px] text-ink-3">No recent interactions to summarise.</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <SectionLabel icon={AlertTriangle} count={briefing.unresolvedObjections?.length}>
                Unresolved objections
              </SectionLabel>
              {briefing.unresolvedObjections?.length ? (
                <ul className="space-y-1.5">
                  {briefing.unresolvedObjections.map((o, i) => (
                    <li
                      key={`${o.label}-${i}`}
                      className="rounded-md border border-[#3a2026] bg-[#17100f] px-2.5 py-2"
                    >
                      <div className="flex items-start gap-1.5">
                        <CircleDot className="mt-0.5 size-3 shrink-0 text-[#fb9aa6]" />
                        <div className="min-w-0">
                          <p className="text-[11.5px] leading-snug text-ink">{o.label}</p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {(o.sourceInteractionIds ?? []).map((id) => (
                              <CiteChip key={id} id={id} label={citeLabel(id)} onClick={onCite} />
                            ))}
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="flex items-center gap-1.5 text-[11.5px] text-[#6ee7b7]">
                  <Check className="size-3" /> No open objections on record.
                </p>
              )}
            </div>

            <div>
              <SectionLabel icon={Target} count={briefing.recommendations?.length}>
                Recommendations
              </SectionLabel>
              {briefing.recommendations?.length ? (
                <ol className="space-y-2">
                  {briefing.recommendations.map((r, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="num mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border border-[#34317a] bg-[#17162b] text-[9px] font-semibold text-brand-2">
                        {i + 1}
                      </span>
                      <p className="text-[11.5px] leading-relaxed text-ink-2">{r}</p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-[11.5px] text-ink-3">No recommendations available.</p>
              )}
            </div>
          </div>

          {briefing.suggestedQuestions?.length > 0 && (
            <div>
              <SectionLabel>Suggested questions</SectionLabel>
              <div className="flex flex-wrap gap-1.5">
                {briefing.suggestedQuestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onAsk?.(q)}
                    className="group inline-flex items-center gap-1 rounded-full border border-line bg-[#0f1216] px-2.5 py-1 text-[11px] text-ink-2 transition-colors hover:border-[#34317a] hover:bg-[#15142a] hover:text-brand-2"
                  >
                    {q}
                    <ArrowRight className="size-2.5 opacity-0 transition-opacity group-hover:opacity-100" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {briefing.references?.length > 0 && (
            <div className="border-t border-line pt-3">
              <SectionLabel icon={FileText}>Supporting interactions</SectionLabel>
              <ul className="space-y-1.5">
                {briefing.references.map((ref, i) => (
                  <li key={`${ref.interactionId}-${i}`} className="flex items-start gap-2">
                    <span className="num mt-px w-6 shrink-0 text-right text-[10.5px] font-semibold text-brand-2">
                      [{i + 1}]
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start gap-2">
                        <CiteChip id={ref.interactionId} onClick={onCite} />
                        <p className="line-clamp-2 flex-1 text-[11px] leading-relaxed text-ink-2">
                          {ref.quote ? `“${ref.quote}”` : 'Linked interaction'}
                        </p>
                      </div>
                      {ref.date && (
                        <p className="mt-0.5 pl-0.5 text-[9.5px] text-ink-3">
                          {interactionLabel(ref.type || '')} · {formatDate(ref.date)}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
