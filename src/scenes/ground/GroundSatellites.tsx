import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import {
  GROUND_SAT_SCALE,
  GROUND_STATIONS,
  TOTAL_SATS,
} from '../../sim/constants'
import { satPosition } from '../../sim/orbits'
import { stationBasis, worldToTopocentric } from '../../sim/topocentric'
import { useStore } from '../../store'
import {
  busGeom,
  busMat,
  UNIT_WING_OFFSET,
  wingGeom,
  wingMat,
} from '../shared/satGeometry'

const WING_OFFSET = UNIT_WING_OFFSET * GROUND_SAT_SCALE

// Renders sats currently above the station's local horizon in topocentric
// space — camera at origin, +Y = zenith. Out-of-view slots are collapsed to
// a zero-scale matrix instead of being culled, so the InstancedMesh count
// stays at TOTAL_SATS and we don't reallocate buffers per visibility flip.
//
// LoS filter is just `local[1] > 0` — equivalent to the geocentric
// `angle < acos(R/r)` check used elsewhere, because sats on the circular
// orbit shell sit at radius r > R.
export function GroundSatellites({ stationId }: { stationId: string }) {
  const station = GROUND_STATIONS.find((g) => g.id === stationId)
  const busRef = useRef<THREE.InstancedMesh>(null)
  const wingLRef = useRef<THREE.InstancedMesh>(null)
  const wingRRef = useRef<THREE.InstancedMesh>(null)

  const objBus = useMemo(() => {
    const o = new THREE.Object3D()
    o.scale.setScalar(GROUND_SAT_SCALE)
    return o
  }, [])
  const objWingL = useMemo(() => {
    const o = new THREE.Object3D()
    o.scale.setScalar(GROUND_SAT_SCALE)
    return o
  }, [])
  const objWingR = useMemo(() => {
    const o = new THREE.Object3D()
    o.scale.setScalar(GROUND_SAT_SCALE)
    return o
  }, [])
  // Cached zero-scale matrix to hide unused instance slots. Cheaper than
  // re-zeroing an Object3D each frame.
  const hiddenMatrix = useMemo(() => {
    const o = new THREE.Object3D()
    o.scale.set(0, 0, 0)
    o.updateMatrix()
    return o.matrix.clone()
  }, [])

  useFrame(() => {
    if (!station) return
    const bus = busRef.current
    const wL = wingLRef.current
    const wR = wingRRef.current
    if (!bus || !wL || !wR) return
    const s = useStore.getState()
    const basis = stationBasis(station.lat, station.lon, s.earthRotation)
    const sats = s.satellites
    let cursor = 0
    for (let i = 0; i < sats.length; i++) {
      const sat = sats[i]
      const world = satPosition(sat.plane, sat.slot, s.simTime)
      const local = worldToTopocentric(world, basis)
      if (local[1] <= 0) continue
      objBus.position.set(local[0], local[1], local[2])
      objBus.updateMatrix()
      bus.setMatrixAt(cursor, objBus.matrix)
      objWingL.position.set(local[0] - WING_OFFSET, local[1], local[2])
      objWingL.updateMatrix()
      wL.setMatrixAt(cursor, objWingL.matrix)
      objWingR.position.set(local[0] + WING_OFFSET, local[1], local[2])
      objWingR.updateMatrix()
      wR.setMatrixAt(cursor, objWingR.matrix)
      cursor++
    }
    for (let i = cursor; i < TOTAL_SATS; i++) {
      bus.setMatrixAt(i, hiddenMatrix)
      wL.setMatrixAt(i, hiddenMatrix)
      wR.setMatrixAt(i, hiddenMatrix)
    }
    bus.instanceMatrix.needsUpdate = true
    wL.instanceMatrix.needsUpdate = true
    wR.instanceMatrix.needsUpdate = true
  })

  if (!station) return null
  return (
    <>
      <instancedMesh ref={busRef} args={[busGeom, busMat, TOTAL_SATS]} frustumCulled={false} />
      <instancedMesh ref={wingLRef} args={[wingGeom, wingMat, TOTAL_SATS]} frustumCulled={false} />
      <instancedMesh ref={wingRRef} args={[wingGeom, wingMat, TOTAL_SATS]} frustumCulled={false} />
    </>
  )
}
