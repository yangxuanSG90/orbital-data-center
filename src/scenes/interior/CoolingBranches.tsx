import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useStore } from '../../store'
import {
  BRANCH_R,
  COLDPLATE_ASSEMBLED_X,
  COLDPLATE_EXPLODED_X,
  MANIFOLD_ASSEMBLED_Y,
  MANIFOLD_EXPLODED_Y,
  RACK_COLS,
  RACK_H,
  RACK_Z_SPACING,
  RACK_Z_START,
} from './dims'
import { easeLerp, explodeProgress } from './explode'
import { makePipePulse } from './pulseMaterial'

// L-shaped branch pipes connecting the floor / ceiling manifolds to each
// rack's cold plate. Per rack we render:
//   - cold horizontal leg  : floor manifold → outboard X under the rack
//   - cold vertical leg    : down to the cold plate's bottom edge (inlet)
//   - hot vertical leg     : from cold plate's top edge (outlet) up to ceiling
//   - hot horizontal leg   : ceiling back to manifold center
//
// All four legs are unit-length TubeGeometry along +Y that we scale and
// rotate per frame to track the explode animation. Each rack owns its own
// shader material instances so pulse rate / heat can scale with that rack's
// powerDraw / outletTemp at 1 Hz.

type LegKind = 'cold' | 'hot'

type RackLayout = {
  row: 0 | 1
  col: number
  sign: 1 | -1
  z: number
}

const RACKS: RackLayout[] = []
for (let r = 0; r < 2; r++) {
  for (let c = 0; c < RACK_COLS; c++) {
    RACKS.push({
      row: r as 0 | 1,
      col: c,
      sign: r === 0 ? -1 : 1,
      z: RACK_Z_START + c * RACK_Z_SPACING,
    })
  }
}

// Unit tube along +Y axis, length 1, radius BRANCH_R. Reused across all 48
// legs — only position / rotation / scale.y mutate per frame.
const unitTubeGeom = (() => {
  const curve = new THREE.LineCurve3(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 1, 0),
  )
  return new THREE.TubeGeometry(curve, 1, BRANCH_R, 10, false)
})()

function powerToRate(powerDraw: number): number {
  // RACK_METRICS.powerDraw.mean ≈ 62 kW; range roughly 50–80.
  // Map to a pulse rate that visibly varies (0.5x → 2.0x).
  const norm = (powerDraw - 50) / 30
  return Math.max(0.4, Math.min(2.2, 0.5 + norm * 1.5))
}

function tempToHeat(outletTemp: number): number {
  // outletTemp ≈ 42°C nominal; consider 35–55°C the visible range.
  const norm = (outletTemp - 35) / 20
  return Math.max(0, Math.min(1, norm))
}

export function CoolingBranches() {
  // Per-rack materials (cloned from a single source per kind so each rack can
  // carry independent uHeat / uPulseRate without sharing uniforms).
  const materials = useMemo(() => {
    const out: { cold: THREE.ShaderMaterial; hot: THREE.ShaderMaterial }[] = []
    for (let i = 0; i < RACKS.length; i++) {
      out.push({
        cold: makePipePulse('supply'),
        hot: makePipePulse('return'),
      })
    }
    return out
  }, [])

  // One ref per leg: 4 legs per rack (cold-horiz, cold-vert, hot-vert, hot-horiz).
  // Group structure handles position/rotation; scale.y on the mesh sets length.
  const legRefs = useRef<(THREE.Mesh | null)[]>([])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const p = explodeProgress.current
    const plateXMag = easeLerp(COLDPLATE_ASSEMBLED_X, COLDPLATE_EXPLODED_X, p)
    const floorY = -easeLerp(MANIFOLD_ASSEMBLED_Y, MANIFOLD_EXPLODED_Y, p)
    const ceilY = easeLerp(MANIFOLD_ASSEMBLED_Y, MANIFOLD_EXPLODED_Y, p)
    // Cold plate's vertical extent is RACK_H, centered on Y=0 — so inlet is at
    // -RACK_H/2, outlet at +RACK_H/2.
    const plateBottomY = -RACK_H / 2
    const plateTopY = RACK_H / 2

    const racks = useStore.getState().racks
    const heatmapMode = useStore.getState().heatmapMode
    for (let i = 0; i < RACKS.length; i++) {
      const { sign } = RACKS[i]
      const rack = racks[i]
      const heat = rack ? tempToHeat(rack.outletTemp) : 0.3
      const rate = rack ? powerToRate(rack.powerDraw) : 1.0

      const m = materials[i]
      m.cold.uniforms.uTime.value = t
      m.cold.uniforms.uPulseRate.value = rate
      m.cold.uniforms.uHeat.value = heat
      m.cold.uniforms.uPulseAmp.value = heatmapMode ? 0 : 1
      m.hot.uniforms.uTime.value = t
      m.hot.uniforms.uPulseRate.value = rate
      m.hot.uniforms.uHeat.value = heat
      m.hot.uniforms.uPulseAmp.value = heatmapMode ? 0 : 1

      // ---- Cold horizontal leg ---------------------------------------------
      // From (0, floorY, z) along +X*sign to (plateXMag*sign, floorY, z).
      // Tube is along +Y locally; rotate around Z by -90°*sign so its +Y axis
      // points along the desired horizontal direction, then scale.y = length.
      const baseIdx = i * 4
      const chLen = plateXMag
      const ch = legRefs.current[baseIdx + 0]
      if (ch) {
        ch.position.set(0, floorY, RACKS[i].z)
        ch.rotation.set(0, 0, sign > 0 ? -Math.PI / 2 : Math.PI / 2)
        ch.scale.y = chLen
      }

      // ---- Cold vertical leg ----------------------------------------------
      // From (plateXMag*sign, floorY, z) UP to (plateXMag*sign, plateBottomY, z).
      // floorY is negative (below center); plateBottomY = -RACK_H/2.
      // length = plateBottomY - floorY (positive when floor is below the plate).
      const cvLen = Math.max(0.001, plateBottomY - floorY)
      const cv = legRefs.current[baseIdx + 1]
      if (cv) {
        cv.position.set(plateXMag * sign, floorY, RACKS[i].z)
        cv.rotation.set(0, 0, 0)
        cv.scale.y = cvLen
      }

      // ---- Hot vertical leg ------------------------------------------------
      // From (plateXMag*sign, plateTopY, z) UP to (plateXMag*sign, ceilY, z).
      const hvLen = Math.max(0.001, ceilY - plateTopY)
      const hv = legRefs.current[baseIdx + 2]
      if (hv) {
        hv.position.set(plateXMag * sign, plateTopY, RACKS[i].z)
        hv.rotation.set(0, 0, 0)
        hv.scale.y = hvLen
      }

      // ---- Hot horizontal leg ---------------------------------------------
      // From (plateXMag*sign, ceilY, z) back to (0, ceilY, z).
      // Same rotation convention as cold horizontal but flipped sign of flow:
      // we encode that by setting uFlowDir to -1 on the cold horizontal (so
      // pulses move outward from center) and +1 on the hot horizontal (so
      // pulses move inward toward center). For the vertical legs +1 is up
      // (cold flowing up into the plate) and -1 would be down. We keep things
      // simple — visual direction matches the shader default everywhere here,
      // since uFlowDir defaults to +1 and pulses traveling along the
      // tube length read as "fluid moving through" regardless of geometric
      // orientation. Audience read is "stuff is flowing", not "left vs right".
      const hh = legRefs.current[baseIdx + 3]
      if (hh) {
        hh.position.set(0, ceilY, RACKS[i].z)
        // Inverse rotation so the tube starts at the manifold and extends out.
        hh.rotation.set(0, 0, sign > 0 ? -Math.PI / 2 : Math.PI / 2)
        hh.scale.y = chLen
      }
    }
  })

  return (
    <group>
      {RACKS.map((_, i) => {
        const m = materials[i]
        const legs: { kind: LegKind; material: THREE.ShaderMaterial }[] = [
          { kind: 'cold', material: m.cold }, // horizontal
          { kind: 'cold', material: m.cold }, // vertical
          { kind: 'hot', material: m.hot },   // vertical
          { kind: 'hot', material: m.hot },   // horizontal
        ]
        return (
          <group key={`branch-${i}`}>
            {legs.map((leg, j) => (
              <mesh
                key={j}
                ref={(el) => {
                  legRefs.current[i * 4 + j] = el
                }}
                geometry={unitTubeGeom}
                material={leg.material}
              />
            ))}
          </group>
        )
      })}
    </group>
  )
}
