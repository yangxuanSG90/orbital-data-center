import {
  EARTH_RADIUS,
  ORBITAL_PERIOD_S,
  SCENE_SUN_DIR_VEC,
} from './constants'
import { satPosition } from './orbits'

// Single source of truth for "is THIS sat eclipsed at THIS phase" — the
// cylindrical-umbra slab check on the canonical orbit position. Used by:
//   - SatelliteModel's per-frame uEclipsedF push (heatmap surface darkening,
//     eclipse cooling)
//   - SunLight intensity / EclipsedAmbient / Sun disc fade (via the same
//     satTransform side-channel)
//   - simParams.sunlightFactor (drives equipment / radiator / battery
//     curves in computeDerivedAtPhase)
//   - OrbitCycleChart (eclipse band shading)
//   - OrbitPhaseSlider (label + glyph positioning)
//
// Phase GG: pre-GG the simParams path used a generic phase-only eclipse
// (centered at phase 0.5, width 0.19) while the scene path used this
// geometric check. The two disagreed everywhere except plane 2, slot 2
// — Earth/sun/heatmap/chart visibly drifted out of sync for any other
// plane/slot combination. Unified onto this function.

const _sun = new (class V {
  x: number; y: number; z: number
  constructor() {
    const m = Math.hypot(...SCENE_SUN_DIR_VEC)
    this.x = SCENE_SUN_DIR_VEC[0] / m
    this.y = SCENE_SUN_DIR_VEC[1] / m
    this.z = SCENE_SUN_DIR_VEC[2] / m
  }
})()
const PENUMBRA_HALF = 0.05 // canonical scene units of slack (~33 km)

// 0 = fully lit, 1 = fully in umbra, smoothstepped through penumbra.
// Inputs: orbit plane, orbit slot, orbit phase ∈ [0, 1]. (Wraps phase.)
export function umbraFraction(plane: number, slot: number, phase: number): number {
  const simT = (((phase % 1) + 1) % 1) * ORBITAL_PERIOD_S
  const [x, y, z] = satPosition(plane, slot, simT)
  const proj = x * _sun.x + y * _sun.y + z * _sun.z
  if (proj > 0) return 0
  const px = x - proj * _sun.x
  const py = y - proj * _sun.y
  const pz = z - proj * _sun.z
  const perp = Math.sqrt(px * px + py * py + pz * pz)
  if (perp <= EARTH_RADIUS - PENUMBRA_HALF) return 1
  if (perp >= EARTH_RADIUS + PENUMBRA_HALF) return 0
  const t = (EARTH_RADIUS + PENUMBRA_HALF - perp) / (2 * PENUMBRA_HALF)
  return t * t * (3 - 2 * t)
}

// Convenience: 1 - umbra. Same shape simParams.sunlightFactor used to have
// (just plane/slot-aware now), so call sites that named the variable
// `sunFactor` need no rename.
export function sunlightFactor(plane: number, slot: number, phase: number): number {
  return 1 - umbraFraction(plane, slot, phase)
}

// Sample N phases evenly across one orbit to find the umbra entry/exit
// phases. Returns null if no eclipse at all (umbra fraction never crosses
// 0.5 — true for orbits with |β| > critical β). Used by OrbitCycleChart
// to shade the eclipse band and by OrbitPhaseSlider to place the ⏾ glyph.
export function findEclipseWindow(
  plane: number,
  slot: number,
  samples = 256,
): { entry: number; exit: number; mid: number } | null {
  let entry = -1
  let exit = -1
  // Walk 2× length to handle wraparound: an eclipse arc that straddles
  // phase 0/1 will be picked up cleanly in the second pass.
  let prevEclipsed = umbraFraction(plane, slot, 0) > 0.5
  for (let i = 1; i < samples * 2; i++) {
    const p = (i / samples) % 1
    const e = umbraFraction(plane, slot, p) > 0.5
    if (e !== prevEclipsed) {
      if (e && entry < 0) entry = p
      else if (!e && entry >= 0 && exit < 0) exit = p
    }
    prevEclipsed = e
  }
  if (entry < 0 || exit < 0) return null
  // Mid handles wrap: if exit < entry, the arc spans 0/1 boundary.
  const arcLen = exit > entry ? exit - entry : 1 - entry + exit
  const mid = ((entry + arcLen / 2) % 1 + 1) % 1
  return { entry, exit, mid }
}
