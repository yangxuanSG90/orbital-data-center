import type { ReactNode } from 'react'

// Layout + chip primitives ported from the source project's Alert page.
// Kept in one file because they're small and only used by the Thermal
// Prediction page.

// Wraps a panel cell. When `active`, becomes a near-fullscreen overlay so
// expanded mode preserves the panel's React state (3D scene, zoom, hover).
export function ExpandWrap({
  active,
  bottomCell,
  hidden,
  children,
}: {
  active: boolean
  bottomCell?: boolean
  hidden?: boolean
  children: ReactNode
}) {
  if (active) {
    return (
      <div className="fixed top-[1.5vh] left-[1vw] right-[1vw] bottom-[1.5vh] z-50 flex flex-col gap-2">
        {children}
      </div>
    )
  }
  if (bottomCell) {
    return (
      <div
        className={`min-h-0 flex flex-col ${hidden ? 'hidden' : ''}`}
        style={{ flex: '1 1 40%' }}
      >
        {children}
      </div>
    )
  }
  return (
    <div
      className={`min-h-0 flex flex-col ${hidden ? 'hidden' : ''}`}
      style={{ flex: '1 1 0', minWidth: '520px' }}
    >
      {children}
    </div>
  )
}

export function PanelChip({
  label,
  sub,
  active,
  onClick,
}: {
  label: string
  sub: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`px-2.5 h-7 rounded-sm border inline-flex items-baseline gap-1.5 transition-colors ${
        active
          ? 'bg-surface text-line border-accent/60'
          : 'bg-transparent text-muted border-border hover:text-line'
      }`}
    >
      <span className="text-[11px] font-semibold tracking-wide uppercase">{label}</span>
      <span className="text-[9.5px] text-muted font-mono">{sub}</span>
    </button>
  )
}

export function ModeChip({
  active,
  onClick,
  label,
}: {
  active: boolean
  onClick: () => void
  label: string
}) {
  return (
    <button
      onClick={onClick}
      className={`px-2.5 h-6 rounded-sm text-[10px] font-medium border ${
        active
          ? 'bg-surface text-line border-accent/60'
          : 'text-muted border-border hover:text-line'
      }`}
    >
      {label}
    </button>
  )
}

export function ExpandButton({
  expanded,
  onClick,
}: {
  expanded: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="h-6 px-2 text-[10px] font-medium border border-border rounded-sm text-muted hover:text-line hover:border-line"
      title={expanded ? 'Collapse' : 'Expand'}
    >
      {expanded ? '⤡ Collapse' : '⤢ Expand'}
    </button>
  )
}
