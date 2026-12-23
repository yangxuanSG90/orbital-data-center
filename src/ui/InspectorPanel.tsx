import { useLocation, useParams } from 'react-router-dom'
import { useMemo } from 'react'
import { Panel } from './Panel'
import {
  nearestStation,
  satSubpoint,
  useFleetAggregates,
  useJobs,
  useSatById,
  useStore,
  useTrackedSat,
} from '../store'
import { JOB_PROCESS_RATE_TB_PER_S } from '../sim/constants'
import { BigReadout } from './BigReadout'
import { Sparkline } from './Sparkline'
import { BarGauge } from './BarGauge'
import { useWarpNavigate } from '../transitions/useWarpNavigate'
import { DEFAULT_SAT_ID } from '../sim/constants'
import { GroundStationInspector } from './GroundStationInspector'
import { OrbitPhaseSlider } from './OrbitPhaseSlider'
import { HeatmapSettings } from './HeatmapSettings'

type View = 'fleet' | 'sat' | 'interior' | 'ground'

export function InspectorPanel() {
  const view = useViewKey()
  const groundStationFromUrl = useGroundStationFromUrl()
  if (view === 'ground' && groundStationFromUrl) {
    // On the ground route, the URL is the source of truth for which station
    // we're inspecting — selection state is just a downstream mirror that
    // the GroundScene sets on mount.
    return <GroundStationInspector stationId={groundStationFromUrl} />
  }
  if (view === 'fleet') return <FleetInspector />
  if (view === 'sat') return <SatInspector />
  return <InteriorInspector />
}

function FleetInspector() {
  const a = useFleetAggregates()
  const selectedStationId = useStore((s) => s.selection.groundStationId)
  const selectedId = useStore((s) => s.selection.satId)
  const selectedSat = useSatById(selectedId)
  const jobs = useJobs()
  // Surface queued/running rows together with queued first so the "what's
  // waiting" view is visible without scrolling.
  const queueRows = useMemo(() => {
    const queued = jobs.filter((j) => j.status === 'queued')
    const running = jobs.filter((j) => j.status === 'running')
    return [...queued, ...running]
  }, [jobs])
  const warp = useWarpNavigate()
  const drillTarget = selectedId ?? DEFAULT_SAT_ID
  const drillNum = drillTarget.split('-')[1] ?? '23'

  // Ground station selection wins over satellite — clicking either clears
  // the other in their respective handlers anyway.
  if (selectedStationId) {
    return <GroundStationInspector stationId={selectedStationId} />
  }

  // When a sat is clicked, switch the inspector to that sat's identity card.
  // Otherwise show the fleet aggregate (the default for an "ops overview").
  if (selectedSat) {
    return <SelectedSatCard satId={selectedSat.id} drillNum={drillNum} warp={warp} />
  }

  return (
    <Panel code="KPI / FLEET" title="Fleet Aggregate" className="h-full">
      <div className="space-y-4 p-4">
        <Section title="Status">
          <Grid cols={2}>
            <BigReadout label="Active" value={`${a.nominalCount} / 50`} unit="nom" size="md" />
            <BigReadout label="Throughput" value={a.throughputTbps.toFixed(2)} unit="Tbps" />
          </Grid>
        </Section>
        <Section title="IT load queue">
          <Grid cols={2}>
            <BigReadout
              label="Queued"
              value={`${a.queuedJobCount}`}
              unit="jobs"
              size="md"
            />
            <BigReadout
              label="Backlog"
              value={a.queuedJobVolumeTb.toFixed(0)}
              unit="TB"
              size="md"
            />
          </Grid>
          <div className="mt-2 flex items-center justify-between font-mono text-[11px] uppercase tracking-wider">
            <span className="text-muted">Running</span>
            <span className="text-line tabular">{a.runningJobCount} jobs</span>
          </div>
          {queueRows.length > 0 && (
            <ul className="mt-2 max-h-48 divide-y divide-border overflow-y-auto border border-border bg-bg/40 font-mono text-[10px] uppercase tracking-wider">
              {queueRows.map((j) => {
                const etaSec = j.remainingTb / JOB_PROCESS_RATE_TB_PER_S
                const running = j.status === 'running'
                const target = running ? j.assignedSatId : null
                return (
                  <li
                    key={j.id}
                    onClick={() => {
                      if (target) {
                        useStore
                          .getState()
                          .setSelection({ satId: target, groundStationId: null })
                      } else {
                        useStore
                          .getState()
                          .setSelection({ groundStationId: j.sourceStationId, satId: null })
                      }
                    }}
                    className="flex cursor-pointer items-center justify-between gap-2 px-2 py-1.5 hover:bg-bg/60"
                  >
                    <span className="flex min-w-0 flex-1 items-center gap-2">
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${running ? 'bg-accent' : 'border border-muted'}`}
                      />
                      <span className="truncate text-line">{j.type}</span>
                    </span>
                    <span className="shrink-0 text-muted tabular">
                      {j.sourceStationId} · {j.remainingTb.toFixed(0)} TB · {formatEta(etaSec)}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </Section>
        <Section title="Thermal load">
          <div className="font-mono text-[16px] text-line tabular">
            {a.meanThermalPct.toFixed(0)}
            <span className="ml-1 text-[12px] text-muted">%</span>
          </div>
          <div className="mt-2">
            <BarGauge value={a.meanThermalPct} />
          </div>
        </Section>
        <Section title="Trends">
          <Grid cols={2}>
            <TrendCell label="Compute" value={a.totalComputeEflops.toFixed(2)} unit="EFLOPS" sparkKey="fleet.totalComputeEflops" />
            <TrendCell label="Generation" value={a.totalGenerationMw.toFixed(1)} unit="MW" sparkKey="fleet.totalGenerationMw" />
            <TrendCell label="Consumed" value={a.totalConsumedMw.toFixed(1)} unit="MW" sparkKey="fleet.totalConsumedMw" />
            <TrendCell label="Throughput" value={a.throughputTbps.toFixed(2)} unit="Tbps" sparkKey="fleet.throughputTbps" />
          </Grid>
        </Section>
        <div className="pt-2">
          <button
            onClick={() => warp(`/sat/${drillNum}`)}
            className="w-full border border-accent bg-accent/10 px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-line hover:bg-accent/20"
          >
            Enter SAT-{drillNum} →
          </button>
        </div>
      </div>
    </Panel>
  )
}

function SelectedSatCard({
  satId,
  drillNum,
  warp,
}: {
  satId: string
  drillNum: string
  warp: (path: string) => void
}) {
  const sat = useSatById(satId)
  const jobs = useJobs()
  const runningJobs = useMemo(
    () => jobs.filter((j) => j.assignedSatId === satId && j.status === 'running'),
    [jobs, satId],
  )
  // Pull sim-time + earth rotation imperatively — they update every frame but
  // we only need a snapshot per render (the 1 Hz metric tick triggers it).
  const simTime = useStore.getState().simTime
  const earthRotation = useStore.getState().earthRotation
  if (!sat)
    return (
      <Panel code="SAT / —" title="No satellite" className="h-full">
        {null}
      </Panel>
    )
  const sub = satSubpoint(sat, simTime, earthRotation)
  const nearest = nearestStation(sat, simTime, earthRotation)
  const job = runningJobs[0] ?? null
  const etaSec = job ? job.remainingTb / JOB_PROCESS_RATE_TB_PER_S : null
  return (
    <Panel
      code={`SAT / ${sat.id}`}
      title={`PLANE-${sat.plane + 1} · SLOT-${sat.slot + 1}`}
      className="h-full"
    >
      <div className="space-y-4 p-4">
        <Section title="Location">
          <Grid cols={2}>
            <BigReadout
              label="Latitude"
              value={`${Math.abs(sub.lat).toFixed(2)}°${sub.lat >= 0 ? 'N' : 'S'}`}
              size="sm"
            />
            <BigReadout
              label="Longitude"
              value={`${Math.abs(sub.lon).toFixed(2)}°${sub.lon >= 0 ? 'E' : 'W'}`}
              size="sm"
            />
          </Grid>
          <div className="mt-2 flex items-center justify-between font-mono text-[11px] uppercase tracking-wider">
            <span className="text-muted">Nearest GS</span>
            <span className="text-line">
              {nearest ? nearest.name : '—'}
              {nearest && (
                <span className="ml-1 text-muted tabular">
                  · {nearest.angleDeg.toFixed(0)}°{nearest.inView ? ' · LOS' : ''}
                </span>
              )}
            </span>
          </div>
        </Section>
        <Section title="IT load">
          {job ? (
            <div className="space-y-1.5 font-mono text-[11px] uppercase tracking-wider">
              <Row label="Type" value={job.type} />
              <Row label="Source" value={job.sourceStationId} />
              <Row label="Volume" value={`${job.volumeTb.toFixed(1)} TB`} />
              <Row
                label="ETA"
                value={etaSec !== null ? formatEta(etaSec) : '—'}
              />
              <div className="mt-1.5">
                <BarGauge
                  value={
                    job.volumeTb > 0
                      ? ((job.volumeTb - job.remainingTb) / job.volumeTb) * 100
                      : 0
                  }
                />
              </div>
            </div>
          ) : (
            <div className="font-mono text-[11px] uppercase tracking-wider text-muted">
              Idle · no assigned job
            </div>
          )}
        </Section>
        <Section title="Status">
          <Grid cols={2}>
            <BigReadout
              label="Solar gen"
              value={(sat.powerGen / 1000).toFixed(2)}
              unit="MW"
            />
            <BigReadout
              label="Compute"
              value={sat.computeFlops.toFixed(0)}
              unit="PFLOPS"
            />
          </Grid>
        </Section>
        <Section title="Battery · Radiator">
          <Grid cols={2}>
            <GaugeRow label="Battery" value={sat.batterySoc} />
            <GaugeRow label="Radiator" value={sat.radiatorCap} />
          </Grid>
        </Section>
        <Section title="Thermal">
          <Grid cols={2}>
            <BigReadout
              label="Hot side"
              value={sat.hotTemp.toFixed(0)}
              unit="°C"
              size="sm"
            />
            <BigReadout
              label="Cold side"
              value={sat.coldTemp.toFixed(0)}
              unit="°C"
              size="sm"
            />
          </Grid>
        </Section>
        <div className="flex items-center gap-2 pt-2">
          <button
            onClick={() => warp(`/sat/${drillNum}`)}
            className="flex-1 border border-accent bg-accent/10 px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-line hover:bg-accent/20"
          >
            Enter →
          </button>
          <button
            onClick={() => useStore.getState().setSelection({ satId: null })}
            className="border border-border bg-bg/60 px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-muted hover:bg-bg hover:text-line"
          >
            Clear
          </button>
        </div>
      </div>
    </Panel>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted">{label}</span>
      <span className="text-line tabular">{value}</span>
    </div>
  )
}

function formatEta(s: number): string {
  if (!Number.isFinite(s) || s <= 0) return '—'
  if (s < 60) return `${s.toFixed(0)}s`
  const m = Math.floor(s / 60)
  const r = Math.round(s - m * 60)
  return `${m}m ${String(r).padStart(2, '0')}s`
}

// Mirror of SAT_PHASE_BIAS_AMP_C in SatelliteModel — used to bias the sat's
// Hot/Cold-side digit readouts so they match the visible exterior heatmap
// swing as the sat orbits. Symmetric ±28°C around the live sim values.
const SAT_PHASE_BIAS_AMP_C = 28
const ORBITAL_PERIOD_S = 115

function useOrbitPhaseBiasC(): number {
  // Selector reduces to the integer-degree bin so the consumer only
  // re-renders ~once per integer-degree shift — calm enough for HUD.
  return useStore((s) => {
    const raw = s.simTime / ORBITAL_PERIOD_S
    const phase = s.orbitPhaseOverride ?? (((raw % 1) + 1) % 1)
    const c = Math.cos(phase * Math.PI * 2) * SAT_PHASE_BIAS_AMP_C
    // Quantize to 0.5°C steps to throttle re-renders without losing fidelity.
    return Math.round(c * 2) / 2
  })
}

function SatInspector() {
  // Prefer the routed sat (so /sat/24 inspects sat-24) and fall back to the
  // tracked sat for any callers that mount the panel outside a /sat/:id route.
  const { id: routeId } = useParams<{ id: string }>()
  const routedId = routeId ? `SAT-${routeId.padStart(2, '0')}` : null
  const routedSat = useSatById(routedId)
  const tracked = useTrackedSat()
  const sat = routedSat ?? tracked
  const jobs = useJobs()
  const heatmapMode = useStore((s) => s.heatmapMode)
  const phaseBiasC = useOrbitPhaseBiasC()
  const runningJobs = useMemo(
    () =>
      sat ? jobs.filter((j) => j.assignedSatId === sat.id && j.status === 'running') : [],
    [jobs, sat],
  )
  const warp = useWarpNavigate()
  if (!sat)
    return (
      <Panel code="KPI / SAT" title="—" className="h-full">
        {null}
      </Panel>
    )
  return (
    <Panel code={`KPI / ${sat.id}`} title={`PLANE-${sat.plane + 1} · SLOT-${sat.slot + 1}`} className="h-full">
      <div className="space-y-4 p-4">
        <button
          onClick={() => useStore.getState().toggleHeatmap()}
          className={`w-full border px-3 py-2 font-mono text-[11px] uppercase tracking-wider hover:bg-bg/60 ${heatmapMode ? 'border-accent bg-accent/10 text-line' : 'border-border bg-bg/40 text-muted'}`}
        >
          {heatmapMode ? 'Heatmap ●' : 'Heatmap ○'}
          <span className="ml-2 text-muted">[H]</span>
        </button>
        {heatmapMode && <HeatmapRenderModeToggle />}
        <HeatmapSettings />
        <Section title="Status">
          <Grid cols={2}>
            <BigReadout label="Solar gen" value={(sat.powerGen / 1000).toFixed(2)} unit="MW" />
            <BigReadout label="Compute" value={sat.computeFlops.toFixed(0)} unit="PFLOPS" />
          </Grid>
        </Section>
        <Section title="IT load">
          {runningJobs.length === 0 ? (
            <div className="font-mono text-[11px] uppercase tracking-wider text-muted">
              Idle · no assigned jobs
            </div>
          ) : (
            <ul className="max-h-40 divide-y divide-border overflow-y-auto border border-border bg-bg/40 font-mono text-[10px] uppercase tracking-wider">
              {runningJobs.map((j) => {
                const etaSec = j.remainingTb / JOB_PROCESS_RATE_TB_PER_S
                return (
                  <li
                    key={j.id}
                    onClick={() =>
                      useStore
                        .getState()
                        .setSelection({ groundStationId: j.sourceStationId, satId: null })
                    }
                    className="flex cursor-pointer items-center justify-between gap-2 px-2 py-1.5 hover:bg-bg/60"
                  >
                    <span className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                      <span className="truncate text-line">{j.type}</span>
                    </span>
                    <span className="shrink-0 text-muted tabular">
                      {j.sourceStationId} · {j.remainingTb.toFixed(0)} TB · {formatEta(etaSec)}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </Section>
        <Section title="Battery · Radiator">
          <Grid cols={2}>
            <GaugeRow label="Battery" value={sat.batterySoc} />
            <GaugeRow label="Radiator" value={sat.radiatorCap} />
          </Grid>
        </Section>
        <Section title="Thermal">
          <Grid cols={2}>
            <BigReadout label="Hot side" value={(sat.hotTemp + phaseBiasC).toFixed(0)} unit="°C" size="sm" />
            <BigReadout label="Cold side" value={(sat.coldTemp + phaseBiasC).toFixed(0)} unit="°C" size="sm" />
          </Grid>
        </Section>
        <OrbitPhaseSlider />
        <Section title="Trends">
          <Grid cols={2}>
            <TrendCell label="Power gen" value={(sat.powerGen / 1000).toFixed(2)} unit="MW" sparkKey={`sat.${sat.id}.powerGen`} />
            <TrendCell label="Consumed" value={(sat.powerConsumed / 1000).toFixed(2)} unit="MW" sparkKey={`sat.${sat.id}.powerConsumed`} />
            <TrendCell label="Compute" value={sat.computeFlops.toFixed(0)} unit="PFLOPS" sparkKey={`sat.${sat.id}.computeFlops`} />
            <TrendCell label="Downlink" value={sat.downlinkThroughput.toFixed(0)} unit="Gbps" sparkKey={`sat.${sat.id}.downlinkThroughput`} />
          </Grid>
        </Section>
        <div className="pt-2 flex flex-col gap-2">
          <button
            onClick={() => warp(`/sat/${sat.id.split('-')[1]}/interior`)}
            className="w-full border border-accent bg-accent/10 px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-line hover:bg-accent/20"
          >
            Explode interior →
          </button>
          <button
            onClick={() => warp(`/sat/${sat.id.split('-')[1]}/predict`)}
            className="w-full border border-border bg-bg/40 px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-muted hover:text-line hover:border-line"
          >
            Thermal prediction →
          </button>
          <button
            onClick={() => warp(`/sat/${sat.id.split('-')[1]}/automaintenance`)}
            className="w-full border border-border bg-bg/40 px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-muted hover:text-line hover:border-line"
          >
            AutoMaintenance →
          </button>
          <button
            onClick={() => warp(`/sat/${sat.id.split('-')[1]}/simulate`)}
            className="w-full border border-border bg-bg/40 px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-muted hover:text-line hover:border-line"
          >
            Simulate →
          </button>
        </div>
      </div>
    </Panel>
  )
}

function InteriorInspector() {
  const racks = useStore((s) => s.racks)
  const exploded = useStore((s) => s.exploded)
  const heatmapMode = useStore((s) => s.heatmapMode)
  const warp = useWarpNavigate()
  const { id } = useParams()
  const satNum = id ?? DEFAULT_SAT_ID.split('-')[1]
  const totalKw = racks.reduce((a, r) => a + r.powerDraw, 0)
  const heatKw = totalKw * 0.96
  const flowLs = racks.length * 0.35
  const meanInlet = racks.reduce((a, r) => a + r.inletTemp, 0) / racks.length
  const meanOutlet = racks.reduce((a, r) => a + r.outletTemp, 0) / racks.length
  const meanLoad = racks.length ? (totalKw / (racks.length * 80)) * 100 : 0
  return (
    <Panel code="KPI / MODULE" title="Module Aggregate" className="h-full">
      <div className="space-y-4 p-4">
        <div className="flex items-center gap-2">
          <button
            onClick={() => useStore.getState().toggleExploded()}
            className="flex-1 border border-accent bg-accent/10 px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-line hover:bg-accent/20"
          >
            {exploded ? 'Reassemble ◇' : 'Explode ✦'}
            <span className="ml-2 text-muted">[E]</span>
          </button>
          <button
            onClick={() => useStore.getState().toggleHeatmap()}
            className={`flex-1 border px-3 py-2 font-mono text-[11px] uppercase tracking-wider hover:bg-bg/60 ${heatmapMode ? 'border-accent bg-accent/10 text-line' : 'border-border bg-bg/40 text-muted'}`}
          >
            {heatmapMode ? 'Heatmap ●' : 'Heatmap ○'}
            <span className="ml-2 text-muted">[H]</span>
          </button>
        </div>
        <HeatmapSettings />
        <Section title="Status">
          <Grid cols={2}>
            <BigReadout label="Draw" value={totalKw.toFixed(0)} unit="kW" />
            <BigReadout label="Heat out" value={heatKw.toFixed(0)} unit="kW" />
          </Grid>
        </Section>
        <Section title="Module load">
          <div className="font-mono text-[16px] text-line tabular">
            {meanLoad.toFixed(0)}
            <span className="ml-1 text-[12px] text-muted">%</span>
          </div>
          <div className="mt-2">
            <BarGauge value={meanLoad} />
          </div>
        </Section>
        <Section title="Cooling">
          <Grid cols={2}>
            <BigReadout label="Inlet" value={meanInlet.toFixed(1)} unit="°C" size="sm" />
            <BigReadout label="Outlet" value={meanOutlet.toFixed(1)} unit="°C" size="sm" />
            <BigReadout label="ΔT" value={(meanOutlet - meanInlet).toFixed(1)} unit="°C" size="sm" />
            <BigReadout label="COP" value="3.4" size="sm" />
          </Grid>
        </Section>
        <Section title="Trends">
          <Grid cols={2}>
            <TrendCell label="Draw" value={totalKw.toFixed(0)} unit="kW" sparkKey="module.powerDraw" />
            <TrendCell label="Heat out" value={heatKw.toFixed(0)} unit="kW" sparkKey="module.heatOut" />
            <TrendCell label="Flow" value={flowLs.toFixed(1)} unit="L/s" sparkKey="module.coolantFlow" />
            <TrendCell label="PDU eff" value="97.8" unit="%" sparkKey="module.coolantFlow" />
          </Grid>
        </Section>
        <div className="pt-2 flex flex-col gap-2">
          <button
            onClick={() => warp(`/sat/${satNum}/predict`)}
            className="w-full border border-border bg-bg/40 px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-muted hover:text-line hover:border-line"
          >
            Thermal prediction →
          </button>
          <button
            onClick={() => warp(`/sat/${satNum}/automaintenance`)}
            className="w-full border border-border bg-bg/40 px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-muted hover:text-line hover:border-line"
          >
            AutoMaintenance →
          </button>
          <button
            onClick={() => warp(`/sat/${satNum}/simulate`)}
            className="w-full border border-border bg-bg/40 px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-muted hover:text-line hover:border-line"
          >
            Simulate →
          </button>
        </div>
      </div>
    </Panel>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-2 text-[10px] uppercase tracking-wider text-muted">{title}</div>
      {children}
    </section>
  )
}

function Grid({ children }: { cols: number; children: React.ReactNode }) {
  // Tailwind JIT doesn't see dynamic class names — keep this literal.
  return <div className="grid grid-cols-2 gap-x-4 gap-y-3">{children}</div>
}

function TrendCell({
  label,
  value,
  unit,
  sparkKey,
}: {
  label: string
  value: string
  unit?: string
  sparkKey: string
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-[10px] uppercase tracking-wider text-muted">{label}</span>
        <span className="font-mono text-[12px] text-line tabular">
          {value}
          {unit && <span className="ml-0.5 text-muted">{unit}</span>}
        </span>
      </div>
      <div className="mt-1">
        <Sparkline bufferKey={sparkKey} width={150} height={24} />
      </div>
    </div>
  )
}

function GaugeRow({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-[10px] uppercase tracking-wider text-muted">{label}</span>
        <span className="font-mono text-[12px] text-line tabular">
          {value.toFixed(0)}
          <span className="ml-0.5 text-muted">%</span>
        </span>
      </div>
      <div className="mt-1.5">
        <BarGauge value={value} />
      </div>
    </div>
  )
}

function useViewKey(): View {
  const loc = useLocation()
  if (loc.pathname.includes('/interior')) return 'interior'
  if (loc.pathname.startsWith('/sat')) return 'sat'
  if (loc.pathname.startsWith('/ground')) return 'ground'
  return 'fleet'
}

function useGroundStationFromUrl(): string | null {
  const loc = useLocation()
  const m = loc.pathname.match(/^\/ground\/([^/]+)/)
  return m ? m[1] : null
}

// Two-button toggle between thermal-heatmap and solar-flux render modes.
// Shows only when heatmap is active (the toggle is meaningless otherwise).
// Flux mode bypasses the temperature ramp and renders incident sunlight
// directly, so the wing's shadow on the radiator reads as a literal dark
// patch — the visual companion to the SUNSHADE % in the SubsystemsList.
function HeatmapRenderModeToggle() {
  const mode = useStore((s) => s.satHeatmapRenderMode)
  const set = useStore((s) => s.setSatHeatmapRenderMode)
  return (
    <div className="flex gap-2">
      <button
        onClick={() => set('temp')}
        className={`flex-1 border px-2 py-1.5 font-mono text-[10px] uppercase tracking-wider hover:bg-bg/60 ${mode === 'temp' ? 'border-line bg-bg/60 text-line' : 'border-border bg-bg/40 text-muted'}`}
      >
        Temp
      </button>
      <button
        onClick={() => set('flux')}
        className={`flex-1 border px-2 py-1.5 font-mono text-[10px] uppercase tracking-wider hover:bg-bg/60 ${mode === 'flux' ? 'border-line bg-bg/60 text-line' : 'border-border bg-bg/40 text-muted'}`}
      >
        Solar flux
      </button>
    </div>
  )
}
