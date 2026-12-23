import type { Vector3Tuple } from 'three'
import { EARTH_RADIUS } from './constants'
import { latLonToXyz } from './geo'

// Local east/up/north basis at a ground station, in scene-world coordinates.
// `origin` is the station's world-frame surface position (already rotated by
// `earthRotation`). Used to convert satellite world positions into the
// station-local frame so the GroundCamera at the origin can look along +Y
// (zenith) and see overhead sats as "above the horizon".
//
// Conventions: scene is Y-up; lon 0 → +X; lon increases toward −Z (matches
// `latLonToXyz` in geo.ts). North at the equator points along −Z is wrong
// because the scene's +Y already is the rotation axis (planet north pole).
// So the local "north" vector is the component of +Y orthogonal to `up`,
// re-normalized — equivalent to the gradient of latitude on the sphere.
// "East" is then `up × north`.
export type StationBasis = {
  origin: Vector3Tuple
  east: Vector3Tuple
  up: Vector3Tuple
  north: Vector3Tuple
}

// Earth's spin axis points along world +Y in this scene; the const was
// inlined into the projection below, leave a marker comment for clarity.

function norm(v: Vector3Tuple): Vector3Tuple {
  const m = Math.hypot(v[0], v[1], v[2])
  if (m === 0) return [0, 0, 0]
  return [v[0] / m, v[1] / m, v[2] / m]
}

function cross(a: Vector3Tuple, b: Vector3Tuple): Vector3Tuple {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ]
}

function sub(a: Vector3Tuple, b: Vector3Tuple): Vector3Tuple {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

function dot(a: Vector3Tuple, b: Vector3Tuple): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

// Build the ENU basis for a station at (lat, lon) with the planet rotated
// by `earthRotation`. Origin lifted slightly above the surface to match
// where the visible station dot is drawn (× 1.005).
export function stationBasis(
  lat: number,
  lon: number,
  earthRotation: number,
): StationBasis {
  const origin = latLonToXyz(lat, lon, EARTH_RADIUS * 1.005, earthRotation)
  const up = norm(origin)
  // Project EARTH_NORTH onto the tangent plane: north_tangent = +Y − (+Y · up) · up
  const upY = up[1]
  const northRaw: Vector3Tuple = [
    -upY * up[0],
    1 - upY * up[1],
    -upY * up[2],
  ]
  let north = norm(northRaw)
  // Degenerate case: station exactly at a pole → tangent plane is undefined.
  // Pick an arbitrary tangent (along +X) so the basis stays well-formed.
  if (!Number.isFinite(north[0]) || (north[0] === 0 && north[1] === 0 && north[2] === 0)) {
    north = [1, 0, 0]
  }
  const east = norm(cross(up, north))
  return { origin, east, up, north }
}

// Convert a world-frame position into the station-local frame [east, up, north].
// Camera convention: +Y points to zenith, so returned vector's Y is the
// "up" component. Above-horizon ⇔ returned[1] > 0.
export function worldToTopocentric(
  worldPos: Vector3Tuple,
  basis: StationBasis,
): Vector3Tuple {
  const rel = sub(worldPos, basis.origin)
  return [dot(rel, basis.east), dot(rel, basis.up), dot(rel, basis.north)]
}
