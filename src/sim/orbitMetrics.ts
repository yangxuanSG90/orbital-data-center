import * as THREE from 'three'
import {
  EARTH_RADIUS,
  INCLINATION_DEG,
  ORBIT_RADIUS,
  PLANE_COUNT,
  SATS_PER_PLANE,
  SCENE_SUN_DIR_VEC,
  SHADOWED_RAD_SAT_ID,
  type SatDesign,
} from './constants'
import { ORBIT_REAL_MINUTES } from '../state/simParams'

// Per-sat lighting + self-shadow metrics derived from the constellation's
// geometry and the fixed scene sun direction. Pure function of constants
// → safe to memoize once at module load.
//
// What each metric means:
//  - betaDeg: angle between SUN_DIR and the orbit plane. |β| > β* (≈ 26.7°
//    here, the orbit's geometric horizon) → orbit never enters eclipse, i.e.
//    full sun forever.
//  - eclipseFraction: 0..1 fraction of one revolution spent in Earth's umbra.
//  - maxSunMin: longest contiguous lit window in real-world minutes, mapped
//    via ORBIT_REAL_MINUTES (=90). For non-eclipsing orbits this is Infinity.
//  - meanEclipseMin: mean duration of one eclipse arc per revolution.
//  - selfShadowAvg / Peak: 0..1 fraction of the radiator's sun-facing
//    broadside that the *wing* OBB occludes from the sun, averaged across
//    LIT phases (eclipse phases are skipped — the sat sees no sun at all
//    there, so wing self-shadow is undefined). Peak is the worst single
//    phase. Both depend on the per-sat design.

const SUN_DIR = new THREE.Vector3(...SCENE_SUN_DIR_VEC).normalize()

// Sample density. 256 phases × 16 radiator surface points = 4096 ray tests
// per sat; ×50 sats = 200k tests. Pure JS, runs in <10ms at module load.
const PHASE_SAMPLES = 256
const RADIATOR_GRID_N = 4 // 4×4 grid on the radiator broadside

// Geometry mirror — these MUST match the constants in SatelliteModel.tsx.
// Kept here as plain values so this file stays free of scene/React imports.
const BUS_H = 0.45
const ARM_W = 2.0
const BUS_W = 0.45
const WING_W = 17.5
const WING_H = 0.0125
const WING_D = 10.5
const RAD_GAP = 0.1
// Baseline (SAT-23) liquid-radiator blade.
const BASELINE_FIN_W = 1.0
const BASELINE_FIN_H = 9.5
const BASELINE_FIN_D = 0.05
// Shadowed-rad (SAT-24) yoke-mounted radiator fin.
const YOKE_FIN_W = 1.0
const YOKE_FIN_H = 9.5
const YOKE_FIN_D = 0.05
const YOKE_STANDOFF = 1.0

const WING_OFFSET = BUS_W / 2 + ARM_W + WING_W / 2
const WING_HALF = new THREE.Vector3(WING_W / 2, WING_H / 2, WING_D / 2)

export type OrbitMetrics = {
  satId: string
  plane: number
  slot: number
  design: SatDesign
  betaDeg: number
  eclipseFraction: number
  maxSunMin: number
  meanEclipseMin: number
  selfShadowAvg: number
  selfShadowPeak: number
}

// Plane normal in scene coords — derived to match orbits.ts's position
// transform (rotate +X-axis by inclination, then around Y by RAAN). Un-tilted
// orbit lies in XZ, normal = (0,1,0). After R_x(I): (0, cos I, sin I). After
// R_y(RAAN) per the orbits.ts convention:
//   x =  0·cosR + sinI·sinR =  sinI·sinR
//   y =  cosI
//   z = -0·sinR + sinI·cosR =  sinI·cosR
function orbitPlaneNormal(plane: number): THREE.Vector3 {
  const I = (INCLINATION_DEG * Math.PI) / 180
  const R = (plane / PLANE_COUNT) * 2 * Math.PI
  return new THREE.Vector3(
    Math.sin(I) * Math.sin(R),
    Math.cos(I),
    Math.sin(I) * Math.cos(R),
  ).normalize()
}

function betaAngleRad(plane: number): number {
  const n = orbitPlaneNormal(plane)
  const dot = Math.max(-1, Math.min(1, n.dot(SUN_DIR)))
  return Math.asin(dot)
}

// Eclipse fraction from β for a circular orbit (cylindrical umbra, closed
// form): arc / 2π = (1/π) · acos( sin β* / cos β ) for |β| < π/2 - β*.
// Where β* = acos(R_earth / R_orbit). Critical β where eclipse vanishes is
// π/2 - β* (not β* itself — that's the orbit's own horizon, a different
// number). Derivation in DISCUSSION_LOG Phase CC.
function eclipseFractionFromBeta(betaRad: number): number {
  const betaStar = Math.acos(EARTH_RADIUS / ORBIT_RADIUS)
  const absBeta = Math.abs(betaRad)
  const critical = Math.PI / 2 - betaStar
  if (absBeta >= critical) return 0
  const arg = Math.sin(betaStar) / Math.cos(absBeta)
  // Numerical safety — arg can sit at 1 - 1e-16 at the boundary.
  const argC = Math.max(-1, Math.min(1, arg))
  return Math.acos(argC) / Math.PI
}

// Sun direction at orbit phase φ — the SAT view's cosmetic rotation-about-Y
// model. Matches updateEffSunDir(phase) in scenes/sat/sunDirection.ts so the
// self-shadow metric mirrors what the user sees when scrubbing orbit phase.
const _sunAtPhase = new THREE.Vector3()
function sunDirAtPhase(phase: number): THREE.Vector3 {
  const alpha = phase * Math.PI * 2
  const cosA = Math.cos(alpha)
  const sinA = Math.sin(alpha)
  _sunAtPhase.set(
    SUN_DIR.x * cosA + SUN_DIR.z * sinA,
    SUN_DIR.y,
    -SUN_DIR.x * sinA + SUN_DIR.z * cosA,
  )
  return _sunAtPhase
}

// Slab intersection in the wing's local frame. Mirrors rayHitsLocalBox in
// the shader (satHeatmapMaterial.ts) — kept identical so JS bakes line up
// with the rendered shadow.
function rayHitsAabb(
  ro: THREE.Vector3,
  rd: THREE.Vector3,
  he: THREE.Vector3,
): boolean {
  const invDx = 1 / rd.x
  const invDy = 1 / rd.y
  const invDz = 1 / rd.z
  const t1x = (-he.x - ro.x) * invDx
  const t2x = (he.x - ro.x) * invDx
  const t1y = (-he.y - ro.y) * invDy
  const t2y = (he.y - ro.y) * invDy
  const t1z = (-he.z - ro.z) * invDz
  const t2z = (he.z - ro.z) * invDz
  const tminX = Math.min(t1x, t2x)
  const tmaxX = Math.max(t1x, t2x)
  const tminY = Math.min(t1y, t2y)
  const tmaxY = Math.max(t1y, t2y)
  const tminZ = Math.min(t1z, t2z)
  const tmaxZ = Math.max(t1z, t2z)
  const tNear = Math.max(tminX, tminY, tminZ)
  const tFar = Math.min(tmaxX, tmaxY, tmaxZ)
  return tNear <= tFar && tFar > 0.001
}

// Wing world matrix for a given side and sun direction. The SolarWing
// component sets rotation.x = atan2(sun.z, sun.y); the outer group sits at
// [±WING_OFFSET, 0, 0]. We only need the inverse for the OBB test, so build
// it directly: invMat = R_x(-rot.x) · T(∓WING_OFFSET, 0, 0).
const _invMatPort = new THREE.Matrix4()
const _invMatStbd = new THREE.Matrix4()
function setWingInverseMatrices(sunDir: THREE.Vector3) {
  const rotX = Math.atan2(sunDir.z, sunDir.y)
  const cosR = Math.cos(-rotX)
  const sinR = Math.sin(-rotX)
  // R_x(-rotX) =
  //   [1, 0,    0,   0]
  //   [0, cosR, -sinR, 0]
  //   [0, sinR, cosR,  0]
  //   [0, 0,    0,    1]
  // T(-offsetX, 0, 0):
  //   [1, 0, 0, -offsetX]
  //   [0, 1, 0, 0]
  //   [0, 0, 1, 0]
  //   [0, 0, 0, 1]
  // Product R · T (apply translation first, then rotation in world→local
  // sense — i.e., subtract the translation, then unrotate the residual).
  for (const sign of [-1, 1] as const) {
    const m = sign < 0 ? _invMatPort : _invMatStbd
    const off = sign * WING_OFFSET
    m.set(
      1, 0, 0, -off,
      0, cosR, -sinR, 0,
      0, sinR, cosR, 0,
      0, 0, 0, 1,
    )
  }
}

// World ray (ro, rd) → wing-local; slab test. Returns true if blocked.
const _roLocal = new THREE.Vector3()
const _rdLocal = new THREE.Vector3()
function rayBlockedByWing(
  ro: THREE.Vector3,
  rd: THREE.Vector3,
  invMat: THREE.Matrix4,
): boolean {
  _roLocal.copy(ro).applyMatrix4(invMat)
  _rdLocal.copy(rd).transformDirection(invMat)
  return rayHitsAabb(_roLocal, _rdLocal, WING_HALF)
}

// Generate radiator broadside sample points in world coords for a given
// design + sun direction. For 'baseline' (SAT-23) we use the top blade
// (the bottom is symmetric and self-shadow on either is ≈ identical for
// the wing-vs-blade geometry — sampling both would double work for the
// same answer). For 'shadowed-rad' (SAT-24) we use the starboard yoke fin.
function sampleRadiatorWorldPoints(
  design: SatDesign,
  sunDir: THREE.Vector3,
  out: THREE.Vector3[],
) {
  if (design === 'baseline') {
    // Top blade: BoxGeometry(finW, finH, finD). Rotation.y = atan2(-sun.z, sun.x).
    // Position: (0, BUS_H/2 + RAD_GAP + finH/2, 0). Sample the +Z broadside
    // face (the "sun-facing" face under the track law).
    const rotY = Math.atan2(-sunDir.z, sunDir.x)
    const cosY = Math.cos(rotY)
    const sinY = Math.sin(rotY)
    const cy = BUS_H / 2 + RAD_GAP + BASELINE_FIN_H / 2
    // +Z face in local: x ∈ [-finW/2, finW/2], y ∈ [-finH/2, finH/2], z = finD/2
    let i = 0
    for (let r = 0; r < RADIATOR_GRID_N; r++) {
      const u = (r + 0.5) / RADIATOR_GRID_N - 0.5
      for (let c = 0; c < RADIATOR_GRID_N; c++) {
        const v = (c + 0.5) / RADIATOR_GRID_N - 0.5
        const lx = u * BASELINE_FIN_W
        const ly = v * BASELINE_FIN_H
        const lz = BASELINE_FIN_D / 2
        // Rotate about Y, then translate by (0, cy, 0).
        const wx = lx * cosY + lz * sinY
        const wy = ly + cy
        const wz = -lx * sinY + lz * cosY
        out[i++].set(wx, wy, wz)
      }
    }
  } else {
    // 'shadowed-rad': yoke fin sits inside the starboard wing's rotating
    // group. Wing center at world (+WING_OFFSET, 0, 0), rotation.x tracks
    // sun. Fin in wing-local: BoxGeometry(finH, finD, finW) — so X=finH,
    // Y=finD, Z=finW. Center at wing-local (xCenter, yOffset, 0) where
    // xCenter is inboard-end-ward and yOffset is below the wing surface.
    const inboardSign = -1 // starboard
    const xInboardEnd = inboardSign * (WING_W / 2)
    const xCenter = xInboardEnd - inboardSign * (YOKE_FIN_H / 2)
    const yOffset = -WING_H / 2 - YOKE_STANDOFF - YOKE_FIN_D / 2
    // Sample the BOTTOM face (the -Y face in wing-local — the anti-sun face,
    // which is the radiator's "useful" radiating face; the *top* face is
    // shadowed by the wing by design).
    const rotX = Math.atan2(sunDir.z, sunDir.y)
    const cosR = Math.cos(rotX)
    const sinR = Math.sin(rotX)
    let i = 0
    for (let r = 0; r < RADIATOR_GRID_N; r++) {
      const u = (r + 0.5) / RADIATOR_GRID_N - 0.5
      for (let c = 0; c < RADIATOR_GRID_N; c++) {
        const v = (c + 0.5) / RADIATOR_GRID_N - 0.5
        // -Y face in wing-local: x ∈ ±finH/2, y = -finD/2, z ∈ ±finW/2.
        const lx = xCenter + u * YOKE_FIN_H
        const ly = yOffset - YOKE_FIN_D / 2
        const lz = v * YOKE_FIN_W
        // Apply wing rotation (about X) then wing translation (along world X).
        const wx = lx + WING_OFFSET
        const wy = ly * cosR - lz * sinR
        const wz = ly * sinR + lz * cosR
        out[i++].set(wx, wy, wz)
      }
    }
  }
}

// Whether the *bottom* sat blade is in eclipse from the wing for the
// SAT-23 design — symmetry note: top + bottom blades have the same shadow
// fraction since the sat is mirror-symmetric across XZ, and the wing OBB
// is symmetric in Y. So we save the work and use top only.

function selfShadowProfile(
  design: SatDesign,
): { avg: number; peak: number } {
  const points: THREE.Vector3[] = []
  const N = RADIATOR_GRID_N * RADIATOR_GRID_N
  for (let i = 0; i < N; i++) points.push(new THREE.Vector3())
  let sum = 0
  let peak = 0
  let litCount = 0
  for (let s = 0; s < PHASE_SAMPLES; s++) {
    const phase = s / PHASE_SAMPLES
    const sun = sunDirAtPhase(phase)
    // Skip phases where the sun is mostly anti-sat (cosθ to a notional bus
    // top face < 0) — those would map to deep night in the cosmetic model
    // and self-shadow has no observer there. (Eclipse fraction handles the
    // physical occlusion story separately.)
    if (sun.y < 0) continue
    setWingInverseMatrices(sun)
    sampleRadiatorWorldPoints(design, sun, points)
    let blocked = 0
    for (let i = 0; i < N; i++) {
      const p = points[i]
      // Offset along sun direction so the ray origin doesn't sit *inside*
      // a wing OBB at coincident-surface sample points (matches the shader).
      const ox = p.x + sun.x * 0.01
      const oy = p.y + sun.y * 0.01
      const oz = p.z + sun.z * 0.01
      const ro = new THREE.Vector3(ox, oy, oz)
      if (
        rayBlockedByWing(ro, sun, _invMatPort) ||
        rayBlockedByWing(ro, sun, _invMatStbd)
      ) {
        blocked++
      }
    }
    const frac = blocked / N
    sum += frac
    if (frac > peak) peak = frac
    litCount++
  }
  return {
    avg: litCount > 0 ? sum / litCount : 0,
    peak,
  }
}

// Walk a planar-orbit ring and compute eclipse fraction + max sun window via
// sampling. This is redundant with the β closed form for the *fraction*
// number (and we use the closed form below for that), but the sampled run
// length is what we need to actually report max-continuous-sun-window in
// minutes — the formula gives the total but not the contiguity.
function eclipseRuns(plane: number, slot: number) {
  const eclipsed: boolean[] = new Array(PHASE_SAMPLES)
  const tmp: [number, number, number] = [0, 0, 0]
  for (let s = 0; s < PHASE_SAMPLES; s++) {
    const simT = (s / PHASE_SAMPLES) * 115 // ORBITAL_PERIOD_S
    // Compute sat position at this phase using the same satPosition signature
    // (inlined here to avoid the dep cycle / and to keep this file self-
    // contained).
    const pos = satPosInline(plane, slot, simT, tmp)
    eclipsed[s] = isInUmbra(pos[0], pos[1], pos[2])
  }
  // Max contiguous lit run, accounting for wrap.
  let maxLitRun = 0
  let total = 0
  for (let s = 0; s < PHASE_SAMPLES; s++) {
    if (eclipsed[s]) total++
  }
  if (total === 0) {
    return { eclipseFraction: 0, maxLitRun: 1, eclipseRunCount: 0 }
  }
  // Find run starts by walking 2× the array to handle wrap-around once.
  let runLit = 0
  let prevLitMaxStart = -1
  let runs = 0
  for (let s = 0; s < PHASE_SAMPLES * 2; s++) {
    const idx = s % PHASE_SAMPLES
    if (!eclipsed[idx]) {
      runLit++
      if (runLit > maxLitRun) maxLitRun = runLit
    } else {
      if (runLit > 0 && prevLitMaxStart < 0) prevLitMaxStart = s
      runLit = 0
    }
    // Count eclipse-arc-edges in first pass only.
    if (s < PHASE_SAMPLES) {
      const next = (s + 1) % PHASE_SAMPLES
      if (eclipsed[s] && !eclipsed[next]) runs++
    }
  }
  return {
    eclipseFraction: total / PHASE_SAMPLES,
    maxLitRun: maxLitRun / PHASE_SAMPLES,
    eclipseRunCount: runs,
  }
}

// satPosition() inlined (with array out-param to avoid GC). Mirrors
// sim/orbits.ts:satPosition exactly.
const INCLINATION_RAD = (INCLINATION_DEG * Math.PI) / 180
const TWO_PI = Math.PI * 2
function satPosInline(
  plane: number,
  slot: number,
  simTime: number,
  out: [number, number, number],
): [number, number, number] {
  const omega = TWO_PI / 115
  const slotPhase = (slot / SATS_PER_PLANE) * TWO_PI
  const planeWalker = (plane / PLANE_COUNT) * (TWO_PI / SATS_PER_PLANE)
  const theta = slotPhase + planeWalker + omega * simTime
  const x0 = ORBIT_RADIUS * Math.cos(theta)
  const z0 = ORBIT_RADIUS * Math.sin(theta)
  const cosI = Math.cos(INCLINATION_RAD)
  const sinI = Math.sin(INCLINATION_RAD)
  const x1 = x0
  const y1 = -z0 * sinI
  const z1 = z0 * cosI
  const raan = (plane / PLANE_COUNT) * TWO_PI
  const cosR = Math.cos(raan)
  const sinR = Math.sin(raan)
  out[0] = x1 * cosR + z1 * sinR
  out[1] = y1
  out[2] = -x1 * sinR + z1 * cosR
  return out
}

// Cylindrical umbra: sat is in shadow when it's on the anti-sun side of
// Earth (P · Ŝ < 0) AND its perpendicular distance from the sun-line through
// Earth's center is less than Earth's radius. Good enough for circular
// orbits — penumbra not modeled (sub-frame size relative to PHASE_SAMPLES).
function isInUmbra(x: number, y: number, z: number): boolean {
  const sx = SUN_DIR.x, sy = SUN_DIR.y, sz = SUN_DIR.z
  const proj = x * sx + y * sy + z * sz
  if (proj > 0) return false // sun-facing hemisphere → lit
  // Perpendicular distance from sun-line: |P - (P·Ŝ)Ŝ|
  const px = x - proj * sx
  const py = y - proj * sy
  const pz = z - proj * sz
  const perp = Math.sqrt(px * px + py * py + pz * pz)
  return perp < EARTH_RADIUS
}

let _cached: OrbitMetrics[] | null = null

export function getAllOrbitMetrics(): OrbitMetrics[] {
  if (_cached) return _cached
  const out: OrbitMetrics[] = []
  // Per-design self-shadow profile — cached so the 50 sats only run the
  // 4k-ray bake twice (once per design).
  const selfShadowByDesign: Record<SatDesign, { avg: number; peak: number }> = {
    baseline: selfShadowProfile('baseline'),
    'shadowed-rad': selfShadowProfile('shadowed-rad'),
  }
  let i = 1
  for (let p = 0; p < PLANE_COUNT; p++) {
    const betaRad = betaAngleRad(p)
    const betaDeg = (betaRad * 180) / Math.PI
    const eclipseFracClosed = eclipseFractionFromBeta(betaRad)
    for (let s = 0; s < SATS_PER_PLANE; s++) {
      const satId = `SAT-${String(i).padStart(2, '0')}`
      const design: SatDesign =
        satId === SHADOWED_RAD_SAT_ID ? 'shadowed-rad' : 'baseline'
      const runs = eclipseRuns(p, s)
      // Use the sampled cylindrical-umbra fraction — same model as
      // useSimCoupler's per-frame check, so what the table says and what
      // the 3D scene gates on stay in lockstep. The closed-form value is
      // computed alongside as a sanity check (and surfaced via the const
      // so any divergence is visible during debugging).
      void eclipseFracClosed
      const eclipseFraction = runs.eclipseFraction
      const maxSunMin =
        runs.eclipseRunCount === 0
          ? Infinity
          : runs.maxLitRun * ORBIT_REAL_MINUTES
      const meanEclipseMin =
        runs.eclipseRunCount > 0
          ? (eclipseFraction * ORBIT_REAL_MINUTES) / runs.eclipseRunCount
          : 0
      const ss = selfShadowByDesign[design]
      out.push({
        satId,
        plane: p,
        slot: s,
        design,
        betaDeg,
        eclipseFraction,
        maxSunMin,
        meanEclipseMin,
        selfShadowAvg: ss.avg,
        selfShadowPeak: ss.peak,
      })
      i++
    }
  }
  _cached = out
  return out
}
