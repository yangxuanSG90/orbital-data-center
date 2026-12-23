type Props = {
  value: number // 0..max
  max?: number // defaults to 100
  warnAt?: number // % of max
  critAt?: number // % of max
  height?: number
}

// Horizontal threshold-colored bar. Fill is line color by default,
// shifts to warn (amber) and crit (red) above thresholds.
export function BarGauge({
  value,
  max = 100,
  warnAt = 80,
  critAt = 95,
  height = 6,
}: Props) {
  const clamped = Math.max(0, Math.min(max, value))
  const pct = (clamped / max) * 100
  const color = pct >= critAt ? '#ef4444' : pct >= warnAt ? '#f59e0b' : '#cbd5e1'
  return (
    <div
      className="relative w-full overflow-hidden border border-border bg-bg"
      style={{ height }}
    >
      <div
        className="h-full transition-[width] duration-150 ease-out"
        style={{ width: `${pct}%`, background: color }}
      />
    </div>
  )
}
