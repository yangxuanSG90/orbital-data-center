import { Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { useStore } from '../../store'
import { satPosition } from '../../sim/orbits'
import { angleBetween, LOS_MAX_ANGLE_RAD, latLonToXyz } from '../../sim/geo'
import { EARTH_RADIUS, GROUND_STATIONS, TOTAL_SATS } from '../../sim/constants'

// Active downlinks: each satellite's nearest LoS ground station (if any),
// drawn as a thick dashed slate-100 line with the dash pattern scrolling
// toward the ground station — reads as "data flowing down."
const MAX_LINKS = TOTAL_SATS

export function Downlinks() {
  const buf = useMemo(() => new Float32Array(MAX_LINKS * 6), [])
  const initialPositions = useMemo(() => {
    const arr: [number, number, number][] = []
    for (let i = 0; i < MAX_LINKS; i++) {
      arr.push([0, 0, 0])
      arr.push([0, 0, 0])
    }
    return arr
  }, [])
  const ref = useRef<{
    geometry: { setPositions: (p: Float32Array) => void; setDrawRange: (s: number, n: number) => void }
    material: { dashOffset: number }
  } | null>(null)

  const stationPositions = useMemo(
    () => GROUND_STATIONS.map((g) => latLonToXyz(g.lat, g.lon, EARTH_RADIUS * 1.005)),
    [],
  )

  useFrame(({ clock }) => {
    const state = useStore.getState()
    const t = state.simTime
    const er = state.earthRotation
    const cosE = Math.cos(er)
    const sinE = Math.sin(er)
    const sats = state.satellites
    let cursor = 0
    for (let i = 0; i < sats.length; i++) {
      const sat = sats[i]
      const [sx, sy, sz] = satPosition(sat.plane, sat.slot, t)
      // Pick nearest LoS ground station, if any.
      let bestAngle = Math.PI
      let bestIdx = -1
      for (let g = 0; g < stationPositions.length; g++) {
        const [gx, gy, gz] = stationPositions[g]
        const rx = gx * cosE + gz * sinE
        const ry = gy
        const rz = -gx * sinE + gz * cosE
        const a = angleBetween([sx, sy, sz], [rx, ry, rz])
        if (a < bestAngle && a < LOS_MAX_ANGLE_RAD) {
          bestAngle = a
          bestIdx = g
        }
      }
      if (bestIdx === -1) continue
      const [gx, gy, gz] = stationPositions[bestIdx]
      const rx = gx * cosE + gz * sinE
      const ry = gy
      const rz = -gx * sinE + gz * cosE
      const o = cursor * 6
      buf[o + 0] = rx
      buf[o + 1] = ry
      buf[o + 2] = rz
      buf[o + 3] = sx
      buf[o + 4] = sy
      buf[o + 5] = sz
      cursor++
    }
    // Collapse unused segments to a point so they don't render visibly.
    for (let i = cursor; i < MAX_LINKS; i++) {
      const o = i * 6
      buf[o + 0] = 0
      buf[o + 1] = 0
      buf[o + 2] = 0
      buf[o + 3] = 0
      buf[o + 4] = 0
      buf[o + 5] = 0
    }
    const line = ref.current
    if (line) {
      line.geometry.setPositions(buf)
      // Animate dash phase so dashes appear to flow toward the satellite end
      // of each segment. Negative direction → toward end vertex.
      line.material.dashOffset = -clock.elapsedTime * 0.25
    }
  })

  return (
    <Line
      // @ts-expect-error drei's Line typing doesn't perfectly match the underlying mesh ref shape
      ref={ref}
      points={initialPositions}
      segments
      color="#e2e8f0"
      lineWidth={1.2}
      dashed
      dashSize={0.06}
      gapSize={0.04}
      transparent
      opacity={0.92}
    />
  )
}
