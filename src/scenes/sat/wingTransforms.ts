import * as THREE from 'three'

// Module-level registry of the two wing groups' world transforms. Written
// from SolarWing's per-frame driver as soon as the wingRef's matrixWorld
// is current; read by LiquidRadiator and YokeMountedRadiators when they
// push wing-OBB uniforms into their heatmap shaders for the per-fragment
// ray-vs-wing-OBB sun-shadow test (option 3 — see AA.5 in DISCUSSION_LOG).
//
// Why a side-channel registry rather than a context/store: the wing's
// world matrix changes every frame (wing tracks sun via wingRef.rotation
// + the parent group's translation). A React state path would re-render
// every frame and choke. The same currentEffSunDir pattern in
// sunDirection.ts uses a shared mutable singleton — extending it.
//
// Lifecycle: nulled until the first wing mounts and stamps its matrix.
// Both consumers guard on null and emit a no-op uWingCount=0 until the
// matrices are populated (typically frame 2). On unmount the wings clear
// their slot so a stale matrix doesn't survive a route change.

const _portInv = new THREE.Matrix4()
const _stbdInv = new THREE.Matrix4()
let _portValid = false
let _stbdValid = false

export const WING_HALF_EXTENTS_BASE = new THREE.Vector3()

export function setWingMatrix(
  side: 'port' | 'starboard',
  worldMatrix: THREE.Matrix4 | null,
): void {
  if (worldMatrix === null) {
    if (side === 'port') _portValid = false
    else _stbdValid = false
    return
  }
  const inv = side === 'port' ? _portInv : _stbdInv
  inv.copy(worldMatrix).invert()
  if (side === 'port') _portValid = true
  else _stbdValid = true
}

export function setWingHalfExtents(w: number, h: number, d: number): void {
  WING_HALF_EXTENTS_BASE.set(w / 2, h / 2, d / 2)
}

export function getWingInverseMatrix(side: 'port' | 'starboard'): THREE.Matrix4 | null {
  if (side === 'port') return _portValid ? _portInv : null
  return _stbdValid ? _stbdInv : null
}
