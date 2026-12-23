import { useMemo, useRef, useState } from 'react'
import { type OrbitSweep } from '../../state/simParams'
import { findEclipseWindow } from '../../sim/umbra'

// One-orbit cycle chart — plain inline SVG (no chart lib, matching the
// Sparkline ethos). X axis = orbit phase 0..360° (0 = subsolar, 180 =
// eclipse mid), with the eclipse window shaded. Three series:
//   - equipment mean temp °C    (bright line, left Y axis)
//   - radiator mean temp °C     (muted line,  left Y axis)
//   - battery SoC %             (dashed line, right Y axis 0-100)
// A vertical marker shows the currently selected phase. Hover anywhere over
// the chart to surface a floating tooltip with all four readouts at that
// phase.
//
// The PDF report reuses sweepToPolylinePoints + tempBounds so screen + print
// share the same point math.

// Map a value series to an SVG polyline `points` string within w × h,
// y-flipped (SVG y grows downward), with 2 px vertical padding.
export function sweepToPolylinePoints(
  values: number[],
  w: number,
  h: number,
  min: number,
  max: number,
  xOffset = 0,
  yOffset = 0,
): string {
  const n = values.length
  if (n === 0) return ''
  const span = Math.max(0.001, max - min)
  const pad = 2
  const pts: string[] = []
  for (let i = 0; i < n; i++) {
    const x = xOffset + (i / (n - 1)) * w
    const y = yOffset + pad + (1 - (values[i] - min) / span) * (h - 2 * pad)
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`)
  }
  return pts.join(' ')
}

// Shared temp-axis bounds across both temperature series so the two lines
// are comparable; small margin so curves don't kiss the frame.
export function tempBounds(sweep: OrbitSweep): { min: number; max: number } {
  const min = Math.min(sweep.minEquipC, sweep.minRadC)
  const max = Math.max(sweep.maxEquipC, sweep.maxRadC)
  const margin = Math.max(1, (max - min) * 0.08)
  return { min: min - margin, max: max + margin }
}

const EQUIP_COLOR = '#e2e8f0' // line
const RAD_COLOR   = '#94a3b8'
const SOC_COLOR   = '#64748b'
const MARK_COLOR  = '#38bdf8' // accent
const HOVER_COLOR = '#f59e0b' // amber, so it can't be confused with the selected-phase marker
const AXIS_COLOR  = '#475569'
const TICK_LABEL  = '#64748b'

export function OrbitCycleChart({
  sweep,
  currentPhase,
  plane,
  slot,
  height = 110,
  showLegend = false,
}: {
  sweep: OrbitSweep
  currentPhase: number
  // Phase GG: passed so the eclipse band shading uses the actual umbra
  // window for THIS sat, not the pre-GG generic phase=0.5 default. High-β
  // orbits (plane 1) → no band drawn.
  plane: number
  slot: number
  height?: number
  showLegend?: boolean
}) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)

  const W = 360
  const H = height
  // Margins — leave room on left for temp °C labels, right for SoC %, bottom
  // for phase degrees, small top gap so the curves don't kiss the chrome.
  const M = { l: 32, r: 32, t: 6, b: 18 }
  const plotW = W - M.l - M.r
  const plotH = H - M.t - M.b

  const { min: tMin, max: tMax } = tempBounds(sweep)
  const tMid = (tMin + tMax) / 2
  const equipPts = sweepToPolylinePoints(sweep.equipmentC, plotW, plotH, tMin, tMax, M.l, M.t)
  const radPts   = sweepToPolylinePoints(sweep.radiatorC,  plotW, plotH, tMin, tMax, M.l, M.t)
  const socPts   = sweepToPolylinePoints(sweep.socPct,     plotW, plotH, 0,    100,  M.l, M.t)

  // Per-sat eclipse window. Returns null for full-sun orbits → render no band.
  // For arcs that wrap across phase 0/1 we draw two rectangles so the band
  // visibly wraps in the chart.
  const window = useMemo(() => findEclipseWindow(plane, slot), [plane, slot])
  const eclipseBands: Array<{ x: number; w: number }> = []
  if (window) {
    const { entry, exit } = window
    if (exit > entry) {
      eclipseBands.push({ x: M.l + entry * plotW, w: (exit - entry) * plotW })
    } else {
      // Wraps across phase 1 → split into [entry, 1] and [0, exit]
      eclipseBands.push({ x: M.l + entry * plotW, w: (1 - entry) * plotW })
      eclipseBands.push({ x: M.l, w: exit * plotW })
    }
  }
  const markerX = M.l + clamp01(currentPhase) * plotW

  // X-axis ticks every 90°.
  const xTicks = [0, 0.25, 0.5, 0.75, 1.0]

  function onMove(e: React.MouseEvent<SVGSVGElement>) {
    const svg = svgRef.current
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    // Translate clientX into the same coordinate system as our viewBox W.
    const xInVB = ((e.clientX - rect.left) / rect.width) * W
    const px = xInVB - M.l
    if (px < 0 || px > plotW) { setHoverIdx(null); return }
    const idx = Math.max(0, Math.min(sweep.phase.length - 1, Math.round((px / plotW) * (sweep.phase.length - 1))))
    setHoverIdx(idx)
  }

  const hover = hoverIdx !== null ? {
    phase: sweep.phase[hoverIdx],
    equipC: sweep.equipmentC[hoverIdx],
    radC: sweep.radiatorC[hoverIdx],
    socPct: sweep.socPct[hoverIdx],
    pvKw: sweep.pvGenKw[hoverIdx],
  } : null
  const hoverX = hoverIdx !== null
    ? M.l + (hoverIdx / (sweep.phase.length - 1)) * plotW
    : null

  // Pre-computed tick rows used by both the SVG (stub lines) and the HTML
  // overlay (labels). Keeping them in one structure means screen position and
  // label content can never drift apart.
  const yLeftTicks = [
    { v: tMax, y: M.t + 2 },
    { v: tMid, y: M.t + plotH / 2 },
    { v: tMin, y: M.t + plotH - 2 },
  ]
  const yRightTicks = [
    { v: 100, y: M.t + 2 },
    { v: 50,  y: M.t + plotH / 2 },
    { v: 0,   y: M.t + plotH - 2 },
  ]
  // X axis is positioned as a percentage of viewBox width so it survives the
  // `preserveAspectRatio="none"` horizontal stretch and stays aligned with the
  // SVG content (eclipse band, polylines, markers).
  const yLeftPct = (M.l / W) * 100
  const yRightPct = ((W - M.r) / W) * 100

  return (
    <div className="relative w-full">
      <div className="relative" style={{ height }}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="block h-full w-full border border-border bg-bg/40"
          onMouseMove={onMove}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Eclipse band(s) — per-sat (Phase GG). High-β orbits draw nothing. */}
          {eclipseBands.map((b, i) => (
            <rect key={`ecl-${i}`} x={b.x} y={M.t} width={b.w} height={plotH} fill="#1e293b" opacity={0.55} />
          ))}

          {/* Axis frame */}
          <line x1={M.l} y1={M.t} x2={M.l} y2={M.t + plotH} stroke={AXIS_COLOR} strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
          <line x1={W - M.r} y1={M.t} x2={W - M.r} y2={M.t + plotH} stroke={AXIS_COLOR} strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
          <line x1={M.l} y1={M.t + plotH} x2={W - M.r} y2={M.t + plotH} stroke={AXIS_COLOR} strokeWidth={0.5} vectorEffect="non-scaling-stroke" />

          {/* Tick stubs (text labels are HTML overlays below — SVG `<text>`
              gets horizontally stretched by `preserveAspectRatio="none"`). */}
          {yLeftTicks.map((t, i) => (
            <line key={`yl-${i}`} x1={M.l - 3} y1={t.y} x2={M.l} y2={t.y} stroke={AXIS_COLOR} strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
          ))}
          {yRightTicks.map((t, i) => (
            <line key={`yr-${i}`} x1={W - M.r} y1={t.y} x2={W - M.r + 3} y2={t.y} stroke={AXIS_COLOR} strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
          ))}
          {xTicks.map((p, i) => {
            const x = M.l + p * plotW
            return (
              <line key={`xt-${i}`} x1={x} y1={M.t + plotH} x2={x} y2={M.t + plotH + 3} stroke={AXIS_COLOR} strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
            )
          })}

          {/* Series — battery SoC first (back), then radiator, then equipment on top */}
          <polyline points={socPts} fill="none" stroke={SOC_COLOR} strokeWidth={1} strokeDasharray="3 2" vectorEffect="non-scaling-stroke" />
          <polyline points={radPts} fill="none" stroke={RAD_COLOR} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
          <polyline points={equipPts} fill="none" stroke={EQUIP_COLOR} strokeWidth={1.4} vectorEffect="non-scaling-stroke" />

          {/* Selected-phase marker */}
          <line x1={markerX} y1={M.t} x2={markerX} y2={M.t + plotH} stroke={MARK_COLOR} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />

          {/* Hover line */}
          {hoverX !== null && (
            <line x1={hoverX} y1={M.t} x2={hoverX} y2={M.t + plotH} stroke={HOVER_COLOR} strokeWidth={1} strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />
          )}
        </svg>

        {/* HTML overlay layer — text labels live here so they aren't squashed
            by SVG's horizontal stretch. X position is a percentage of viewBox
            width (matches the SVG's horizontal scaling); Y position is in
            pixels (SVG height is locked to the `height` prop, 1:1 with viewBox H). */}
        <div className="pointer-events-none absolute inset-0">
          {/* Left Y-axis temperature labels */}
          {yLeftTicks.map((t, i) => (
            <span
              key={`yll-${i}`}
              className="absolute pr-1 text-right font-mono tabular-nums"
              style={{
                left: 0,
                width: `calc(${yLeftPct}% - 2px)`,
                top: `${t.y}px`,
                transform: 'translateY(-50%)',
                color: TICK_LABEL,
                fontSize: 8,
                lineHeight: 1,
              }}
            >
              {Math.round(t.v)}
            </span>
          ))}
          {/* Right Y-axis SoC labels */}
          {yRightTicks.map((t, i) => (
            <span
              key={`yrl-${i}`}
              className="absolute pl-1 text-left font-mono tabular-nums"
              style={{
                left: `calc(${yRightPct}% + 2px)`,
                top: `${t.y}px`,
                transform: 'translateY(-50%)',
                color: TICK_LABEL,
                fontSize: 8,
                lineHeight: 1,
              }}
            >
              {t.v}
            </span>
          ))}
          {/* X-axis phase labels */}
          {xTicks.map((p, i) => {
            const xVB = M.l + p * plotW
            const xPct = (xVB / W) * 100
            return (
              <span
                key={`xtl-${i}`}
                className="absolute text-center font-mono"
                style={{
                  left: `${xPct}%`,
                  top: `${M.t + plotH + 5}px`,
                  transform: 'translateX(-50%)',
                  color: TICK_LABEL,
                  fontSize: 8,
                  lineHeight: 1,
                  whiteSpace: 'nowrap',
                }}
              >
                {Math.round(p * 360)}°
              </span>
            )
          })}
          {/* Axis unit labels — outside the tick column, rotated. */}
          <span
            className="absolute font-mono"
            style={{
              left: 2,
              top: `${M.t + plotH / 2}px`,
              transform: 'translateY(-50%) rotate(-90deg)',
              transformOrigin: 'left center',
              color: TICK_LABEL,
              fontSize: 7,
              lineHeight: 1,
            }}
          >
            °C
          </span>
          <span
            className="absolute font-mono"
            style={{
              right: 2,
              top: `${M.t + plotH / 2}px`,
              transform: 'translateY(-50%) rotate(90deg)',
              transformOrigin: 'right center',
              color: TICK_LABEL,
              fontSize: 7,
              lineHeight: 1,
            }}
          >
            %
          </span>
        </div>
      </div>

      {/* Bottom legend strip — phase markers (subsolar / eclipse) — kept
          separate from the SVG so text stays sharp regardless of preserveAspectRatio. */}
      <div className="mt-0.5 flex justify-between font-mono text-[9px] uppercase tracking-wider text-muted">
        <span>☀ subsolar</span>
        <span>☾ eclipse</span>
        <span>☀</span>
      </div>

      {showLegend && (
        <div className="mt-1 flex flex-wrap gap-4 font-mono text-[9px] uppercase tracking-wider text-muted">
          <LegendSwatch color={EQUIP_COLOR} label="Equip °C" />
          <LegendSwatch color={RAD_COLOR} label="Radiator °C" />
          <LegendSwatch color={SOC_COLOR} label="Battery SoC %" dashed />
          <LegendSwatch color={MARK_COLOR} label="Selected phase" solid />
        </div>
      )}

      {/* Hover tooltip — positioned relative to the chart container, clamped
          inside it so it doesn't escape on the edges. */}
      {hover && hoverX !== null && (
        <HoverTooltip
          parentSvgW={W}
          xVB={hoverX}
          phase={hover.phase}
          equipC={hover.equipC}
          radC={hover.radC}
          socPct={hover.socPct}
          pvKw={hover.pvKw}
        />
      )}
    </div>
  )
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x))
}

function LegendSwatch({ color, label, dashed, solid }: { color: string; label: string; dashed?: boolean; solid?: boolean }) {
  return (
    <span className="flex items-center gap-1.5">
      <svg width={16} height={4} className="block">
        <line x1={0} y1={2} x2={16} y2={2} stroke={color} strokeWidth={solid ? 2 : 1.5} strokeDasharray={dashed ? '3 2' : undefined} />
      </svg>
      {label}
    </span>
  )
}

function HoverTooltip(props: {
  parentSvgW: number  // viewBox W (360)
  xVB: number         // x of hover line within the viewBox
  phase: number
  equipC: number
  radC: number
  socPct: number
  pvKw: number
}) {
  // Position as % of container width so it tracks the (responsive) chart
  // without measuring DOM. Clamp so the panel doesn't fall off either edge.
  const pct = props.xVB / props.parentSvgW
  const sideRight = pct < 0.65  // flip side past the midline so the tooltip never overlaps the line
  const style: React.CSSProperties = {
    left: `${(pct * 100).toFixed(2)}%`,
    transform: sideRight ? 'translateX(8px)' : 'translateX(calc(-100% - 8px))',
  }
  return (
    <div
      className="pointer-events-none absolute top-1 z-10 border border-border bg-bg/95 px-2 py-1 font-mono text-[10px] leading-tight text-line shadow"
      style={style}
    >
      <div className="text-muted uppercase tracking-wider text-[9px]">
        Phase {(props.phase * 360).toFixed(0)}°
      </div>
      <Row k="Equip" v={`${props.equipC.toFixed(1)} °C`} color={EQUIP_COLOR} />
      <Row k="Rad"   v={`${props.radC.toFixed(1)} °C`}   color={RAD_COLOR} />
      <Row k="SoC"   v={`${props.socPct.toFixed(0)} %`}  color={SOC_COLOR} dashed />
      <Row k="PV"    v={`${props.pvKw.toFixed(1)} kW`} />
    </div>
  )
}

function Row({ k, v, color, dashed }: { k: string; v: string; color?: string; dashed?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      {color !== undefined && (
        <svg width={10} height={4} className="block shrink-0">
          <line x1={0} y1={2} x2={10} y2={2} stroke={color} strokeWidth={1.6} strokeDasharray={dashed ? '2 1' : undefined} />
        </svg>
      )}
      <span className="text-muted">{k}</span>
      <span className="ml-auto tabular-nums">{v}</span>
    </div>
  )
}
