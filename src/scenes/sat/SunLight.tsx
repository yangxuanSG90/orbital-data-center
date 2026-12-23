import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { setSatHeatmapShadow } from './satHeatmapMaterial'
import { SCENE_SUN_DIR_VEC } from '../../sim/constants'
import { eclipseFractionRef } from './satTransform'

// Sun directional light + shadow map for the sat close-up scene.
//
// Phase EE: under floating origin the sat lives at render (0,0,0) every
// frame, so the directional light + shadow target also stay sat-relative
// at the origin. Light position = SUN_DIR · SUN_DIST, target = (0,0,0).
// Shadow camera frustum is small (covers the sat envelope) regardless of
// where the sat actually is in the canonical inertial frame.
const SUN_DIST = 40
const SHADOW_CAM_HALF = 22 // covers wing span (~17.5 / 2 = 8.75) + standoff + margin
const SHADOW_MAP_SIZE = 2048
const BASE_INTENSITY = 1.5
const _sunDirN = new THREE.Vector3(...SCENE_SUN_DIR_VEC).normalize()
const _lightPos = _sunDirN.clone().multiplyScalar(SUN_DIST)

export function SunLight() {
  const ref = useRef<THREE.DirectionalLight>(null)
  const targetRef = useRef<THREE.Object3D>(null)
  // Three's DirectionalLight needs target added to the scene for its shadow
  // camera to recompute correctly when target.position changes. The light's
  // built-in target lives outside the scene graph by default, so the
  // shadow.camera ends up pointing along the wrong axis. Mount our own.
  useEffect(() => {
    if (ref.current && targetRef.current) {
      ref.current.target = targetRef.current
    }
  }, [])

  useEffect(() => {
    const light = ref.current
    if (!light) return
    // Light pose is static under floating origin — set once on mount.
    light.position.copy(_lightPos)
  }, [])

  useFrame(() => {
    const light = ref.current
    if (!light) return
    // Eclipse gating on the directional light itself — standard materials
    // (wing arms, struts, MLI bus in non-heatmap mode, dish housing, etc.)
    // get dimmed in lockstep with the heatmap shader's uEclipsedF. Without
    // this the sat surfaces that use meshStandardMaterial would stay lit
    // through Earth's umbra. Eclipse value smoothstepped through penumbra
    // upstream by SatelliteModel.
    light.intensity = BASE_INTENSITY * (1 - eclipseFractionRef.current)
    // Three updates light.shadow.matrix during its internal shadow-render
    // pass each frame; pick up the latest texture + matrix and feed the
    // heatmap shader so vShadowCoord projects correctly.
    const map = light.shadow.map?.texture ?? null
    setSatHeatmapShadow(map, light.shadow.matrix)
  })

  return (
    <>
      <object3D ref={targetRef} position={[0, 0, 0]} />
      <directionalLight
        ref={ref}
        intensity={BASE_INTENSITY}
        castShadow
        shadow-mapSize-width={SHADOW_MAP_SIZE}
        shadow-mapSize-height={SHADOW_MAP_SIZE}
        shadow-camera-left={-SHADOW_CAM_HALF}
        shadow-camera-right={SHADOW_CAM_HALF}
        shadow-camera-top={SHADOW_CAM_HALF}
        shadow-camera-bottom={-SHADOW_CAM_HALF}
        shadow-camera-near={0.5}
        shadow-camera-far={SUN_DIST * 2}
        shadow-bias={-0.0005}
      />
    </>
  )
}
