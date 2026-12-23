import type { ReactNode } from 'react'

type PanelProps = {
  code?: string
  title?: string
  status?: 'nominal' | 'warn' | 'critical'
  className?: string
  /**
   * Override the body wrapper's classes. The default
   * `min-h-0 flex-1 overflow-auto` makes the body itself the scroll
   * container — fine for simple panels, but breaks down when the children
   * want to be a flex column with their own pinned regions + an inner
   * scroll area (e.g. the Sim params panel: presets / tabs / scrollable
   * params / footer / button). Pass a flex layout that does NOT scroll
   * (e.g. `flex min-h-0 flex-1 flex-col overflow-hidden`) and let the
   * children manage their own overflow.
   */
  bodyClassName?: string
  /**
   * Optional right-aligned controls in the header bar, rendered just to
   * the left of the status dot. Used e.g. by the Sim page to host the
   * panel width toggle next to the title.
   */
  headerActions?: ReactNode
  children: ReactNode
}

const DEFAULT_BODY = 'min-h-0 flex-1 overflow-auto'

export function Panel({
  code,
  title,
  status = 'nominal',
  className = '',
  bodyClassName = DEFAULT_BODY,
  headerActions,
  children,
}: PanelProps) {
  return (
    <div
      className={`relative flex min-h-0 flex-col border border-border bg-surface/85 ${className}`}
    >
      <CornerTicks />
      {(code || title) && (
        <div className="flex items-center justify-between border-b border-border px-3 py-2 text-[11px] uppercase tracking-wider">
          <div className="flex items-center gap-2">
            {code && <span className="font-mono text-muted">{code}</span>}
            {title && <span className="text-line">{title}</span>}
          </div>
          <div className="flex items-center gap-2">
            {headerActions}
            <StatusDot state={status} />
          </div>
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </div>
  )
}

function CornerTicks() {
  const ticks = [
    'top-0 left-0 border-t border-l',
    'top-0 right-0 border-t border-r',
    'bottom-0 left-0 border-b border-l',
    'bottom-0 right-0 border-b border-r',
  ]
  return (
    <>
      {ticks.map((cls) => (
        <span
          key={cls}
          className={`pointer-events-none absolute h-2 w-2 border-muted ${cls}`}
        />
      ))}
    </>
  )
}

export function StatusDot({ state }: { state: 'nominal' | 'warn' | 'critical' }) {
  const cls =
    state === 'critical'
      ? 'bg-crit animate-pulse'
      : state === 'warn'
        ? 'border border-warn'
        : 'border border-muted'
  return <span className={`inline-block h-2 w-2 rounded-full ${cls}`} />
}
