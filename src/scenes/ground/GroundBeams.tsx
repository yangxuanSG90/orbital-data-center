import { Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { GROUND_STATIONS, TOTAL_SATS } from '../../sim/constants'
import { satPosition } from '../../sim/orbits'
import { stationBasis, worldToTopocentric } from '../../sim/topocentric'
import { useStore } from '../../store'

// Beams from every above-horizon sat down to the station origin (0,0,0) in
// topocentric coordinates. Two passes:
//   - candidate beam (slate-400, thin, low opacity): drawn for sats in view
//     that are NOT currently assigned a running job sourced from this station.
//   - active beam (slate-100, thick, near-opaque, faster dash flow): drawn
//     for sats currently carrying a running job from this station.
//
// Per-sat sets are mutually exclusive — an active sat doesn't get a candidate
// beam underneath, so we avoid z-fighting and double-render.
//
// We pack endpoints into a flat Float32Array, push to the line geometry once
// per frame, and collapse unused segments to (0,0,0)→(0,0,0) to keep the
// `<Line segments>` slot count constant (= TOTAL_SATS) and avoid reallocations.
const MAX_LINKS = TOTAL_SATS

type DreiLineHandle = {
  geometry: { setPositions: (p: Float32Array) => void }
  material: { dashOffset: number }
  computeLineDistances: () => void
}

export function GroundBeams({ stationId }: { stationId: string }) {
  const station = GROUND_STATIONS.find((g) => g.id === stationId)

  const candidateBuf = useMemo(() => new Float32Array(MAX_LINKS * 6), [])
  const activeBuf = useMemo(() => new Float32Array(MAX_LINKS * 6), [])

  const initialPoints = useMemo<[number, number, number][]>(() => {
    const arr: [number, number, number][] = []
    for (let i = 0; i < MAX_LINKS; i++) {
      arr.push([0, 0, 0])
      arr.push([0, 0, 0])
    }
    return arr
  }, [])

  // drei `<Line>` uses `Line2`, which renders each segment as a screen-space
  // quad. Endpoints AT the camera position (origin) project to undefined
  // screen coords — the quad degenerates and the segment renders as a dot
  // at the far end. We anchor every beam at a single point slightly above
  // the station (`+Y` is zenith), so the start vertex sits ahead of the
  // camera by `BEAM_START_OFFSET` along the look direction. Visually the
  // beams still appear to radiate from the station; physically they avoid
  // the singularity.
  const BEAM_START_OFFSET = 0.08

  const candidateRef = useRef<DreiLineHandle | null>(null)
  const activeRef = useRef<DreiLineHandle | null>(null)

  useFrame(({ clock }) => {
    if (!station) return
    const s = useStore.getState()
    const basis = stationBasis(station.lat, station.lon, s.earthRotation)

    // Sats actively carrying a job sourced from this station.
    const activeSatIds = new Set<string>()
    for (const j of s.jobs) {
      if (j.status !== 'running') continue
      if (j.sourceStationId !== stationId) continue
      if (!j.assignedSatId) continue
      activeSatIds.add(j.assignedSatId)
    }

    let candCursor = 0
    let actCursor = 0
    for (const sat of s.satellites) {
      const world = satPosition(sat.plane, sat.slot, s.simTime)
      const local = worldToTopocentric(world, basis)
      if (local[1] <= 0) continue
      const isActive = activeSatIds.has(sat.id)
      const buf = isActive ? activeBuf : candidateBuf
      const cursor = isActive ? actCursor : candCursor
      const o = cursor * 6
      // start = fixed point along +Y (see BEAM_START_OFFSET comment above).
      buf[o + 0] = 0
      buf[o + 1] = BEAM_START_OFFSET
      buf[o + 2] = 0
      // end = sat in topocentric frame
      buf[o + 3] = local[0]
      buf[o + 4] = local[1]
      buf[o + 5] = local[2]
      if (isActive) actCursor++
      else candCursor++
    }
    for (let i = candCursor; i < MAX_LINKS; i++) {
      const o = i * 6
      candidateBuf[o] = candidateBuf[o + 1] = candidateBuf[o + 2] = 0
      candidateBuf[o + 3] = candidateBuf[o + 4] = candidateBuf[o + 5] = 0
    }
    for (let i = actCursor; i < MAX_LINKS; i++) {
      const o = i * 6
      activeBuf[o] = activeBuf[o + 1] = activeBuf[o + 2] = 0
      activeBuf[o + 3] = activeBuf[o + 4] = activeBuf[o + 5] = 0
    }

    const c = candidateRef.current
    const a = activeRef.current
    if (c) {
      c.geometry.setPositions(candidateBuf)
      // Dashed lines require line distances to be recomputed every time
      // positions change. drei's `<Line>` runs this in a useLayoutEffect
      // keyed on the `points` prop, so frame-loop `setPositions` calls
      // bypass it. Without this, the candidate dashed beams render as
      // nothing because every vertex is at dash-distance 0.
      c.computeLineDistances()
      // Segments are packed [station, sat] — positive dashOffset shifts
      // pattern toward the start vertex (station), so dashes "flow down" to
      // the ground. Mirror of Downlinks.tsx, which uses negative offset to
      // flow toward the sat end of each segment.
      c.material.dashOffset = clock.elapsedTime * 0.25
    }
    if (a) {
      a.geometry.setPositions(activeBuf)
      a.computeLineDistances()
      // Faster dash flow on active beams to convey "this one is moving data."
      a.material.dashOffset = clock.elapsedTime * 0.45
    }
  })

  if (!station) return null
  return (
    <>
      <Line
        // @ts-expect-error drei's Line ref typing doesn't perfectly match the underlying mesh ref shape
        ref={candidateRef}
        points={initialPoints}
        segments
        color="#94a3b8"
        lineWidth={1.4}
        dashed
        dashSize={0.04}
        gapSize={0.06}
        transparent
        opacity={0.7}
      />
      <Line
        // @ts-expect-error drei's Line ref typing doesn't perfectly match the underlying mesh ref shape
        ref={activeRef}
        points={initialPoints}
        segments
        color="#e2e8f0"
        lineWidth={1.8}
        dashed
        dashSize={0.12}
        gapSize={0.03}
        transparent
        opacity={0.95}
      />
    </>
  )
}
