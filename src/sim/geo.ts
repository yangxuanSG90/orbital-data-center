import type { Vector3Tuple } from 'three'

// Lat/lon (degrees) → cartesian on a sphere of given radius. Y-up, Three.js conventions.
// Lon 0 puts the point on +X. Earth rotation applied to lon as additional angle.
export function latLonToXyz(
  latDeg: number,
  lonDeg: number,
  radius: number,
  earthRotationRad = 0,
): Vector3Tuple {
  const phi = (latDeg * Math.PI) / 180
  const lambda = (lonDeg * Math.PI) / 180 + earthRotationRad
  const cosPhi = Math.cos(phi)
  return [radius * cosPhi * Math.cos(lambda), radius * Math.sin(phi), -radius * cosPhi * Math.sin(lambda)]
}

// Angular distance between two unit vectors (radians).
export function angleBetween(a: Vector3Tuple, b: Vector3Tuple): number {
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const ma = Math.hypot(a[0], a[1], a[2])
  const mb = Math.hypot(b[0], b[1], b[2])
  if (ma === 0 || mb === 0) return Math.PI
  return Math.acos(Math.max(-1, Math.min(1, dot / (ma * mb))))
}

// LoS threshold lives in `constants.ts` now — it's derived from Earth /
// orbit radii rather than a hand-picked elevation mask. Re-exported here
// for callers that already import geo.ts.
export { LOS_MAX_ANGLE_RAD } from './constants'

// Returns true if the line segment between two points clears a sphere of
// the given radius centered at the origin. Used for sat-to-sat LoS: if the
// segment intersects Earth, the link can't actually exist and the line
// would visually clip through the globe.
//
// Standard "closest point on segment to origin" test: find parameter t∈[0,1]
// that minimises |a + (b-a)t|², then compare against the sphere radius².
export function segmentClearsSphere(
  a: Vector3Tuple,
  b: Vector3Tuple,
  sphereRadius: number,
): boolean {
  const abx = b[0] - a[0]
  const aby = b[1] - a[1]
  const abz = b[2] - a[2]
  const ab2 = abx * abx + aby * aby + abz * abz
  if (ab2 === 0) return true
  let t = -(a[0] * abx + a[1] * aby + a[2] * abz) / ab2
  if (t < 0) t = 0
  else if (t > 1) t = 1
  const cx = a[0] + abx * t
  const cy = a[1] + aby * t
  const cz = a[2] + abz * t
  const d2 = cx * cx + cy * cy + cz * cz
  return d2 >= sphereRadius * sphereRadius
}
