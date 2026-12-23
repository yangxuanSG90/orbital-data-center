import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { EARTH_RADIUS, GROUND_STATIONS } from '../../sim/constants'
import { useStore } from '../../store'
import { satPosition } from '../../sim/orbits'
import { latLonToXyz } from '../../sim/geo'
import { cameraResetRegistry } from '../cameraReset'

const IDLE_RESUME_S = 8
// Camera default — pure equatorial view at 4.2·R distance. Symmetric framing
// places the Earth dead-center in the viewport; the orbital arcs still read
// as tilted rings around the sphere thanks to the orbit's own inclination.
const DEFAULT_POS: [number, number, number] = [0, 0, EARTH_RADIUS * 4.2]
const DEFAULT_TARGET: [number, number, number] = [0, 0, 0]
const FOLLOW_LERP = 0.08

// OrbitControls with idle auto-rotate plus selection-driven follow.
// When a sat or ground station is selected, the orbit controls' target lerps
// to that entity's world position so the camera keeps it centered. Earth
// rotation is frozen in the store while selected, so a station-follow is
// effectively a static lock.
export function FleetCamera() {
  const controls = useRef<OrbitControlsImpl>(null)
  const lastInteractionRef = useRef(performance.now())
  const camera = useThree((s) => s.camera)
  const followTarget = useRef(new THREE.Vector3())

  useEffect(() => {
    camera.position.set(...DEFAULT_POS)
    camera.lookAt(...DEFAULT_TARGET)
    const reset = () => {
      camera.position.set(...DEFAULT_POS)
      camera.lookAt(...DEFAULT_TARGET)
      if (controls.current) {
        controls.current.target.set(...DEFAULT_TARGET)
        controls.current.update()
      }
      lastInteractionRef.current = performance.now()
    }
    cameraResetRegistry.current = reset
    return () => {
      if (cameraResetRegistry.current === reset) cameraResetRegistry.current = null
    }
  }, [camera])

  useFrame(() => {
    const c = controls.current
    if (!c) return
    const { selection, satellites, simTime, earthRotation } = useStore.getState()
    const hasSel = !!(selection.satId || selection.groundStationId)
    const idle = (performance.now() - lastInteractionRef.current) / 1000
    c.autoRotate = !hasSel && idle > IDLE_RESUME_S

    if (hasSel) {
      if (selection.satId) {
        const sat = satellites.find((s) => s.id === selection.satId)
        if (sat) {
          const p = satPosition(sat.plane, sat.slot, simTime)
          followTarget.current.set(p[0], p[1], p[2])
        }
      } else if (selection.groundStationId) {
        const gs = GROUND_STATIONS.find((g) => g.id === selection.groundStationId)
        if (gs) {
          const [gx, gy, gz] = latLonToXyz(gs.lat, gs.lon, EARTH_RADIUS * 1.005)
          const cosE = Math.cos(earthRotation)
          const sinE = Math.sin(earthRotation)
          followTarget.current.set(gx * cosE + gz * sinE, gy, -gx * sinE + gz * cosE)
        }
      }
      c.target.lerp(followTarget.current, FOLLOW_LERP)
      c.update()
    } else if (c.target.distanceToSquared(new THREE.Vector3(...DEFAULT_TARGET)) > 1e-4) {
      // Selection just cleared — ease the target back to the lifted center so
      // a subsequent autoRotate orbits the globe vertically centered, not the
      // last selected entity.
      c.target.lerp(new THREE.Vector3(...DEFAULT_TARGET), FOLLOW_LERP)
      c.update()
    }
  })

  return (
    <OrbitControls
      ref={controls}
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
      autoRotate
      autoRotateSpeed={0.3}
      target={DEFAULT_TARGET}
      minDistance={EARTH_RADIUS * 1.6}
      maxDistance={EARTH_RADIUS * 6}
      onStart={() => {
        lastInteractionRef.current = performance.now()
        if (controls.current) controls.current.autoRotate = false
      }}
      onEnd={() => {
        lastInteractionRef.current = performance.now()
      }}
    />
  )
}
