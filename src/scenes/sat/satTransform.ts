import * as THREE from 'three'

// Side-channel where SatelliteModel publishes the sat's current world position
// each frame. Sibling components (SunLight's shadow camera, SatCamera's
// OrbitControls.target, the umbra cylinder's clipping math) read from here
// rather than walking the scene graph — avoids ref-passing through every
// intermediate React layer.
//
// Mutated in place to keep allocations off the per-frame path.
export const satWorldPositionRef = {
  current: new THREE.Vector3(0, 0, 0),
}

export function setSatWorldPosition(x: number, y: number, z: number): void {
  satWorldPositionRef.current.set(x, y, z)
}

// 0..1 fraction of "sat is in Earth umbra" — smoothstepped through penumbra.
// Same number useSimCoupler computes for uEclipsedF, just exposed here so the
// Sun visualization can fade with it (and the sat surface dimming in the
// simulate scene stays driven by the coupler as before). SatelliteModel
// publishes this each frame from canonical units.
export const eclipseFractionRef = {
  current: 0,
}

export function setEclipseFraction(f: number): void {
  eclipseFractionRef.current = Math.max(0, Math.min(1, f))
}
