import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useStore } from '../../store'
import { latLonToXyz } from '../../sim/geo'
import { EARTH_RADIUS, GROUND_STATIONS } from '../../sim/constants'

const HIT_RADIUS = 0.07

const stationGeom = new THREE.SphereGeometry(0.022, 12, 12)
const stationMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', toneMapped: false })
const hitGeom = new THREE.SphereGeometry(HIT_RADIUS, 8, 8)
const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })

// Module-level scratch for hovered ground station index. Read by
// HoveredStationPreview in useFrame; written by pointer handlers.
export const hoveredStationIdx: { current: number | null } = { current: null }

// Cyan accent dots on the Earth surface, rotating with the planet.
// Visible + invisible hit-target instances kept in sync so users can click
// the much-larger hit sphere instead of pixel-hunting the tiny visible dot.
export function GroundStations() {
  const visRef = useRef<THREE.InstancedMesh>(null)
  const hitRef = useRef<THREE.InstancedMesh>(null)
  const obj = useMemo(() => new THREE.Object3D(), [])
  const wrapper = useRef<THREE.Group>(null)

  const positions = useMemo(
    () => GROUND_STATIONS.map((g) => latLonToXyz(g.lat, g.lon, EARTH_RADIUS * 1.005)),
    [],
  )

  useFrame(() => {
    if (wrapper.current) wrapper.current.rotation.y = useStore.getState().earthRotation
    const vis = visRef.current
    const hit = hitRef.current
    if (!vis || !hit) return
    for (let i = 0; i < positions.length; i++) {
      const [x, y, z] = positions[i]
      obj.position.set(x, y, z)
      obj.updateMatrix()
      vis.setMatrixAt(i, obj.matrix)
      hit.setMatrixAt(i, obj.matrix)
    }
    vis.instanceMatrix.needsUpdate = true
    hit.instanceMatrix.needsUpdate = true
  })

  const onClick = (e: { instanceId?: number; stopPropagation: () => void }) => {
    e.stopPropagation()
    if (typeof e.instanceId !== 'number') return
    const station = GROUND_STATIONS[e.instanceId]
    if (!station) return
    useStore.getState().setSelection({ groundStationId: station.id, satId: null })
  }

  const onPointerMove = (e: { instanceId?: number }) => {
    if (typeof e.instanceId === 'number') {
      hoveredStationIdx.current = e.instanceId
      document.body.style.cursor = 'pointer'
    }
  }
  const onPointerOut = () => {
    hoveredStationIdx.current = null
    document.body.style.cursor = ''
  }

  return (
    <group ref={wrapper}>
      <instancedMesh
        ref={visRef}
        args={[stationGeom, stationMat, GROUND_STATIONS.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={hitRef}
        args={[hitGeom, hitMat, GROUND_STATIONS.length]}
        frustumCulled={false}
        onClick={onClick}
        onPointerMove={onPointerMove}
        onPointerOut={onPointerOut}
      />
    </group>
  )
}
