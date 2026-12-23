import { OrbitControls } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { cameraResetRegistry } from '../cameraReset'

const DEFAULT_POS: [number, number, number] = [4.5, 3.2, 6.5]

// Static camera (no idle auto-rotate per spec) with damped orbit, wide-ish FOV.
// Zoom limits prevent zooming past a single rack on the close end, or pulling
// so far back that the module is lost.
export function InteriorCamera() {
  const ref = useRef<OrbitControlsImpl>(null)
  const camera = useThree((s) => s.camera)

  useEffect(() => {
    camera.position.set(...DEFAULT_POS)
    camera.lookAt(0, 0, 0)
    const reset = () => {
      camera.position.set(...DEFAULT_POS)
      camera.lookAt(0, 0, 0)
      if (ref.current) {
        ref.current.target.set(0, 0, 0)
        ref.current.update()
      }
    }
    cameraResetRegistry.current = reset
    return () => {
      if (cameraResetRegistry.current === reset) cameraResetRegistry.current = null
    }
  }, [camera])

  return (
    <OrbitControls
      ref={ref}
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
      minDistance={2.5}
      maxDistance={14}
      target={[0, 0, 0]}
    />
  )
}
