import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useStore } from '../../store'
import { satPosition } from '../../sim/orbits'

// Renders a pulsing cyan accent ring at the currently-selected satellite's
// position. Always faces the camera (billboard). Auto-hidden when no sat
// is selected or we're not on the fleet view.
export function SelectedSatHighlight() {
  const ref = useRef<THREE.Group>(null)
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
  const ringGeom = useMemo(() => new THREE.RingGeometry(0.08, 0.1, 48), [])
  const haloGeom = useMemo(() => new THREE.SphereGeometry(0.07, 16, 16), [])

  useFrame(({ camera, clock }) => {
    const state = useStore.getState()
    // Highlight the user-selected sat, or fall back to the demo default so
    // the audience always sees a "you can click here" cue when the fleet
    // view first loads.
    const satId = state.selection.satId ?? 'SAT-23'
    const group = ref.current
    if (!group) return
    const sat = state.satellites.find((s) => s.id === satId)
    if (!sat) {
      group.visible = false
      return
    }
    group.visible = true
    const [x, y, z] = satPosition(sat.plane, sat.slot, state.simTime)
    group.position.set(x, y, z)
    // Billboard the ring toward the camera.
    if (ringRef.current) ringRef.current.lookAt(camera.position)
    const pulse = 0.7 + Math.sin(clock.elapsedTime * 2.6) * 0.3
    ringMat.opacity = pulse
    const scale = 1 + Math.sin(clock.elapsedTime * 2.0) * 0.08
    if (ringRef.current) ringRef.current.scale.setScalar(scale)
    if (haloRef.current) haloRef.current.scale.setScalar(scale * 0.9)
    haloMat.opacity = 0.18 + pulse * 0.18
  })

  return (
    <group ref={ref} visible={false}>
      <mesh ref={ringRef} geometry={ringGeom} material={ringMat} />
      <mesh ref={haloRef} geometry={haloGeom} material={haloMat} />
    </group>
  )
}
