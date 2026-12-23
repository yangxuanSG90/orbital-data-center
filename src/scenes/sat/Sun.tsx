import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { SCENE_SUN_DIR_VEC } from '../../sim/constants'
import { eclipseFractionRef } from './satTransform'

// Phase EE-follow-up: cinematic sun marker — visible disc + soft halo
// placed at sun_dir × VIZ_DISTANCE relative to the (floating-origin) sat
// position. Not at the true 1-AU distance (which would be sub-pixel from
// any reasonable camera distance and out of the renderer's effective
// precision range); instead it's a sky-distance stand-in that always sits
// in the correct sun direction from the sat's POV. Parallax across a
// 6000-km LEO orbit vs a 150-million-km sun is negligible, so treating
// it as a sat-relative skybox marker is physically defensible.
//
// Eclipse: when the sat is in Earth's umbra, the disc fades to invisible
// (via opacity, smoothstepped by the penumbra value the SatelliteModel
// publishes to satTransform.eclipseFractionRef). User-requested signal —
// reinforces "yes, the sun is geometrically behind Earth right now."

const VIZ_DISTANCE = 500 // SU — well past the sat-detail dolly range (max 80)
const DISC_RADIUS = 13   // ≈ 3° apparent diameter from the default camera
const HALO_RADIUS = 40   // ~3× disc for a soft additive bloom

const _sunPos = (() => {
  const v = new THREE.Vector3(...SCENE_SUN_DIR_VEC).normalize()
  return v.multiplyScalar(VIZ_DISTANCE)
})()

export function Sun() {
  const groupRef = useRef<THREE.Group>(null)

  // Materials kept in refs so the per-frame opacity write doesn't go through
  // React reconciliation.
  const discMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#fff7d6',
        toneMapped: false,
        transparent: true,
        opacity: 1,
        depthWrite: false,
      }),
    [],
  )
  const haloMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ffe69a',
        transparent: true,
        opacity: 0.22,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [],
  )

  useEffect(() => {
    const g = groupRef.current
    if (!g) return
    g.position.copy(_sunPos)
  }, [])

  useFrame(() => {
    // Fade with eclipse fraction. 0 = lit, 1 = fully eclipsed → opacity 0.
    // Smooth penumbra value is from SatelliteModel.
    const lit = 1 - eclipseFractionRef.current
    discMat.opacity = lit
    haloMat.opacity = 0.22 * lit
    // Skip the mesh entirely when fully shadowed — cheaper than drawing
    // an alpha-0 quad, and avoids subtle z-write artifacts.
    if (groupRef.current) groupRef.current.visible = lit > 0.001
  })

  return (
    <group ref={groupRef}>
      <mesh material={discMat}>
        <sphereGeometry args={[DISC_RADIUS, 32, 32]} />
      </mesh>
      <mesh material={haloMat}>
        <sphereGeometry args={[HALO_RADIUS, 32, 32]} />
      </mesh>
    </group>
  )
}
