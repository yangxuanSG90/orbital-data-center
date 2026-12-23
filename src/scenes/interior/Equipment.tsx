import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useStore } from '../../store'
import {
  BATTERY_ASSEMBLED_Y,
  BATTERY_EXPLODED_Y,
  BATTERY_H,
  BATTERY_LEN,
  BATTERY_W,
  DOWNLINK_ASSEMBLED,
  DOWNLINK_D,
  DOWNLINK_EXPLODED,
  DOWNLINK_H,
  DOWNLINK_W,
} from './dims'
import { easeLerp, explodeProgress } from './explode'
import { getHeatmapMaterial } from './heatmapMaterial'
import { useHeatmapHover } from './useHeatmapHover'

// Standalone IT + power equipment that doesn't ride on a rack:
//   • Battery pack — long floor module, drops further toward -Y in exploded.
//   • Downlink modem mini-rack — small chassis between racks and chiller,
//     slides outward in +X in exploded.
//
// Geometry is static; only group positions animate via explodeProgress.

const CHASSIS_DARK = new THREE.MeshStandardMaterial({
  color: '#0f172a',
  roughness: 0.6,
  metalness: 0.3,
})
const CHASSIS_DARK_2 = new THREE.MeshStandardMaterial({
  color: '#1e293b',
  roughness: 0.55,
  metalness: 0.25,
})
const EDGE_MAT = new THREE.LineBasicMaterial({
  color: '#cbd5e1',
  transparent: true,
  opacity: 0.7,
})
// Battery indicator stripe — brand red, hints at "charged / discharging".
const BATTERY_LED_MAT = new THREE.MeshBasicMaterial({
  color: '#38bdf8',
  toneMapped: false,
})
// Downlink antenna patch — emissive cyan disc on the +Z face.
const DOWNLINK_ANT_MAT = new THREE.MeshBasicMaterial({
  color: '#7dd3fc',
  toneMapped: false,
})

const batteryBoxGeom = new THREE.BoxGeometry(BATTERY_W, BATTERY_H, BATTERY_LEN)
const batteryEdgesGeom = new THREE.EdgesGeometry(batteryBoxGeom)
// Thin red stripe running along the top length of the battery.
const batteryStripeGeom = new THREE.BoxGeometry(
  BATTERY_W * 0.18,
  0.005,
  BATTERY_LEN * 0.92,
)

const downlinkBoxGeom = new THREE.BoxGeometry(DOWNLINK_W, DOWNLINK_H, DOWNLINK_D)
const downlinkEdgesGeom = new THREE.EdgesGeometry(downlinkBoxGeom)
const downlinkAntGeom = new THREE.CircleGeometry(DOWNLINK_W * 0.22, 16)
// Small slot panels stacked on the front face — reads as a real rack at a glance.
const downlinkSlotGeom = new THREE.BoxGeometry(
  DOWNLINK_W * 0.82,
  DOWNLINK_H * 0.09,
  0.004,
)
const downlinkSlotMat = new THREE.MeshStandardMaterial({
  color: '#0f172a',
  emissive: '#1e293b',
  emissiveIntensity: 0.4,
  roughness: 0.8,
})

export function Equipment() {
  const batteryRef = useRef<THREE.Group>(null)
  const downlinkRef = useRef<THREE.Group>(null)
  const heatmapMode = useStore((s) => s.heatmapMode)
  const heatmapMat = useMemo(() => getHeatmapMaterial(), [])
  const hoverHandlers = useHeatmapHover()

  useFrame(() => {
    const p = explodeProgress.current
    if (batteryRef.current) {
      batteryRef.current.position.y = easeLerp(BATTERY_ASSEMBLED_Y, BATTERY_EXPLODED_Y, p)
    }
    if (downlinkRef.current) {
      downlinkRef.current.position.x = easeLerp(DOWNLINK_ASSEMBLED.x, DOWNLINK_EXPLODED.x, p)
    }
  })

  // Downlink front-face slot positions (stack of 4 thin panels).
  const downlinkSlots = useMemo(() => {
    const out: { y: number }[] = []
    const n = 4
    for (let i = 0; i < n; i++) {
      const cellH = DOWNLINK_H / n
      out.push({ y: -DOWNLINK_H / 2 + cellH * (i + 0.5) })
    }
    return out
  }, [])

  return (
    <group>
      {/* Battery pack on the floor, centered on the aisle. */}
      <group
        ref={batteryRef}
        position={[0, BATTERY_ASSEMBLED_Y, 0]}
        userData={{ heatmapLabel: 'BATTERY pack' }}
        {...hoverHandlers}
      >
        <mesh geometry={batteryBoxGeom} material={heatmapMode ? heatmapMat : CHASSIS_DARK} />
        <lineSegments geometry={batteryEdgesGeom} material={EDGE_MAT} />
        {/* Cyan accent indicator stripe along the top. */}
        <mesh
          geometry={batteryStripeGeom}
          material={BATTERY_LED_MAT}
          position={[0, BATTERY_H / 2 + 0.003, 0]}
        />
      </group>

      {/* Downlink modem mini-rack between racks and chiller, starboard side. */}
      <group
        ref={downlinkRef}
        position={[DOWNLINK_ASSEMBLED.x, DOWNLINK_ASSEMBLED.y, DOWNLINK_ASSEMBLED.z]}
        userData={{ heatmapLabel: 'DOWNLINK modem' }}
        {...hoverHandlers}
      >
        <mesh geometry={downlinkBoxGeom} material={heatmapMode ? heatmapMat : CHASSIS_DARK_2} />
        <lineSegments geometry={downlinkEdgesGeom} material={EDGE_MAT} />
        {/* Front-face slot panels. */}
        {downlinkSlots.map((s, i) => (
          <mesh
            key={i}
            geometry={downlinkSlotGeom}
            material={heatmapMode ? heatmapMat : downlinkSlotMat}
            position={[0, s.y, DOWNLINK_D / 2 + 0.001]}
          />
        ))}
        {/* Antenna patch on the +Z face — signals "this is the bits-out box". */}
        <mesh
          geometry={downlinkAntGeom}
          material={DOWNLINK_ANT_MAT}
          position={[0, DOWNLINK_H / 2 - 0.12, DOWNLINK_D / 2 + 0.003]}
        />
      </group>
    </group>
  )
}
