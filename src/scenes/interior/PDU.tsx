import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useStore } from '../../store'
import { PDU_ASSEMBLED, PDU_EXPLODED } from './dims'
import { easeLerp, explodeProgress } from './explode'
import { getHeatmapMaterial } from './heatmapMaterial'
import { useHeatmapHover } from './useHeatmapHover'

// Power distribution unit at the aft end of the module. Small box with a
// cyan status dot. Power cables (rendered separately as bezier curves
// in a future polish pass) would emanate from here to each rack.
const PDU_MAT = new THREE.MeshStandardMaterial({
  color: '#1e293b',
  roughness: 0.6,
  metalness: 0.25,
})

export function PDU() {
  const ref = useRef<THREE.Group>(null)
  const box = useMemo(() => new THREE.BoxGeometry(0.5, 0.45, 0.5), [])
  const edges = useMemo(() => new THREE.EdgesGeometry(box), [box])
  const heatmapMode = useStore((s) => s.heatmapMode)
  const heatmapMat = useMemo(() => getHeatmapMaterial(), [])
  const hoverHandlers = useHeatmapHover()

  useFrame(() => {
    const p = explodeProgress.current
    if (!ref.current) return
    ref.current.position.set(
      easeLerp(PDU_ASSEMBLED.x, PDU_EXPLODED.x, p),
      easeLerp(PDU_ASSEMBLED.y, PDU_EXPLODED.y, p),
      easeLerp(PDU_ASSEMBLED.z, PDU_EXPLODED.z, p),
    )
  })

  return (
    <group
      ref={ref}
      position={[PDU_ASSEMBLED.x, PDU_ASSEMBLED.y, PDU_ASSEMBLED.z]}
      userData={{ heatmapLabel: 'PDU' }}
      {...hoverHandlers}
    >
      <mesh geometry={box} material={heatmapMode ? heatmapMat : PDU_MAT} />
      <lineSegments geometry={edges}>
        <lineBasicMaterial color="#cbd5e1" transparent opacity={0.8} />
      </lineSegments>
      <mesh position={[0.255, 0.12, 0.18]}>
        <sphereGeometry args={[0.025, 12, 12]} />
        <meshBasicMaterial color="#38bdf8" toneMapped={false} />
      </mesh>
    </group>
  )
}
