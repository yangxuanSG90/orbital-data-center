import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useStore } from '../../store'
import { satPosition } from '../../sim/orbits'
import { hoveredSatIdx } from './hover'

// Faint slate-300 ring at the hovered satellite. Smaller and dimmer than the
// cyan selection ring so the audience can see "you're about to click
// this one" without confusion.
export function HoveredSatPreview() {
  const ref = useRef<THREE.Group>(null)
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
  const geom = useMemo(() => new THREE.RingGeometry(0.06, 0.072, 36), [])

  useFrame(({ camera }) => {
    const idx = hoveredSatIdx.current
    const group = ref.current
    if (!group) return
    if (idx === null) {
      group.visible = false
      return
    }
    const state = useStore.getState()
    const sat = state.satellites[idx]
    // If the hovered sat is also the currently-selected one, skip the preview
    // ring to avoid double-rings stacking on the same target.
    if (!sat || sat.id === state.selection.satId) {
      group.visible = false
      return
    }
    group.visible = true
    const [x, y, z] = satPosition(sat.plane, sat.slot, state.simTime)
    group.position.set(x, y, z)
    if (ringRef.current) ringRef.current.lookAt(camera.position)
  })

  return (
    <group ref={ref} visible={false}>
      <mesh ref={ringRef} geometry={geom} material={mat} />
    </group>
  )
}
