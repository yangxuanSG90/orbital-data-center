import { useLocation, useParams } from 'react-router-dom'
import { Panel } from './Panel'
import { useStore } from '../store'
import {
  DEFAULT_SAT_ID,
  ORBIT_PHASE_BIAS_AMP_C,
  ORBIT_RADIUS,
  PLANE_COUNT,
  SATS_PER_PLANE,
  SCENE_SUN_DIR_VEC,
} from '../sim/constants'
import { satPosition } from '../sim/orbits'
import { useWarpNavigate } from '../transitions/useWarpNavigate'

// Pre-normalize the canonical sun direction once at module load.
const SUN_LEN = Math.hypot(...SCENE_SUN_DIR_VEC)
const SUN_NX = SCENE_SUN_DIR_VEC[0] / SUN_LEN
const SUN_NY = SCENE_SUN_DIR_VEC[1] / SUN_LEN
const SUN_NZ = SCENE_SUN_DIR_VEC[2] / SUN_LEN

// Per-sat phase bias. The tracked sat respects the slider override; all others
// derive their phase from their live 3D position projected onto the sun
// direction — sat-on-sun-side ≈ +1 (subsolar), sat-on-shadow-side ≈ −1.
function satPhaseBiasC(
  satId: string,
  plane: number,
  slot: number,
  simTime: number,
  override: number | null,
): number {
  if (satId === DEFAULT_SAT_ID && override !== null) {
    return Math.cos(override * Math.PI * 2) * ORBIT_PHASE_BIAS_AMP_C
  }
  const [x, y, z] = satPosition(plane, slot, simTime)
  const cosAng = (x * SUN_NX + y * SUN_NY + z * SUN_NZ) / ORBIT_RADIUS
  return cosAng * ORBIT_PHASE_BIAS_AMP_C
}

type View = 'fleet' | 'sat' | 'interior'

export function ContextPanel() {
  const view = useViewKey()
  if (view === 'fleet') return <PlanesList />
  if (view === 'sat') return <SubsystemsList />
  return <RacksList />
}

function PlanesList() {
  const sats = useStore((s) => s.satellites)
  const selectedSatId = useStore((s) => s.selection.satId)
  // tickVersion drives a 1-Hz re-render so per-sat phase bias keeps up with
  // orbital motion. Quantize to integer-second buckets so re-renders settle.
  const tickBucket = useStore((s) => Math.floor(s.simTime))
  const override = useStore((s) => s.orbitPhaseOverride)
  const simTime = useStore.getState().simTime  // exact sim-time for this render
  // tickBucket is referenced solely to keep this component subscribed to the
  // sim's 1-Hz cadence; the actual phase uses the precise simTime above.
  void tickBucket
  return (
    <Panel code="CONST / 01" title="Satellites">
      <ul className="divide-y divide-border">
        {Array.from({ length: PLANE_COUNT }, (_, i) => {
          const planeSats = sats.filter((s) => s.plane === i)
          const nominal = planeSats.filter((s) => s.status === 'nominal').length
          return (
            <li key={i}>
              <div className="flex items-center justify-between bg-bg/40 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted">
                <span>PLANE-{i + 1}</span>
                <span className="tabular">
                  {nominal} / {SATS_PER_PLANE}
                </span>
              </div>
              <ul>
                {planeSats.map((sat) => {
                  const selected = sat.id === selectedSatId
                  const biasC = satPhaseBiasC(sat.id, sat.plane, sat.slot, simTime, override)
                  const hot = sat.hotTemp + biasC
                  const cold = sat.coldTemp + biasC
                  // Sun-side indicator: positive bias → in sun; negative → in shadow.
                  const inSun = biasC >= 0
                  return (
                    <li
                      key={sat.id}
                      onClick={() =>
                        useStore
                          .getState()
                          .setSelection({ satId: selected ? null : sat.id, groundStationId: null })
                      }
                      className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider hover:bg-bg/60 ${selected ? 'bg-accent/10 text-line' : 'text-line'}`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        {selected && <span className="text-accent">▸</span>}
                        <span>{sat.id}</span>
                        <span className="text-muted">· SLOT-{sat.slot + 1}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2 text-[10px] tabular">
                        <span className={inSun ? 'text-amber-400' : 'text-sky-300'} title={inSun ? 'In sun' : 'In shadow'}>
                          {inSun ? '☀' : '⏾'}
                        </span>
                        <span className="text-muted">{hot.toFixed(0)}°</span>
                        <span className="text-muted">/</span>
                        <span className="text-muted">{cold.toFixed(0)}°</span>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

function SubsystemsList() {
  const { id: routeId } = useParams()
  const satId = routeId ? `SAT-${routeId.padStart(2, '0')}` : DEFAULT_SAT_ID
  const satNum = satId.split('-')[1]
  const sat = useStore((s) => s.satellites.find((x) => x.id === satId))
  // Shading factor is averaged across port + starboard fins. Falls back to
  // 0 if the design doesn't populate it (baseline). Reading two keys; we
  // subscribe to tickVersion via the Map's mutation pattern (setShadingFactor
  // bumps tickVersion every frame).
  const shadingPort = useStore((s) => s.shadingFactor.get(`${satId}.fin.port`) ?? 0)
  const shadingStbd = useStore((s) => s.shadingFactor.get(`${satId}.fin.starboard`) ?? 0)
  const shadingPct = Math.round(((shadingPort + shadingStbd) / 2) * 100)
  const warp = useWarpNavigate()
  if (!sat) return <Panel code={`${satId} / SUB`} title="Subsystems">{null}</Panel>
  // Label the two radiators by mount location — the sat-24 design lives on
  // the wing yokes (port/starboard); the baseline lives at the top/bottom
  // of the bus.
  const radLabels = sat.design === 'shadowed-rad'
    ? { a: 'RADIATOR P', b: 'RADIATOR S' }
    : { a: 'RADIATOR T', b: 'RADIATOR B' }
  const rows: { label: string; value: string }[] = [
    { label: 'BUS', value: 'nominal' },
    { label: 'SOLAR ARRAY P', value: `${(sat.powerGen / 2).toFixed(0)} kW` },
    { label: 'SOLAR ARRAY S', value: `${(sat.powerGen / 2).toFixed(0)} kW` },
    { label: radLabels.a, value: `${sat.radiatorCap.toFixed(0)}%` },
    { label: radLabels.b, value: `${(sat.radiatorCap + 3).toFixed(0)}%` },
    { label: 'COMMS', value: `${sat.downlinkThroughput.toFixed(0)} Gbps` },
    { label: 'ATTITUDE', value: 'stable' },
  ]
  // For the shadowed-rad design only: surface the live raycasted sunshade
  // effectiveness. 0% = fin fully exposed; ~100% = wing completely blocks
  // the sun. Updates as the wing tracks across an orbit.
  if (sat.design === 'shadowed-rad') {
    rows.push({ label: 'SUNSHADE', value: `${shadingPct}%` })
  }
  return (
    <Panel code={`${satId} / SUB`} title="Subsystems">
      <ul className="divide-y divide-border">
        {rows.map((r) => (
          <li
            key={r.label}
            className="flex items-center justify-between px-3 py-2 font-mono text-[11px] uppercase tracking-wider"
          >
            <span className="text-line">{r.label}</span>
            <span className="text-muted tabular">{r.value}</span>
          </li>
        ))}
        <li
          onClick={() => warp(`/sat/${satNum}/interior`)}
          className="flex cursor-pointer items-center justify-between bg-bg/60 px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-line hover:bg-bg"
        >
          <span>COMPUTE</span>
          <span className="text-muted">→</span>
        </li>
      </ul>
    </Panel>
  )
}

function RacksList() {
  const racks = useStore((s) => s.racks)
  const params = useParams()
  const warp = useWarpNavigate()
  const selectedRackId = params.rackId ? `RACK-${params.rackId.padStart(2, '0')}` : null
  const satNum = params.id ?? DEFAULT_SAT_ID.split('-')[1]
  const satId = `SAT-${satNum.padStart(2, '0')}`
  return (
    <Panel code={`${satId} / RACKS`} title="Server Racks">
      <ul className="divide-y divide-border">
        {racks.map((r) => {
          const selected = r.id === selectedRackId
          const dt = r.outletTemp - r.inletTemp
          return (
            <li
              key={r.id}
              onClick={() => {
                const n = r.id.split('-')[1]
                warp(`/sat/${satNum}/interior/rack/${n}`)
              }}
              className={`flex cursor-pointer items-center justify-between px-3 py-2 font-mono text-[11px] uppercase tracking-wider hover:bg-bg/60 ${selected ? 'bg-bg/60 text-line' : 'text-muted'}`}
            >
              <span className={selected ? 'text-line' : 'text-line'}>{r.id}</span>
              <span className="flex items-center gap-3 tabular">
                <span>{r.powerDraw.toFixed(0)} kW</span>
                <span className="text-muted">Δ{dt.toFixed(0)}°</span>
                <span className="h-1.5 w-1.5 rounded-full border border-muted" />
              </span>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

function useViewKey(): View {
  const loc = useLocation()
  if (loc.pathname.includes('/interior')) return 'interior'
  if (loc.pathname.startsWith('/sat')) return 'sat'
  return 'fleet'
}
