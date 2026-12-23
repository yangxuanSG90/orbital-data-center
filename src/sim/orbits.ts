import type { Vector3Tuple } from 'three'
import {
  INCLINATION_DEG,
  ORBITAL_PERIOD_S,
  ORBIT_RADIUS,
  PLANE_COUNT,
  SATS_PER_PLANE,
} from './constants'

const INCLINATION_RAD = (INCLINATION_DEG * Math.PI) / 180
const TWO_PI = Math.PI * 2

// Returns the cartesian position of a satellite given its plane index, slot index,
// and the current sim-time (seconds).
//
// Each plane is a circular orbit at ORBIT_RADIUS, inclined at INCLINATION_DEG.
// Planes are evenly spaced in right-ascension of ascending node (RAAN).
// Slots within a plane are evenly phased, with a small inter-plane phase offset for
// a Walker-constellation look.
export function satPosition(plane: number, slot: number, simTimeS: number): Vector3Tuple {
  const omega = TWO_PI / ORBITAL_PERIOD_S // rad / sim-s
  const slotPhase = (slot / SATS_PER_PLANE) * TWO_PI
  const planeWalker = (plane / PLANE_COUNT) * (TWO_PI / SATS_PER_PLANE) // small offset between planes
  const theta = slotPhase + planeWalker + omega * simTimeS

  // In-plane circular orbit, before tilting (orbit lies in XZ).
  const x0 = ORBIT_RADIUS * Math.cos(theta)
  const z0 = ORBIT_RADIUS * Math.sin(theta)

  // Rotate around X axis by inclination (tilts the orbit up/down).
  const cosI = Math.cos(INCLINATION_RAD)
  const sinI = Math.sin(INCLINATION_RAD)
  const x1 = x0
  const y1 = -z0 * sinI
  const z1 = z0 * cosI

  // Rotate around Y axis by RAAN (positions the ascending node).
  const raan = (plane / PLANE_COUNT) * TWO_PI
  const cosR = Math.cos(raan)
  const sinR = Math.sin(raan)
  const x = x1 * cosR + z1 * sinR
  const y = y1
  const z = -x1 * sinR + z1 * cosR

  return [x, y, z]
}

// Companion to satPosition: per-sat instantaneous velocity vector at the
// same (plane, slot, simTime). Needed by the exterior scene to derive the
// sat's body frame (nadir-pointing) — the orbit-normal direction comes from
// `position × velocity`, which then becomes the wing-SADA axis.
//
// Derived analytically from the same theta + tilt + RAAN chain as
// satPosition, so the velocity vector is exactly the instantaneous
// derivative of the position circle and stays orthogonal to position for
// the circular-orbit model. (For non-circular orbits, position × velocity
// still gives the right plane normal — but we don't model those here.)
export function satVelocity(plane: number, slot: number, simTimeS: number): Vector3Tuple {
  const omega = TWO_PI / ORBITAL_PERIOD_S
  const slotPhase = (slot / SATS_PER_PLANE) * TWO_PI
  const planeWalker = (plane / PLANE_COUNT) * (TWO_PI / SATS_PER_PLANE)
  const theta = slotPhase + planeWalker + omega * simTimeS

  // d/dt of pre-tilt position: (R cos θ, 0, R sin θ) → (-Rω sin θ, 0, Rω cos θ).
  const vx0 = -ORBIT_RADIUS * omega * Math.sin(theta)
  const vz0 =  ORBIT_RADIUS * omega * Math.cos(theta)

  const cosI = Math.cos(INCLINATION_RAD)
  const sinI = Math.sin(INCLINATION_RAD)
  const vx1 = vx0
  const vy1 = -vz0 * sinI
  const vz1 = vz0 * cosI

  const raan = (plane / PLANE_COUNT) * TWO_PI
  const cosR = Math.cos(raan)
  const sinR = Math.sin(raan)
  const vx = vx1 * cosR + vz1 * sinR
  const vy = vy1
  const vz = -vx1 * sinR + vz1 * cosR

  return [vx, vy, vz]
}

// Sub-satellite lat/lon (degrees) — projection of satellite onto Earth surface,
// accounting for Earth rotation. Used to compute ground tracks and station handovers.
export function subSatLatLon(
  position: Vector3Tuple,
  earthRotationRad: number,
): { lat: number; lon: number } {
  const [x, y, z] = position
  const r = Math.hypot(x, y, z)
  const lat = (Math.asin(y / r) * 180) / Math.PI
  // Three.js negative-Z for lon offset; subtract Earth's rotation to get fixed-frame lon.
  const lonRad = Math.atan2(-z, x) - earthRotationRad
  let lon = (lonRad * 180) / Math.PI
  // Wrap to [-180, 180]
  lon = ((((lon + 180) % 360) + 360) % 360) - 180
  return { lat, lon }
}
