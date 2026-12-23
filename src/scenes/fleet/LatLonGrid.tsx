import { useMemo } from 'react'
import * as THREE from 'three'

// Subtle slate-700 great-circle grid (parallels + meridians) every 30°.
export function LatLonGrid({ radius }: { radius: number }) {
  const geometry = useMemo(() => {
    const segments: number[] = []
    const segCount = 96
    const pushArc = (fn: (t: number) => THREE.Vector3) => {
      for (let i = 0; i < segCount; i++) {
        const a = fn(i / segCount)
        const b = fn((i + 1) / segCount)
        segments.push(a.x, a.y, a.z, b.x, b.y, b.z)
      }
    }
    // Parallels (latitude rings) every 30°, excluding poles (0, ±30°, ±60°).
    for (const lat of [-60, -30, 0, 30, 60]) {
      const phi = (lat * Math.PI) / 180
      const r = radius * Math.cos(phi)
      const y = radius * Math.sin(phi)
      pushArc((t) => {
        const lambda = t * 2 * Math.PI
        return new THREE.Vector3(r * Math.cos(lambda), y, -r * Math.sin(lambda))
      })
    }
    // Meridians (longitude half-circles) every 30°.
    for (let lonDeg = 0; lonDeg < 360; lonDeg += 30) {
      const lambda = (lonDeg * Math.PI) / 180
      pushArc((t) => {
        const phi = -Math.PI / 2 + t * Math.PI
        return new THREE.Vector3(
          radius * Math.cos(phi) * Math.cos(lambda),
          radius * Math.sin(phi),
          -radius * Math.cos(phi) * Math.sin(lambda),
        )
      })
    }
    const geom = new THREE.BufferGeometry()
    geom.setAttribute('position', new THREE.Float32BufferAttribute(segments, 3))
    return geom
  }, [radius])

  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color="#334155" transparent opacity={0.45} />
    </lineSegments>
  )
}
