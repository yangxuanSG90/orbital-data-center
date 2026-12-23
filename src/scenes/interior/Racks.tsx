import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useStore } from '../../store'
import {
  CHILLER_ASSEMBLED_Z,
  CHILLER_EXPLODED_Z,
  COLDPLATE_ASSEMBLED_X,
  COLDPLATE_EXPLODED_X,
  COLDPLATE_T,
  MANIFOLD_ASSEMBLED_Y,
  MANIFOLD_END_Z,
  MANIFOLD_EXPLODED_Y,
  MANIFOLD_START_Z,
  RACK_ASSEMBLED_X,
  RACK_COLS,
  RACK_D,
  RACK_EXPLODED_X,
  RACK_H,
  RACK_W,
  RACK_Z_SPACING,
  RACK_Z_START,
  SERVERS_PER_RACK,
  TOR_D,
  TOR_H,
  TOR_W,
  TOR_Y_OFFSET_ASSEMBLED,
  TOR_Y_OFFSET_EXPLODED,
} from './dims'
import { easeLerp, explodeProgress } from './explode'
import { getHeatmapMaterial } from './heatmapMaterial'
import { makePlateHeat } from './pulseMaterial'
import { useHeatmapHover } from './useHeatmapHover'
import { projectOutletAt } from '../../sim/predict'

// 12 racks in two rows of 6, facing each other across the central aisle.
// Each rack holds 8 server slots with cyan status LEDs. Racks fan
// outward along ±X during the explode animation.
type RackInfo = {
  row: 0 | 1 // 0 = port (−X), 1 = starboard (+X)
  col: number // 0..5 along Z
  sign: 1 | -1
}

const RACKS: RackInfo[] = []
for (let r = 0; r < 2; r++) {
  for (let c = 0; c < RACK_COLS; c++) {
    RACKS.push({ row: r as 0 | 1, col: c, sign: r === 0 ? -1 : 1 })
  }
}

// Shared geometries / materials — one instance reused across racks.
const rackBoxGeom = new THREE.BoxGeometry(RACK_W, RACK_H, RACK_D)
const rackEdgesGeom = new THREE.EdgesGeometry(rackBoxGeom)
const coldPlateGeom = new THREE.BoxGeometry(COLDPLATE_T, RACK_H, RACK_D)

const RACK_MAT = new THREE.MeshStandardMaterial({
  color: '#1e293b',
  roughness: 0.55,
  metalness: 0.25,
})
const RACK_EDGE_MAT = new THREE.LineBasicMaterial({
  color: '#cbd5e1',
  transparent: true,
  opacity: 0.85,
})
// Cold plate material is now a per-rack heat-gradient shader (created inside
// the component so each plate carries independent uHeat / uPulseRate).

// Server slot LEDs: tiny cyan emissive boxes inside each rack.
const ledGeom = new THREE.BoxGeometry(0.04, 0.04, 0.005)
const ledMat = new THREE.MeshBasicMaterial({
  color: '#38bdf8',
  toneMapped: false,
})

// TOR (top-of-rack) switch — thin chassis with an emissive activity strip on
// the front face reading as a row of port LEDs.
const torBoxGeom = new THREE.BoxGeometry(TOR_W, TOR_H, TOR_D)
const torEdgesGeom = new THREE.EdgesGeometry(torBoxGeom)
const torChassisMat = new THREE.MeshStandardMaterial({
  color: '#0f172a',
  roughness: 0.55,
  metalness: 0.35,
})
const torStripGeom = new THREE.BoxGeometry(TOR_W * 0.78, TOR_H * 0.18, 0.004)
// Server slot panels (thin bands on the front face of each rack).
const slotGeom = new THREE.BoxGeometry(RACK_W * 0.85, RACK_H / SERVERS_PER_RACK * 0.85, 0.005)

// Shared "off" appearance for slot panels + TOR strip. In heatmap mode every
// equipment surface swaps to the shared procedural IR thermal shader, so we don't
// need per-rack clones anymore — the spatial field handles per-position
// variation, and per-rack outletTemp feeds in via the uRackHeats uniform.
const SLOT_MAT = new THREE.MeshStandardMaterial({
  color: '#0f172a',
  emissive: '#1e293b',
  emissiveIntensity: 0.4,
  roughness: 0.8,
})
const TOR_STRIP_MAT = new THREE.MeshBasicMaterial({
  color: '#7dd3fc',
  toneMapped: false,
})

export function Racks() {
  const group = useRef<THREE.Group>(null)
  // We render the static layout positioned per-rack inside refs so we can
  // mutate X positions during the explode animation without re-rendering.
  const rackRefs = useRef<(THREE.Group | null)[]>([])
  const coldRefs = useRef<(THREE.Group | null)[]>([])
  const torRefs = useRef<(THREE.Group | null)[]>([])
  // One heat-shader instance per cold plate so each one's pulses and gradient
  // intensity can reflect that rack's outletTemp and powerDraw. Used only
  // when heatmap mode is OFF — heatmap mode swaps the plate material to the
  // shared IR thermal shader.
  const plateMats = useMemo(
    () => RACKS.map(() => makePlateHeat()),
    [],
  )

  // Shared procedural IR thermal shader. Same instance is assigned to every
  // equipment mesh that participates in the heatmap; its uniforms are
  // updated below from live sim state + explode-aware rack positions.
  const heatmapMat = useMemo(() => getHeatmapMaterial(), [])
  // React-level subscription so a heatmap toggle re-renders the JSX with
  // swapped materials.
  const heatmapMode = useStore((s) => s.heatmapMode)
  // Hover handlers — empty object when heatmap is off, so racks stay
  // non-interactive in normal mode and don't compete with OrbitControls drag.
  const hoverHandlers = useHeatmapHover()

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const p = explodeProgress.current
    const racks = useStore.getState().racks
    const predictionMode = useStore.getState().predictionMode
    const torY = easeLerp(TOR_Y_OFFSET_ASSEMBLED, TOR_Y_OFFSET_EXPLODED, p)
    // Per-frame heatmap field state — we recompute rack world positions so
    // warm spots track the explode animation. Chiller + manifold positions
    // come from the same explode lerps the cooling components use.
    const rackPositionsUniform = heatmapMat.uniforms.uRackPositions.value as THREE.Vector3[]
    const rackHeatsUniform = heatmapMat.uniforms.uRackHeats.value as Float32Array
    for (let i = 0; i < RACKS.length; i++) {
      const { sign } = RACKS[i]
      const rackX = easeLerp(RACK_ASSEMBLED_X, RACK_EXPLODED_X, p) * sign
      const coldX = easeLerp(COLDPLATE_ASSEMBLED_X, COLDPLATE_EXPLODED_X, p) * sign
      const z = RACK_Z_START + RACKS[i].col * RACK_Z_SPACING
      const rk = rackRefs.current[i]
      const cd = coldRefs.current[i]
      const tr = torRefs.current[i]
      if (rk) rk.position.x = rackX
      if (cd) cd.position.x = coldX
      // TOR sits above the rack — inherits rack X via the rack group ref,
      // so we only animate its local Y here.
      if (tr) tr.position.y = torY

      // Drive the plate shader from the corresponding rack's live metrics.
      const rack = racks[i]
      const plateMat = plateMats[i]
      plateMat.uniforms.uTime.value = t
      // RACK_METRICS.outletTemp.mean ≈ 42°C; consider 35–55°C the visible range.
      // In prediction mode, swap live outletTemp for the 5-min projection so
      // the heatmap renders the forecast field. Falls back to live if there's
      // not enough history yet to fit a slope.
      const liveTemp = rack ? rack.outletTemp : 42
      const baseTemp =
        rack && predictionMode === 'predicted'
          ? projectOutletAt(rack.id, 300) ?? liveTemp
          : liveTemp
      const heat = rack ? Math.max(0, Math.min(1, (baseTemp - 35) / 20)) : 0.3
      if (rack) {
        const rate = Math.max(0.4, Math.min(2.2, 0.5 + ((rack.powerDraw - 50) / 30) * 1.5))
        plateMat.uniforms.uHeat.value = heat
        plateMat.uniforms.uPulseRate.value = rate
      }

      // Feed the heatmap field. Position is the rack centroid; intensity is
      // the rack's live outletTemp-driven heat, with a floor so a cold rack
      // still reads as a faint warm seed (otherwise the field collapses).
      rackPositionsUniform[i].set(rackX, 0, z)
      rackHeatsUniform[i] = 0.35 + 0.85 * heat
    }
    // Cool sinks track explode state too.
    const chillerZ = easeLerp(CHILLER_ASSEMBLED_Z, CHILLER_EXPLODED_Z, p)
    ;(heatmapMat.uniforms.uChillerPos.value as THREE.Vector3).set(0, 0, chillerZ)
    heatmapMat.uniforms.uManifoldY.value = -easeLerp(MANIFOLD_ASSEMBLED_Y, MANIFOLD_EXPLODED_Y, p)
    ;(heatmapMat.uniforms.uManifoldZRange.value as THREE.Vector2).set(MANIFOLD_START_Z, MANIFOLD_END_Z)
    // Flag the array uniforms so Three uploads them this frame.
    heatmapMat.uniformsNeedUpdate = true
  })

  // Precompute slot/LED positions on the front (facing aisle) face of each rack.
  const slotLayout = useMemo(() => {
    const out: { y: number }[] = []
    for (let s = 0; s < SERVERS_PER_RACK; s++) {
      const cellH = RACK_H / SERVERS_PER_RACK
      const y = -RACK_H / 2 + cellH * (s + 0.5)
      out.push({ y })
    }
    return out
  }, [])

  return (
    <group ref={group}>
      {RACKS.map((rack, i) => {
        const z = RACK_Z_START + rack.col * RACK_Z_SPACING
        // Front face (facing aisle) is at -sign * RACK_W/2 in the rack's local frame.
        // We'll render slot panels at z = +half-depth (visible from the camera).
        // The rack group is placed at world X = rack.sign * RACK_ASSEMBLED_X.
        return (
          <group
            key={`rack-${i}`}
            ref={(el) => { rackRefs.current[i] = el }}
            position={[rack.sign * RACK_ASSEMBLED_X, 0, z]}
            userData={{ heatmapLabel: `RACK-${String(i + 1).padStart(2, '0')}` }}
            {...hoverHandlers}
          >
            <mesh geometry={rackBoxGeom} material={heatmapMode ? heatmapMat : RACK_MAT} />
            <lineSegments geometry={rackEdgesGeom} material={RACK_EDGE_MAT} />
            {/* Server slot panels on the +Z face. */}
            {slotLayout.map((s, j) => (
              <group key={j} position={[0, s.y, RACK_D / 2 + 0.001]}>
                <mesh geometry={slotGeom} material={heatmapMode ? heatmapMat : SLOT_MAT} />
                {/* LED on the left side of the slot. */}
                <mesh geometry={ledGeom} material={ledMat} position={[-RACK_W * 0.32, 0, 0.003]} />
              </group>
            ))}
            {/* TOR switch — thin chassis above the rack. Y is animated in the
                useFrame loop so it lifts during the explode transition. */}
            <group
              ref={(el) => {
                torRefs.current[i] = el
              }}
              position={[0, TOR_Y_OFFSET_ASSEMBLED, 0]}
            >
              <mesh geometry={torBoxGeom} material={heatmapMode ? heatmapMat : torChassisMat} />
              <lineSegments geometry={torEdgesGeom} material={RACK_EDGE_MAT} />
              {/* Activity LED strip on the +Z face. */}
              <mesh
                geometry={torStripGeom}
                material={heatmapMode ? heatmapMat : TOR_STRIP_MAT}
                position={[0, 0, TOR_D / 2 + 0.001]}
              />
            </group>
          </group>
        )
      })}
      {RACKS.map((rack, i) => {
        const z = RACK_Z_START + rack.col * RACK_Z_SPACING
        return (
          <group
            key={`cold-${i}`}
            ref={(el) => { coldRefs.current[i] = el }}
            position={[rack.sign * COLDPLATE_ASSEMBLED_X, 0, z]}
            userData={{ heatmapLabel: `RACK-${String(i + 1).padStart(2, '0')} cold plate` }}
            {...hoverHandlers}
          >
            <mesh geometry={coldPlateGeom} material={heatmapMode ? heatmapMat : plateMats[i]} />
          </group>
        )
      })}
    </group>
  )
}
