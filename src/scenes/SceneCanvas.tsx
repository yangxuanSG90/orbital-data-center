import { Canvas } from '@react-three/fiber'
import type { ReactNode } from 'react'
import { Panel } from '../ui/Panel'
import { useLocation, useParams } from 'react-router-dom'
import { DEFAULT_SAT_ID, GROUND_STATIONS } from '../sim/constants'
import { useStore } from '../store'
import { HEATMAP_RANGES, HEATMAP_SCHEMES, midC } from '../state/heatmapSettings'

export function SceneCanvas({ children }: { children: ReactNode }) {
  const view = useViewKey()
  const groundStation = useGroundStationFromUrl()
  const { id: routeId } = useParams<{ id: string }>()
  const satId = routeId ? `SAT-${routeId.padStart(2, '0')}` : DEFAULT_SAT_ID
  const code =
    view === 'fleet' ? 'SCENE / FLEET'
    : view === 'sat' ? `SCENE / ${satId}`
    : view === 'ground' ? `SCENE / GROUND${groundStation ? ` / ${groundStation.id}` : ''}`
    : 'SCENE / INTERIOR'
  const title =
    view === 'fleet' ? 'Constellation'
    : view === 'sat' ? 'Satellite DC'
    : view === 'ground' ? (groundStation?.name ?? 'Ground Station')
    : 'Pressurized Module'
  // Heatmap mode swaps the canvas cursor to crosshair for an "eyedropper /
  // IR thermal sampling" feel. Scoped to interior so the fleet/sat views are
  // unaffected.
  const heatmapMode = useStore((s) => s.heatmapMode)
  // Heatmap mode swaps the canvas cursor to crosshair in interior + sat views
  // (both views run the heatmap; fleet view doesn't).
  const cursorClass =
    (view === 'interior' || view === 'sat') && heatmapMode ? 'cursor-crosshair' : ''

  // Click outside any clickable mesh → deselect (fleet view only).
  // R3F fires onPointerMissed when the raycast hits no mesh at all.
  const onPointerMissed = () => {
    if (view === 'fleet') {
      useStore.getState().setSelection({ satId: null, groundStationId: null })
    }
  }

  return (
    <Panel code={code} title={title} className="overflow-hidden">
      <div className={`relative h-full w-full ${cursorClass}`}>
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [0, 0, 6], fov: 50, near: 0.05, far: 1e8 }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            // Phase EE: needed to depth-resolve the sat (~25 SU) against
            // Earth (1.43 M SU) in the SAT view's floating-origin scene.
            // Has no effect for the fleet view (small coord range).
            logarithmicDepthBuffer: true,
          }}
          shadows
          onPointerMissed={onPointerMissed}
        >
          <color attach="background" args={['#0f172a']} />
          {children}
        </Canvas>
        {view === 'interior' && <HeatmapLegend />}
        {view === 'sat' && <SatHeatmapLegend />}
      </div>
    </Panel>
  )
}

// Bottom-left thermal-palette legend. Only visible while heatmap mode is on.
// Both legends read scheme + range from the store so the user's choice in the
// HeatmapSettings popover is reflected here instantly. Interior range stays
// fixed at 20..60°C (tied to the rack outletTemp simulation, not user-tunable);
// SAT range follows the selected preset (±50 / ±150 / Full).
function HeatmapLegend() {
  const on = useStore((s) => s.heatmapMode)
  const scheme = useStore((s) => s.heatmapScheme)
  if (!on) return null
  const stops = HEATMAP_SCHEMES[scheme].stops
  // Interior shader uses stops[1..3] of the SAT palette (see setInteriorHeatmapPalette).
  const gradient = `linear-gradient(to right, ${stops[1]} 0%, ${stops[2]} 50%, ${stops[3]} 100%)`
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 z-10 select-none">
      <div className="border border-border bg-bg/85 px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-line backdrop-blur-sm">
        <div className="mb-1 text-muted">Heatmap · surface temp · {HEATMAP_SCHEMES[scheme].short}</div>
        <div className="h-2 w-40 border border-border" style={{ background: gradient }} />
        <div className="mt-1 flex w-40 justify-between text-muted tabular">
          <span>20°C</span>
          <span>40°C</span>
          <span>60°C</span>
        </div>
      </div>
    </div>
  )
}

// Sat heatmap legend — 5-stop palette across the selected temperature range.
// Both the gradient stops and the tick labels follow the user's choice in
// HeatmapSettings, so swapping schemes/ranges takes effect here immediately.
function SatHeatmapLegend() {
  const on = useStore((s) => s.heatmapMode)
  const scheme = useStore((s) => s.heatmapScheme)
  const rangeKey = useStore((s) => s.heatmapRangeKey)
  if (!on) return null
  const stops = HEATMAP_SCHEMES[scheme].stops
  const r = HEATMAP_RANGES[rangeKey]
  const gradient = `linear-gradient(to right, ${stops[0]} 0%, ${stops[1]} 25%, ${stops[2]} 50%, ${stops[3]} 75%, ${stops[4]} 100%)`
  const mid = midC(rangeKey)
  const q1 = (r.minC + mid) / 2
  const q3 = (mid + r.maxC) / 2
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 z-10 select-none">
      <div className="border border-border bg-bg/85 px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-line backdrop-blur-sm">
        <div className="mb-1 text-muted">
          Heatmap · surface temp · {HEATMAP_SCHEMES[scheme].short} · {r.short}
        </div>
        <div className="h-2 w-52 border border-border" style={{ background: gradient }} />
        <div className="mt-1 flex w-52 justify-between text-muted tabular">
          <span>{fmtTickC(r.minC)}</span>
          <span>{fmtTickC(q1)}</span>
          <span>{fmtTickC(mid)}</span>
          <span>{fmtTickC(q3)}</span>
          <span>{fmtTickC(r.maxC)}</span>
        </div>
      </div>
    </div>
  )
}

// Use minus sign for negatives to match the rest of the HUD's typographic
// style. Always render °C suffix at endpoints; drop it on inner ticks so the
// row reads "−150 · −75 · 0 · +75 · +150°C" instead of repeating units.
function fmtTickC(c: number): string {
  const rounded = Math.round(c)
  const sign = rounded < 0 ? '−' : rounded > 0 ? '+' : ''
  return `${sign}${Math.abs(rounded)}°`
}

function useViewKey(): 'fleet' | 'sat' | 'interior' | 'ground' {
  const loc = useLocation()
  if (loc.pathname.includes('/interior')) return 'interior'
  if (loc.pathname.startsWith('/sat')) return 'sat'
  if (loc.pathname.startsWith('/ground')) return 'ground'
  return 'fleet'
}

// Resolve the station id from the URL (works at /ground/:id) so we can put
// the city name in the Panel title without threading props through Outlet.
function useGroundStationFromUrl(): { id: string; name: string } | null {
  const loc = useLocation()
  const m = loc.pathname.match(/^\/ground\/([^/]+)/)
  if (!m) return null
  const station = GROUND_STATIONS.find((g) => g.id === m[1])
  return station ? { id: station.id, name: station.name } : null
}
