import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { HULL_LEN, HULL_R } from './dims'
import { explodeProgress, easeLerp } from './explode'

// Pressurized hull — purely structural extrusions, no continuous skin and
// no wireframe overlay. The interior is fully transparent between the
// structural elements so the equipment is always visible.
//
// Layers:
//   1. Edge bands        — 12 corner bars showing wall-thickness
//   2. Frame bands       — 4 circumferential frames as extruded rings
//   3. Stringer profiles — 4 longitudinal stringers
//   4. Openings          — hatch with wheel, side access panels, viewports
//
// When the explode animation fires, the entire hull fades to zero opacity
// and the group is hidden, so the equipment can spread without the hull
// boxing it in.

const WALL_INSET = 0.04                  // hull wall thickness
const FRAME_COUNT = 4                    // circumferential frames along Z
const FRAME_W = 0.08                     // each frame's Z-width
const STRINGER_W = 0.025                 // longitudinal stringer half-cross-section

// ---- Materials (shared across all extruded pieces) ----------------------
// All are transparent so the per-frame fade-out can drive opacity → 0 when
// the hull explodes. The glass material was already transparent.

const matSlateStruct = new THREE.MeshStandardMaterial({
  color: '#e2e8f0',
  roughness: 0.5,
  metalness: 0.25,
  transparent: true,
})
const matSlateFrame = new THREE.MeshStandardMaterial({
  color: '#cbd5e1',
  roughness: 0.45,
  metalness: 0.35,
  transparent: true,
})
const matHatchWheel = new THREE.MeshStandardMaterial({
  color: '#94a3b8',
  roughness: 0.3,
  metalness: 0.65,
  transparent: true,
})

// Base opacity for each material when the hull is fully assembled.
const STRUCT_BASE = 1.0
const FRAME_BASE = 1.0
const WHEEL_BASE = 1.0

export function Hull() {
  const groupRef = useRef<THREE.Group>(null)

  // Hull is purely visual structure — never selectable, never hover-targeted.
  // Make every mesh under the group non-raycastable so heatmap-mode pointer
  // events fall through to the equipment behind hull frames / stringers
  // instead of being silently swallowed. Runs once on mount; the meshes
  // underneath are static so no re-traverse is needed.
  useEffect(() => {
    const g = groupRef.current
    if (!g) return
    const noop = () => {}
    g.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        ;(obj as THREE.Mesh).raycast = noop
      }
    })
  }, [])

  useFrame(() => {
    const p = explodeProgress.current
    // 0 = assembled (visible), 1 = exploded (invisible). Lerp every material
    // toward 0 so the hull fades cleanly into nothing as the equipment
    // spreads out.
    const fade = 1 - easeLerp(0, 1, p)
    matSlateStruct.opacity = STRUCT_BASE * fade
    matSlateFrame.opacity = FRAME_BASE * fade
    matHatchWheel.opacity = WHEEL_BASE * fade
    // Hide the whole group when essentially gone — saves draw calls and
    // avoids any sub-pixel ghosting from near-zero transparent materials.
    if (groupRef.current) {
      groupRef.current.visible = fade > 0.02
    }
  })

  return (
    <group ref={groupRef}>
      <EdgeBands />
      <FrameBands />
      <Stringers />
      <Openings />
    </group>
  )
}

// Frame ring Z positions are evenly distributed between the end caps.
function frameZs(): number[] {
  const hz = HULL_LEN / 2
  const out: number[] = []
  for (let i = 1; i <= FRAME_COUNT; i++) {
    const t = i / (FRAME_COUNT + 1)
    out.push(-hz + t * (2 * hz))
  }
  return out
}

// ---- Extruded structure: edge bands -------------------------------------

// 12 thin bars along the cuboid's corner edges. Cross-section is a small
// WALL_INSET × WALL_INSET square that occupies the wall-thickness corner.
function EdgeBands() {
  const geomZ = useMemo(
    () => new THREE.BoxGeometry(WALL_INSET, WALL_INSET, HULL_LEN),
    [],
  )
  const geomX = useMemo(
    () => new THREE.BoxGeometry(HULL_R * 2, WALL_INSET, WALL_INSET),
    [],
  )
  const geomY = useMemo(
    () => new THREE.BoxGeometry(WALL_INSET, HULL_R * 2, WALL_INSET),
    [],
  )

  const offset = HULL_R - WALL_INSET / 2

  const positions: { geom: THREE.BoxGeometry; pos: [number, number, number] }[] = []
  // 4 Z-aligned corner posts
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      positions.push({ geom: geomZ, pos: [sx * offset, sy * offset, 0] })
    }
  }
  // 4 X-aligned edges
  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) {
      positions.push({
        geom: geomX,
        pos: [0, sy * offset, sz * (HULL_LEN / 2 - WALL_INSET / 2)],
      })
    }
  }
  // 4 Y-aligned edges
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      positions.push({
        geom: geomY,
        pos: [sx * offset, 0, sz * (HULL_LEN / 2 - WALL_INSET / 2)],
      })
    }
  }

  return (
    <group>
      {positions.map((p, i) => (
        <mesh key={i} geometry={p.geom} material={matSlateStruct} position={p.pos} />
      ))}
    </group>
  )
}

// ---- Extruded structure: frame bands ------------------------------------

function FrameBands() {
  const horizGeom = useMemo(
    () => new THREE.BoxGeometry(HULL_R * 2, WALL_INSET, FRAME_W),
    [],
  )
  const vertGeom = useMemo(
    () => new THREE.BoxGeometry(WALL_INSET, HULL_R * 2, FRAME_W),
    [],
  )
  const wallOffset = HULL_R - WALL_INSET / 2

  return (
    <group>
      {frameZs().map((z, i) => (
        <group key={i} position={[0, 0, z]}>
          <mesh geometry={horizGeom} material={matSlateFrame} position={[0, wallOffset, 0]} />
          <mesh geometry={horizGeom} material={matSlateFrame} position={[0, -wallOffset, 0]} />
          <mesh geometry={vertGeom} material={matSlateFrame} position={[wallOffset, 0, 0]} />
          <mesh geometry={vertGeom} material={matSlateFrame} position={[-wallOffset, 0, 0]} />
        </group>
      ))}
    </group>
  )
}

// ---- Extruded structure: longitudinal stringers -------------------------

function Stringers() {
  const horizGeom = useMemo(
    () => new THREE.BoxGeometry(STRINGER_W * 2, WALL_INSET, HULL_LEN),
    [],
  )
  const vertGeom = useMemo(
    () => new THREE.BoxGeometry(WALL_INSET, STRINGER_W * 2, HULL_LEN),
    [],
  )
  const wallOffset = HULL_R - WALL_INSET / 2

  return (
    <group>
      <mesh geometry={horizGeom} material={matSlateStruct} position={[0, wallOffset, 0]} />
      <mesh geometry={horizGeom} material={matSlateStruct} position={[0, -wallOffset, 0]} />
      <mesh geometry={vertGeom} material={matSlateStruct} position={[wallOffset, 0, 0]} />
      <mesh geometry={vertGeom} material={matSlateStruct} position={[-wallOffset, 0, 0]} />
    </group>
  )
}

// ---- Extruded openings ---------------------------------------------------
//
// Just the main service hatch on the -Z face. The +X side access ports and
// +Y viewports were removed — the hull stays clean and the only break in
// the structural skin is the single hatch at the service end.

function Openings() {
  const hz = HULL_LEN / 2

  // Hatch geometry (-Z face) ---------------------------------------------
  // CylinderGeometry's default axis is +Y. To make the cylinder lie with its
  // axis along Z (round face showing on -Z), rotate +π/2 around X.
  const HATCH_R = 0.55
  const HATCH_DEPTH = 0.025
  const HATCH_INNER_DEPTH = 0.012
  const hatchOuterGeom = useMemo(
    () => new THREE.CylinderGeometry(HATCH_R, HATCH_R, HATCH_DEPTH, 48),
    [],
  )
  const hatchInnerGeom = useMemo(
    () =>
      new THREE.CylinderGeometry(HATCH_R - 0.06, HATCH_R - 0.06, HATCH_INNER_DEPTH, 40),
    [],
  )
  const hatchWheelGeom = useMemo(
    () => new THREE.TorusGeometry(0.14, 0.014, 8, 32),
    [],
  )
  const hatchHubGeom = useMemo(
    () => new THREE.CylinderGeometry(0.05, 0.05, 0.025, 16),
    [],
  )

  return (
    <group>
      {/* ---- Hatch on -Z face ---- */}
      <group position={[0, 0, -hz - HATCH_DEPTH / 2]}>
        <mesh
          geometry={hatchOuterGeom}
          material={matSlateStruct}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <mesh
          geometry={hatchInnerGeom}
          material={matSlateFrame}
          rotation={[Math.PI / 2, 0, 0]}
          position={[0, 0, -HATCH_DEPTH / 2 - HATCH_INNER_DEPTH / 2 + 0.001]}
        />
        <mesh
          geometry={hatchWheelGeom}
          material={matHatchWheel}
          position={[0, 0, -HATCH_DEPTH / 2 - 0.005]}
        />
        <mesh
          geometry={hatchHubGeom}
          material={matHatchWheel}
          position={[0, 0, -HATCH_DEPTH / 2 - 0.015]}
          rotation={[Math.PI / 2, 0, 0]}
        />
      </group>
    </group>
  )
}
