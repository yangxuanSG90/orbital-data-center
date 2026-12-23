import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useStore } from '../../store'
import {
  CHILLER_ASSEMBLED_Z,
  CHILLER_EXPLODED_Z,
  CHILLER_HALF_DEPTH,
  CHILLER_HALF_HEIGHT,
  MANIFOLD_ASSEMBLED_Y,
  MANIFOLD_END_Z,
  MANIFOLD_EXPLODED_Y,
  MANIFOLD_R,
  MANIFOLD_START_Z,
  PUMP_ASSEMBLED_Z,
  PUMP_EXPLODED_Z,
  PUMP_HALF_DEPTH,
} from './dims'
import { easeLerp, explodeProgress } from './explode'
import { makePipePulse } from './pulseMaterial'

// Cooling loop: floor supply manifold + ceiling return manifold (both along Z),
// plus a pump at one end and a chiller at the other. Both manifolds carry
// shader-driven flow pulses traveling along the tube length.
// Manifold pulse rate is driven by the *mean* powerDraw across all racks so
// the long backbone pulses at a globally-correct cadence while the per-rack
// branches and plates show local variation.

const PUMP_COLOR = '#1e293b'
const CHILLER_COLOR = '#1e293b'

export function CoolingLoop() {
  const supplyMat = useMemo(() => makePipePulse('supply'), [])
  const returnMat = useMemo(() => makePipePulse('return'), [])

  const supplyRef = useRef<THREE.Group>(null)
  const returnRef = useRef<THREE.Group>(null)
  const pumpRef = useRef<THREE.Group>(null)
  const chillerRef = useRef<THREE.Group>(null)

  // Tube along Z for the manifolds. Endpoints align with the pump's outer
  // -Z face and the chiller's -Z face so the assembled state has clean joints
  // (no penetrating geometry) and the explode-view gaps grow predictably.
  const tubeGeom = useMemo(() => {
    const curve = new THREE.LineCurve3(
      new THREE.Vector3(0, 0, MANIFOLD_START_Z),
      new THREE.Vector3(0, 0, MANIFOLD_END_Z),
    )
    return new THREE.TubeGeometry(curve, 1, MANIFOLD_R, 12, false)
  }, [])

  // Shared unit tube along +Y for all connector legs. We scale .y per frame
  // to set length and orient via rotation. Same radius as the manifolds so
  // joints read as flush.
  const unitTubeGeom = useMemo(() => {
    const curve = new THREE.LineCurve3(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 1, 0),
    )
    return new THREE.TubeGeometry(curve, 1, MANIFOLD_R, 12, false)
  }, [])

  // Pump body: small cylinder; rotor inside spins on Z axis.
  const pumpHousing = useMemo(
    () => new THREE.CylinderGeometry(0.18, 0.18, 0.36, 24, 1, false),
    [],
  )
  const pumpRotor = useMemo(
    () => new THREE.TorusGeometry(0.1, 0.025, 8, 24),
    [],
  )
  const chillerBox = useMemo(() => new THREE.BoxGeometry(0.7, 0.7, 0.6), [])

  const rotorRef = useRef<THREE.Mesh>(null)

  // Loop closure connectors. Each leg is a unit tube whose position / rotation
  // / scale.y mutates per frame to track the moving endpoints.
  //   connA  : pump → supply (-Z gap that opens in exploded)
  //   connBV : supply +Z end → chiller inlet height (vertical)
  //   connBH : chiller inlet height → chiller -Z face (horizontal, grows in exploded)
  //   connCV : chiller outlet height → return +Z end (vertical)
  //   connCH : chiller outlet height → chiller -Z face (horizontal, grows in exploded)
  //   connDV : return -Z end → pump Y (vertical)
  //   connDH : return -Z end Z → pump -Z face (horizontal, grows in exploded)
  const connA = useRef<THREE.Mesh>(null)
  const connBV = useRef<THREE.Mesh>(null)
  const connBH = useRef<THREE.Mesh>(null)
  const connCV = useRef<THREE.Mesh>(null)
  const connCH = useRef<THREE.Mesh>(null)
  const connDV = useRef<THREE.Mesh>(null)
  const connDH = useRef<THREE.Mesh>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    supplyMat.uniforms.uTime.value = t
    returnMat.uniforms.uTime.value = t
    // Manifolds carry every rack's flow, so their cadence reads as the global
    // average. Heat tints the return manifold more visibly than the supply
    // (return runs hot by definition).
    const racks = useStore.getState().racks
    const heatmapMode = useStore.getState().heatmapMode
    if (racks.length > 0) {
      let pSum = 0
      let tSum = 0
      for (const r of racks) {
        pSum += r.powerDraw
        tSum += r.outletTemp
      }
      const meanP = pSum / racks.length
      const meanT = tSum / racks.length
      const rate = Math.max(0.4, Math.min(2.2, 0.5 + ((meanP - 50) / 30) * 1.5))
      const heat = Math.max(0, Math.min(1, (meanT - 35) / 20))
      supplyMat.uniforms.uPulseRate.value = rate
      supplyMat.uniforms.uHeat.value = heat * 0.4 // cold loop stays mostly cold
      returnMat.uniforms.uPulseRate.value = rate
      returnMat.uniforms.uHeat.value = heat
    }
    // Heatmap mode freezes pulses — pipes stay visible as static colored tubes
    // so the eye reads them as thermal context, not motion.
    supplyMat.uniforms.uPulseAmp.value = heatmapMode ? 0 : 1
    returnMat.uniforms.uPulseAmp.value = heatmapMode ? 0 : 1
    if (rotorRef.current) rotorRef.current.rotation.z = t * 6.0

    const p = explodeProgress.current
    const yAssembled = -MANIFOLD_ASSEMBLED_Y
    const yExploded = -MANIFOLD_EXPLODED_Y
    const supplyY = easeLerp(yAssembled, yExploded, p)
    const returnY = easeLerp(MANIFOLD_ASSEMBLED_Y, MANIFOLD_EXPLODED_Y, p)
    const pumpZ = easeLerp(PUMP_ASSEMBLED_Z, PUMP_EXPLODED_Z, p)
    const chillerZ = easeLerp(CHILLER_ASSEMBLED_Z, CHILLER_EXPLODED_Z, p)
    if (supplyRef.current) supplyRef.current.position.y = supplyY
    if (returnRef.current) returnRef.current.position.y = returnY
    if (pumpRef.current) pumpRef.current.position.z = pumpZ
    if (chillerRef.current) chillerRef.current.position.z = chillerZ

    // ---- Loop closure connectors -----------------------------------------
    // Pump Y stays at floor manifold level regardless of explode state.
    const pumpY = -MANIFOLD_ASSEMBLED_Y
    const pumpFaceZ = pumpZ - PUMP_HALF_DEPTH       // pump's outer -Z face
    const chillerFaceZ = chillerZ - CHILLER_HALF_DEPTH // chiller's -Z face
    const chillerInletY = -CHILLER_HALF_HEIGHT       // bottom face of chiller
    const chillerOutletY = CHILLER_HALF_HEIGHT       // top face of chiller
    const eps = 0.001

    // A: horizontal at y=supplyY, from manifold start z to pump face z.
    // In assembled both = MANIFOLD_START_Z so length 0; in exploded grows -Z.
    {
      const startZ = MANIFOLD_START_Z
      const endZ = pumpFaceZ
      const len = Math.max(eps, Math.abs(endZ - startZ))
      const sign = endZ < startZ ? 1 : -1 // +Y axis maps to +Z when rot.x=-π/2, to -Z when +π/2
      const m = connA.current
      if (m) {
        m.position.set(0, supplyY, (startZ + endZ) / 2)
        m.rotation.set((Math.PI / 2) * sign, 0, 0)
        m.scale.y = len
      }
    }
    // B-vertical: at z=MANIFOLD_END_Z, from y=supplyY up to y=chillerInletY.
    {
      const startY = supplyY
      const endY = chillerInletY
      const len = Math.max(eps, endY - startY)
      const m = connBV.current
      if (m) {
        m.position.set(0, startY, MANIFOLD_END_Z)
        m.rotation.set(0, 0, 0)
        m.scale.y = len
      }
    }
    // B-horizontal: at y=chillerInletY, from z=MANIFOLD_END_Z to z=chillerFaceZ.
    {
      const startZ = MANIFOLD_END_Z
      const endZ = chillerFaceZ
      const len = Math.max(eps, Math.abs(endZ - startZ))
      const sign = endZ < startZ ? 1 : -1
      const m = connBH.current
      if (m) {
        m.position.set(0, chillerInletY, (startZ + endZ) / 2)
        m.rotation.set((Math.PI / 2) * sign, 0, 0)
        m.scale.y = len
      }
    }
    // C-vertical: at z=MANIFOLD_END_Z, from y=chillerOutletY up to y=returnY.
    {
      const startY = chillerOutletY
      const endY = returnY
      const len = Math.max(eps, endY - startY)
      const m = connCV.current
      if (m) {
        m.position.set(0, startY, MANIFOLD_END_Z)
        m.rotation.set(0, 0, 0)
        m.scale.y = len
      }
    }
    // C-horizontal: at y=chillerOutletY, from z=MANIFOLD_END_Z to z=chillerFaceZ.
    {
      const startZ = MANIFOLD_END_Z
      const endZ = chillerFaceZ
      const len = Math.max(eps, Math.abs(endZ - startZ))
      const sign = endZ < startZ ? 1 : -1
      const m = connCH.current
      if (m) {
        m.position.set(0, chillerOutletY, (startZ + endZ) / 2)
        m.rotation.set((Math.PI / 2) * sign, 0, 0)
        m.scale.y = len
      }
    }
    // D-vertical: at z=MANIFOLD_START_Z, from y=pumpY up to y=returnY.
    {
      const startY = pumpY
      const endY = returnY
      const len = Math.max(eps, endY - startY)
      const m = connDV.current
      if (m) {
        m.position.set(0, startY, MANIFOLD_START_Z)
        m.rotation.set(0, 0, 0)
        m.scale.y = len
      }
    }
    // D-horizontal: at y=pumpY, from z=MANIFOLD_START_Z to z=pumpFaceZ.
    // In assembled these coincide; in exploded extends -Z toward the pump.
    {
      const startZ = MANIFOLD_START_Z
      const endZ = pumpFaceZ
      const len = Math.max(eps, Math.abs(endZ - startZ))
      const sign = endZ < startZ ? 1 : -1
      const m = connDH.current
      if (m) {
        m.position.set(0, pumpY, (startZ + endZ) / 2)
        m.rotation.set((Math.PI / 2) * sign, 0, 0)
        m.scale.y = len
      }
    }
  })

  return (
    <group>
      {/* Floor supply manifold */}
      <group ref={supplyRef} position={[0, -MANIFOLD_ASSEMBLED_Y, 0]}>
        <mesh geometry={tubeGeom} material={supplyMat} />
      </group>
      {/* Ceiling return manifold */}
      <group ref={returnRef} position={[0, MANIFOLD_ASSEMBLED_Y, 0]}>
        <mesh geometry={tubeGeom} material={returnMat} />
      </group>
      {/* Pump */}
      <group ref={pumpRef} position={[0, -MANIFOLD_ASSEMBLED_Y, PUMP_ASSEMBLED_Z]}>
        <mesh geometry={pumpHousing} rotation={[Math.PI / 2, 0, 0]}>
          <meshStandardMaterial color={PUMP_COLOR} roughness={0.6} metalness={0.3} />
        </mesh>
        <mesh ref={rotorRef} geometry={pumpRotor} rotation={[0, 0, 0]}>
          <meshStandardMaterial
            color="#cbd5e1"
            emissive="#cbd5e1"
            emissiveIntensity={0.4}
            roughness={0.3}
            metalness={0.6}
          />
        </mesh>
        <lineSegments geometry={new THREE.EdgesGeometry(pumpHousing)} rotation={[Math.PI / 2, 0, 0]}>
          <lineBasicMaterial color="#cbd5e1" transparent opacity={0.7} />
        </lineSegments>
      </group>
      {/* Chiller / heat exchanger */}
      <group ref={chillerRef} position={[0, 0, CHILLER_ASSEMBLED_Z]}>
        <mesh geometry={chillerBox}>
          <meshStandardMaterial color={CHILLER_COLOR} roughness={0.65} metalness={0.2} />
        </mesh>
        <lineSegments geometry={new THREE.EdgesGeometry(chillerBox)}>
          <lineBasicMaterial color="#cbd5e1" transparent opacity={0.7} />
        </lineSegments>
        {/* faint cool-blue interior glow on one face */}
        <mesh position={[0, 0, -0.305]}>
          <planeGeometry args={[0.55, 0.55]} />
          <meshBasicMaterial color="#7aa3ff" transparent opacity={0.25} toneMapped={false} />
        </mesh>
      </group>
      {/* Loop closure connectors — cold (A, B) use supplyMat, hot (C, D) use
          returnMat. Each leg's transform is set per frame in useFrame above. */}
      <mesh ref={connA} geometry={unitTubeGeom} material={supplyMat} />
      <mesh ref={connBV} geometry={unitTubeGeom} material={supplyMat} />
      <mesh ref={connBH} geometry={unitTubeGeom} material={supplyMat} />
      <mesh ref={connCV} geometry={unitTubeGeom} material={returnMat} />
      <mesh ref={connCH} geometry={unitTubeGeom} material={returnMat} />
      <mesh ref={connDV} geometry={unitTubeGeom} material={returnMat} />
      <mesh ref={connDH} geometry={unitTubeGeom} material={returnMat} />
    </group>
  )
}
