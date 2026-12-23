import { useStore } from '../store'

// Cursor-following tooltip shown while hovering equipment surfaces in
// interior heatmap mode. Reads the active hover sample from the store; the
// 3D pointer handler updates it on every move and clears it on leave.
//
// Positioned fixed via clientX/clientY so it floats over the canvas without
// participating in the 3-column app layout. Offset down-right of the cursor
// so the cursor doesn't sit on top of the digits.
const KELVIN_OFFSET = 273.15

export function HeatmapTooltip() {
  const hover = useStore((s) => s.heatmapHover)
  if (!hover) return null
  const c = hover.tempC
  const k = c + KELVIN_OFFSET
  return (
    <div
      className="pointer-events-none fixed z-50 border border-border bg-surface/95 px-2.5 py-1.5 font-mono text-[11px] leading-tight text-line shadow-lg"
      style={{ left: hover.clientX + 14, top: hover.clientY + 14 }}
    >
      <div className="text-muted uppercase tracking-wider text-[9px] mb-0.5">{hover.label}</div>
      <div className="tabular-nums">{c.toFixed(1)} °C</div>
      <div className="tabular-nums text-muted">{k.toFixed(2)} K</div>
    </div>
  )
}
