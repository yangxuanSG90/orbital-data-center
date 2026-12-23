import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { cameraResetRegistry } from '../cameraReset'

const IDLE_RESUME_S = 8
// Under floating origin (Phase EE) the sat is always at render (0,0,0).
// Camera offset is therefore world-absolute again, same as pre-DD — but
// kept sat-relative in spirit since the sat is at origin. Offset chosen
// to frame the sat with Earth visible in the lower portion of the frame.
const DEFAULT_POS: [number, number, number] = [10, 4, 24]
const DEFAULT_TARGET: [number, number, number] = [0, 0, 0]

export function SatCamera() {
  const ref = useRef<OrbitControlsImpl>(null)
  const lastInteractionRef = useRef(performance.now())
  const camera = useThree((s) => s.camera)

  useEffect(() => {
    // Bump the camera's near/far planes so the 1.43 M-SU Earth survives
    // alongside the ~1 SU sat-detail clip. logarithmicDepthBuffer on the
    // renderer makes this range usable without z-fighting.
    if ('near' in camera && 'far' in camera) {
      ;(camera as THREE.PerspectiveCamera).near = 0.05
      ;(camera as THREE.PerspectiveCamera).far = 1e8
      ;(camera as THREE.PerspectiveCamera).updateProjectionMatrix()
    }
    camera.position.set(...DEFAULT_POS)
    camera.lookAt(...DEFAULT_TARGET)
    const reset = () => {
      camera.position.set(...DEFAULT_POS)
      camera.lookAt(...DEFAULT_TARGET)
      if (ref.current) {
        ref.current.target.set(...DEFAULT_TARGET)
        ref.current.update()
      }
      lastInteractionRef.current = performance.now()
    }
    cameraResetRegistry.current = reset
    return () => {
      if (cameraResetRegistry.current === reset) cameraResetRegistry.current = null
    }
  }, [camera])

  useFrame(() => {
    const c = ref.current
    if (!c) return
    const idle = (performance.now() - lastInteractionRef.current) / 1000
    c.autoRotate = idle > IDLE_RESUME_S
  })

  return (
    <OrbitControls
      ref={ref}
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
      autoRotate
      autoRotateSpeed={0.7}
      minDistance={6}
      maxDistance={80}
      target={DEFAULT_TARGET}
      onStart={() => {
        lastInteractionRef.current = performance.now()
        if (ref.current) ref.current.autoRotate = false
      }}
      onEnd={() => {
        lastInteractionRef.current = performance.now()
      }}
    />
  )
}
