import * as THREE from 'three'

// Unit-scale satellite asset (bus + two solar wings + invisible hit sphere).
// Both the fleet view and the ground-cam view consume these — each applies
// its own scale via the per-instance matrix so we don't rebuild geometries
// for different render contexts.
//
// Unit dimensions (base SCALE = 1):
//   bus:   0.55 × 0.35 × 1.40
//   wing:  1.60 × 0.03 × 0.70   (offset ±1.05 along X from bus center)
//   hit:   sphere radius 4
//
// Fleet view applies scale ≈ 0.035 (sats look like dots at 4.2·R camera
// distance). Ground sky-cam applies a much larger scale because the sats are
// rendered in topocentric coords ~0.17–0.76 units from the camera.
export const UNIT_WING_OFFSET = 1.05
export const UNIT_HIT_RADIUS = 4

export const busGeom = new THREE.BoxGeometry(0.55, 0.35, 1.4)
export const wingGeom = new THREE.BoxGeometry(1.6, 0.03, 0.7)
export const hitGeom = new THREE.SphereGeometry(UNIT_HIT_RADIUS, 8, 8)

export const busMat = new THREE.MeshStandardMaterial({
  color: '#1e293b',
  emissive: '#cbd5e1',
  emissiveIntensity: 0.18,
  roughness: 0.6,
  metalness: 0.2,
})

export const wingMat = new THREE.MeshStandardMaterial({
  color: '#334155',
  roughness: 0.4,
  metalness: 0.1,
  emissive: '#1e3a5f',
  emissiveIntensity: 0.25,
})

export const hitMat = new THREE.MeshBasicMaterial({
  transparent: true,
  opacity: 0,
  depthWrite: false,
})
