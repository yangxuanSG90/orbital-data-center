import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useStore } from '../../store'
import { latLonToXyz } from '../../sim/geo'
import { EARTH_RADIUS, GROUND_STATIONS } from '../../sim/constants'

// Pulsing cyan accent ring around the selected ground station. Sits on the
// Earth surface and rotates with the planet so it tracks correctly.
export function SelectedStationHighlight() {
  const wrapper = useRef<THREE.Group>(null)
  const ringHost = useRef<THREE.Group>(null)
  const ringRef = useRef<THREE.Mesh>(null)
  const haloRef = useRef<THREE.Mesh>(null)

  const ringMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.9,
        toneMapped: false,
      }),
    [],
  )
  const haloMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.3,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [],
  )
  const ringGeom = useMemo(() => new THREE.RingGeometry(0.06, 0.078, 36), [])
  const haloGeom = useMemo(() => new THREE.SphereGeometry(0.04, 12, 12), [])

  const stationPositions = useMemo(
    () => GROUND_STATIONS.map((g) => latLonToXyz(g.lat, g.lon, EARTH_RADIUS * 1.008)),
    [],
  )

  useFrame(({ camera, clock }) => {
    const state = useStore.getState()
    if (wrapper.current) wrapper.current.rotation.y = state.earthRotation
    const id = state.selection.groundStationId
    const host = ringHost.current
    if (!host) return
    if (!id) {
      host.visible = false
      return
    }
    const idx = GROUND_STATIONS.findIndex((g) => g.id === id)
    if (idx < 0) {
      host.visible = false
      return
    }
    host.visible = true
    const [x, y, z] = stationPositions[idx]
    host.position.set(x, y, z)
    if (ringRef.current) ringRef.current.lookAt(camera.position)
    const pulse = 0.7 + Math.sin(clock.elapsedTime * 2.6) * 0.3
    ringMat.opacity = pulse
    const scale = 1 + Math.sin(clock.elapsedTime * 2.0) * 0.08
    if (ringRef.current) ringRef.current.scale.setScalar(scale)
    if (haloRef.current) haloRef.current.scale.setScalar(scale * 0.9)
    haloMat.opacity = 0.18 + pulse * 0.18
  })

  return (
    <group ref={wrapper}>
      <group ref={ringHost} visible={false}>
        <mesh ref={ringRef} geometry={ringGeom} material={ringMat} />
        <mesh ref={haloRef} geometry={haloGeom} material={haloMat} />
      </group>
    </group>
  )
}
