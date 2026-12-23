import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import * as THREE from 'three'
import { GROUND_CAM_FOV_DEG } from '../../sim/constants'

// Reconfigures the canvas's default PerspectiveCamera to act as a fixed
// ground-mounted sky cam:
//   - position at origin (station = topocentric frame origin)
//   - up = +Z (north points to top of frame)
//   - looking at +Y (zenith)
//   - wide FOV for a near-180° feel without a true fisheye shader
//
// Captures the prior camera state at mount and restores it on unmount, so
// navigating back to /fleet leaves OrbitControls + FleetCamera with sane
// state instead of a camera stuck inside the Earth at the origin.
export function GroundCamera() {
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return
    const prev = {
      fov: camera.fov,
      near: camera.near,
      far: camera.far,
      position: camera.position.clone(),
      up: camera.up.clone(),
      quaternion: camera.quaternion.clone(),
    }
    camera.fov = GROUND_CAM_FOV_DEG
    camera.near = 0.01
    camera.far = 100
    camera.position.set(0, 0, 0)
    camera.up.set(0, 0, 1)
    camera.lookAt(0, 1, 0)
    camera.updateProjectionMatrix()
    return () => {
      camera.fov = prev.fov
      camera.near = prev.near
      camera.far = prev.far
      camera.position.copy(prev.position)
      camera.up.copy(prev.up)
      camera.quaternion.copy(prev.quaternion)
      camera.updateProjectionMatrix()
    }
  }, [camera])
  return null
}
