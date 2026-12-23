import { Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { useStore } from '../../store'
import { satPosition } from '../../sim/orbits'
import { EARTH_RADIUS, PLANE_COUNT, SATS_PER_PLANE } from '../../sim/constants'
import { segmentClearsSphere } from '../../sim/geo'

// Static topology: in-plane next neighbor + same-slot cross-plane neighbor.
type Pair = { aPlane: number; aSlot: number; bPlane: number; bSlot: number }

function buildPairs(): Pair[] {
  const pairs: Pair[] = []
  for (let p = 0; p < PLANE_COUNT; p++) {
    for (let s = 0; s < SATS_PER_PLANE; s++) {
      pairs.push({ aPlane: p, aSlot: s, bPlane: p, bSlot: (s + 1) % SATS_PER_PLANE })
      pairs.push({ aPlane: p, aSlot: s, bPlane: (p + 1) % PLANE_COUNT, bSlot: s })
    }
  }
  return pairs
}

// Thin solid slate lines in segment mode. Per-frame LoS filter: segments
// whose chord passes inside the Earth sphere are collapsed to a zero-length
// point at origin (and so render to zero pixels) instead of clipping through
// the globe.
export function ISLMesh() {
  const pairs = useMemo(buildPairs, [])
  const initialPositions = useMemo(() => {
    const arr: [number, number, number][] = []
    for (const _ of pairs) {
      arr.push([0, 0, 0])
      arr.push([0, 0, 0])
    }
    return arr
  }, [pairs])
  const buf = useMemo(() => new Float32Array(pairs.length * 6), [pairs.length])
  const ref = useRef<{ geometry: { setPositions: (p: Float32Array) => void } } | null>(null)

  useFrame(() => {
    const t = useStore.getState().simTime
    for (let i = 0; i < pairs.length; i++) {
      const { aPlane, aSlot, bPlane, bSlot } = pairs[i]
      const a = satPosition(aPlane, aSlot, t)
      const b = satPosition(bPlane, bSlot, t)
      const o = i * 6
      if (segmentClearsSphere(a, b, EARTH_RADIUS)) {
        buf[o + 0] = a[0]
        buf[o + 1] = a[1]
        buf[o + 2] = a[2]
        buf[o + 3] = b[0]
        buf[o + 4] = b[1]
        buf[o + 5] = b[2]
      } else {
        // Collapse to a zero-length segment at origin — invisible.
        buf[o + 0] = 0
        buf[o + 1] = 0
        buf[o + 2] = 0
        buf[o + 3] = 0
        buf[o + 4] = 0
        buf[o + 5] = 0
      }
    }
    ref.current?.geometry.setPositions(buf)
  })

  return (
    <Line
      // @ts-expect-error drei's Line typing doesn't perfectly match the underlying mesh ref shape
      ref={ref}
      points={initialPositions}
      segments
      color="#475569"
      lineWidth={1.4}
      transparent
      opacity={0.55}
    />
  )
}
