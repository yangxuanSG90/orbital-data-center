import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import {
  EXTERIOR_EARTH_R,
  EXTERIOR_ORBIT_R,
  SCENE_SUN_DIR_VEC,
} from '../../sim/constants'
import { satWorldPositionRef } from './satTransform'

// Translucent cylinder representing Earth's umbra. Axis along −SUN_DIR
// starting at Earth's canonical center (world origin in the inertial
// frame), extending past the orbit ring.
//
// Under floating origin (Phase EE) the cylinder is translated by
// -canonicalSatPos each frame, same as Earth, so its center-of-near-cap
// stays glued to Earth's center in the render frame.
//
// Length sized as ~3 Earth radii past the planet — comfortably past the
// orbit ring at altitude ~124 k SU so the sat actually enters/exits the
// volume during the eclipse arc.
const CYL_LENGTH = EXTERIOR_EARTH_R * 4 + EXTERIOR_ORBIT_R
const OPACITY = 0.1

const _antiSun = new THREE.Vector3(...SCENE_SUN_DIR_VEC).normalize().negate()
const _canonicalCenter = _antiSun.clone().multiplyScalar(CYL_LENGTH / 2)
const _q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), _antiSun)
const _renderPos = new THREE.Vector3()

export function UmbraCylinder() {
  const ref = useRef<THREE.Mesh>(null)
  const quaternion = useMemo(
    () => [_q.x, _q.y, _q.z, _q.w] as [number, number, number, number],
    [],
  )

  useFrame(() => {
    if (!ref.current) return
    const s = satWorldPositionRef.current
    _renderPos.copy(_canonicalCenter).sub(s)
    ref.current.position.copy(_renderPos)
  })

  return (
    <mesh ref={ref} quaternion={quaternion}>
      <cylinderGeometry args={[EXTERIOR_EARTH_R, EXTERIOR_EARTH_R, CYL_LENGTH, 48, 1, true]} />
      <meshBasicMaterial
        color={'#0a0f1a'}
        transparent
        opacity={OPACITY}
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}
