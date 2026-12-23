import { type ReactNode } from 'react'

// Thin wrapper around the left ContextPanel / right InspectorPanel column.
// Renders either the full child panel or a 32px rail with an expand chevron.
// When expanded, a floating collapse chevron sits at the inboard edge so the
// user can tuck the panel away without entering the panel itself.

interface Props {
  side: 'left' | 'right'
  collapsed: boolean
  onToggle: () => void
  children: ReactNode
}

export function CollapsibleColumn({ side, collapsed, onToggle, children }: Props) {
  // Chevron glyph: when collapsed, point inward (expand); when expanded, point
  // outward (collapse). Left col: collapsed=› expanded=‹. Right col: mirrored.
  const collapsedGlyph = side === 'left' ? '›' : '‹'
  const expandedGlyph  = side === 'left' ? '‹' : '›'

  if (collapsed) {
    return (
      <div className="relative flex h-full flex-col items-center border border-border bg-surface/60">
        <button
          onClick={onToggle}
          className="mt-2 flex h-8 w-7 items-center justify-center font-mono text-[14px] text-muted hover:bg-bg/60 hover:text-line"
          title={`Show ${side} panel  ${side === 'left' ? '[' : ']'}`}
          aria-label={`Show ${side} panel`}
        >
          {collapsedGlyph}
        </button>
        <span
          className="mt-2 select-none font-mono text-[10px] uppercase tracking-wider text-muted"
          style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
        >
          {side === 'left' ? 'Context' : 'Inspector'}
        </span>
      </div>
    )
  }

  return (
    <div className="relative h-full">
      {children}
      <button
        onClick={onToggle}
        className={`absolute top-1/2 z-20 flex h-10 w-4 -translate-y-1/2 items-center justify-center bg-surface/95 font-mono text-[14px] text-muted hover:text-line ${
          side === 'left' ? '-right-3 border border-l-0 border-border' : '-left-3 border border-r-0 border-border'
        }`}
        title={`Hide ${side} panel  ${side === 'left' ? '[' : ']'}`}
        aria-label={`Hide ${side} panel`}
      >
        {expandedGlyph}
      </button>
    </div>
  )
}
