import { useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { TopBar } from '../../ui/TopBar'
import { HeatmapTooltip } from '../../ui/HeatmapTooltip'
import { HeatmapSettings } from '../../ui/HeatmapSettings'
import { useSimTick } from '../../sim/tick'
import { useGlobalKeys } from '../../hooks/useGlobalKeys'
import { useStore } from '../../store'
import { Panel } from '../../ui/Panel'
import { CollapsibleColumn } from '../../ui/CollapsibleColumn'
import { useSimCoupler } from './useSimCoupler'
import { useSimStore } from '../../state/simParams'
import { SliderRow } from './SimControls'
import { ExteriorParamsTab } from './ExteriorParamsTab'
import { InteriorParamsTab } from './InteriorParamsTab'
import { OrbitParamsTab } from './OrbitParamsTab'
import { SimResultsFooter } from './SimResultsFooter'
import { SimPresets } from './SimPresets'
import { SimulationReport } from './SimulationReport'

// Sub-scene imports — reused verbatim from the live SAT / Interior views.
import { SatScene } from '../../scenes/SatScene'
import { InteriorScene } from '../../scenes/InteriorScene'

// /sat/:id/simulate — Simulation playground.
//
// Two reused 3D scenes (Exterior / Interior) togglable via the top-of-canvas
// tab pill, with a right-side collapsible panel of parameter sliders. The
// useSimCoupler hook flips the sim store into `active` for the page's
// lifetime; LiquidRadiator and the heatmap shaders read sim params and
// rebuild geometry / re-bias temperatures live as the user moves sliders.
//
// Heatmap is forced ON for the page so the parameter changes are visually
// readable; the user's previous heatmap-toggle state is restored on unmount.

type SimView = 'exterior' | 'interior'
// Params tab is a superset of scene view: 'orbit' is a params-only tab that
// doesn't change which 3D scene the canvas renders. Picking Orbit leaves the
// last-selected Exterior/Interior scene up so the user can pick a row and
// keep watching the flux/temp story on whichever scene they were already in.
type ParamsTab = SimView | 'orbit'

export function SimulateApp() {
  useSimTick()
  useGlobalKeys()
  useSimCoupler()

  // Force heatmap on for the duration of the sim page (it's the whole point).
  // Stash + restore the user's prior setting.
  useEffect(() => {
    const prev = useStore.getState().heatmapMode
    if (!prev) useStore.getState().toggleHeatmap()
    return () => {
      if (!prev && useStore.getState().heatmapMode) useStore.getState().toggleHeatmap()
    }
  }, [])

  const [view, setView] = useState<SimView>('exterior')
  // Params tab is independent of scene view — see ParamsTab comment.
  const [tab, setTab] = useState<ParamsTab>('exterior')
  const [reportOpen, setReportOpen] = useState(false)
  const [rightCollapsed, setRightCollapsed] = useState(false)
  // Right-panel width mode. `wide` ≈ 2.5× normal so the param sliders can lay
  // out in two columns for easier scanning. Independent of `rightCollapsed`
  // — when the panel is hidden, width is irrelevant; toggling wide while
  // hidden persists for when the user re-opens.
  const [rightWide, setRightWide] = useState(false)
  const rightColWidth = rightCollapsed ? '32px' : rightWide ? '950px' : '380px'

  return (
    <div className="flex h-full w-full flex-col bg-bg text-line">
      <TopBar />
      <div
        className="grid min-h-0 flex-1 gap-2 p-2"
        style={{
          gridTemplateColumns: `1fr ${rightColWidth}`,
          // Without an explicit row, CSS Grid sizes the row to the tallest
          // child's content height, so a Panel with `h-full` resolves to
          // its own content height (circular) and stops constraining its
          // body. minmax(0,1fr) caps the row at the available flex height
          // so `overflow-auto` regions can actually scroll.
          gridTemplateRows: 'minmax(0, 1fr)',
        }}
      >
        {/* Scene area with the view toggle. `min-w-0` lets the 1fr column
            shrink below the canvas's intrinsic min-content when the user
            widens the right panel to 2.5×; without it the canvas pushes the
            right panel off-screen. */}
        <div className="relative min-h-0 min-w-0">
          <Panel code={`SIM / ${view.toUpperCase()}`} title={view === 'exterior' ? 'Exterior · Radiator subsystem' : 'Interior · Module thermal'} className="h-full overflow-hidden">
            <div className="relative h-full w-full">
              <Canvas
                dpr={[1, 2]}
                camera={{ position: [0, 0, 6], fov: 50, near: 0.05, far: 1e8 }}
                gl={{
                  antialias: true,
                  powerPreference: 'high-performance',
                  // Phase EE: see SceneCanvas — needed for floating-origin
                  // sat (~25 SU) vs Earth (1.43 M SU) depth precision.
                  logarithmicDepthBuffer: true,
                }}
              >
                <color attach="background" args={['#0f172a']} />
                {view === 'exterior' ? <ExteriorSubScene /> : <InteriorSubScene />}
              </Canvas>

              {/* Toggle pill — top center. Mirrors params-tab when on
                  Exterior/Interior; leaves params tab alone otherwise so
                  switching scene while on Orbit doesn't kick the user back
                  to a params tab they didn't ask for. */}
              <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center">
                <div className="pointer-events-auto flex border border-border bg-bg/85 backdrop-blur-sm">
                  <ToggleButton active={view === 'exterior'} onClick={() => { setView('exterior'); if (tab !== 'orbit') setTab('exterior') }}>
                    Exterior
                  </ToggleButton>
                  <ToggleButton active={view === 'interior'} onClick={() => { setView('interior'); if (tab !== 'orbit') setTab('interior') }}>
                    Interior
                  </ToggleButton>
                </div>
              </div>

              {/* Report trigger — top-right of the canvas. Lives here (not
                  the params panel) so it doesn't compete with sliders for
                  vertical space, and so it reads as a primary scene action.
                  The modal it opens still hosts the Export PDF button. */}
              <div className="absolute top-3 right-3 z-10">
                <button
                  onClick={() => setReportOpen(true)}
                  className="border border-accent bg-accent/15 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-line backdrop-blur-sm hover:bg-accent/25"
                >
                  Report ⤓
                </button>
              </div>

              {/* Heatmap legend lives on the canvas (matches main views). */}
              <SimHeatmapLegend view={view} />
            </div>
          </Panel>
        </div>

        {/* Right panel — params + presets + footer. */}
        <CollapsibleColumn
          side="right"
          collapsed={rightCollapsed}
          onToggle={() => setRightCollapsed((v) => !v)}
        >
          <Panel
            code="SIM / PARAMS"
            title="Simulation parameters"
            className="h-full overflow-hidden"
            bodyClassName="flex min-h-0 flex-1 flex-col overflow-hidden"
            headerActions={
              <button
                onClick={() => setRightWide((v) => !v)}
                className="border border-border bg-bg/40 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted hover:text-line hover:border-line"
                title={rightWide ? 'Narrow panel (1.0×)' : 'Wide panel (2.5×) — 2-column layout'}
              >
                {rightWide ? '⤡ 1.0×' : '⤢ 2.5×'}
              </button>
            }
          >
            <SimPresets />
            {/* Tab bar — Exterior/Interior also flip the 3D scene; Orbit
                is params-only (3D scene keeps its last Exterior/Interior). */}
            <div className="flex border-b border-border">
              <TabButton active={tab === 'exterior'} onClick={() => { setTab('exterior'); setView('exterior') }}>
                Exterior
              </TabButton>
              <TabButton active={tab === 'interior'} onClick={() => { setTab('interior'); setView('interior') }}>
                Interior
              </TabButton>
              <TabButton active={tab === 'orbit'} onClick={() => setTab('orbit')}>
                Orbit
              </TabButton>
            </div>
            {/* Scrollable params region — the only thing that scrolls inside
                the panel. Presets, tabs, results footer + report button all
                stay pinned. */}
            <div className="min-h-0 flex-1 overflow-y-auto">
              <HeatmapSettings showRenderMode />
              {tab === 'exterior'
                ? <ExteriorParamsTab wide={rightWide} />
                : tab === 'interior'
                ? <InteriorParamsTab wide={rightWide} />
                : <OrbitParamsTab />}
            </div>
            {/* Orbit phase — pinned (not in the scrollable tabs) so it's
                reachable from both Exterior and Interior. Drives the 3D sun
                position + articulation + heatmap AND the instantaneous
                physics readouts below. */}
            <OrbitPhaseRow />
            <SimResultsFooter />
          </Panel>
        </CollapsibleColumn>
      </div>

      {reportOpen && <SimulationReport onClose={() => setReportOpen(false)} />}
      <HeatmapTooltip />
    </div>
  )
}

// Orbit-phase slider row. 0 = subsolar, 0.5 = eclipse mid (same convention
// as the SAT inspector's OrbitPhaseSlider + the heatmap bias).
function OrbitPhaseRow() {
  const phase = useSimStore((s) => s.phase)
  const setPhase = useSimStore((s) => s.setPhase)
  return (
    <div className="border-t border-border px-4 py-3">
      <SliderRow
        label="Orbit phase  ☀ 0° · ☾ 180°"
        unit="°"
        value={phase * 360}
        min={0}
        max={360}
        step={1}
        decimals={0}
        onChange={(v) => setPhase(v / 360)}
      />
    </div>
  )
}

function ToggleButton({ active, onClick, children }: {
  active: boolean; onClick: () => void; children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider ${
        active ? 'bg-accent/15 text-line' : 'text-muted hover:text-line'
      }`}
    >
      {children}
    </button>
  )
}

function TabButton({ active, onClick, children }: {
  active: boolean; onClick: () => void; children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 border-b-2 px-3 py-2 font-mono text-[11px] uppercase tracking-wider ${
        active ? 'border-accent text-line' : 'border-transparent text-muted hover:text-line'
      }`}
    >
      {children}
    </button>
  )
}

// Sub-scenes — direct reuse of the SAT and Interior scene definitions. The
// same shaders/materials are mounted, so all our heatmap-coupler uniform
// writes land on the same materials and the visual responds live.
function ExteriorSubScene() {
  return <SatScene />
}

function InteriorSubScene() {
  return <InteriorScene />
}

// Mini legend that floats in the bottom-left of the canvas, matching the
// legends in SceneCanvas but scoped to the sim page (which doesn't go
// through SceneCanvas — it mounts its own Canvas).
function SimHeatmapLegend({ view }: { view: SimView }) {
  // Re-use the actual scheme-aware legends? They're inside SceneCanvas as
  // private components. Simpler: drop a tiny copy here that reads from the
  // store and HEATMAP_SCHEMES.
  return null // legend already lives inside SceneCanvas for the main views;
              // on the sim page the right-panel results footer carries the
              // numeric readouts so a duplicate legend would be noise. Leave
              // a stub here so it's obvious where to add one later.
  // (Intentional: equilibrium readouts in the footer replace the legend's
  // function on this page.)
  // We keep the prop so future legend variants can branch on `view`.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  void view
}
