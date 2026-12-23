import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import { mulberry32, type Rng } from '../sim/rng'
import { ouStep } from '../sim/ou'
import {
  DEFAULT_SAT_ID,
  DEFAULT_SEED,
  EARTH_RADIUS,
  EARTH_ROTATION_PERIOD_S,
  GROUND_STATION_METRICS,
  GROUND_STATIONS,
  JOB_DONE_RETENTION_S,
  JOB_PROCESS_RATE_TB_PER_S,
  JOB_SPAWN_INTERVAL_S,
  JOB_VOLUME_MAX_TB,
  JOB_VOLUME_MIN_TB,
  LOS_MAX_ANGLE_RAD,
  ORBITAL_PERIOD_S,
  RACK_METRICS,
  SAT_METRICS,
  SERVER_METRICS,
  SIM_TIME_MULTIPLIER,
  SPARKLINE_LEN,
  TOTAL_SATS,
  WORKLOAD_TAGS,
} from '../sim/constants'
import { satPosition } from '../sim/orbits'
import { sunlightFactor, umbraFraction } from '../sim/umbra'
import { angleBetween, latLonToXyz } from '../sim/geo'
import {
  seedGroundStations,
  seedJobs,
  seedRacks,
  seedSatellites,
  seedServers,
  type GroundStationMetricsState,
  type JobState,
  type RackState,
  type SatelliteState,
  type ServerState,
} from '../sim/seed'
import {
  loadHeatmapSettings,
  saveHeatmapSettings,
  type HeatmapRangeKey,
  type HeatmapScheme,
} from '../state/heatmapSettings'
import {
  setSatHeatmapMode,
  setSatHeatmapPalette,
  setSatHeatmapRange,
} from '../scenes/sat/satHeatmapMaterial'
import { setInteriorHeatmapPalette } from '../scenes/interior/heatmapMaterial'

type Selection = {
  satId: string | null
  rackId: string | null
  serverId: string | null
  groundStationId: string | null
}

type Aggregates = {
  totalGenerationMw: number
  totalConsumedMw: number
  totalComputeEflops: number
  throughputTbps: number
  meanThermalPct: number
  nominalCount: number
  queuedJobCount: number
  queuedJobVolumeTb: number
  runningJobCount: number
}

type Transition = {
  active: boolean
  direction: 'in' | 'out'
  startMs: number
}

type State = {
  // Sim control
  simTime: number
  earthRotation: number
  paused: boolean
  seed: number
  tickVersion: number // increments every sample tick; cheap dep for selectors
  sampleVersion: number // increments every sparkline sample push

  // Entities
  satellites: SatelliteState[]
  racks: RackState[]
  servers: ServerState[]
  jobs: JobState[]
  groundStations: GroundStationMetricsState[]

  // Derived (recomputed each tick — stable ref between ticks)
  aggregates: Aggregates

  // Nav / transition state
  transition: Transition
  keymapOpen: boolean

  // Sparkline ring buffers (one per tracked metric path)
  buffers: Map<string, Float32Array>
  bufferHeads: Map<string, number>

  // UI
  selection: Selection
  exploded: boolean
  heatmapMode: boolean // interior view: false → normal materials, true → heat tint
  // Heatmap color scheme + temperature range. Persisted to localStorage so
  // user's choice survives reloads. Setters below also push the new values
  // into every live heatmap material (SAT + interior) immediately.
  heatmapScheme: HeatmapScheme
  heatmapRangeKey: HeatmapRangeKey
  // Cursor-driven tooltip for the interior heatmap. Cleared on leave. Lives
  // outside `buildInitial` because it's transient UI state, not sim state.
  heatmapHover: { clientX: number; clientY: number; tempC: number; label: string } | null
  // Thermal Prediction page: 'predicted' biases the interior heatmap shader
  // to render each rack's projected (5-min) outletTemp instead of its live
  // value. Cleared back to 'now' on prediction-page unmount.
  predictionMode: 'now' | 'predicted'
  // Orbit phase override: when null, phase is derived from simTime; when set
  // (0..1), the slider has been grabbed and the user is scrubbing manually.
  // Drives a per-rack outletTemp bias in the interior heatmap so the user
  // sees the field warm/cool as the sat moves between subsolar and eclipse.
  orbitPhaseOverride: number | null
  // Per-sat solar-shading factor (0..1). Set per-frame by useShadingFactor
  // raycasting from the radiator's sampled surface points toward the sun;
  // 0 = fully exposed, 1 = fully shadowed by another sat surface (typically
  // the solar wing). Currently populated for sat-24 only (the design that
  // mounts the radiator behind the wing). Inspector + simulate page read
  // this; the sim coupler uses it to scale the radiator's solar gain term.
  shadingFactor: Map<string, number>
  // Sat heatmap render mode: 'temp' shows the temperature ramp (default),
  // 'flux' shows incident solar flux (max(0, cosθ) * shadowMask) through a
  // dark→amber→yellow palette. Toggle via setSatHeatmapRenderMode.
  satHeatmapRenderMode: 'temp' | 'flux'

  // Actions
  tick: (deltaMs: number) => void
  togglePause: () => void
  setSelection: (sel: Partial<Selection>) => void
  toggleExploded: () => void
  toggleHeatmap: () => void
  setHeatmapScheme: (s: HeatmapScheme) => void
  setHeatmapRange: (r: HeatmapRangeKey) => void
  setHeatmapHover: (h: { clientX: number; clientY: number; tempC: number; label: string } | null) => void
  setOrbitPhaseOverride: (v: number | null) => void
  setShadingFactor: (satId: string, factor: number) => void
  setSatHeatmapRenderMode: (mode: 'temp' | 'flux') => void
  resetSim: (seed?: number) => void
}

// Hidden internal RNG (mutated across ticks but never observed by React).
let rng: Rng = mulberry32(DEFAULT_SEED)
let sampleAccumS = 0
const TRACKED_SAT = DEFAULT_SAT_ID

const initialBuffers = () => {
  const buf = new Map<string, Float32Array>()
  const head = new Map<string, number>()
  const keys: string[] = [
    'fleet.totalGenerationMw',
    'fleet.totalConsumedMw',
    'fleet.totalComputeEflops',
    'fleet.throughputTbps',
    'fleet.meanThermalPct',
    `sat.${TRACKED_SAT}.powerGen`,
    `sat.${TRACKED_SAT}.powerConsumed`,
    `sat.${TRACKED_SAT}.computeFlops`,
    `sat.${TRACKED_SAT}.downlinkThroughput`,
    `sat.${TRACKED_SAT}.radiatorCap`,
    'module.powerDraw',
    'module.heatOut',
    'module.coolantFlow',
  ]
  // Per-station sparklines for the GroundStationInspector. 25 × 3 = 75 buffers,
  // ~18 KB total — trivial and cheaper than the lifecycle of lazy registration
  // on selection change.
  for (const g of GROUND_STATIONS) {
    keys.push(`station.${g.id}.ingressGbps`)
    keys.push(`station.${g.id}.egressGbps`)
    keys.push(`station.${g.id}.edgeBufferTb`)
  }
  for (const k of keys) {
    buf.set(k, new Float32Array(SPARKLINE_LEN))
    head.set(k, 0)
  }
  return { buf, head, keys }
}

function pushSample(
  buffers: Map<string, Float32Array>,
  heads: Map<string, number>,
  key: string,
  value: number,
) {
  const b = buffers.get(key)
  if (!b) return
  const h = (heads.get(key) ?? 0) % SPARKLINE_LEN
  b[h] = value
  heads.set(key, (h + 1) % SPARKLINE_LEN)
}

function computeAggregates(sats: SatelliteState[], jobs: JobState[]): Aggregates {
  let gen = 0
  let con = 0
  let flops = 0
  let throughput = 0
  let thermal = 0
  let nominal = 0
  for (const s of sats) {
    gen += s.powerGen
    con += s.powerConsumed
    flops += s.computeFlops
    throughput += s.downlinkThroughput
    thermal += s.radiatorCap
    if (s.status === 'nominal') nominal++
  }
  let queuedCount = 0
  let queuedVol = 0
  let runningCount = 0
  for (const j of jobs) {
    if (j.status === 'queued') {
      queuedCount++
      queuedVol += j.remainingTb
    } else if (j.status === 'running') {
      runningCount++
    }
  }
  const n = sats.length || 1
  return {
    totalGenerationMw: gen / 1000, // kW → MW
    totalConsumedMw: con / 1000,
    totalComputeEflops: flops / 1000, // PFLOPS → EFLOPS
    throughputTbps: throughput / 1000, // Gbps → Tbps
    meanThermalPct: thermal / n,
    nominalCount: nominal,
    queuedJobCount: queuedCount,
    queuedJobVolumeTb: queuedVol,
    runningJobCount: runningCount,
  }
}

// Returns the world-frame position of a ground station given Earth rotation.
function stationWorld(
  lat: number,
  lon: number,
  earthRotation: number,
): [number, number, number] {
  const [gx, gy, gz] = latLonToXyz(lat, lon, EARTH_RADIUS * 1.005)
  const cosE = Math.cos(earthRotation)
  const sinE = Math.sin(earthRotation)
  return [gx * cosE + gz * sinE, gy, -gx * sinE + gz * cosE]
}

// Per-tick driver for the job queue:
//   1. Decrement remaining volume on running jobs at JOB_PROCESS_RATE_TB_PER_S.
//   2. Mark depleted jobs as 'done'.
//   3. Assign queued jobs to an in-view sat (round-robin: least-loaded sat
//      visible from the originating GS).
//   4. Spawn at most one new job per call from a random GS.
//   5. Prune 'done' jobs older than JOB_DONE_RETENTION_S.
//
// Runs at the 1 Hz metric cadence with driftDt = real seconds since the
// last call (already sim-scaled by the caller); we keep all math in those
// scaled seconds so the rate constants read intuitively in sim time.
let jobSpawnAccumS = 0
let jobCounter = 0
function stepJobs(
  prev: JobState[],
  sats: SatelliteState[],
  simTime: number,
  driftDt: number,
  earthRotation: number,
  r: Rng,
): JobState[] {
  // 1. Progress + 2. completion
  const next: JobState[] = prev.map((j) => {
    if (j.status !== 'running') return j
    const remaining = Math.max(0, j.remainingTb - JOB_PROCESS_RATE_TB_PER_S * driftDt)
    if (remaining <= 0) {
      return { ...j, remainingTb: 0, status: 'done' as const, doneAt: simTime }
    }
    return { ...j, remainingTb: remaining }
  })

  // 3. Assign queued jobs to an in-view sat from their source station.
  // Build a per-sat running count so we can prefer the least-loaded sat.
  const runningPerSat = new Map<string, number>()
  for (const j of next) {
    if (j.status === 'running' && j.assignedSatId) {
      runningPerSat.set(j.assignedSatId, (runningPerSat.get(j.assignedSatId) ?? 0) + 1)
    }
  }
  for (let i = 0; i < next.length; i++) {
    const j = next[i]
    if (j.status !== 'queued') continue
    const station = GROUND_STATIONS.find((g) => g.id === j.sourceStationId)
    if (!station) continue
    const sw = stationWorld(station.lat, station.lon, earthRotation)
    let pick: SatelliteState | null = null
    let pickLoad = Infinity
    for (const s of sats) {
      const sp = satPosition(s.plane, s.slot, simTime)
      if (angleBetween(sp, sw) >= LOS_MAX_ANGLE_RAD) continue
      const load = runningPerSat.get(s.id) ?? 0
      if (load < pickLoad) {
        pickLoad = load
        pick = s
      }
    }
    if (pick) {
      next[i] = { ...j, assignedSatId: pick.id, status: 'running' }
      runningPerSat.set(pick.id, pickLoad + 1)
    }
  }

  // 4. Stochastic spawn — every JOB_SPAWN_INTERVAL_S sim-seconds in expectation.
  jobSpawnAccumS += driftDt
  while (jobSpawnAccumS >= JOB_SPAWN_INTERVAL_S) {
    jobSpawnAccumS -= JOB_SPAWN_INTERVAL_S
    const station = GROUND_STATIONS[Math.floor(r() * GROUND_STATIONS.length)]
    const type = WORKLOAD_TAGS[Math.floor(r() * WORKLOAD_TAGS.length)]
    const volume = JOB_VOLUME_MIN_TB + r() * (JOB_VOLUME_MAX_TB - JOB_VOLUME_MIN_TB)
    jobCounter++
    next.push({
      id: `JOB-${String(jobCounter + 1000).padStart(4, '0')}`,
      type,
      sourceStationId: station.id,
      volumeTb: volume,
      remainingTb: volume,
      assignedSatId: null,
      status: 'queued',
      spawnedAt: simTime,
      doneAt: null,
    })
  }

  // 5. Prune stale 'done' rows.
  return next.filter(
    (j) => j.status !== 'done' || (j.doneAt ?? 0) > simTime - JOB_DONE_RETENTION_S,
  )
}

// Phase II: nominal battery capacity (kWh). Sized so a sustained net of
// ~+200 kW (mean PV − mean IT) refills the orbit's eclipse deficit
// (~30 min × 1 MW = ~500 kWh) over the daylit half. Picked to match the
// "comfortable but not infinite headroom" feel of the displayed SoC drift.
const SAT_BATTERY_CAPACITY_KWH = 500
// Eclipse-driven targets for the temp + radiator fields. Match the
// magnitudes the heatmap shader's eclipse-cooling already shows so the
// panel doesn't disagree with the surface render.
const HOT_TEMP_ECLIPSE_DROP_C = 30
const COLD_TEMP_ECLIPSE_DROP_C = 20
const RAD_ECLIPSE_BOOST_FRAC = 0.08

function driftSat(s: SatelliteState, dt: number, simTime: number, r: Rng): SatelliteState {
  // Per-sat orbit phase in [0,1). All 50 sats share the global simTime;
  // satPosition already absorbs each sat's slot phase + plane walker.
  const phase = (((simTime / ORBITAL_PERIOD_S) % 1) + 1) % 1
  const sunF = sunlightFactor(s.plane, s.slot, phase)
  const umbra = umbraFraction(s.plane, s.slot, phase)

  // Phase-modulated targets — sun-driven fields. powerGen scales linearly
  // with sunlight (0 in eclipse). hotTemp / coldTemp drop in eclipse.
  // radiatorCap gets a small boost in eclipse (no albedo back-load).
  const tgtPowerGen   = SAT_METRICS.powerGen.mean * sunF
  const tgtHotTemp    = SAT_METRICS.hotTemp.mean - HOT_TEMP_ECLIPSE_DROP_C * umbra
  const tgtColdTemp   = SAT_METRICS.coldTemp.mean - COLD_TEMP_ECLIPSE_DROP_C * umbra
  const tgtRadiatorCap = SAT_METRICS.radiatorCap.mean * (1 + RAD_ECLIPSE_BOOST_FRAC * umbra)

  // Drift the phase-aware fields toward their new targets.
  const powerGen      = ouStep(s.powerGen, tgtPowerGen, SAT_METRICS.powerGen.amplitude, SAT_METRICS.powerGen.theta, dt, r)
  const powerConsumed = ouStep(s.powerConsumed, SAT_METRICS.powerConsumed.mean, SAT_METRICS.powerConsumed.amplitude, SAT_METRICS.powerConsumed.theta, dt, r)
  const hotTemp       = ouStep(s.hotTemp, tgtHotTemp, SAT_METRICS.hotTemp.amplitude, SAT_METRICS.hotTemp.theta, dt, r)
  const coldTemp      = ouStep(s.coldTemp, tgtColdTemp, SAT_METRICS.coldTemp.amplitude, SAT_METRICS.coldTemp.theta, dt, r)
  const radiatorCap   = ouStep(s.radiatorCap, tgtRadiatorCap, SAT_METRICS.radiatorCap.amplitude, SAT_METRICS.radiatorCap.theta, dt, r)

  // True battery integration. ΔSoC % = (powerGen − powerConsumed) kW ·
  // dt_hours / capacity_kWh · 100. Clamped 0..100. Bypasses the OU
  // mean-revert — sustainable orbits hold at full; unsustainable orbits
  // visibly drift down over multiple cycles.
  const dtH = dt / 3600
  const deltaSocPct = ((powerGen - powerConsumed) * dtH / SAT_BATTERY_CAPACITY_KWH) * 100
  const batterySoc = Math.max(0, Math.min(100, s.batterySoc + deltaSocPct))

  return {
    ...s,
    powerGen,
    powerConsumed,
    batterySoc,
    hotTemp,
    coldTemp,
    radiatorCap,
    computeFlops: ouStep(s.computeFlops, SAT_METRICS.computeFlops.mean, SAT_METRICS.computeFlops.amplitude, SAT_METRICS.computeFlops.theta, dt, r),
    computeLoad: ouStep(s.computeLoad, SAT_METRICS.computeLoad.mean, SAT_METRICS.computeLoad.amplitude, SAT_METRICS.computeLoad.theta, dt, r),
    downlinkThroughput: ouStep(s.downlinkThroughput, SAT_METRICS.downlinkThroughput.mean, SAT_METRICS.downlinkThroughput.amplitude, SAT_METRICS.downlinkThroughput.theta, dt, r),
    coolantFlow: ouStep(s.coolantFlow, SAT_METRICS.coolantFlow.mean, SAT_METRICS.coolantFlow.amplitude, SAT_METRICS.coolantFlow.theta, dt, r),
  }
}

function driftRack(r: RackState, dt: number, simTime: number, rng: Rng): RackState {
  let workload = r.workload
  let workloadRotateAt = r.workloadRotateAt
  if (simTime >= r.workloadRotateAt) {
    workload = WORKLOAD_TAGS[Math.floor(rng() * WORKLOAD_TAGS.length)]
    workloadRotateAt = simTime + 30 + rng() * 60
  }
  return {
    ...r,
    powerDraw: ouStep(r.powerDraw, RACK_METRICS.powerDraw.mean, RACK_METRICS.powerDraw.amplitude, RACK_METRICS.powerDraw.theta, dt, rng),
    inletTemp: ouStep(r.inletTemp, RACK_METRICS.inletTemp.mean, RACK_METRICS.inletTemp.amplitude, RACK_METRICS.inletTemp.theta, dt, rng),
    outletTemp: ouStep(r.outletTemp, RACK_METRICS.outletTemp.mean, RACK_METRICS.outletTemp.amplitude, RACK_METRICS.outletTemp.theta, dt, rng),
    workload,
    workloadRotateAt,
  }
}

function driftGroundStation(
  g: GroundStationMetricsState,
  dt: number,
  rng: Rng,
): GroundStationMetricsState {
  return {
    ...g,
    ingressGbps: ouStep(g.ingressGbps, GROUND_STATION_METRICS.ingressGbps.mean, GROUND_STATION_METRICS.ingressGbps.amplitude, GROUND_STATION_METRICS.ingressGbps.theta, dt, rng),
    egressGbps: ouStep(g.egressGbps, GROUND_STATION_METRICS.egressGbps.mean, GROUND_STATION_METRICS.egressGbps.amplitude, GROUND_STATION_METRICS.egressGbps.theta, dt, rng),
    edgeBufferTb: ouStep(g.edgeBufferTb, GROUND_STATION_METRICS.edgeBufferTb.mean, GROUND_STATION_METRICS.edgeBufferTb.amplitude, GROUND_STATION_METRICS.edgeBufferTb.theta, dt, rng),
    backhaulPct: ouStep(g.backhaulPct, GROUND_STATION_METRICS.backhaulPct.mean, GROUND_STATION_METRICS.backhaulPct.amplitude, GROUND_STATION_METRICS.backhaulPct.theta, dt, rng),
    groundComputeKw: ouStep(g.groundComputeKw, GROUND_STATION_METRICS.groundComputeKw.mean, GROUND_STATION_METRICS.groundComputeKw.amplitude, GROUND_STATION_METRICS.groundComputeKw.theta, dt, rng),
    groundComputeUtilPct: ouStep(g.groundComputeUtilPct, GROUND_STATION_METRICS.groundComputeUtilPct.mean, GROUND_STATION_METRICS.groundComputeUtilPct.amplitude, GROUND_STATION_METRICS.groundComputeUtilPct.theta, dt, rng),
  }
}

function driftServer(sv: ServerState, dt: number, simTime: number, rng: Rng): ServerState {
  let workload = sv.workload
  let workloadRotateAt = sv.workloadRotateAt
  if (simTime >= sv.workloadRotateAt) {
    workload = WORKLOAD_TAGS[Math.floor(rng() * WORKLOAD_TAGS.length)]
    workloadRotateAt = simTime + 30 + rng() * 60
  }
  return {
    ...sv,
    cpuLoad: ouStep(sv.cpuLoad, SERVER_METRICS.cpuLoad.mean, SERVER_METRICS.cpuLoad.amplitude, SERVER_METRICS.cpuLoad.theta, dt, rng),
    gpuLoad: ouStep(sv.gpuLoad, SERVER_METRICS.gpuLoad.mean, SERVER_METRICS.gpuLoad.amplitude, SERVER_METRICS.gpuLoad.theta, dt, rng),
    memUtil: ouStep(sv.memUtil, SERVER_METRICS.memUtil.mean, SERVER_METRICS.memUtil.amplitude, SERVER_METRICS.memUtil.theta, dt, rng),
    netIo: ouStep(sv.netIo, SERVER_METRICS.netIo.mean, SERVER_METRICS.netIo.amplitude, SERVER_METRICS.netIo.theta, dt, rng),
    tempCpu: ouStep(sv.tempCpu, SERVER_METRICS.tempCpu.mean, SERVER_METRICS.tempCpu.amplitude, SERVER_METRICS.tempCpu.theta, dt, rng),
    workload,
    workloadRotateAt,
  }
}

function buildInitial(seed: number): Pick<State, 'satellites' | 'racks' | 'servers' | 'jobs' | 'groundStations' | 'buffers' | 'bufferHeads' | 'seed' | 'simTime' | 'earthRotation' | 'paused' | 'selection' | 'exploded' | 'heatmapMode' | 'tickVersion' | 'sampleVersion' | 'aggregates' | 'transition' | 'keymapOpen'> {
  rng = mulberry32(seed)
  jobSpawnAccumS = 0
  jobCounter = 0
  const sats = seedSatellites(rng)
  const racks = seedRacks(rng)
  const servers = seedServers(rng, racks)
  const jobs = seedJobs(rng, sats)
  const groundStations = seedGroundStations(rng)
  const { buf, head } = initialBuffers()
  return {
    satellites: sats,
    racks,
    servers,
    jobs,
    groundStations,
    buffers: buf,
    bufferHeads: head,
    seed,
    simTime: 0,
    earthRotation: 0,
    paused: false,
    selection: { satId: null, rackId: null, serverId: null, groundStationId: null },
    exploded: false,
    heatmapMode: false,
    tickVersion: 0,
    sampleVersion: 0,
    aggregates: computeAggregates(sats, jobs),
    transition: { active: false, direction: 'in', startMs: 0 },
    keymapOpen: false,
  }
}

// One-time read of persisted heatmap settings — passed into initial store
// state. The materials registry picks up these values too (satHeatmapMaterial
// reads loadHeatmapSettings() at module init), so first-paint colors already
// match the user's saved preference.
const INITIAL_HEATMAP = loadHeatmapSettings()

export const useStore = create<State>()(
  subscribeWithSelector((set, get) => ({
    ...buildInitial(DEFAULT_SEED),
    heatmapScheme: INITIAL_HEATMAP.scheme,
    heatmapRangeKey: INITIAL_HEATMAP.rangeKey,
    heatmapHover: null,
    predictionMode: 'now',
    orbitPhaseOverride: null,
    // Mutable-in-place Map — useShadingFactor calls setShadingFactor each
    // frame, which Map.set's into this object and bumps tickVersion so
    // subscribers re-run their selectors against the latest value.
    shadingFactor: new Map<string, number>(),
    satHeatmapRenderMode: 'temp',
    tick: (deltaMs) => {
      const s = get()
      if (s.paused) return
      const dt = deltaMs / 1000
      const dtSim = dt * SIM_TIME_MULTIPLIER
      const simTime = s.simTime + dtSim
      // Freeze Earth rotation while a sat or ground station is selected so the
      // camera can lock onto the target without it sliding off-screen. Orbital
      // sat motion still advances — the scene stays alive.
      const selectionFrozen = !!(s.selection.satId || s.selection.groundStationId)
      const earthRotation = selectionFrozen
        ? s.earthRotation
        : (s.earthRotation + (dt * 2 * Math.PI) / EARTH_ROTATION_PERIOD_S) % (2 * Math.PI)

      // Two cadences:
      //   - simTime + earthRotation advance every frame so the 3D scene
      //     (orbital motion, Earth spin, coolant pulses) stays buttery.
      //   - Metric drift, aggregate recompute, and sparkline samples only
      //     fire at 1 Hz so the HUD digits settle into a calm presentation
      //     cadence and the audience can read each value.
      sampleAccumS += dt
      if (sampleAccumS >= 1.0) {
        const driftDt = sampleAccumS * SIM_TIME_MULTIPLIER // sim-seconds since last drift
        sampleAccumS = 0

        const satellites = s.satellites.map((sat) => driftSat(sat, driftDt, simTime, rng))
        const racks = s.racks.map((r) => driftRack(r, driftDt, simTime, rng))
        const servers = s.servers.map((sv) => driftServer(sv, driftDt, simTime, rng))
        const groundStations = s.groundStations.map((g) => driftGroundStation(g, driftDt, rng))
        const jobs = stepJobs(s.jobs, satellites, simTime, driftDt, earthRotation, rng)
        const agg = computeAggregates(satellites, jobs)

        pushSample(s.buffers, s.bufferHeads, 'fleet.totalGenerationMw', agg.totalGenerationMw)
        pushSample(s.buffers, s.bufferHeads, 'fleet.totalConsumedMw', agg.totalConsumedMw)
        pushSample(s.buffers, s.bufferHeads, 'fleet.totalComputeEflops', agg.totalComputeEflops)
        pushSample(s.buffers, s.bufferHeads, 'fleet.throughputTbps', agg.throughputTbps)
        pushSample(s.buffers, s.bufferHeads, 'fleet.meanThermalPct', agg.meanThermalPct)

        const tracked = satellites.find((x) => x.id === TRACKED_SAT)
        if (tracked) {
          pushSample(s.buffers, s.bufferHeads, `sat.${TRACKED_SAT}.powerGen`, tracked.powerGen)
          pushSample(s.buffers, s.bufferHeads, `sat.${TRACKED_SAT}.powerConsumed`, tracked.powerConsumed)
          pushSample(s.buffers, s.bufferHeads, `sat.${TRACKED_SAT}.computeFlops`, tracked.computeFlops)
          pushSample(s.buffers, s.bufferHeads, `sat.${TRACKED_SAT}.downlinkThroughput`, tracked.downlinkThroughput)
          pushSample(s.buffers, s.bufferHeads, `sat.${TRACKED_SAT}.radiatorCap`, tracked.radiatorCap)
        }

        let modulePower = 0
        let moduleHeat = 0
        let moduleFlow = 0
        for (const r of racks) {
          modulePower += r.powerDraw
          moduleHeat += r.powerDraw * 0.96 // ~efficiency
          moduleFlow += 0.35 // ~per-rack contribution; simplified
        }
        pushSample(s.buffers, s.bufferHeads, 'module.powerDraw', modulePower)
        pushSample(s.buffers, s.bufferHeads, 'module.heatOut', moduleHeat)
        pushSample(s.buffers, s.bufferHeads, 'module.coolantFlow', moduleFlow)

        for (const g of groundStations) {
          pushSample(s.buffers, s.bufferHeads, `station.${g.id}.ingressGbps`, g.ingressGbps)
          pushSample(s.buffers, s.bufferHeads, `station.${g.id}.egressGbps`, g.egressGbps)
          pushSample(s.buffers, s.bufferHeads, `station.${g.id}.edgeBufferTb`, g.edgeBufferTb)
        }

        set({
          simTime,
          earthRotation,
          satellites,
          racks,
          servers,
          jobs,
          groundStations,
          aggregates: agg,
          tickVersion: s.tickVersion + 1,
          sampleVersion: s.sampleVersion + 1,
        })
      } else {
        // Smooth-animation-only frame: keep simTime and earthRotation moving
        // but don't touch metric state — entity arrays stay reference-stable
        // and HUD components don't re-render at 60 Hz.
        set({ simTime, earthRotation })
      }
    },
    togglePause: () => set((s) => ({ paused: !s.paused })),
    setSelection: (sel) => set((s) => ({ selection: { ...s.selection, ...sel } })),
    toggleExploded: () => set((s) => ({ exploded: !s.exploded })),
    toggleHeatmap: () =>
      set((s) => ({
        heatmapMode: !s.heatmapMode,
        // Always clear the hover tooltip on toggle so it can't persist into
        // non-heatmap mode where the tooltip would be misleading.
        heatmapHover: null,
      })),
    setHeatmapScheme: (scheme) => {
      setSatHeatmapPalette(scheme)
      setInteriorHeatmapPalette(scheme)
      saveHeatmapSettings({ scheme, rangeKey: get().heatmapRangeKey })
      set({ heatmapScheme: scheme })
    },
    setHeatmapRange: (rangeKey) => {
      setSatHeatmapRange(rangeKey)
      saveHeatmapSettings({ scheme: get().heatmapScheme, rangeKey })
      set({ heatmapRangeKey: rangeKey })
    },
    setHeatmapHover: (h) => set({ heatmapHover: h }),
    setOrbitPhaseOverride: (v) => set({ orbitPhaseOverride: v }),
    setSatHeatmapRenderMode: (mode) => {
      setSatHeatmapMode(mode)
      set({ satHeatmapRenderMode: mode })
    },
    setShadingFactor: (satId, factor) => {
      // Mutate-in-place: the Map identity stays the same but the value
      // changes. We bump a tickVersion so subscribers re-run, since shallow
      // equality on the Map ref alone wouldn't catch the change.
      set((s) => {
        s.shadingFactor.set(satId, factor)
        return { tickVersion: s.tickVersion + 1 }
      })
    },
    resetSim: (seed = DEFAULT_SEED) => {
      set(buildInitial(seed))
    },
  })),
)

// -------- Selectors --------

export function useFleetAggregates(): Aggregates {
  return useStore((s) => s.aggregates)
}

export function useSatById(id: string | null): SatelliteState | undefined {
  return useStore((s) => (id ? s.satellites.find((x) => x.id === id) : undefined))
}

export function useTrackedSat(): SatelliteState | undefined {
  return useStore((s) => s.satellites.find((x) => x.id === TRACKED_SAT))
}

export function useRackById(id: string | null): RackState | undefined {
  return useStore((s) => (id ? s.racks.find((x) => x.id === id) : undefined))
}

export function useServerById(id: string | null): ServerState | undefined {
  return useStore((s) => (id ? s.servers.find((x) => x.id === id) : undefined))
}

// Primitive sparkline selectors — keep each return value stable so the
// subscriber only re-renders when the underlying value changes.
export function useSparklineBuffer(key: string): Float32Array | undefined {
  return useStore((s) => s.buffers.get(key))
}
export function useSparklineHead(key: string): number {
  return useStore((s) => s.bufferHeads.get(key) ?? 0)
}
export function useSparklineVersion(): number {
  return useStore((s) => s.sampleVersion)
}

// Util: chronological read of a ring buffer (oldest → newest).
export function readBuffer(buffer: Float32Array, head: number): Float32Array {
  const out = new Float32Array(buffer.length)
  for (let i = 0; i < buffer.length; i++) {
    out[i] = buffer[(head + i) % buffer.length]
  }
  return out
}

// IMPORTANT: these selectors must return a reference-stable value across
// re-renders, otherwise useSyncExternalStore detects a "changed" snapshot
// and React loops. We subscribe to the whole jobs array (reference-stable
// per 1 Hz tick — the tick reducer hands back a single new array) and
// expose the raw list; callers filter via useMemo at the call site.
export function useJobs(): JobState[] {
  return useStore((s) => s.jobs)
}

// Sub-satellite lat/lon (degrees) given current Earth rotation.
// Used by the sat inspector to render the "location" line.
export function satSubpoint(
  sat: SatelliteState,
  simTime: number,
  earthRotation: number,
): { lat: number; lon: number } {
  const p = satPosition(sat.plane, sat.slot, simTime)
  const r = Math.hypot(p[0], p[1], p[2])
  const lat = (Math.asin(p[1] / r) * 180) / Math.PI
  const lonRad = Math.atan2(-p[2], p[0]) - earthRotation
  let lon = (lonRad * 180) / Math.PI
  lon = ((((lon + 180) % 360) + 360) % 360) - 180
  return { lat, lon }
}

// Closest ground station to a sat by central angle (lower bound on
// great-circle distance of the subpoint to the station).
export function nearestStation(
  sat: SatelliteState,
  simTime: number,
  earthRotation: number,
): { id: string; name: string; angleDeg: number; inView: boolean } | null {
  const sp = satPosition(sat.plane, sat.slot, simTime)
  let bestId: string | null = null
  let bestName = ''
  let bestAngle = Infinity
  for (const g of GROUND_STATIONS) {
    const gw = stationWorld(g.lat, g.lon, earthRotation)
    const a = angleBetween(sp, gw)
    if (a < bestAngle) {
      bestAngle = a
      bestId = g.id
      bestName = g.name
    }
  }
  if (!bestId) return null
  return {
    id: bestId,
    name: bestName,
    angleDeg: (bestAngle * 180) / Math.PI,
    inView: bestAngle < LOS_MAX_ANGLE_RAD,
  }
}

// In-view sats for a station, sorted closest-first (by central angle).
export function inViewSats(
  stationLat: number,
  stationLon: number,
  satellites: SatelliteState[],
  simTime: number,
  earthRotation: number,
): { sat: SatelliteState; angleDeg: number }[] {
  const sw = stationWorld(stationLat, stationLon, earthRotation)
  const out: { sat: SatelliteState; angleDeg: number }[] = []
  for (const sat of satellites) {
    const sp = satPosition(sat.plane, sat.slot, simTime)
    const a = angleBetween(sp, sw)
    if (a < LOS_MAX_ANGLE_RAD) out.push({ sat, angleDeg: (a * 180) / Math.PI })
  }
  out.sort((a, b) => a.angleDeg - b.angleDeg)
  return out
}

// -------- Ground-station selectors --------

export function useStationMetricsById(id: string | null): GroundStationMetricsState | undefined {
  return useStore((s) => (id ? s.groundStations.find((g) => g.id === id) : undefined))
}

// Returns sats currently above the station's local horizon, sorted closest-
// to-zenith first, with the assigned-job linkage resolved so the ground-cam
// can brighten beams whose sat is actively carrying this station's traffic.
//
// Reads simTime/earthRotation imperatively so the result stays cheap; the
// caller is expected to be inside a useFrame or a 1 Hz-driven component.
export type InViewSatLink = {
  sat: SatelliteState
  angleDegFromZenith: number
  assignedJobId: string | null
}

export function inViewSatsForStation(
  stationId: string,
  satellites: SatelliteState[],
  jobs: JobState[],
  simTime: number,
  earthRotation: number,
): InViewSatLink[] {
  const station = GROUND_STATIONS.find((g) => g.id === stationId)
  if (!station) return []
  const sw = stationWorld(station.lat, station.lon, earthRotation)
  const upMag = Math.hypot(sw[0], sw[1], sw[2]) || 1
  // Map sat-id → first running job from this station (one beam, one job).
  const running = new Map<string, string>()
  for (const j of jobs) {
    if (j.status !== 'running') continue
    if (j.sourceStationId !== stationId) continue
    if (!j.assignedSatId) continue
    if (!running.has(j.assignedSatId)) running.set(j.assignedSatId, j.id)
  }
  const out: InViewSatLink[] = []
  for (const sat of satellites) {
    const sp = satPosition(sat.plane, sat.slot, simTime)
    const a = angleBetween(sp, sw)
    if (a >= LOS_MAX_ANGLE_RAD) continue
    // Zenith angle: angle between local up (== station vector) and the
    // line-of-sight from station to sat.
    const lx = sp[0] - sw[0]
    const ly = sp[1] - sw[1]
    const lz = sp[2] - sw[2]
    const lMag = Math.hypot(lx, ly, lz) || 1
    const cosZ = (sw[0] * lx + sw[1] * ly + sw[2] * lz) / (upMag * lMag)
    const zenithRad = Math.acos(Math.max(-1, Math.min(1, cosZ)))
    out.push({
      sat,
      angleDegFromZenith: (zenithRad * 180) / Math.PI,
      assignedJobId: running.get(sat.id) ?? null,
    })
  }
  out.sort((a, b) => a.angleDegFromZenith - b.angleDegFromZenith)
  return out
}

// (No useInViewSatsForStation hook.) `simTime` / `earthRotation` advance
// every frame, so a hook wrapper would re-render the consumer at 60 Hz.
// Consumers should subscribe to `s.satellites` and `useJobs()` (both
// reference-stable per 1 Hz tick) and call `inViewSatsForStation` in render
// — same pattern as the existing `GroundStationInspector` uses for
// `inViewSats`.

// Forward-scan satPosition + station-world over ~2 orbital periods at 1-sim-
// second granularity to find the next AOS (next time a sat enters LoS) and the
// soonest LOS (when the most-imminent in-view sat exits). Returned values are
// in sim-seconds; null when the window contains no transition.
//
// Earth rotation during the scan window is treated as constant at its
// current value — when a sat is selected (and thus earth is frozen) this is
// exact; otherwise it's an approximation that's accurate enough for HUD copy
// over a few sim-minutes.
export type PassSchedule = {
  currentInView: number
  nextAosSec: number | null
  currentPassRemainSec: number | null
}

const PASS_SCAN_STEP_S = 1
const PASS_SCAN_HORIZON_S = ORBITAL_PERIOD_S * 2

export function stationPassSchedule(
  stationId: string,
  satellites: SatelliteState[],
  simTime: number,
  earthRotation: number,
): PassSchedule {
  const station = GROUND_STATIONS.find((g) => g.id === stationId)
  if (!station) return { currentInView: 0, nextAosSec: null, currentPassRemainSec: null }
  const sw = stationWorld(station.lat, station.lon, earthRotation)
  // Per-sat current visibility + the next transition time within the scan window.
  let currentInView = 0
  let firstAos: number | null = null
  let firstLos: number | null = null
  for (const sat of satellites) {
    const p0 = satPosition(sat.plane, sat.slot, simTime)
    const visibleNow = angleBetween(p0, sw) < LOS_MAX_ANGLE_RAD
    if (visibleNow) currentInView++
    let wasVisible = visibleNow
    for (let dt = PASS_SCAN_STEP_S; dt <= PASS_SCAN_HORIZON_S; dt += PASS_SCAN_STEP_S) {
      const p = satPosition(sat.plane, sat.slot, simTime + dt)
      const visible = angleBetween(p, sw) < LOS_MAX_ANGLE_RAD
      if (visible !== wasVisible) {
        if (visible && (firstAos === null || dt < firstAos)) firstAos = dt
        if (!visible && wasVisible && (firstLos === null || dt < firstLos)) firstLos = dt
        wasVisible = visible
      }
    }
  }
  return {
    currentInView,
    nextAosSec: firstAos,
    currentPassRemainSec: currentInView > 0 ? firstLos : null,
  }
}

// (No useStationPassSchedule hook for the same reason as above. Consumers
// call `stationPassSchedule` in render after subscribing to a 1 Hz-stable
// slice like `useStore((s) => s.sampleVersion)`.)

export { TOTAL_SATS, GROUND_STATIONS }
export type { SatelliteState, RackState, ServerState, JobState, Aggregates, GroundStationMetricsState }
