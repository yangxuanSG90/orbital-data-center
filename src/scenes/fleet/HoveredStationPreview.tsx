import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useStore } from '../../store'
import { latLonToXyz } from '../../sim/geo'
import { EARTH_RADIUS, GROUND_STATIONS } from '../../sim/constants'
import { hoveredStationIdx } from './GroundStations'

// Faint slate-300 ring around the hovered ground station. Suppressed when
// hovering the already-selected station to avoid double-rings.
export function HoveredStationPreview() {
  const wrapper = useRef<THREE.Group>(null)
  const host = useRef<THREE.Group>(null)
  const ringRef = useRef<THREE.Mesh>(null)
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#cbd5e1',
        transparent: true,
        opacity: 0.55,
        toneMapped: false,
      }),
    [],
  )
  const geom = useMemo(() => new THREE.RingGeometry(0.045, 0.058, 36), [])
  const stationPositions = useMemo(
    () => GROUND_STATIONS.map((g) => latLonToXyz(g.lat, g.lon, EARTH_RADIUS * 1.008)),
    [],
  )

  useFrame(({ camera }) => {
    const state = useStore.getState()
    if (wrapper.current) wrapper.current.rotation.y = state.earthRotation
    const h = host.current
    if (!h) return
    const idx = hoveredStationIdx.current
    if (idx === null) {
      h.visible = false
      return
    }
    const station = GROUND_STATIONS[idx]
    if (!station || station.id === state.selection.groundStationId) {
      h.visible = false
      return
    }
    h.visible = true
    const [x, y, z] = stationPositions[idx]
    h.position.set(x, y, z)
    if (ringRef.current) ringRef.current.lookAt(camera.position)
  })

  return (
    <group ref={wrapper}>
      <group ref={host} visible={false}>
        <mesh ref={ringRef} geometry={geom} material={mat} />
      </group>
    </group>
  )
}
