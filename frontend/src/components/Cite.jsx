import { Link2 } from 'lucide-react'
import { cx, shortRef } from '../lib/format'

/**
 * Citation chip pointing at an interaction on the timeline. Clicking it
 * highlights and scrolls to that interaction.
 */
export function CiteChip({ id, onClick, className = '', label }) {
  if (!id) return null
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onClick?.(id)
      }}
      title={`Jump to interaction ${id}`}
      className={cx(
        'inline-flex items-center gap-1 rounded border border-line bg-[#101317] px-1.5 py-px font-mono text-[9.5px] font-medium tracking-tight text-ink-2 transition-colors hover:border-[#34317a] hover:bg-[#17162b] hover:text-brand-2',
        className,
      )}
    >
      <Link2 className="size-2.5" />
      {label ?? shortRef(id)}
    </button>
  )
}
