import * as THREE from 'three'
import { SCENE_SUN_DIR_VEC } from '../../sim/constants'

// Sat-frame sun direction for the SAT view (live + simulate).
//
// Phase DD reworked this. Pre-DD: sat fixed at origin, sun cosmetically
// rotated about world Y by orbit phase. Post-DD: sat actually orbits Earth
// in world space, sun is fixed at SCENE_SUN_DIR_VEC. The wing/radiator
// SADA articulation, however, lives *inside* the sat's body frame, so what
// they need to track is the sun direction *expressed in the sat-body
// frame*, which varies once per orbit because the body itself rotates with
// nadir-pointing.
//
// `currentEffSunDir` now means "sun direction in the sat-body frame."
// SatelliteModel's parent useFrame computes it each frame from
// `R_body_to_world.transpose() · SCENE_SUN_DIR_VEC` and pushes it here via
// setBodyFrameSunDir. The wing/radiator articulation code is unchanged —
// it always treated currentEffSunDir as "sun, in whichever frame matters
// for our rotation law," and the body frame is the frame that matters.
//
// The <Sun /> disc + SunLight directional light read SCENE_SUN_DIR_VEC
// directly (world frame, no per-phase update) since they live in world
// space.

const BASE = new THREE.Vector3(...SCENE_SUN_DIR_VEC).normalize()

// Body-frame sun direction. Initialized to BASE (the world value) so the
// first frame before the parent useFrame runs has a sane fallback.
export const currentEffSunDir = BASE.clone()

export function setBodyFrameSunDir(v: THREE.Vector3): void {
  currentEffSunDir.copy(v)
}
