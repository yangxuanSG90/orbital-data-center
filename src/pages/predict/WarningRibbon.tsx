import { useMemo } from 'react'
import { useStore } from '../../store'
import {
  projectOutletAt,
  THROTTLE_HARD_C,
  THROTTLE_ONSET_C,
  timeToOnset,
} from '../../sim/predict'

// Top alarm banner. Arms when any rack's 5-min projected outletTemp meets or
// exceeds the throttle-onset threshold. Otherwise renders a slim "nominal"
// status strip.
//
// Severity:
//   - crit: projected ≥ THROTTLE_HARD_C
//   - warn: projected ≥ THROTTLE_ONSET_C
//   - ok:   neither
//
// The Explain button is a no-op for now — drawers deferred per the spec.

export function WarningRibbon({ onPick }: { onPick?: (rackId: string) => void }) {
  const racks = useStore((s) => s.racks)
  const sampleVersion = useStore((s) => s.sampleVersion)

  const armed = useMemo(() => {
    let worst: { id: string; proj: number; ttb: number | null } | null = null
    for (const r of racks) {
      const proj = projectOutletAt(r.id, 300) ?? r.outletTemp
      if (!worst || proj > worst.proj) {
        worst = { id: r.id, proj, ttb: timeToOnset(r.id) }
      }
    }
    if (!worst) return null
    if (worst.proj >= THROTTLE_HARD_C) return { ...worst, sev: 'crit' as const }
    if (worst.proj >= THROTTLE_ONSET_C) return { ...worst, sev: 'warn' as const }
    return null
    // sampleVersion forces recomputation each 1-Hz tick.
  }, [racks, sampleVersion])

  if (!armed) {
    return (
      <div className="panel h-10 flex items-center px-3 text-[11px] font-mono uppercase tracking-wider text-muted">
        <span className="inline-block w-2 h-2 rounded-full bg-[var(--hex-accent-cool)] mr-2" />
        Nominal · all 12 racks under throttle threshold
      </div>
    )
  }

  const sev = armed.sev
  const sevColor = sev === 'crit' ? 'var(--hex-accent-crit)' : 'var(--hex-accent-warn)'
  return (
    <div
      className="panel h-10 flex items-center px-3 text-[11px] font-mono uppercase tracking-wider"
      style={{ borderColor: sevColor }}
    >
      <span
        className="inline-block w-2 h-2 rounded-full mr-2 animate-pulse"
        style={{ background: sevColor }}
      />
      <span style={{ color: sevColor }}>
        {sev === 'crit' ? 'Critical · hard throttle imminent' : 'Warning · throttle onset projected'}
      </span>
      <span className="text-muted mx-2">·</span>
      <button
        className="text-line hover:underline"
        onClick={() => onPick?.(armed.id)}
      >
        {armed.id}
      </button>
      <span className="text-muted mx-2">·</span>
      <span className="text-line tabular">
        T+5min projected {armed.proj.toFixed(1)}°C
      </span>
      {armed.ttb !== null && armed.ttb > 0 && (
        <>
          <span className="text-muted mx-2">·</span>
          <span className="text-muted tabular">
            onset in {formatTtb(armed.ttb)}
          </span>
        </>
      )}
    </div>
  )
}

function formatTtb(sec: number): string {
  if (sec < 60) return `${sec.toFixed(0)}s`
  const m = Math.floor(sec / 60)
  const s = Math.round(sec - m * 60)
  return `${m}m${s}s`
}
