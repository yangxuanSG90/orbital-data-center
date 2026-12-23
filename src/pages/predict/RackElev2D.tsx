import { useMemo } from 'react'
import { useStore } from '../../store'
import type { RackState, ServerState } from '../../sim/seed'
import { ExpandButton } from './primitives'
import { getRackHistory, THROTTLE_ONSET_C } from '../../sim/predict'

type RackGroup = { rack: RackState; servers: ServerState[] }

// 2D rack-elevation view of the sat-23 interior module.
//
// Layout:
//   - 2 rows × 6 racks × 8 server slots, mirroring the 3D scene
//   - Per-slot color uses the source 6-bucket palette (blue→teal→…→red),
//     keyed on `server.tempCpu`
//   - Hover a rack column → tooltip with rack metadata + a 60-sec sparkline
//     of recent outletTemp
//
// The 6-bucket palette stays at ~25–55°C range typical of the sim's server
// tempCpu; the throttle threshold (55°C) lands at the top of the orange/red
// boundary, which reads as "things are getting dangerous" without forcing the
// palette to recenter.

const TEMP_BUCKETS: Array<{ max: number; color: string; label: string }> = [
  { max: 30, color: '#377eb8', label: '<30' },
  { max: 36, color: '#4db6ac', label: '30–36' },
  { max: 42, color: '#66bb66', label: '36–42' },
  { max: 48, color: '#cce600', label: '42–48' },
  { max: 55, color: '#ff7f00', label: '48–55' },
  { max: Infinity, color: '#e41a1c', label: '>55' },
]

function tempColor(t: number): string {
  for (const b of TEMP_BUCKETS) if (t < b.max) return b.color
  return '#e41a1c'
}

export function RackElev2D({
  highlightRackId,
  onPickRack,
  expanded,
  onToggleExpand,
}: {
  highlightRackId?: string | null
  onPickRack?: (id: string) => void
  expanded?: boolean
  onToggleExpand?: () => void
}) {
  const racks = useStore((s) => s.racks)
  const servers = useStore((s) => s.servers)

  // Group servers by rack (RACK-01..12), maintaining sim slot order.
  const racksWithServers = useMemo(() => {
    return racks.map((r) => ({
      rack: r,
      servers: servers
        .filter((s) => s.rackId === r.id)
        .sort((a, b) => a.slot - b.slot),
    }))
  }, [racks, servers])

  // Two rows of 6. seed.ts gives row A = first 6 (i=0..5), row B = next 6.
  const rowA = racksWithServers.slice(0, 6)
  const rowB = racksWithServers.slice(6, 12)

  return (
    <div className="panel flex flex-col overflow-hidden flex-1 min-h-0">
      <div className="px-3 h-9 flex items-center justify-between border-b border-border shrink-0">
        <div className="text-[11px] uppercase tracking-wider text-muted font-medium font-mono">
          2D · Rack elevation
        </div>
        <div className="flex items-center gap-2">
          {expanded && <Legend />}
          {onToggleExpand && (
            <ExpandButton expanded={!!expanded} onClick={onToggleExpand} />
          )}
        </div>
      </div>
      <div className="flex-1 min-h-0 p-3 flex flex-col gap-4 overflow-auto">
        <RowStrip
          label="Row A · port"
          racks={rowA}
          highlightRackId={highlightRackId}
          onPickRack={onPickRack}
        />
        <RowStrip
          label="Row B · starboard"
          racks={rowB}
          highlightRackId={highlightRackId}
          onPickRack={onPickRack}
        />
      </div>
    </div>
  )
}

function RowStrip({
  label,
  racks,
  highlightRackId,
  onPickRack,
}: {
  label: string
  racks: RackGroup[]
  highlightRackId?: string | null
  onPickRack?: (id: string) => void
}) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-muted font-mono mb-1.5">
        {label}
      </div>
      <div className="grid grid-cols-6 gap-2">
        {racks.map(({ rack, servers }) => (
          <RackColumn
            key={rack.id}
            rackId={rack.id}
            outletTemp={rack.outletTemp}
            inletTemp={rack.inletTemp}
            powerDraw={rack.powerDraw}
            workload={rack.workload}
            servers={servers}
            highlighted={highlightRackId === rack.id}
            onPick={onPickRack}
          />
        ))}
      </div>
    </div>
  )
}

function RackColumn({
  rackId,
  outletTemp,
  inletTemp,
  powerDraw,
  workload,
  servers,
  highlighted,
  onPick,
}: {
  rackId: string
  outletTemp: number
  inletTemp: number
  powerDraw: number
  workload: string
  servers: ServerState[]
  highlighted?: boolean
  onPick?: (id: string) => void
}) {
  const overOnset = outletTemp >= THROTTLE_ONSET_C
  return (
    <button
      onClick={() => onPick?.(rackId)}
      className={`group relative flex flex-col border rounded-sm overflow-hidden text-left transition-colors ${
        highlighted
          ? 'border-line shadow-[0_0_0_1px_var(--hex-ink)]'
          : overOnset
            ? 'border-[var(--hex-accent-warn)]'
            : 'border-border hover:border-line'
      }`}
    >
      <div className="px-1.5 py-1 bg-bg/60 border-b border-border flex items-center justify-between">
        <div className="font-mono text-[10px] text-line">{rackId}</div>
        <div
          className="font-mono text-[10px] tabular"
          style={{ color: overOnset ? 'var(--hex-accent-warn)' : 'var(--hex-ink-dim)' }}
        >
          {outletTemp.toFixed(0)}°
        </div>
      </div>
      <div className="flex flex-col">
        {servers.map((s) => {
          const c = tempColor(s.tempCpu)
          return (
            <div
              key={s.id}
              className="h-5 border-b border-border/40 last:border-b-0 flex items-center justify-between px-1.5"
              style={{ background: c }}
              title={`${s.id} · ${s.tempCpu.toFixed(0)}°C · CPU ${(s.cpuLoad * 100).toFixed(0)}%`}
            >
              <span className="font-mono text-[9px] text-bg/80">{s.slot + 1}</span>
              <span className="font-mono text-[9px] text-bg/80 tabular">
                {s.tempCpu.toFixed(0)}°
              </span>
            </div>
          )
        })}
      </div>
      <div className="px-1.5 py-1 bg-bg/60 border-t border-border flex items-center justify-between font-mono text-[9px] text-muted">
        <span>{powerDraw.toFixed(0)} kW</span>
        <span title={workload}>{workload.split(/[-_]/)[0]}</span>
      </div>
      <RackSpark rackId={rackId} />
      <div className="px-1.5 py-0.5 bg-bg/40 border-t border-border flex items-center justify-between font-mono text-[9px] text-muted">
        <span>in {inletTemp.toFixed(0)}°</span>
        <span>out {outletTemp.toFixed(0)}°</span>
      </div>
    </button>
  )
}

// Tiny canvas-free outletTemp sparkline (last 60 sec). Drawn as inline SVG
// path so it scales with the column width.
function RackSpark({ rackId }: { rackId: string }) {
  const sampleVersion = useStore((s) => s.sampleVersion)
  const path = useMemo(() => {
    const h = getRackHistory(rackId).slice(-60)
    if (h.length < 2) return null
    const w = 100
    const ph = 18
    let min = Infinity
    let max = -Infinity
    for (const s of h) {
      if (s.outletTemp < min) min = s.outletTemp
      if (s.outletTemp > max) max = s.outletTemp
    }
    if (max - min < 1) {
      min = min - 1
      max = max + 1
    }
    const points = h
      .map((s, i) => {
        const x = (i / (h.length - 1)) * w
        const y = ph - ((s.outletTemp - min) / (max - min)) * ph
        return `${x.toFixed(1)},${y.toFixed(1)}`
      })
      .join(' ')
    return points
    // sampleVersion forces re-evaluation each 1-Hz sample tick.
  }, [rackId, sampleVersion])
  if (!path) {
    return (
      <div className="h-[18px] bg-bg/30 border-t border-border/40" />
    )
  }
  return (
    <div className="border-t border-border/40">
      <svg viewBox="0 0 100 18" className="block w-full h-[18px]" preserveAspectRatio="none">
        <polyline
          points={path}
          fill="none"
          stroke="var(--hex-accent-liquid)"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  )
}

function Legend() {
  return (
    <div className="flex items-center gap-1 text-[10px] font-mono text-muted">
      <span className="mr-1">CPU °C</span>
      {TEMP_BUCKETS.map((b) => (
        <span
          key={b.label}
          className="inline-flex items-center gap-1"
          title={b.label}
        >
          <span
            className="inline-block w-3 h-3 border border-bg/30"
            style={{ background: b.color }}
          />
        </span>
      ))}
    </div>
  )
}
