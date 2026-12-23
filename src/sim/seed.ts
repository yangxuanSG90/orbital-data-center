import {
  GROUND_STATION_METRICS,
  GROUND_STATIONS,
  JOB_INITIAL_COUNT,
  JOB_VOLUME_MAX_TB,
  JOB_VOLUME_MIN_TB,
  PLANE_COUNT,
  RACK_COUNT,
  SAT_METRICS,
  SATS_PER_PLANE,
  SERVER_METRICS,
  SERVERS_PER_RACK,
  SHADOWED_RAD_SAT_ID,
  WORKLOAD_TAGS,
  RACK_METRICS,
  type SatDesign,
} from './constants'
import type { Rng } from './rng'

export type SatelliteState = {
  id: string
  plane: number
  slot: number
  // Exterior-design lane the geometry routes through. SAT-24 is the only sat
  // seeded with 'shadowed-rad' today; everyone else (including sat-23) is
  // 'baseline'. See SatelliteModel for the dispatch.
  design: SatDesign
  powerGen: number
  powerConsumed: number
  batterySoc: number
  hotTemp: number
  coldTemp: number
  radiatorCap: number
  computeFlops: number
  computeLoad: number
  downlinkThroughput: number
  coolantFlow: number
  status: 'nominal' | 'warn' | 'critical'
}

export type RackState = {
  id: string
  row: 0 | 1
  col: number
  powerDraw: number
  inletTemp: number
  outletTemp: number
  workload: string
  workloadRotateAt: number // sim-seconds at which to swap workload
}

export type ServerState = {
  id: string
  rackId: string
  slot: number
  cpuLoad: number
  gpuLoad: number
  memUtil: number
  netIo: number
  tempCpu: number
  workload: string
  workloadRotateAt: number
}

export type GroundStationMetricsState = {
  id: string
  ingressGbps: number
  egressGbps: number
  edgeBufferTb: number
  backhaulPct: number
  groundComputeKw: number
  groundComputeUtilPct: number
}

export type JobStatus = 'queued' | 'running' | 'done'
export type JobState = {
  id: string
  type: string                 // one of WORKLOAD_TAGS
  sourceStationId: string      // originating ground station id
  volumeTb: number             // total volume to process
  remainingTb: number          // remaining volume; 0 when done
  assignedSatId: string | null // null while queued; sat id while running
  status: JobStatus
  spawnedAt: number            // simTime (s) when the job entered the queue
  doneAt: number | null        // simTime (s) when status flipped to 'done'
}

const jitter = (rng: Rng, base: number, amplitude: number) =>
  base + (rng() * 2 - 1) * amplitude * 0.4

const pickWorkload = (rng: Rng) => WORKLOAD_TAGS[Math.floor(rng() * WORKLOAD_TAGS.length)]

export function seedSatellites(rng: Rng): SatelliteState[] {
  const sats: SatelliteState[] = []
  let i = 1
  for (let p = 0; p < PLANE_COUNT; p++) {
    for (let s = 0; s < SATS_PER_PLANE; s++) {
      const id = `SAT-${String(i).padStart(2, '0')}`
      sats.push({
        id,
        plane: p,
        slot: s,
        design: id === SHADOWED_RAD_SAT_ID ? 'shadowed-rad' : 'baseline',
        powerGen: jitter(rng, SAT_METRICS.powerGen.mean, SAT_METRICS.powerGen.amplitude),
        powerConsumed: jitter(rng, SAT_METRICS.powerConsumed.mean, SAT_METRICS.powerConsumed.amplitude),
        batterySoc: jitter(rng, SAT_METRICS.batterySoc.mean, SAT_METRICS.batterySoc.amplitude),
        hotTemp: jitter(rng, SAT_METRICS.hotTemp.mean, SAT_METRICS.hotTemp.amplitude),
        coldTemp: jitter(rng, SAT_METRICS.coldTemp.mean, SAT_METRICS.coldTemp.amplitude),
        radiatorCap: jitter(rng, SAT_METRICS.radiatorCap.mean, SAT_METRICS.radiatorCap.amplitude),
        computeFlops: jitter(rng, SAT_METRICS.computeFlops.mean, SAT_METRICS.computeFlops.amplitude),
        computeLoad: jitter(rng, SAT_METRICS.computeLoad.mean, SAT_METRICS.computeLoad.amplitude),
        downlinkThroughput: jitter(rng, SAT_METRICS.downlinkThroughput.mean, SAT_METRICS.downlinkThroughput.amplitude),
        coolantFlow: jitter(rng, SAT_METRICS.coolantFlow.mean, SAT_METRICS.coolantFlow.amplitude),
        status: 'nominal',
      })
      i++
    }
  }
  return sats
}

export function seedRacks(rng: Rng): RackState[] {
  const racks: RackState[] = []
  for (let r = 0; r < RACK_COUNT; r++) {
    const row = (r < RACK_COUNT / 2 ? 0 : 1) as 0 | 1
    const col = r % (RACK_COUNT / 2)
    racks.push({
      id: `RACK-${String(r + 1).padStart(2, '0')}`,
      row,
      col,
      powerDraw: jitter(rng, RACK_METRICS.powerDraw.mean, RACK_METRICS.powerDraw.amplitude),
      inletTemp: jitter(rng, RACK_METRICS.inletTemp.mean, RACK_METRICS.inletTemp.amplitude),
      outletTemp: jitter(rng, RACK_METRICS.outletTemp.mean, RACK_METRICS.outletTemp.amplitude),
      workload: pickWorkload(rng),
      workloadRotateAt: 30 + rng() * 60,
    })
  }
  return racks
}

export function seedJobs(rng: Rng, satellites: SatelliteState[]): JobState[] {
  const jobs: JobState[] = []
  // Start with a mix of running + queued so panels have something to render
  // on first paint. Two thirds running, one third queued.
  for (let i = 0; i < JOB_INITIAL_COUNT; i++) {
    const station = GROUND_STATIONS[Math.floor(rng() * GROUND_STATIONS.length)]
    const type = WORKLOAD_TAGS[Math.floor(rng() * WORKLOAD_TAGS.length)]
    const volumeTb = JOB_VOLUME_MIN_TB + rng() * (JOB_VOLUME_MAX_TB - JOB_VOLUME_MIN_TB)
    const isRunning = i < Math.floor((JOB_INITIAL_COUNT * 2) / 3) && satellites.length > 0
    const remainingTb = isRunning ? volumeTb * (0.2 + rng() * 0.7) : volumeTb
    const assignedSatId = isRunning
      ? satellites[Math.floor(rng() * satellites.length)].id
      : null
    jobs.push({
      id: `JOB-${String(i + 1).padStart(4, '0')}`,
      type,
      sourceStationId: station.id,
      volumeTb,
      remainingTb,
      assignedSatId,
      status: isRunning ? 'running' : 'queued',
      spawnedAt: -rng() * 30,
      doneAt: null,
    })
  }
  return jobs
}

export function seedGroundStations(rng: Rng): GroundStationMetricsState[] {
  return GROUND_STATIONS.map((g) => ({
    id: g.id,
    ingressGbps: jitter(rng, GROUND_STATION_METRICS.ingressGbps.mean, GROUND_STATION_METRICS.ingressGbps.amplitude),
    egressGbps: jitter(rng, GROUND_STATION_METRICS.egressGbps.mean, GROUND_STATION_METRICS.egressGbps.amplitude),
    edgeBufferTb: jitter(rng, GROUND_STATION_METRICS.edgeBufferTb.mean, GROUND_STATION_METRICS.edgeBufferTb.amplitude),
    backhaulPct: jitter(rng, GROUND_STATION_METRICS.backhaulPct.mean, GROUND_STATION_METRICS.backhaulPct.amplitude),
    groundComputeKw: jitter(rng, GROUND_STATION_METRICS.groundComputeKw.mean, GROUND_STATION_METRICS.groundComputeKw.amplitude),
    groundComputeUtilPct: jitter(rng, GROUND_STATION_METRICS.groundComputeUtilPct.mean, GROUND_STATION_METRICS.groundComputeUtilPct.amplitude),
  }))
}

export function seedServers(rng: Rng, racks: RackState[]): ServerState[] {
  const servers: ServerState[] = []
  let i = 1
  for (const rack of racks) {
    for (let s = 0; s < SERVERS_PER_RACK; s++) {
      servers.push({
        id: `SRV-${String(i).padStart(2, '0')}`,
        rackId: rack.id,
        slot: s,
        cpuLoad: jitter(rng, SERVER_METRICS.cpuLoad.mean, SERVER_METRICS.cpuLoad.amplitude),
        gpuLoad: jitter(rng, SERVER_METRICS.gpuLoad.mean, SERVER_METRICS.gpuLoad.amplitude),
        memUtil: jitter(rng, SERVER_METRICS.memUtil.mean, SERVER_METRICS.memUtil.amplitude),
        netIo: jitter(rng, SERVER_METRICS.netIo.mean, SERVER_METRICS.netIo.amplitude),
        tempCpu: jitter(rng, SERVER_METRICS.tempCpu.mean, SERVER_METRICS.tempCpu.amplitude),
        workload: pickWorkload(rng),
        workloadRotateAt: 30 + rng() * 60,
      })
      i++
    }
  }
  return servers
}
