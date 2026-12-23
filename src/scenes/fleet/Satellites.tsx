import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useStore } from '../../store'
import { satPosition } from '../../sim/orbits'
import { TOTAL_SATS } from '../../sim/constants'
import { hoveredSatIdx } from './hover'
import {
  busGeom,
  busMat,
  hitGeom,
  hitMat,
  UNIT_WING_OFFSET,
  wingGeom,
  wingMat,
} from '../shared/satGeometry'

// Fleet view scale. Shared unit geometry × this scale via per-instance matrix.
const SCALE = 0.035
const WING_OFFSET = UNIT_WING_OFFSET * SCALE

export function Satellites() {
  const total = TOTAL_SATS
  const busRef = useRef<THREE.InstancedMesh>(null)
  const wingLRef = useRef<THREE.InstancedMesh>(null)
  const wingRRef = useRef<THREE.InstancedMesh>(null)
  const hitRef = useRef<THREE.InstancedMesh>(null)

  // Pre-resolve plane/slot for each sat so the per-frame loop is cheap.
  const indices = useMemo(() => {
    const out: { plane: number; slot: number }[] = []
    const satellites = useStore.getState().satellites
    for (const s of satellites) out.push({ plane: s.plane, slot: s.slot })
    return out
  }, [])

  // Scratch objects reused every frame. Scale is baked once.
  const objBus = useMemo(() => {
    const o = new THREE.Object3D()
    o.scale.setScalar(SCALE)
    return o
  }, [])
  const objWingL = useMemo(() => {
    const o = new THREE.Object3D()
    o.scale.setScalar(SCALE)
    return o
  }, [])
  const objWingR = useMemo(() => {
    const o = new THREE.Object3D()
    o.scale.setScalar(SCALE)
    return o
  }, [])
  const objHit = useMemo(() => {
    const o = new THREE.Object3D()
    o.scale.setScalar(SCALE)
    return o
  }, [])

  useFrame(() => {
    const t = useStore.getState().simTime
    const bus = busRef.current
    const wL = wingLRef.current
    const wR = wingRRef.current
    const hit = hitRef.current
    if (!bus || !wL || !wR || !hit) return
    for (let i = 0; i < indices.length; i++) {
      const { plane, slot } = indices[i]
      const [x, y, z] = satPosition(plane, slot, t)
      objBus.position.set(x, y, z)
      objBus.updateMatrix()
      bus.setMatrixAt(i, objBus.matrix)
      objWingL.position.set(x - WING_OFFSET, y, z)
      objWingL.updateMatrix()
      wL.setMatrixAt(i, objWingL.matrix)
      objWingR.position.set(x + WING_OFFSET, y, z)
      objWingR.updateMatrix()
      wR.setMatrixAt(i, objWingR.matrix)
      objHit.position.set(x, y, z)
      objHit.updateMatrix()
      hit.setMatrixAt(i, objHit.matrix)
    }
    bus.instanceMatrix.needsUpdate = true
    wL.instanceMatrix.needsUpdate = true
    wR.instanceMatrix.needsUpdate = true
    hit.instanceMatrix.needsUpdate = true
  })

  const onClick = (e: { instanceId?: number; stopPropagation: () => void }) => {
    e.stopPropagation()
    if (typeof e.instanceId !== 'number') return
    const sat = useStore.getState().satellites[e.instanceId]
    if (!sat) return
    useStore.getState().setSelection({ satId: sat.id })
  }

  const onPointerMove = (e: { instanceId?: number }) => {
    if (typeof e.instanceId === 'number') {
      hoveredSatIdx.current = e.instanceId
      document.body.style.cursor = 'pointer'
    }
  }
  const onPointerOut = () => {
    hoveredSatIdx.current = null
    document.body.style.cursor = ''
  }

  return (
    <>
      <instancedMesh ref={busRef} args={[busGeom, busMat, total]} frustumCulled={false} />
      <instancedMesh ref={wingLRef} args={[wingGeom, wingMat, total]} frustumCulled={false} />
      <instancedMesh ref={wingRRef} args={[wingGeom, wingMat, total]} frustumCulled={false} />
      {/* Invisible hit target — generous sphere per sat for easy clicking. */}
      <instancedMesh
        ref={hitRef}
        args={[hitGeom, hitMat, total]}
        frustumCulled={false}
        onClick={onClick}
        onPointerMove={onPointerMove}
        onPointerOut={onPointerOut}
      />
    </>
  )
}
