import { useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useStore } from '../../store'
import { DEFAULT_SAT_ID } from '../../sim/constants'
import { ExpandButton } from './primitives'
import { THROTTLE_ONSET_C, projectOutletAt } from '../../sim/predict'

// Nodal diagram — single SVG showing power + thermal topology for the
// routed sat (defaults to sat-23 if no route id).
//
// Bands (viewBox 1640 × 940):
//   - TOP   (y 40..260)  Power chain: Solar wings → Bus → Battery + PDU
//   - MID   (y 320..620) Racks: 2 rows × 6
//   - BOT   (y 680..900) Thermal loop: Cold plates → Branches → Manifolds → Pump
//                        → Chiller → Radiator panels → Space
//
// Pan: drag. Zoom: wheel. Tabs filter power vs thermal vs all.
// Sensor chips ride on edges with live values.

type Side = 'power' | 'thermal' | 'rack' | 'shared'
type Tone = 'ok' | 'warn' | 'crit'
type Tab = 'all' | 'power' | 'thermal'

type Node = {
  id: string
  x: number
  y: number
  w: number
  h: number
  label: string
  sub?: string
  side: Side
  tone?: Tone
  clickable?: boolean
  emphasis?: boolean
}

type Chip = {
  kind: 'flow' | 'temp' | 'dt' | 'press' | 'pump' | 'power'
  value: string
  tone?: Tone
}

type Edge = {
  from: string
  to: string
  side: 'power' | 'thermal'
  enter?: 'top' | 'bottom' | 'left' | 'right'
  exit?: 'top' | 'bottom' | 'left' | 'right'
  tone?: Tone
  chips?: Chip[]
  bend?: number
}

const SIDE_STROKE: Record<Side, string> = {
  power: 'var(--hex-accent-warn)',
  thermal: 'var(--hex-accent-liquid)',
  rack: 'var(--hex-ink)',
  shared: 'var(--hex-ink-dim)',
}

// Nodes pop above the raised/gridded canvas. Opaque slate-700 for ok keeps
// the box visible without an outline; warn/crit stay as alpha tints over an
// opaque slate base so the tone color reads on top of the bg without
// blending into the dot grid.
const TONE_FILL: Record<Tone, string> = {
  ok: '#1e293b',
  warn: '#332b16',
  crit: '#3a1a1c',
}

const TONE_STROKE: Record<Tone, string> = {
  ok: 'var(--hex-bg-edge)',
  warn: 'var(--hex-accent-warn)',
  crit: 'var(--hex-accent-crit)',
}

const TONE_TEXT: Record<Tone, string> = {
  ok: 'var(--hex-ink)',
  warn: 'var(--hex-accent-warn)',
  crit: 'var(--hex-accent-crit)',
}

const CHIP_ICON: Record<Chip['kind'], string> = {
  flow: '⇢',
  temp: 'T',
  dt: 'Δ',
  press: 'P',
  pump: '↻',
  power: '⚡',
}

export function NodalDiagram({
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
  const { id: routeId } = useParams<{ id: string }>()
  const satId = routeId ? `SAT-${routeId.padStart(2, '0')}` : DEFAULT_SAT_ID
  const sat = useStore((s) => s.satellites.find((x) => x.id === satId))
  const [tab, setTab] = useState<Tab>('all')
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [mousePos, setMousePos] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  // Drill-down: one rack expanded to show its 8 servers; optionally one of
  // those servers expanded to show its CPU + 4 GPUs.
  const [drilledRackId, setDrilledRackId] = useState<string | null>(null)
  const [drilledServerId, setDrilledServerId] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const [view, setView] = useState({ x: 0, y: 0, k: 1 })
  const dragRef = useRef<{ sx: number; sy: number; vx: number; vy: number } | null>(null)

  const onMouseDown = (e: React.MouseEvent) => {
    dragRef.current = { sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }
  }
  const onMouseMove = (e: React.MouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (rect) setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top })
    const d = dragRef.current
    if (!d) return
    setView((v) => ({ ...v, x: d.vx + (e.clientX - d.sx), y: d.vy + (e.clientY - d.sy) }))
  }
  const onMouseUp = () => {
    dragRef.current = null
  }
  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    const delta = -e.deltaY * 0.001
    setView((v) => ({ ...v, k: Math.max(0.4, Math.min(2.5, v.k + delta)) }))
  }

  // Build graph from live state.
  const { nodes, edges } = useMemo(
    () => buildGraph(racks, sat, highlightRackId ?? null),
    [racks, sat, highlightRackId],
  )

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes])
  const visibleNode = (n: Node) => tab === 'all' || n.side === tab || n.side === 'rack' || n.side === 'shared'
  const visibleEdge = (e: Edge) => tab === 'all' || e.side === tab

  const hovered = hoveredId ? nodeMap.get(hoveredId) : null

  return (
    <div className="panel flex flex-col overflow-hidden flex-1 min-h-0">
      <div className="px-3 h-9 flex items-center justify-between border-b border-border shrink-0">
        <div className="text-[11px] uppercase tracking-wider text-muted font-medium font-mono">
          1D · Topology
        </div>
        <div className="flex items-center gap-2">
          <TabSwitch tab={tab} setTab={setTab} />
          {onToggleExpand && (
            <ExpandButton expanded={!!expanded} onClick={onToggleExpand} />
          )}
        </div>
      </div>
      <div
        ref={containerRef}
        className="flex-1 min-h-0 overflow-hidden cursor-grab active:cursor-grabbing"
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
        onWheel={onWheel}
      >
        <svg width="100%" height="100%" viewBox="0 0 1640 940" preserveAspectRatio="xMidYMid meet">
          <defs>
            {/* Blueprint dot grid — 24px pitch, faint slate dots. Sits inside
                the panned <g> so dots track the diagram (gives motion feedback
                while dragging). Pattern is in user-space so it follows the
                view transform; the bg rect under it is sized generously to
                cover any pan offset. */}
            <pattern id="nodal-dotgrid" x="0" y="0" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r="0.9" fill="#334155" opacity="0.5" />
            </pattern>
          </defs>
          <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
            {/* Raised canvas + dot grid. Oversized so panning doesn't expose
                page bg at the edges. */}
            <rect x="-800" y="-400" width="3200" height="1900" fill="#1e293b" fillOpacity="0.45" />
            <rect x="-800" y="-400" width="3200" height="1900" fill="url(#nodal-dotgrid)" />
            {/* Band labels */}
            <BandLabel y={28} text="POWER" />
            <BandLabel y={308} text="IT RACKS" />
            <BandLabel y={668} text="THERMAL LOOP" />

            {/* Edges first so nodes render on top */}
            {edges.filter(visibleEdge).map((e, i) => {
              const a = nodeMap.get(e.from)
              const b = nodeMap.get(e.to)
              if (!a || !b) return null
              return <EdgePath key={i} a={a} b={b} edge={e} />
            })}

            {/* Nodes */}
            {nodes.filter(visibleNode).map((n) => (
              <NodeBox
                key={n.id}
                node={n}
                hovered={hoveredId === n.id}
                onEnter={() => setHoveredId(n.id)}
                onLeave={() => setHoveredId(null)}
                onClick={() => {
                  if (n.side === 'rack') {
                    if (onPickRack) onPickRack(n.id)
                    // Toggle drill: same rack → collapse; different rack →
                    // switch focus and reset server drill.
                    if (drilledRackId === n.id) {
                      setDrilledRackId(null)
                      setDrilledServerId(null)
                    } else {
                      setDrilledRackId(n.id)
                      setDrilledServerId(null)
                    }
                  }
                }}
              />
            ))}

            {/* Drill tier — only renders when a rack is selected. Lives in
                the strip between IT RACKS (ends at y=600) and THERMAL LOOP
                (starts at y=680). Single tier; server tiles when a rack is
                drilled, chip tiles when a server is further drilled. */}
            {drilledRackId && (
              <DrillTier
                rackId={drilledRackId}
                servers={servers.filter((s) => s.rackId === drilledRackId).sort((a, b) => a.slot - b.slot)}
                drilledServerId={drilledServerId}
                onPickServer={(sid) =>
                  setDrilledServerId(drilledServerId === sid ? null : sid)
                }
                onClose={() => {
                  setDrilledRackId(null)
                  setDrilledServerId(null)
                }}
              />
            )}
          </g>
        </svg>
        {hovered && (
          <div
            className="pointer-events-none absolute bg-bg-panel border border-border px-2 py-1 font-mono text-[10px] text-line shadow-lg"
            style={{
              left: mousePos.x + 12,
              top: mousePos.y + 12,
              background: 'var(--hex-bg-panel)',
              borderColor: 'var(--hex-bg-edge)',
            }}
          >
            <div className="text-[9px] text-muted uppercase tracking-wider mb-0.5">
              {hovered.label}
            </div>
            {hovered.sub && (
              <div className="tabular text-[10px]">{hovered.sub}</div>
            )}
          </div>
        )}
      </div>
      <div className="px-3 py-1 border-t border-border text-[10px] text-muted font-mono shrink-0">
        Drag to pan · wheel to zoom · click a rack to drill into servers · click a server to drill into chips
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────
// Drill-down tier: servers (8 per rack) or chips (CPU + 4 GPUs per server)
// ─────────────────────────────────────────────────────────────────────────

// Each server has one CPU and four GPUs in our model. GPUs run hotter than
// the CPU under compute workloads — derive temps deterministically from the
// server's tempCpu so the same server always looks the same.
type ServerLike = {
  id: string
  rackId: string
  slot: number
  tempCpu: number
  gpuLoad: number
  cpuLoad: number
  workload: string
}

type ChipNode = { id: string; kind: 'cpu' | 'gpu'; idx: number; temp: number }

function computeChips(server: ServerLike): ChipNode[] {
  // Mulberry32 seeded on server id → deterministic per-chip offsets.
  let seed = 0
  for (let i = 0; i < server.id.length; i++) seed = (seed * 31 + server.id.charCodeAt(i)) >>> 0
  const rand = (): number => {
    seed = (seed + 0x6d2b79f5) >>> 0
    let t = seed
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const chips: ChipNode[] = []
  chips.push({ id: `${server.id}-CPU`, kind: 'cpu', idx: 0, temp: server.tempCpu + (rand() - 0.5) * 1.5 })
  // GPUs typically run hotter than CPU under compute workloads. gpuLoad is
  // stored as a 0-100 percentage (see SERVER_METRICS, mean ≈ 88), so
  // normalize before scaling. With baseline CPU ≈ 64°C, this puts healthy
  // GPUs at 70–73°C — visibly warmer than CPU but still in the ok band
  // (<75°C threshold).
  const gpuLoadFrac = Math.min(1, Math.max(0, server.gpuLoad / 100))
  for (let i = 0; i < 4; i++) {
    const hotBoost = 3 + gpuLoadFrac * 7 + (rand() - 0.5) * 2
    chips.push({ id: `${server.id}-GPU${i + 1}`, kind: 'gpu', idx: i + 1, temp: server.tempCpu + hotBoost })
  }
  return chips
}

function DrillTier({
  rackId,
  servers,
  drilledServerId,
  onPickServer,
  onClose,
}: {
  rackId: string
  servers: ServerLike[]
  drilledServerId: string | null
  onPickServer: (id: string) => void
  onClose: () => void
}) {
  // Layout: a strip from y=608 to y=672, full canvas width with padding.
  const STRIP_Y = 612
  const STRIP_H = 60
  const STRIP_X = 80
  const STRIP_W = 1480
  // Header label + close button at the top of the strip.
  const drilledServer = drilledServerId
    ? servers.find((s) => s.id === drilledServerId) ?? null
    : null
  // Servers row: 8 tiles, centered, with gaps.
  const N = servers.length || 8
  const tileGap = 12
  const tileW = (STRIP_W - 200 - tileGap * (N - 1)) / N
  const tileH = STRIP_H
  const rowOriginX = STRIP_X + 200 // leave 200px on the left for the title block
  return (
    <g>
      {/* Strip background — slightly lighter than the canvas to read as a
          dedicated drill region. */}
      <rect
        x={STRIP_X - 16}
        y={STRIP_Y - 10}
        width={STRIP_W + 32}
        height={STRIP_H + 20}
        rx={8}
        fill="#0f172a"
        fillOpacity="0.85"
        stroke="var(--hex-accent-warn)"
        strokeOpacity="0.45"
      />
      {/* Title block */}
      <text x={STRIP_X} y={STRIP_Y + 18} fontFamily="var(--font-mono)" fontSize="11"
            fill="var(--hex-ink-dim)" letterSpacing="0.05em">
        {drilledServer ? 'CHIPS' : 'SERVERS'} · {drilledServer ? drilledServer.id : rackId}
      </text>
      <text x={STRIP_X} y={STRIP_Y + 36} fontFamily="var(--font-mono)" fontSize="10"
            fill="var(--hex-ink-faint)">
        {drilledServer ? '1 CPU · 4 GPU' : `${N} servers`}
      </text>
      {/* Close (×) */}
      <g
        onClick={(e) => { e.stopPropagation(); onClose() }}
        style={{ cursor: 'pointer' }}
      >
        <rect x={STRIP_X + 158} y={STRIP_Y + 4} width={18} height={18} rx={3}
              fill="transparent" stroke="var(--hex-ink-faint)" />
        <text x={STRIP_X + 167} y={STRIP_Y + 17} textAnchor="middle"
              fontFamily="var(--font-mono)" fontSize="12" fill="var(--hex-ink-dim)">×</text>
      </g>
      {/* Server tiles OR chip tiles, depending on drill depth */}
      {!drilledServer && servers.map((s, i) => (
        <ServerTile
          key={s.id}
          x={rowOriginX + i * (tileW + tileGap)}
          y={STRIP_Y}
          w={tileW}
          h={tileH}
          server={s}
          onClick={() => onPickServer(s.id)}
        />
      ))}
      {drilledServer && (() => {
        const chips = computeChips(drilledServer)
        const cN = chips.length
        const cTileW = (STRIP_W - 200 - tileGap * (cN - 1)) / cN
        return chips.map((c, i) => (
          <ChipTile
            key={c.id}
            x={rowOriginX + i * (cTileW + tileGap)}
            y={STRIP_Y}
            w={cTileW}
            h={tileH}
            chip={c}
          />
        ))
      })()}
    </g>
  )
}

function ServerTile({
  x, y, w, h, server, onClick,
}: { x: number; y: number; w: number; h: number; server: ServerLike; onClick: () => void }) {
  const tone: Tone = server.tempCpu >= 60 ? 'crit' : server.tempCpu >= 50 ? 'warn' : 'ok'
  // Shorten the workload label so it fits in the tile. Tile widths are
  // ~150px; at fontSize 11 that's roughly 14–16 mono chars. Strip the
  // "PRIMARY / detail" form down to the primary, then cap with ellipsis.
  const shortWorkload = (() => {
    const head = (server.workload ?? '').split(/[\s/·]/, 1)[0] ?? ''
    return head.length > 12 ? head.slice(0, 11) + '…' : head
  })()
  // Light text throughout — tile fills are translucent tints over the dark
  // panel bg, so muted/dim text loses too much luminance. Tone is conveyed
  // by the border + the temp line rather than the body text color.
  return (
    <g style={{ cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); onClick() }}>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={5}
        fill={TONE_FILL[tone]}
        stroke={TONE_STROKE[tone]}
        strokeWidth="1.4"
      />
      <text x={x + 8} y={y + 17} fontFamily="var(--font-mono)" fontSize="11"
            fill="#ffffff" fontWeight="700">
        {server.id}
      </text>
      <text x={x + 8} y={y + 33} fontFamily="var(--font-mono)" fontSize="11"
            fill={TONE_TEXT[tone]} fontWeight="600">
        {server.tempCpu.toFixed(0)}°
        <tspan dx="6" fill="#e2e8f0">{shortWorkload}</tspan>
      </text>
      <text x={x + 8} y={y + 49} fontFamily="var(--font-mono)" fontSize="10"
            fill="#cbd5e1">
        cpu {server.cpuLoad.toFixed(0)}% · gpu {server.gpuLoad.toFixed(0)}%
      </text>
    </g>
  )
}

function ChipTile({
  x, y, w, h, chip,
}: { x: number; y: number; w: number; h: number; chip: ChipNode }) {
  const tone: Tone = chip.temp >= 75 ? 'crit' : chip.temp >= 65 ? 'warn' : 'ok'
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={5}
        fill={TONE_FILL[tone]}
        stroke={TONE_STROKE[tone]}
        strokeWidth="1"
      />
      <text x={x + 8} y={y + 18} fontFamily="var(--font-mono)" fontSize="11"
            fill={TONE_TEXT[tone]} fontWeight="700">
        {chip.kind === 'cpu' ? 'CPU' : `GPU-${chip.idx}`}
      </text>
      <text x={x + 8} y={y + 36} fontFamily="var(--font-mono)" fontSize="11"
            fill="var(--hex-ink)" fontWeight="600">
        {chip.temp.toFixed(1)}°C
      </text>
      <text x={x + 8} y={y + 50} fontFamily="var(--font-mono)" fontSize="9"
            fill="var(--hex-ink-faint)">
        {chip.kind === 'gpu' ? 'compute' : 'control'}
      </text>
    </g>
  )
}

// ─────────────────────────────────────────────────────────────────────────
// Graph construction
// ─────────────────────────────────────────────────────────────────────────

function buildGraph(
  racks: ReturnType<typeof useStore.getState>['racks'],
  sat: ReturnType<typeof useStore.getState>['satellites'][number] | undefined,
  highlightRackId: string | null,
) {
  const nodes: Node[] = []
  const edges: Edge[] = []

  // ── POWER band (top)
  nodes.push({ id: 'solar-port', x: 60, y: 60, w: 180, h: 100, label: 'Solar wing port', side: 'power',
    sub: sat ? `${(sat.powerGen / 2 / 1000).toFixed(2)} MW` : '—' })
  nodes.push({ id: 'solar-stbd', x: 60, y: 180, w: 180, h: 100, label: 'Solar wing stbd', side: 'power',
    sub: sat ? `${(sat.powerGen / 2 / 1000).toFixed(2)} MW` : '—' })
  nodes.push({ id: 'bus', x: 360, y: 120, w: 200, h: 100, label: 'Bus', side: 'power',
    sub: sat ? `${sat.hotTemp.toFixed(0)}°C` : '—',
    tone: sat && sat.hotTemp > 30 ? 'warn' : 'ok' })
  nodes.push({ id: 'battery', x: 680, y: 60, w: 160, h: 90, label: 'Battery', side: 'power',
    sub: sat ? `SoC ${(sat.batterySoc * 100).toFixed(0)}%` : '—' })
  nodes.push({ id: 'pdu', x: 680, y: 180, w: 160, h: 90, label: 'PDU', side: 'power',
    sub: sat ? `${(sat.powerConsumed / 1000).toFixed(2)} MW` : '—' })

  edges.push({ from: 'solar-port', to: 'bus', side: 'power',
    chips: sat ? [{ kind: 'power', value: `${(sat.powerGen / 2 / 1000).toFixed(2)}MW` }] : [] })
  edges.push({ from: 'solar-stbd', to: 'bus', side: 'power',
    chips: sat ? [{ kind: 'power', value: `${(sat.powerGen / 2 / 1000).toFixed(2)}MW` }] : [] })
  edges.push({ from: 'bus', to: 'battery', side: 'power' })
  edges.push({ from: 'bus', to: 'pdu', side: 'power',
    chips: sat ? [{ kind: 'power', value: `${(sat.powerConsumed / 1000).toFixed(2)}MW` }] : [] })

  // ── IT RACKS band (mid) — 2 rows of 6
  const ROW_A_Y = 340
  const ROW_B_Y = 500
  const RACK_W = 140
  const RACK_H = 100
  const RACK_GAP = 30
  const RACKS_START_X = 240
  for (let i = 0; i < 12; i++) {
    const r = racks[i]
    if (!r) continue
    const row = i < 6 ? 'A' : 'B'
    const col = i % 6
    const x = RACKS_START_X + col * (RACK_W + RACK_GAP)
    const y = row === 'A' ? ROW_A_Y : ROW_B_Y
    const proj = projectOutletAt(r.id, 300) ?? r.outletTemp
    const tone: Tone = proj >= 60 ? 'crit' : proj >= THROTTLE_ONSET_C ? 'warn' : 'ok'
    nodes.push({
      id: r.id,
      x,
      y,
      w: RACK_W,
      h: RACK_H,
      label: r.id,
      sub: `${r.outletTemp.toFixed(0)}° · ${r.powerDraw.toFixed(0)}kW`,
      side: 'rack',
      tone,
      clickable: true,
      emphasis: highlightRackId === r.id,
    })
    // PDU → rack
    edges.push({ from: 'pdu', to: r.id, side: 'power' })
  }

  // ── THERMAL LOOP band (bottom)
  nodes.push({ id: 'plates', x: 240, y: 700, w: 180, h: 100, label: 'Cold plates ×12', side: 'thermal',
    sub: 'per-rack inlet → outlet' })
  nodes.push({ id: 'branches', x: 480, y: 700, w: 160, h: 100, label: 'Branches', side: 'thermal',
    sub: 'L-pipe pairs' })
  nodes.push({ id: 'manifold', x: 700, y: 700, w: 200, h: 100, label: 'Supply / return manifolds', side: 'thermal',
    sub: '+ pump' })
  nodes.push({ id: 'chiller', x: 960, y: 700, w: 160, h: 100, label: 'Chiller', side: 'thermal',
    sub: sat ? `${sat.coldTemp.toFixed(0)}°C side` : '—' })
  nodes.push({ id: 'rad', x: 1180, y: 700, w: 200, h: 100, label: 'Radiator ×4', side: 'thermal',
    sub: sat ? `surface ${(sat.coldTemp + 15).toFixed(0)}°C` : '—' })
  nodes.push({ id: 'space', x: 1440, y: 700, w: 140, h: 100, label: 'Space', side: 'shared',
    sub: 'IR sink' })

  const meanOutlet = racks.reduce((a, r) => a + r.outletTemp, 0) / Math.max(1, racks.length)
  const meanFlow = racks.length * 0.35

  // Aggregate rack → plates edge
  edges.push({ from: 'rad', to: 'space', side: 'thermal',
    chips: [{ kind: 'temp', value: `~3K` }] })
  edges.push({ from: 'chiller', to: 'rad', side: 'thermal',
    chips: sat ? [{ kind: 'temp', value: `${(sat.coldTemp + 5).toFixed(0)}°` }] : [] })
  edges.push({ from: 'manifold', to: 'chiller', side: 'thermal',
    chips: [{ kind: 'flow', value: `${meanFlow.toFixed(1)} L/s` }] })
  edges.push({ from: 'branches', to: 'manifold', side: 'thermal',
    chips: [{ kind: 'temp', value: `${meanOutlet.toFixed(0)}° out` }] })
  edges.push({ from: 'plates', to: 'branches', side: 'thermal',
    chips: [{ kind: 'dt', value: `+${(meanOutlet - 25).toFixed(0)}°` }] })

  // Rack → plate (aggregated single edge to reduce visual noise)
  edges.push({ from: 'pdu', to: 'plates', side: 'thermal' })

  return { nodes, edges }
}

// ─────────────────────────────────────────────────────────────────────────
// SVG primitives
// ─────────────────────────────────────────────────────────────────────────

function NodeBox({
  node,
  hovered,
  onEnter,
  onLeave,
  onClick,
}: {
  node: Node
  hovered: boolean
  onEnter: () => void
  onLeave: () => void
  onClick: () => void
}) {
  const tone = node.tone ?? 'ok'
  const fill = TONE_FILL[tone]
  const stroke = node.emphasis ? 'var(--hex-ink)' : TONE_STROKE[tone]
  const textColor = TONE_TEXT[tone]
  return (
    <g
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      onClick={onClick}
      style={{ cursor: node.clickable ? 'pointer' : 'default' }}
    >
      <rect
        x={node.x}
        y={node.y}
        width={node.w}
        height={node.h}
        rx={6}
        ry={6}
        fill={fill}
        stroke={stroke}
        strokeWidth={node.emphasis || hovered ? 2 : 1}
      />
      <text
        x={node.x + 10}
        y={node.y + 24}
        fill={textColor}
        fontSize={13}
        fontFamily="Sora, sans-serif"
        fontWeight={600}
      >
        {node.label}
      </text>
      {node.sub && (
        <text
          x={node.x + 10}
          y={node.y + 44}
          fill="var(--hex-ink-dim)"
          fontSize={11}
          fontFamily="JetBrains Mono, monospace"
        >
          {node.sub}
        </text>
      )}
      <text
        x={node.x + node.w - 8}
        y={node.y + 16}
        textAnchor="end"
        fill={SIDE_STROKE[node.side]}
        fontSize={10}
        fontFamily="JetBrains Mono, monospace"
      >
        {node.side === 'power' ? '⚡' : node.side === 'thermal' ? '≈' : node.side === 'rack' ? '▦' : '·'}
      </text>
    </g>
  )
}

function EdgePath({ a, b, edge }: { a: Node; b: Node; edge: Edge }) {
  // Compute approximate exit/enter points based on node centers.
  const ax = a.x + a.w / 2
  const ay = a.y + a.h / 2
  const bx = b.x + b.w / 2
  const by = b.y + b.h / 2
  // Anchor to the closest side of each box.
  const a_left = a.x
  const a_right = a.x + a.w
  const a_top = a.y
  const a_bottom = a.y + a.h
  const b_left = b.x
  const b_right = b.x + b.w
  const b_top = b.y
  const b_bottom = b.y + b.h

  let sx = ax
  let sy = ay
  let ex = bx
  let ey = by
  if (bx > ax + a.w) {
    sx = a_right
    sy = ay
    ex = b_left
    ey = by
  } else if (bx < ax - a.w) {
    sx = a_left
    sy = ay
    ex = b_right
    ey = by
  } else if (by > ay) {
    sx = ax
    sy = a_bottom
    ex = bx
    ey = b_top
  } else {
    sx = ax
    sy = a_top
    ex = bx
    ey = b_bottom
  }

  const midX = (sx + ex) / 2
  const midY = (sy + ey) / 2
  const path = `M ${sx} ${sy} C ${midX} ${sy}, ${midX} ${ey}, ${ex} ${ey}`
  const stroke = edge.tone ? TONE_STROKE[edge.tone] : SIDE_STROKE[edge.side]

  return (
    <g>
      <path
        d={path}
        fill="none"
        stroke={stroke}
        strokeWidth={1.2}
        opacity={0.65}
      />
      {edge.chips && edge.chips.length > 0 && (
        <ChipGroup chips={edge.chips} x={midX} y={midY} />
      )}
    </g>
  )
}

function ChipGroup({ chips, x, y }: { chips: Chip[]; x: number; y: number }) {
  return (
    <g>
      {chips.map((c, i) => (
        <g key={i} transform={`translate(${x - 30 + i * 60} ${y - 12})`}>
          <rect
            x={0}
            y={0}
            width={56}
            height={18}
            rx={3}
            fill="var(--hex-bg-panel)"
            stroke={c.tone ? TONE_STROKE[c.tone] : 'var(--hex-bg-edge)'}
          />
          <text
            x={6}
            y={12}
            fill="var(--hex-ink-muted)"
            fontSize={9}
            fontFamily="JetBrains Mono, monospace"
          >
            {CHIP_ICON[c.kind]} {c.value}
          </text>
        </g>
      ))}
    </g>
  )
}

function BandLabel({ y, text }: { y: number; text: string }) {
  return (
    <text
      x={32}
      y={y}
      fill="var(--hex-ink-dim)"
      fontSize={11}
      fontFamily="JetBrains Mono, monospace"
      letterSpacing={2}
    >
      {text}
    </text>
  )
}

function TabSwitch({ tab, setTab }: { tab: Tab; setTab: (t: Tab) => void }) {
  return (
    <div className="flex items-center gap-1 text-[10px]">
      {(['all', 'power', 'thermal'] as Tab[]).map((t) => (
        <button
          key={t}
          onClick={() => setTab(t)}
          className={`px-2 h-6 border rounded-sm font-mono uppercase ${
            tab === t
              ? 'border-line text-line'
              : 'border-border text-muted hover:text-line'
          }`}
        >
          {t}
        </button>
      ))}
    </div>
  )
}
