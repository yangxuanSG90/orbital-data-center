import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { SCENE_SUN_DIR_VEC } from '../../sim/constants'

// Phase DD: world-frame sun direction (formerly read from currentEffSunDir
// which is now body-frame). Normalized once at module load — sun is
// inertial-fixed in the new model.
const WORLD_SUN_DIR = new THREE.Vector3(...SCENE_SUN_DIR_VEC).normalize()

// CPU-side parallel raycasting from sample points on a target mesh's
// sun-facing face toward the sun direction. Returns the fraction of rays
// that hit another sat surface before "infinity" — i.e., the shading
// factor 0..1 where 0 = fully exposed, 1 = fully occluded.
//
// Companion to the shader-side shadow map: the shader gives per-pixel
// visual shading; this gives a quantitative per-surface number that we can
// drive sim physics + UI off. The two are independent measurements of the
// same physical quantity (incident solar flux) and should agree under
// normal conditions, but the raycast version is what gets displayed and
// fed into useSimCoupler.
//
// Sample distribution: a uniform grid on the local +Y face of a box-shaped
// target (the convention our YokeMountedRadiators uses — fin's top face has
// normal pointing toward the wing, which after the wing's rotation points
// at the sun). For non-box targets the caller can pass a custom sampler.
//
// Occluder list: walked from the scene once at mount and cached. Excludes
// the target itself. We rely on `userData.shadingTarget` to flag meshes
// the raycast should treat as "self" and skip — set in YokeMountedRadiators.

export type SurfaceSampler = (
  finH: number,
  finD: number,
  finW: number,
  count: number,
) => THREE.Vector3[]

// Uniform stratified grid on the +Y face of a box (extent X = finH,
// Y = finD, Z = finW per the YokeMountedRadiators convention). Returns
// local-frame points; the caller transforms to world via the target's
// matrixWorld each frame.
export const topFaceGridSampler: SurfaceSampler = (finH, finD, finW, count) => {
  const side = Math.max(1, Math.round(Math.sqrt(count)))
  const out: THREE.Vector3[] = []
  const yTop = finD / 2
  for (let i = 0; i < side; i++) {
    for (let j = 0; j < side; j++) {
      const u = (i + 0.5) / side
      const v = (j + 0.5) / side
      const x = -finH / 2 + u * finH
      const z = -finW / 2 + v * finW
      out.push(new THREE.Vector3(x, yTop, z))
    }
  }
  return out
}

type ShadingOpts = {
  targetRef: React.RefObject<THREE.Object3D | null>
  samplePoints: THREE.Vector3[]
  // Maximum ray length — should be larger than the scene extent so
  // "no hit" reliably means "no occluder along this ray." Default is
  // generous for the sat scale.
  rayLength?: number
  // Frames between raycasts. 1 = every frame (most responsive, highest
  // cost). 3 = ~20 Hz at 60 fps. The shading number doesn't need to
  // animate at 60 Hz — sub-Hz is fine for visual readouts.
  throttleFrames?: number
  // Called with the fresh factor each time a recompute fires. Lets the
  // caller forward into a store or local ref without re-rendering the
  // entire component on every frame.
  onUpdate: (factor: number) => void
}

export function useShadingFactor(opts: ShadingOpts): void {
  const { targetRef, samplePoints, rayLength = 200, throttleFrames = 3, onUpdate } = opts
  const { scene, camera } = useThree()
  const raycaster = useMemo(() => {
    const r = new THREE.Raycaster()
    // Required for raycasting against drei <Line> (uses Line2 under the hood),
    // sprites, and points — their raycast methods read r.camera.near. We
    // never actually need a camera for triangle-mesh raycasts, but the
    // recursive walk picks up these objects anyway.
    r.camera = camera
    return r
  }, [camera])
  const occluders = useRef<THREE.Object3D[]>([])
  const frameRef = useRef(0)
  // Scratch vectors reused per frame to avoid GC churn at 60 fps × 100
  // samples = 6k Vector3 allocations/sec without this.
  const scratch = useMemo(
    () => ({
      worldPos: new THREE.Vector3(),
      origin: new THREE.Vector3(),
      dir: new THREE.Vector3(),
    }),
    [],
  )

  // Build the occluder list once. We grab every Object3D in the scene with
  // userData.heatmapLabel set (i.e., every primary sat surface), then drop
  // anything flagged as the shading target so the radiator doesn't
  // self-shadow. Re-runs if scene identity changes (HMR), but otherwise
  // stable — sat geometry doesn't re-mount mid-session.
  useEffect(() => {
    const list: THREE.Object3D[] = []
    scene.traverse((o) => {
      if (o.userData?.heatmapLabel && !o.userData?.shadingTarget) {
        list.push(o)
      }
    })
    occluders.current = list
  }, [scene])

  useFrame(() => {
    frameRef.current = (frameRef.current + 1) % throttleFrames
    if (frameRef.current !== 0) return
    const target = targetRef.current
    if (!target || samplePoints.length === 0) return
    target.updateWorldMatrix(true, false)
    let blocked = 0
    for (let i = 0; i < samplePoints.length; i++) {
      // World-space ray origin = local sample point × matrixWorld.
      scratch.worldPos.copy(samplePoints[i]).applyMatrix4(target.matrixWorld)
      // Direction = sun direction (the sample point shoots a ray toward the
      // sun and we check if anything blocks it). Sun dir is a unit vector
      // already (sunDirection.ts maintains this).
      scratch.dir.copy(WORLD_SUN_DIR)
      // Tiny offset away from the surface in the sun direction so the
      // raycast doesn't self-intersect the very point we're sampling from.
      scratch.origin.copy(scratch.worldPos).addScaledVector(scratch.dir, 0.05)
      raycaster.set(scratch.origin, scratch.dir)
      raycaster.far = rayLength
      const hits = raycaster.intersectObjects(occluders.current, true)
      if (hits.length > 0) blocked++
    }
    onUpdate(blocked / samplePoints.length)
  })
}
