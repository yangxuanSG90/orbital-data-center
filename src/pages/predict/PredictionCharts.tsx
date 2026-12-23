import { useMemo } from 'react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useStore } from '../../store'
import {
  deliveredFactor,
  getRackHistory,
  HISTORY_LEN,
  projectSeries,
  THROTTLE_HARD_C,
  THROTTLE_ONSET_C,
} from '../../sim/predict'
import { ExpandButton } from './primitives'

// ─────────────────────────────────────────────────────────────────────────
// TOP — per-rack outletTemp observed (left of T=0) + 5-min linear-slope
//       forecast (right of T=0). Throttle band shaded between onset and hard.
// BOT — Compute throughput (PFLOPS) demanded vs delivered. Delivered =
//       sum over racks of demanded * deliveredFactor(outletTemp). The gap
//       is the throughput lost to thermal throttling.
// ─────────────────────────────────────────────────────────────────────────

const PALETTE = [
  'var(--hex-accent-crit)',
  'var(--hex-accent-hot)',
  'var(--hex-accent-warn)',
  'var(--hex-accent-air)',
  'var(--hex-accent-liquid)',
  'var(--hex-accent-cool)',
]

const HORIZON_SEC = 300
const HISTORY_SEC = HISTORY_LEN
const PROJ_STEP_SEC = 5

// Per-rack idle PFLOPS estimate at full utilization — picked so the bottom
// chart's demand line lands in the same order of magnitude as the sat's
// computeFlops metric. Modest fudging is fine; the story is the gap, not
// the absolute number.
const PFLOPS_PER_RACK_FULL = 8

export function PredictionCharts({
  topN = 4,
  highlightRackId,
  onPick,
  expanded,
  onToggleExpand,
}: {
  topN?: number
  highlightRackId?: string | null
  onPick?: (id: string) => void
  expanded?: boolean
  onToggleExpand?: () => void
}) {
  const racks = useStore((s) => s.racks)
  const simTime = useStore((s) => s.simTime)

  // Pick the N hottest racks (by current outletTemp) for tracking. If the
  // user has clicked a specific rack, make sure it's in the set.
  const tracked = useMemo(() => {
    const byTemp = [...racks].sort((a, b) => b.outletTemp - a.outletTemp)
    const chosen = byTemp.slice(0, topN)
    if (highlightRackId && !chosen.find((r) => r.id === highlightRackId)) {
      const h = racks.find((r) => r.id === highlightRackId)
      if (h) chosen[chosen.length - 1] = h
    }
    return chosen
  }, [racks, topN, highlightRackId])

  // Build the per-rack series for the top chart: observed history + linear
  // 5-min forecast. Time axis is relative to "now" (negative past, positive
  // future) so T=0 lands at the right edge of observed data.
  const topChart = useMemo(() => {
    const allTs = new Set<number>()
    type Row = { tRel: number } & Record<string, number | null>
    const rowMap = new Map<number, Row>()
    for (const r of tracked) {
      const hist = getRackHistory(r.id).slice(-HISTORY_SEC)
      const proj = projectSeries(hist, 'outletTemp', HORIZON_SEC, PROJ_STEP_SEC)
      // Observed
      for (const s of hist) {
        const tRel = s.t - simTime
        allTs.add(tRel)
        const row = rowMap.get(tRel) ?? { tRel }
        row[`obs_${r.id}`] = s.outletTemp
        rowMap.set(tRel, row)
      }
      // Projected — skip index 0 (= current observation) to avoid a double dot.
      for (let i = 1; i < proj.length; i++) {
        const tRel = proj[i].t - simTime
        allTs.add(tRel)
        const row = rowMap.get(tRel) ?? { tRel }
        row[`proj_${r.id}`] = proj[i].v
        rowMap.set(tRel, row)
      }
    }
    return Array.from(rowMap.values()).sort((a, b) => a.tRel - b.tRel)
  }, [tracked, simTime])

  // Bottom chart — demand vs delivered PFLOPS over the same time window.
  // Demand is steady-state (all racks at full); delivered derates by
  // throttle factor from outletTemp.
  const bottomChart = useMemo(() => {
    type BotRow = { tRel: number; demanded: number; delivered: number }
    const out: BotRow[] = []
    // Per-tRel value: sum each tracked rack's contribution. Use the union
    // of historical timestamps from one of the racks (they're all synced
    // to the sim's 1-Hz cadence).
    const lead = tracked[0]
    if (!lead) return out
    const ledHist = getRackHistory(lead.id).slice(-HISTORY_SEC)
    for (const s of ledHist) {
      const tRel = s.t - simTime
      let demanded = 0
      let delivered = 0
      for (const r of racks) {
        const h = getRackHistory(r.id)
        const sample = h.find((x) => x.t === s.t)
        if (!sample) continue
        demanded += PFLOPS_PER_RACK_FULL
        delivered += PFLOPS_PER_RACK_FULL * deliveredFactor(sample.outletTemp)
      }
      out.push({ tRel, demanded, delivered })
    }
    // Project the bottom chart by extending tRel using delivered factor on
    // projected outletTemp per rack. Hoist the projection per rack (12 calls)
    // instead of recomputing inside the dt loop (720 calls), and index by
    // position rather than fuzzy timestamp match — eliminates a
    // float-precision race where proj's last.t could drift past simTime's
    // current value and `find` would silently miss, dropping the line to 0.
    const perRackProj = racks.map((r) =>
      projectSeries(getRackHistory(r.id), 'outletTemp', HORIZON_SEC, PROJ_STEP_SEC),
    )
    for (let dt = PROJ_STEP_SEC; dt <= HORIZON_SEC; dt += PROJ_STEP_SEC) {
      let demanded = 0
      let delivered = 0
      const idx = Math.round(dt / PROJ_STEP_SEC)
      for (const proj of perRackProj) {
        const at = proj[idx]
        if (!at) continue
        demanded += PFLOPS_PER_RACK_FULL
        delivered += PFLOPS_PER_RACK_FULL * deliveredFactor(at.v)
      }
      out.push({ tRel: dt, demanded, delivered })
    }
    return out
  }, [tracked, racks, simTime])

  const topChartLines = useMemo(() => {
    return tracked.map((r, i) => ({
      rackId: r.id,
      color: PALETTE[i % PALETTE.length],
    }))
  }, [tracked])

  return (
    <div className="panel flex flex-col overflow-hidden flex-1 min-h-0">
      <div className="px-3 h-9 flex items-center justify-between border-b border-border shrink-0">
        <div className="text-[11px] uppercase tracking-wider text-muted font-medium font-mono">
          Prediction · top {topN} hot racks · 5-min horizon
        </div>
        <div className="flex items-center gap-2">
          <ThrottleLegend />
          {onToggleExpand && (
            <ExpandButton expanded={!!expanded} onClick={onToggleExpand} />
          )}
        </div>
      </div>
      <div className="flex-1 min-h-0 grid grid-rows-2 gap-2 p-2">
        <div className="min-h-0 flex flex-col">
          <div className="px-2 text-[10px] uppercase tracking-wider text-muted mb-1">
            Outlet temp °C — observed (solid) · forecast (dashed)
          </div>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={topChart} margin={{ top: 4, right: 12, bottom: 6, left: -8 }}>
                <CartesianGrid stroke="var(--hex-bg-edge)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="tRel"
                  type="number"
                  domain={[-HISTORY_SEC, HORIZON_SEC]}
                  ticks={[-600, -450, -300, -150, 0, 150, 300]}
                  tickFormatter={(v) => `${v >= 0 ? '+' : ''}${Math.round((v as number) / 60)}m`}
                  stroke="var(--hex-ink-dim)"
                  fontSize={10}
                />
                <YAxis
                  stroke="var(--hex-ink-dim)"
                  fontSize={10}
                  domain={[30, 70]}
                  tickFormatter={(v) => `${Math.round(v as number)}°`}
                />
                <Tooltip
                  contentStyle={{
                    background: 'var(--hex-bg-panel)',
                    border: '1px solid var(--hex-bg-edge)',
                    fontSize: 11,
                  }}
                  labelFormatter={(v) =>
                    `T${(v as number) >= 0 ? '+' : ''}${Math.round((v as number))}s`
                  }
                  formatter={(value, name) => {
                    const v = typeof value === 'number' ? value.toFixed(2) : String(value ?? '')
                    // Tidy series labels: "obs_RACK-01" → "RACK-01" etc.
                    const niceName = String(name ?? '')
                      .replace(/^obs_/, '')
                      .replace(/^proj_/, ' (T+5min) ')
                    return [`${v} °C`, niceName]
                  }}
                />
                <ReferenceArea
                  y1={THROTTLE_ONSET_C}
                  y2={THROTTLE_HARD_C}
                  fill="var(--hex-accent-warn)"
                  fillOpacity={0.08}
                />
                <ReferenceLine y={THROTTLE_ONSET_C} stroke="var(--hex-accent-warn)" strokeDasharray="3 3" />
                <ReferenceLine y={THROTTLE_HARD_C} stroke="var(--hex-accent-crit)" strokeDasharray="3 3" />
                <ReferenceLine x={0} stroke="var(--hex-ink-dim)" />
                {topChartLines.map((c) => (
                  <Line
                    key={`obs-${c.rackId}`}
                    type="monotone"
                    dataKey={`obs_${c.rackId}`}
                    stroke={c.color}
                    strokeWidth={highlightRackId === c.rackId ? 2.4 : 1.4}
                    dot={false}
                    isAnimationActive={false}
                    connectNulls
                  />
                ))}
                {topChartLines.map((c) => (
                  <Line
                    key={`proj-${c.rackId}`}
                    type="monotone"
                    dataKey={`proj_${c.rackId}`}
                    stroke={c.color}
                    strokeWidth={highlightRackId === c.rackId ? 2.4 : 1.4}
                    strokeDasharray="4 3"
                    dot={false}
                    isAnimationActive={false}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="min-h-0 flex flex-col">
          <div className="px-2 text-[10px] uppercase tracking-wider text-muted mb-1">
            Compute throughput PFLOPS — demanded vs delivered (gap = throttle loss)
          </div>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={bottomChart} margin={{ top: 4, right: 12, bottom: 6, left: -8 }}>
                <CartesianGrid stroke="var(--hex-bg-edge)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="tRel"
                  type="number"
                  domain={[-HISTORY_SEC, HORIZON_SEC]}
                  ticks={[-600, -450, -300, -150, 0, 150, 300]}
                  tickFormatter={(v) => `${v >= 0 ? '+' : ''}${Math.round((v as number) / 60)}m`}
                  stroke="var(--hex-ink-dim)"
                  fontSize={10}
                />
                <YAxis
                  stroke="var(--hex-ink-dim)"
                  fontSize={10}
                  tickFormatter={(v) => `${Math.round(v as number)}`}
                />
                <Tooltip
                  contentStyle={{
                    background: 'var(--hex-bg-panel)',
                    border: '1px solid var(--hex-bg-edge)',
                    fontSize: 11,
                  }}
                  labelFormatter={(v) =>
                    `T${(v as number) >= 0 ? '+' : ''}${Math.round((v as number))}s`
                  }
                  formatter={(value, name) => {
                    const v = typeof value === 'number' ? value.toFixed(2) : String(value ?? '')
                    return [`${v} PFLOPS`, String(name ?? '')]
                  }}
                />
                <ReferenceLine x={0} stroke="var(--hex-ink-dim)" />
                <Line
                  type="monotone"
                  dataKey="demanded"
                  stroke="var(--hex-ink-muted)"
                  strokeDasharray="4 3"
                  strokeWidth={1.4}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="delivered"
                  stroke="var(--hex-accent-liquid)"
                  strokeWidth={1.8}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
      <div className="px-3 py-1 border-t border-border text-[10px] text-muted font-mono shrink-0 flex items-center gap-3">
        <span>Click a rack in 2D / 1D to highlight here:</span>
        <div className="flex items-center gap-1.5">
          {topChartLines.map((c) => (
            <button
              key={c.rackId}
              onClick={() => onPick?.(c.rackId)}
              className={`px-1.5 py-0.5 border rounded-sm ${
                highlightRackId === c.rackId ? 'border-line text-line' : 'border-border text-muted hover:text-line'
              }`}
              style={{ borderLeft: `3px solid ${c.color}` }}
            >
              {c.rackId}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function ThrottleLegend() {
  return (
    <div className="flex items-center gap-2 text-[10px] font-mono text-muted">
      <span>
        Throttle{' '}
        <span style={{ color: 'var(--hex-accent-warn)' }}>{THROTTLE_ONSET_C}°</span>{' '}
        /{' '}
        <span style={{ color: 'var(--hex-accent-crit)' }}>{THROTTLE_HARD_C}°</span>
      </span>
    </div>
  )
}
