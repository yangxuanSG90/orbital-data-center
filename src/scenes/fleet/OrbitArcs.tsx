import { useMemo } from 'react'
import * as THREE from 'three'
import { satPosition } from '../../sim/orbits'
import { PLANE_COUNT } from '../../sim/constants'

// Five great-circle arcs — one per orbital plane. Computed at simTime = 0 and
// static. Each arc is densely sampled around a full orbit, then turned into
// a LineSegments geometry of consecutive vertex pairs.
export function OrbitArcs() {
  const geometry = useMemo(() => {
    const segments: number[] = []
    const samples = 96
    for (let p = 0; p < PLANE_COUNT; p++) {
      // Use slot=0 and vary simTime over one full period (115s) to sweep the orbit.
      const period = 115
      for (let i = 0; i < samples; i++) {
        const t0 = (i / samples) * period
        const t1 = ((i + 1) / samples) * period
        const a = satPosition(p, 0, t0)
        const b = satPosition(p, 0, t1)
        segments.push(a[0], a[1], a[2], b[0], b[1], b[2])
      }
    }
    const geom = new THREE.BufferGeometry()
    geom.setAttribute('position', new THREE.Float32BufferAttribute(segments, 3))
    return geom
  }, [])
  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color="#334155" transparent opacity={0.55} />
    </lineSegments>
  )
}
