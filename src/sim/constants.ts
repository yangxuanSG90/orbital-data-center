import type { MetricSpec } from './ou'

export const DEFAULT_SEED = 20260608

// Scene units: Earth radius = 1.5 (matches the placeholder icosphere)
export const EARTH_RADIUS = 1.5
export const ORBIT_ALTITUDE = 0.18 // ~550 km / 6371 km × scene Earth radius, scaled up for visual gap
export const ORBIT_RADIUS = EARTH_RADIUS + ORBIT_ALTITUDE
export const INCLINATION_DEG = 53

// Geometric line-of-sight horizon for our orbit shell, measured as the
// maximum angle between a station's position vector and a satellite's
// position vector (both from Earth center) at which the sat is still above
// the station's local horizon. Derivation: dot(G, S) >= R² ⟺ angle(G,S) <
// acos(R / r). With EARTH_RADIUS=1.5 and ORBIT_RADIUS=1.68, ≈ 26.7°.
export const LOS_MAX_ANGLE_RAD = Math.acos(EARTH_RADIUS / ORBIT_RADIUS)

// Sim time: orbital period ~115 sim-seconds (real ~95 min × 5× sim multiplier).
// Wall-clock seconds for full orbit at 5× = ~23s, slow enough to read as orbital motion.
export const ORBITAL_PERIOD_S = 115
// Earth rotation kept slow & cosmetic — one full turn per 60 wall-clock seconds.
export const EARTH_ROTATION_PERIOD_S = 60

export const SIM_TIME_MULTIPLIER = 1

export const PLANE_COUNT = 5
export const SATS_PER_PLANE = 10
export const TOTAL_SATS = PLANE_COUNT * SATS_PER_PLANE // 50

export const RACK_COUNT = 12
export const SERVERS_PER_RACK = 8
export const TOTAL_SERVERS = RACK_COUNT * SERVERS_PER_RACK // 96

export const DEFAULT_SAT_ID = 'SAT-23'

// Exterior-design lane the sat geometry routes through. 'baseline' = sat-23's
// original ±Y bus-mounted radiators + edge-sun-tracking. 'shadowed-rad' = the
// sat-24 design: radiators paired on the wing yokes, anti-sun face, with the
// ±Y bus faces dressed with small fittings (star tracker + omni) instead of
// blades. The dispatch happens in SatelliteModel based on the sat's design.
export type SatDesign = 'baseline' | 'shadowed-rad'
export const SHADOWED_RAD_SAT_ID = 'SAT-24'

// Exterior-scene scale (Phase EE).
//
// Anchor: the bus's 0.45×0.45 SU square end represents a real 2.0 m × 2.0 m
// face. So 1 scene unit = 2.0 / 0.45 ≈ 4.444 m.
//
// At that anchor every sat dimension lands at a physically meaningful real
// number: bus = 2 m × 2 m × 13.3 m; solar wing = 77.8 m × 46.7 m × 5.6 cm;
// liquid radiator blade = 4.4 m × 42.2 m × 22 cm; total wing area = 7 265 m²
// (consistent with the ~1.26 MW PV gen the UI advertises at typical space-PV
// efficiency). Sat is at scale relative to itself.
//
// Earth + orbit are pushed to their true sizes too: 6 371 km / 4.444 m/SU
// ≈ 1.43 M SU radius; 550 km LEO altitude ≈ 124 k SU; orbit radius ≈ 1.56 M SU.
// Sun direction stays the inertial-fixed SCENE_SUN_DIR_VEC; the Sun *disc*
// is dropped (user-approved — too small at 1-AU distance to render
// meaningfully against the sat-scale near plane).
//
// Float-precision survival under this 6-order-of-magnitude range: the
// exterior render uses *floating origin* (sat at render position (0,0,0)
// every frame; Earth + umbra translate by -canonical_sat_position around
// it), so any shader varying that's vWorldPos-like (the sat-heatmap noise,
// the wing-OBB ray test) keeps small sat-local-magnitude coords and noise
// patterns don't alias. Plus logarithmicDepthBuffer on the renderer for
// z-precision across the sat (≤ ~25 SU) → Earth (1.43 M SU) range.
//
// The orbit math (satPosition, eclipse formulas, OrbitParamsTab metrics,
// useSimCoupler's eclipse gate) stays on canonical units — none of those
// pathways look at render-frame positions. EXTERIOR_SCENE_SCALE is the
// one-spot multiplier that lifts canonical positions into scaled-render
// units for the position publish.
export const SCENE_M_PER_SU = 2.0 / 0.45 // ≈ 4.444
const EARTH_RADIUS_M = 6_371_000
const LEO_ALTITUDE_M = 550_000
export const EXTERIOR_EARTH_R = EARTH_RADIUS_M / SCENE_M_PER_SU       // ≈ 1_433_302
export const EXTERIOR_ORBIT_R = (EARTH_RADIUS_M + LEO_ALTITUDE_M) / SCENE_M_PER_SU // ≈ 1_557_068
export const EXTERIOR_SCENE_SCALE = EXTERIOR_ORBIT_R / ORBIT_RADIUS   // ≈ 926_826

export const GROUND_STATIONS = [
  // North America
  { id: 'NYC', name: 'New York', lat: 40.71, lon: -74.0 },
  { id: 'LAX', name: 'Los Angeles', lat: 33.94, lon: -118.41 },
  { id: 'YYZ', name: 'Toronto', lat: 43.68, lon: -79.63 },
  { id: 'DFW', name: 'Dallas', lat: 32.9, lon: -97.04 },
  // South America
  { id: 'SAO', name: 'São Paulo', lat: -23.55, lon: -46.63 },
  { id: 'BOG', name: 'Bogotá', lat: 4.71, lon: -74.07 },
  { id: 'LIM', name: 'Lima', lat: -12.05, lon: -77.04 },
  { id: 'BUE', name: 'Buenos Aires', lat: -34.61, lon: -58.38 },
  // Europe
  { id: 'LON', name: 'London', lat: 51.51, lon: -0.13 },
  { id: 'FRA', name: 'Frankfurt', lat: 50.12, lon: 8.68 },
  { id: 'AMS', name: 'Amsterdam', lat: 52.37, lon: 4.9 },
  { id: 'IST', name: 'Istanbul', lat: 41.01, lon: 28.98 },
  // Africa
  { id: 'JNB', name: 'Johannesburg', lat: -26.2, lon: 28.04 },
  { id: 'CAI', name: 'Cairo', lat: 30.04, lon: 31.24 },
  { id: 'LOS', name: 'Lagos', lat: 6.45, lon: 3.39 },
  { id: 'NBO', name: 'Nairobi', lat: -1.29, lon: 36.82 },
  // Asia
  { id: 'SIN', name: 'Singapore', lat: 1.35, lon: 103.82 },
  { id: 'TYO', name: 'Tokyo', lat: 35.68, lon: 139.69 },
  { id: 'MUM', name: 'Mumbai', lat: 19.08, lon: 72.88 },
  { id: 'HKG', name: 'Hong Kong', lat: 22.32, lon: 114.17 },
  { id: 'ICN', name: 'Seoul', lat: 37.46, lon: 126.44 },
  // Oceania
  { id: 'SYD', name: 'Sydney', lat: -33.87, lon: 151.21 },
  { id: 'AKL', name: 'Auckland', lat: -36.85, lon: 174.76 },
  { id: 'PER', name: 'Perth', lat: -31.95, lon: 115.86 },
  { id: 'NOU', name: 'Nouméa', lat: -22.27, lon: 166.46 },
] as const

export type GroundStationId = (typeof GROUND_STATIONS)[number]['id']

// Per-satellite metric registry. Means here are baselines; per-sat values jitter via OU.
export const SAT_METRICS = {
  powerGen: { mean: 1240, amplitude: 40, theta: 0.1 }, // kW
  powerConsumed: { mean: 1050, amplitude: 35, theta: 0.1 },
  batterySoc: { mean: 92, amplitude: 2, theta: 0.05 }, // %
  hotTemp: { mean: 38, amplitude: 2, theta: 0.15 }, // °C
  coldTemp: { mean: 7, amplitude: 1, theta: 0.15 },
  radiatorCap: { mean: 65, amplitude: 4, theta: 0.1 }, // %
  computeFlops: { mean: 768, amplitude: 25, theta: 0.15 }, // PFLOPS
  computeLoad: { mean: 78, amplitude: 5, theta: 0.15 }, // %
  downlinkThroughput: { mean: 47, amplitude: 6, theta: 0.3 }, // Gbps
  coolantFlow: { mean: 4.2, amplitude: 0.2, theta: 0.1 }, // L/s
} satisfies Record<string, MetricSpec>

export type SatMetricKey = keyof typeof SAT_METRICS

export const RACK_METRICS = {
  powerDraw: { mean: 62, amplitude: 4, theta: 0.15 }, // kW per rack (~742 kW / 12)
  inletTemp: { mean: 8, amplitude: 0.8, theta: 0.15 },
  outletTemp: { mean: 42, amplitude: 2, theta: 0.15 },
} satisfies Record<string, MetricSpec>

export type RackMetricKey = keyof typeof RACK_METRICS

export const SERVER_METRICS = {
  cpuLoad: { mean: 62, amplitude: 8, theta: 0.2 }, // %
  gpuLoad: { mean: 88, amplitude: 6, theta: 0.2 }, // %
  memUtil: { mean: 71, amplitude: 4, theta: 0.1 },
  netIo: { mean: 38, amplitude: 6, theta: 0.3 }, // Gbps
  tempCpu: { mean: 64, amplitude: 3, theta: 0.15 }, // °C
} satisfies Record<string, MetricSpec>

export type ServerMetricKey = keyof typeof SERVER_METRICS

// Per-ground-station live metrics. Independent OU processes; not derived
// from the sat fleet — presentation candy in the same spirit as the sat /
// rack drifts. Surfaced in the GroundStationInspector and on the ground-cam
// page once that ships.
export const GROUND_STATION_METRICS = {
  ingressGbps: { mean: 18, amplitude: 4, theta: 0.2 },
  egressGbps: { mean: 22, amplitude: 5, theta: 0.2 },
  edgeBufferTb: { mean: 14, amplitude: 3, theta: 0.1 },
  backhaulPct: { mean: 62, amplitude: 8, theta: 0.15 }, // % saturation
  groundComputeKw: { mean: 180, amplitude: 12, theta: 0.1 },
  groundComputeUtilPct: { mean: 71, amplitude: 6, theta: 0.15 },
} satisfies Record<string, MetricSpec>

export type GroundStationMetricKey = keyof typeof GROUND_STATION_METRICS

// Ground-cam scene constants (Phase B+ consumes these; defined here so the
// metric and view constants live together).
export const GROUND_CAM_FOV_DEG = 140
// Topocentric sat distance from the station ranges from ~0.17 (zenith) to
// ~0.76 (LoS horizon) scene units. Bus length at unit scale is 1.4, so the
// effective bus length at this scale is ~0.035 — at zenith that subtends
// ~6° of arc and grows to ~12° as it approaches horizon. Tune up for "hero
// pass" feel; tune down if multiple-in-frame gets crowded.
export const GROUND_SAT_SCALE = 0.025
export const GROUND_HORIZON_RADIUS = 12

export const WORKLOAD_TAGS = [
  'LLM-INFERENCE / foundation-70b',
  'TRAINING / vision-foundation',
  'EMBEDDINGS / corpus-rebuild',
  'BATCH / climate-sim',
  'RAG-INDEX / wiki-en',
  'FINETUNE / tenant-07',
] as const

// Job model — IT load queue across the constellation.
// Volume in TB; rate roughly matches a single sat's downlink budget.
export const JOB_PROCESS_RATE_TB_PER_S = 0.05 // → ~20 s per 1 TB
export const JOB_VOLUME_MIN_TB = 2
export const JOB_VOLUME_MAX_TB = 48
// New jobs arrive globally on a Poisson-ish schedule; we just check each
// second whether to spawn one and pick a random originating GS.
export const JOB_SPAWN_INTERVAL_S = 6
// Cap so a long-running session doesn't grow the jobs[] indefinitely.
export const JOB_DONE_RETENTION_S = 30
export const JOB_INITIAL_COUNT = 18

// Sparkline ring buffer length (samples). 1 Hz sample tick → 60 s of history.
export const SPARKLINE_LEN = 60

// Canonical sun direction in scene-world. Shared by:
//   - sat exterior heatmap shader (cosθ between surface normal and this dir)
//   - FleetScene's directionalLight
//   - Earth globe day/night shader
//   - Per-sat orbit-phase bias (cos(angle between sat position and this dir))
// Picking (7, 5, 3).normalize keeps the day side toward the camera default
// while leaving a visible terminator on the globe edges.
export const SCENE_SUN_DIR_VEC = [7, 5, 3] as const
// Magnitude for the directional light position (Three.js convention: a light
// "at" this position shines toward the origin).
export const SCENE_SUN_LIGHT_POS = [7, 5, 3] as const

// Orbit-phase bias amplitude (°C). Subsolar → +amp, eclipse → −amp.
// Applied to sat exterior heatmap shader, SatInspector hot/cold-side digits,
// and per-sat readouts in PlanesList.
export const ORBIT_PHASE_BIAS_AMP_C = 28
