import { Line, RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { useParams } from 'react-router-dom'
import * as THREE from 'three'
import { useSatById, useStore, useTrackedSat } from '../../store'
import type { SatelliteState } from '../../sim/seed'
import {
  makeSatHeatmapMaterial,
  setSatHeatmapEclipsed,
  setSatHeatmapPhaseBiasC,
  setSatHeatmapSunDir,
  type SatHeatmapKind,
} from './satHeatmapMaterial'
import {
  EXTERIOR_SCENE_SCALE,
  ORBITAL_PERIOD_S,
  SCENE_SUN_DIR_VEC,
  type SatDesign,
} from '../../sim/constants'
import { satPosition, satVelocity } from '../../sim/orbits'
import { umbraFraction } from '../../sim/umbra'
import { currentEffSunDir, setBodyFrameSunDir } from './sunDirection'
import { setEclipseFraction, setSatWorldPosition } from './satTransform'
import { useSimStore, type FinProfile } from '../../state/simParams'
import { topFaceGridSampler, useShadingFactor } from './useShadingFactor'
import {
  WING_HALF_EXTENTS_BASE,
  getWingInverseMatrix,
  setWingHalfExtents,
  setWingMatrix,
} from './wingTransforms'

// Resolve the sat the scene should render. Prefers the route param (so
// /sat/24 shows sat-24, not the globally tracked sat); falls back to the
// tracked sat for any callers that mount SatelliteModel outside a /sat/:id
// route. Route id is the short numeric segment, e.g. '24'.
function useSceneSat(): SatelliteState | undefined {
  const { id } = useParams<{ id: string }>()
  // Sim-page Orbit-tab override: when a row is clicked, the simulate page
  // wants the 3D scene + sim physics to rebind to that sat without a route
  // change. Honored before the route id so simulate-page selection wins.
  const selectedOrbit = useSimStore((s) => s.selectedOrbit)
  const simActive = useSimStore((s) => s.active)
  const overrideId = simActive && selectedOrbit ? selectedOrbit.satId : null
  const routeId = id ? `SAT-${id.padStart(2, '0')}` : null
  const fromOverride = useSatById(overrideId)
  const fromRoute = useSatById(routeId)
  const tracked = useTrackedSat()
  return fromOverride ?? fromRoute ?? tracked
}

// Subsolar +amp, eclipse −amp via cos(2π·phase). Amp 28 → ~56°C peak-to-trough
// swing on every exterior surface as the sat passes through sun/eclipse —
// dramatic but bounded.
const SAT_PHASE_BIAS_AMP_C = 28
import { useSatHeatmapHover } from './useSatHeatmapHover'

// Articulation: closed-loop tracking of the effective sun direction
// (currentEffSunDir, which is SCENE_SUN_DIR_VEC rotated about Y by 2π·phase
// to simulate body yaw as orbit phase advances).
//
// - Wings rotate about local X (= the arm axis). Wing's wide-face normal at
//   rotation θ is (0, cos θ, sin θ). The angle that maximizes cosθ with the
//   sun is θ = atan2(sun.z, sun.y) — i.e., the YZ projection of the sun
//   direction. When the sun has X-component the wing can't fully align
//   (single-axis limit) but tracks as close as the axis allows.
//
// - Radiator blades rotate about local Y (= the spine axis). Blade's wide-face
//   normal at rotation φ is (sin φ, 0, cos φ). To present slim edge to sun,
//   want this normal *perpendicular* to the sun's XZ projection — equivalent
//   to aligning the in-plane slim-edge direction (cos φ, 0, −sin φ) with
//   the sun's XZ projection, giving φ = atan2(−sun.z, sun.x).
//
// Both surfaces continuously track as the sun visibly orbits the sat.

// Lofi composite satellite model. Reads as a gold-MLI-wrapped comsat:
// rounded gold body with quilted MLI seams + micro-bump normal map, five
// panel segments per solar wing, top & bottom radiators, prominent
// forward-pointing parabolic dish on the +Z face, fore & aft optical ISL
// lasers with long tapered beams, phased-array patches, omni whip, and
// four thrusters.
//
// Coordinate convention:
//   +X  starboard solar wing
//   +Y  top liquid-radiator blade
//   +Z  forward (dish + fore laser)
//   -Z  aft (thrusters + aft laser)
//
// "Logical nebula"-style compute satellite (Phase N redesign):
// massive wide flat solar wings on each side, attached via narrow structural
// arms to a tiny central compute core, with thin vertical liquid-radiator
// blades extending above AND below the core. Aspect: ~70 wingspan × ~20
// deployed height in scene-units (3.5:1).
// Bus elongated along Z (perpendicular to the X-axis wingspan) so the
// fore/aft ends can carry forward + aft dish antennas without clashing
// against the vertical radiator blades that rise from the bus center.
const BUS = { w: 0.45, h: 0.45, d: 3.0 }

// Structural arms — thin truss-like booms holding the solar wings off the
// bus on each side. NOT covered by the bus's gold MLI; uses the 'arm' heatmap
// kind (cool slate baseline).
const ARM = { w: 2.0, h: 0.06, d: 0.06 }
const ARM_OFFSET = BUS.w / 2 + ARM.w / 2

// Solar wings: long-span × wide-chord flat panels. Mounted at the outboard
// end of each ARM. Chord (Z) is 3× the original Phase-N value so the wings
// read as enormous power-rich arrays — the bottleneck on any compute sat is
// kW availability, so the visual story is "this thing is mostly photovoltaic
// real estate, with a small compute core hung off the middle."
const WING = { w: 17.5, h: 0.0125, d: 10.5 }
const WING_OFFSET = BUS.w / 2 + ARM.w + WING.w / 2
// Cinematic-only: how much to inflate the wing OBB's thin-axis half-extent
// when the bus does its per-fragment shadow ray test. The wing's rendered
// thickness stays at WING.h (0.0125u — true PV-panel aspect), but a sun-ray
// from the bus traveling X ≈ 11u to reach the wing accumulates ~1.5u of Y
// because the canonical sun has a permanent 0.55-magnitude Y component. With
// thicken = 0 the wing's true 0.006u half-thickness catches nothing on the
// bus. 1.5 lights up the bus as in-shadow across ~15° of orbit phase per
// wing (around the sun.x peaks at α ≈ 23° / 203°), giving a cinematic wing
// silhouette without changing the wing's visible geometry by a pixel.
const BUS_WING_SHADOW_THICKEN = 1.5
// 10 segments along the wing length evokes a really-modular mega-array —
// each strip reads as a deployable panel hinge, suggesting the kind of
// flight-built solar array used on hundred-kW-class power-rich platforms.
const WING_SEG_COUNT = 10
const WING_SEG_GAP = 0.02
const WING_SEG_LEN = (WING.w - WING_SEG_GAP * (WING_SEG_COUNT - 1)) / WING_SEG_COUNT

// Liquid-radiator blades — thin double-sided sheets above + below the core.
// Each blade is 9.5 tall; combined with the small bus they span ~20 units
// vertically. RAD.h is the long axis (Y); RAD_DEPTH is the razor-thin
// across-Z dimension; RAD.w is the broadside.
const RAD = { w: 1.0, h: 9.5, d: 0.05 }
// Inboard edge of each blade sits a small gap above/below the bus face.
const RAD_GAP = 0.10
// (RAD_CENTER_Y was here; LiquidRadiator now computes it locally so the
// blade follows the sim-overridable finH instead of the static RAD.h.)

const SLATE_200 = '#e2e8f0'
const SLATE_300 = '#cbd5e1'
const SLATE_500 = '#64748b'
const SLATE_700 = '#334155'
const ACCENT_COLOR = '#38bdf8'
const GOLD = '#c9a14a'
const GOLD_SEAM = '#7d6437'

// Phase-DD per-frame scratch — kept module-level so the SatelliteModel
// useFrame doesn't allocate every frame.
const _satPos = new THREE.Vector3()
const _satVel = new THREE.Vector3()
const _xBody = new THREE.Vector3()
const _yBody = new THREE.Vector3()
const _zBody = new THREE.Vector3()
const _basis = new THREE.Matrix4()
const _worldSun = new THREE.Vector3(...SCENE_SUN_DIR_VEC).normalize()
const _bodySun = new THREE.Vector3()

// umbraFraction moved to ../../sim/umbra.ts (Phase GG) so the simParams
// curves + chart + slider can all share the same per-sat eclipse model.

export function SatelliteModel() {
  // Pick the geometry lane based on the routed (or simulate-tab-selected)
  // sat's design. Sat-23 (and every other sat seeded today) is 'baseline';
  // sat-24 is 'shadowed-rad' — radiators move from ±Y of the bus onto the
  // wing yokes (anti-sun face) and the freed ±Y bus faces get small
  // fittings instead of blades.
  const sat = useSceneSat()
  const design: SatDesign = sat?.design ?? 'baseline'
  const satGroupRef = useRef<THREE.Group>(null)

  // Per-frame parent driver (Phase DD):
  //   1. Compute orbit phase (slider override or wall-clock).
  //   2. Position the sat group at the scaled world orbit position and
  //      orient it nadir-pointing (body +Y away from Earth, body +X along
  //      the orbit normal so the wing's long axis is the SADA axis).
  //   3. Publish that world position to the sat-transform side-channel so
  //      SunLight + SatCamera can follow.
  //   4. Compute body-frame sun direction (R_body_to_world.transpose() ·
  //      world sun) and stash it as currentEffSunDir — the wing/radiator
  //      track laws read from there, so they get sun-tracking for free as
  //      the body rotates with the orbit.
  //   5. Push the orbital-phase additive bias into every sat-heatmap
  //      material (subsolar warm / eclipse cool — same as pre-DD).
  //   6. Push the *world*-frame sun direction into every sat-heatmap
  //      material's uSunDir uniform (worldNormal is world-space in the
  //      shader, so uSunDir must match — body-frame would silently break
  //      cosθ).
  useFrame(() => {
    const s = useStore.getState()
    const raw = s.simTime / ORBITAL_PERIOD_S
    const phase = s.orbitPhaseOverride ?? (((raw % 1) + 1) % 1)
    const plane = sat?.plane ?? 0
    const slot = sat?.slot ?? 0
    const simT = phase * ORBITAL_PERIOD_S

    // Canonical-units position + velocity, scaled into the exterior scene.
    const [px, py, pz] = satPosition(plane, slot, simT)
    const [vx, vy, vz] = satVelocity(plane, slot, simT)
    _satPos.set(px * EXTERIOR_SCENE_SCALE, py * EXTERIOR_SCENE_SCALE, pz * EXTERIOR_SCENE_SCALE)
    _satVel.set(vx, vy, vz) // direction is what matters; we re-normalize below

    // Body axes — y_body = anti-nadir (away from Earth), x_body = orbit
    // normal direction (P × V normalized; this becomes the wing's SADA axis,
    // which is what makes the long-axis-along-orbit-normal articulation
    // story work). z_body = x × y completes the right-handed basis.
    _yBody.copy(_satPos).normalize()
    _xBody.copy(_satPos).cross(_satVel).normalize() // P × V, normalized
    _zBody.copy(_xBody).cross(_yBody).normalize()

    const g = satGroupRef.current
    if (g) {
      // Floating origin (Phase EE): sat stays at render (0,0,0) every
      // frame; Earth + UmbraCylinder offset by -canonicalSatPos so the
      // scene as a whole still depicts a sat orbiting an Earth-at-origin.
      // Keeps sat-fragment vWorldPos magnitudes small (≤25 SU) so the
      // shader noise + per-fragment OBB shadow test survive float-precision
      // at the 1.43M-SU Earth scale.
      g.position.set(0, 0, 0)
      _basis.makeBasis(_xBody, _yBody, _zBody)
      g.quaternion.setFromRotationMatrix(_basis)
    }
    setSatWorldPosition(_satPos.x, _satPos.y, _satPos.z)

    // Eclipse fraction — shared cylindrical-umbra check (Phase GG). Single
    // writer per frame; publishes to satTransform.eclipseFractionRef
    // (Sun disc fade, SunLight intensity, EclipsedAmbient) AND to
    // uEclipsedF on every sat-heatmap material (shader cos/flux gate +
    // eclipse cooling).
    const eclF = umbraFraction(plane, slot, phase)
    setEclipseFraction(eclF)
    setSatHeatmapEclipsed(eclF)

    // Body-frame sun direction = R_world_to_body · sun_world. Since
    // R_body_to_world has body axes as columns, the inverse rotation has
    // them as rows — so each component is the dot product of a body axis
    // with the world sun vector.
    _bodySun.set(
      _xBody.dot(_worldSun),
      _yBody.dot(_worldSun),
      _zBody.dot(_worldSun),
    )
    setBodyFrameSunDir(_bodySun)

    setSatHeatmapPhaseBiasC(Math.cos(phase * Math.PI * 2) * SAT_PHASE_BIAS_AMP_C)
    setSatHeatmapSunDir(_worldSun)
  })

  return (
    <group ref={satGroupRef}>
      <Bus />
      <WingArms />
      <SolarWings design={design} />
      {design === 'baseline' && (
        <>
          <LiquidRadiator side="top" />
          <LiquidRadiator side="bottom" />
        </>
      )}
      {design === 'shadowed-rad' && <BusFittings />}
      <Dish side="fore" />
      <Dish side="aft" />
      <Lasers />
      <Antennas />
      <Thrusters />
      <StatusLED />
    </group>
  )
}

// Generates a small noise-based normal map for the gold MLI surface so the
// material picks up subtle micro-bumps under directional light + HDR env.
function makeMliNormalMap(): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      // Multi-frequency noise → soft wrinkle pattern, NOT high-contrast bumps.
      const n1 = Math.sin(x * 0.18) * Math.cos(y * 0.18)
      const n2 = Math.sin((x + y) * 0.07) * Math.cos((x - y) * 0.07)
      const nx = (n1 + n2) * 0.5
      const ny = Math.cos((x + y) * 0.1) * Math.sin(x * 0.13)
      img.data[i + 0] = Math.max(0, Math.min(255, Math.floor(128 + nx * 55)))
      img.data[i + 1] = Math.max(0, Math.min(255, Math.floor(128 + ny * 35)))
      img.data[i + 2] = 255
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3, 3)
  return tex
}

function Bus() {
  const normalMap = useMemo(() => makeMliNormalMap(), [])
  const heatmapMode = useStore((s) => s.heatmapMode)
  const heatmapMat = useMemo(() => makeSatHeatmapMaterial('bus'), [])
  const hoverHandlers = useSatHeatmapHover()
  // Bus heatmap baseline tracks the routed sat's live hotTemp — runaway
  // payload heat visibly shifts the bus surface warmer in heatmap mode.
  const sat = useSceneSat()
  useFrame(() => {
    if (sat) heatmapMat.uniforms.uBaseC.value = sat.hotTemp
    // Per-fragment ray-vs-wing-OBB shadow test — same path the radiators
    // use. The GPU shadow map (uReceiveShadow=1) already lights the bus
    // with dish/arm/antenna casts; the OBB adds pixel-perfect wing
    // silhouettes when the wing geometrically occludes the bus, which
    // happens around orbit phases where currentEffSunDir lines a wing up
    // with the bus. Both wings pushed so either side can shadow.
    const u = heatmapMat.uniforms
    const port = getWingInverseMatrix('port')
    const stbd = getWingInverseMatrix('starboard')
    let n = 0
    if (port) {
      ;(u.uWing0InvMat.value as THREE.Matrix4).copy(port)
      n = 1
    }
    if (stbd) {
      const slot = n === 0 ? u.uWing0InvMat : u.uWing1InvMat
      ;(slot.value as THREE.Matrix4).copy(stbd)
      n += 1
    }
    u.uWingCount.value = n
    ;(u.uWingHalfExtents.value as THREE.Vector3).copy(WING_HALF_EXTENTS_BASE)
    u.uWingShadowThicken.value = BUS_WING_SHADOW_THICKEN
  })
  return (
    <group
      userData={{ heatmapLabel: 'BUS · MLI', satHeatmapMat: heatmapMat }}
      {...hoverHandlers}
    >
      <RoundedBox
        args={[BUS.w, BUS.h, BUS.d]}
        radius={0.025}
        smoothness={4}
        creaseAngle={0.4}
        castShadow
        receiveShadow
      >
        {heatmapMode ? (
          <primitive object={heatmapMat} attach="material" />
        ) : (
          <meshStandardMaterial
            color={GOLD}
            metalness={0.92}
            roughness={0.18}
            normalMap={normalMap}
            normalScale={new THREE.Vector2(0.35, 0.35)}
            envMapIntensity={1.25}
            emissive={GOLD}
            emissiveIntensity={0.04}
          />
        )}
      </RoundedBox>
      {/* MLI quilting seams compete visually with the thermal field; hide
          them in heatmap mode so the gradient reads cleanly. */}
      {!heatmapMode && <MLISeams />}
    </group>
  )
}

// Faint slate-700 quilted-panel seams on each bus face. Reads as MLI
// blanket sections without competing with the rounded silhouette.
function MLISeams() {
  const geom = useMemo(() => {
    const segments: number[] = []
    const off = 0.005

    // Helpers — push horizontal/vertical lines on a face plane.
    const pushLines = (
      faceAxis: 'x' | 'y' | 'z',
      faceCoord: number,
      uMin: number,
      uMax: number,
      vMin: number,
      vMax: number,
      uDivs: number,
      vDivs: number,
    ) => {
      const writeUV = (u: number, v: number) => {
        if (faceAxis === 'x') return [faceCoord, u, v]
        if (faceAxis === 'y') return [u, faceCoord, v]
        return [u, v, faceCoord]
      }
      for (let i = 1; i < uDivs; i++) {
        const u = uMin + (i / uDivs) * (uMax - uMin)
        const a = writeUV(u, vMin)
        const b = writeUV(u, vMax)
        segments.push(a[0], a[1], a[2], b[0], b[1], b[2])
      }
      for (let i = 1; i < vDivs; i++) {
        const v = vMin + (i / vDivs) * (vMax - vMin)
        const a = writeUV(uMin, v)
        const b = writeUV(uMax, v)
        segments.push(a[0], a[1], a[2], b[0], b[1], b[2])
      }
    }

    // Top + bottom faces (±Y): plane is (X, Z), 2×4 quilting
    pushLines('y', BUS.h / 2 + off, -BUS.w / 2, BUS.w / 2, -BUS.d / 2, BUS.d / 2, 2, 4)
    pushLines('y', -BUS.h / 2 - off, -BUS.w / 2, BUS.w / 2, -BUS.d / 2, BUS.d / 2, 2, 4)
    // Side faces (±X): plane is (Y, Z), 2×4 quilting
    pushLines('x', BUS.w / 2 + off, -BUS.h / 2, BUS.h / 2, -BUS.d / 2, BUS.d / 2, 2, 4)
    pushLines('x', -BUS.w / 2 - off, -BUS.h / 2, BUS.h / 2, -BUS.d / 2, BUS.d / 2, 2, 4)
    // Front + back faces (±Z): plane is (X, Y), 2×2 quilting
    pushLines('z', BUS.d / 2 + off, -BUS.w / 2, BUS.w / 2, -BUS.h / 2, BUS.h / 2, 2, 2)
    pushLines('z', -BUS.d / 2 - off, -BUS.w / 2, BUS.w / 2, -BUS.h / 2, BUS.h / 2, 2, 2)

    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(segments, 3))
    return g
  }, [])
  return (
    <lineSegments geometry={geom}>
      <lineBasicMaterial color={GOLD_SEAM} transparent opacity={0.55} />
    </lineSegments>
  )
}

function SolarWings({ design }: { design: SatDesign }) {
  return (
    <>
      <SolarWing offsetX={-WING_OFFSET} side="port" design={design} />
      <SolarWing offsetX={WING_OFFSET} side="starboard" design={design} />
    </>
  )
}

function SolarWing({
  offsetX,
  side,
  design,
}: {
  offsetX: number
  side: 'port' | 'starboard'
  design: SatDesign
}) {
  const heatmapMode = useStore((s) => s.heatmapMode)
  const heatmapMat = useMemo(() => makeSatHeatmapMaterial('wing'), [])
  const hoverHandlers = useSatHeatmapHover()
  // SADA-style pivot about the wing's long axis (= the arm = local X).
  // The outer group sits at [offsetX, 0, 0] — on the world X axis — so
  // rotating this inner group about local X is equivalent to rotating the
  // wing around the arm axis at world Y=0,Z=0. Wing translates none, only
  // pitches the wide-face normal through ±Y / ±Z.
  // Closed-loop: θ = atan2(sun.z, sun.y) maximizes cos(θ) between the
  // wing's wide-face normal (0, cos θ, sin θ) and the effective sun
  // direction's YZ projection.
  const wingRef = useRef<THREE.Group>(null)
  useFrame(() => {
    if (wingRef.current) {
      wingRef.current.rotation.x = Math.atan2(currentEffSunDir.z, currentEffSunDir.y)
      // Publish the wing's articulated world matrix to the side-channel
      // registry — radiator materials sample it next frame for the
      // per-fragment OBB shadow test. updateMatrixWorld guarantees the
      // matrix reflects the rotation we just set, not last frame's.
      wingRef.current.updateMatrixWorld()
      setWingMatrix(side, wingRef.current.matrixWorld)
    }
  })
  // Wing extents are the same across all sat designs (the WING.* constants
  // above). One-shot stamp on mount so radiator materials can read a
  // stable half-extents vector for their OBB test.
  useEffect(() => {
    setWingHalfExtents(WING.w, WING.h, WING.d)
    return () => {
      // Drop the wing's slot when this side unmounts (route change → new
      // sat may not have wings at all). Stale matrices would otherwise
      // cast phantom shadows in the new scene.
      setWingMatrix(side, null)
    }
  }, [side])
  const segGeom = useMemo(
    () => new THREE.BoxGeometry(WING_SEG_LEN, WING.h, WING.d),
    [],
  )
  const segEdges = useMemo(() => new THREE.EdgesGeometry(segGeom), [segGeom])
  const segGridGeom = useMemo(() => {
    // PV cell grid per segment. Row count scaled with the wing's chord (Z)
    // so cell aspect stays ~square as we lengthen the wing depth. With
    // WING_SEG_LEN ≈ 1.73 and WING.d = 10.5, 4 cols × 12 rows gives
    // ~0.43 × 0.88 per cell (matches the original ~0.43 × 0.88 ratio).
    const seg: number[] = []
    const y = WING.h / 2 + 0.001
    const xMin = -WING_SEG_LEN / 2
    const xMax = WING_SEG_LEN / 2
    const zMin = -WING.d / 2
    const zMax = WING.d / 2
    const colCount = 4
    const rowCount = 12
    for (let i = 1; i < colCount; i++) {
      const x = xMin + (i / colCount) * (xMax - xMin)
      seg.push(x, y, zMin, x, y, zMax)
    }
    for (let i = 1; i < rowCount; i++) {
      const z = zMin + (i / rowCount) * (zMax - zMin)
      seg.push(xMin, y, z, xMax, y, z)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3))
    return g
  }, [])

  // Five segment X positions, evenly spaced with small visible hinge gaps.
  const segPositions = useMemo(() => {
    const out: number[] = []
    for (let i = 0; i < WING_SEG_COUNT; i++) {
      const x = -WING.w / 2 + WING_SEG_LEN / 2 + i * (WING_SEG_LEN + WING_SEG_GAP)
      out.push(x)
    }
    return out
  }, [])

  return (
    <group
      position={[offsetX, 0, 0]}
      userData={{
        heatmapLabel: `SOLAR WING · ${side.toUpperCase()}`,
        satHeatmapMat: heatmapMat,
      }}
      {...hoverHandlers}
    >
      <group ref={wingRef}>
        {/* Sat-24 design — radiator pair lives inside the wing's rotating
            group so it inherits the per-frame X-rotation that tracks the
            sun. Both blades sit at wing-local -Y (anti-sun face after
            rotation), straddling the chord centerline so the wing's body
            shadows them through the sunlit half of every orbit. */}
        {design === 'shadowed-rad' && <YokeMountedRadiators side={side} />}
        {segPositions.map((x, i) => (
          <group key={i} position={[x, 0, 0]}>
            <mesh castShadow receiveShadow geometry={segGeom}>
              {heatmapMode ? (
                <primitive object={heatmapMat} attach="material" />
              ) : (
                <meshStandardMaterial
                  color={'#0a1628'}
                  emissive={'#1e40af'}
                  emissiveIntensity={0.18}
                  roughness={0.14}
                  metalness={0.32}
                  envMapIntensity={1.3}
                />
              )}
            </mesh>
            {/* PV cell grid overlay competes with the thermal field — hide it. */}
            {!heatmapMode && (
              <>
                <lineSegments geometry={segEdges}>
                  <lineBasicMaterial color={SLATE_300} transparent opacity={0.7} />
                </lineSegments>
                <lineSegments geometry={segGridGeom}>
                  <lineBasicMaterial color={SLATE_500} transparent opacity={0.55} />
                </lineSegments>
              </>
            )}
          </group>
        ))}
      </group>
    </group>
  )
}

// ─────────────────────────────────────────────────────────────────────────
// Wing arms — narrow structural booms that hold each solar wing off the bus.
// One per side, oriented along ±X. Heatmap kind 'arm' (cool slate baseline).
// ─────────────────────────────────────────────────────────────────────────

function WingArms() {
  return (
    <>
      <WingArm offsetX={-ARM_OFFSET} side="port" />
      <WingArm offsetX={ARM_OFFSET} side="starboard" />
    </>
  )
}

function WingArm({ offsetX, side }: { offsetX: number; side: 'port' | 'starboard' }) {
  const heatmapMode = useStore((s) => s.heatmapMode)
  const heatmapMat = useMemo(() => makeSatHeatmapMaterial('arm'), [])
  const hoverHandlers = useSatHeatmapHover()
  const geom = useMemo(() => new THREE.BoxGeometry(ARM.w, ARM.h, ARM.d), [])
  // Subtle truss-look detail in non-heatmap mode: a thin highlight line along
  // the top edge of the boom (drawn in slate-300) hints at structural ribs.
  const edgeGeom = useMemo(() => new THREE.EdgesGeometry(geom), [geom])
  return (
    <group
      position={[offsetX, 0, 0]}
      userData={{
        heatmapLabel: `WING ARM · ${side.toUpperCase()}`,
        satHeatmapMat: heatmapMat,
      }}
      {...hoverHandlers}
    >
      <mesh castShadow receiveShadow geometry={geom}>
        {heatmapMode ? (
          <primitive object={heatmapMat} attach="material" />
        ) : (
          <meshStandardMaterial color={SLATE_700} roughness={0.45} metalness={0.4} />
        )}
      </mesh>
      {!heatmapMode && (
        <lineSegments geometry={edgeGeom}>
          <lineBasicMaterial color={SLATE_300} transparent opacity={0.55} />
        </lineSegments>
      )}
    </group>
  )
}

// ─────────────────────────────────────────────────────────────────────────
// Liquid radiator blades — thin double-sided sheets above + below the core.
// Each blade pivots about a short central stub arm (Y axis) so the slim
// edge tracks the apparent sun direction across the orbit. Internal coolant
// flow is conveyed via the blade's shader (channel banding + inlet gradient
// in heatmap mode); no external coolant tubes are drawn — the interior
// cooling-loop view is where the live pulse animation lives.
// ─────────────────────────────────────────────────────────────────────────

// Build a single rib's cross-section geometry based on profile choice.
// Returned mesh is centered on the rib's anchor point; one face on the blade
// surface, bulge protruding in +Z (a paired mirror handles −Z). Each profile
// has a distinct visual signature so the user immediately sees the change.
function buildRibGeom(
  profile: FinProfile,
  base: number,
  depth: number,
  height: number,
): THREE.BufferGeometry | null {
  switch (profile) {
    case 'flat':
      return null // no ribs
    case 'half_cyl': {
      const g = new THREE.CylinderGeometry(depth, depth, height, 18, 1, true, 0, Math.PI)
      g.scale(base / (2 * depth), 1, 1)
      g.computeVertexNormals()
      return g
    }
    case 'trapezoidal': {
      // Flat-topped rib: trapezoid with the wider edge on the blade surface
      // (chord = base) tapering to base × 0.55 at the outer edge.
      const halfBase = base / 2
      const halfTop = halfBase * 0.55
      const shape = new THREE.Shape()
      shape.moveTo(-halfBase, 0)
      shape.lineTo(halfBase, 0)
      shape.lineTo(halfTop, depth)
      shape.lineTo(-halfTop, depth)
      shape.lineTo(-halfBase, 0)
      const g = new THREE.ExtrudeGeometry(shape, {
        depth: height,
        bevelEnabled: false,
        steps: 1,
      })
      // ExtrudeGeometry runs along +Z; we want it along Y. Rotate so depth-
      // direction maps to Z and extrusion runs along Y. Then center on Y.
      g.rotateX(-Math.PI / 2)
      g.translate(0, -height / 2, 0)
      g.computeVertexNormals()
      return g
    }
    case 'honeycomb': {
      // Visual stub: a row of stubby box bumps stacked vertically per rib,
      // giving a "cell column" look against the blade. Cheaper than a true
      // hex InstancedMesh and reads well at typical camera distance.
      const cellH = height / 30
      const g = new THREE.BoxGeometry(base, cellH * 0.7, depth * 0.7)
      g.computeVertexNormals()
      return g
    }
  }
}

function LiquidRadiator({ side }: { side: 'top' | 'bottom' }) {
  const heatmapMode = useStore((s) => s.heatmapMode)
  const hoverHandlers = useSatHeatmapHover()
  const sat = useSceneSat()
  const setShadingFactor = useStore((s) => s.setShadingFactor)
  const sign = side === 'top' ? 1 : -1

  // Subscribe to sim params. When `active` is false, fall back to baked-in
  // RAD constants so the live SAT view (outside the Sim page) is unchanged.
  const simActive = useSimStore((s) => s.active)
  const simExt = useSimStore((s) => s.params.exterior)
  const finW = simActive ? simExt.finW : RAD.w
  const finH = simActive ? simExt.finH : RAD.h
  const finD = simActive ? simExt.finD : RAD.d
  const profile: FinProfile = simActive ? simExt.profile : 'half_cyl'
  const ribCount = simActive ? simExt.ribCount : 6
  const ribBase  = simActive ? simExt.ribBase  : 0.12
  const ribDepth = simActive ? simExt.ribDepth : 0.18
  const inletPortMm = simActive ? simExt.inletPortMm : 25
  const channelCount    = simActive ? simExt.channelCount : 8
  const channelAmpVisC  = simActive ? Math.max(0, 10 - simExt.channelWidthMm) : 0 // narrower = stronger visual stripes

  const centerY = sign * (BUS.h / 2 + RAD_GAP + finH / 2)
  const stubCenterY = sign * (BUS.h / 2 + RAD_GAP / 2)

  // Per-blade heatmap material — separate instance so each blade's inlet
  // gradient uniforms (uInletY +/- BUS.h/2) can differ. Both pick up the
  // shared orbit-phase bias via the SAT_HEATMAP_MATERIALS registry.
  const heatmapMat = useMemo(() => {
    const m = makeSatHeatmapMaterial('liquidRadiator')
    m.uniforms.uInletY.value = sign * (BUS.h / 2)
    m.uniforms.uInletBoostC.value = 35
    m.uniforms.uFalloffLen.value = 3.0
    m.uniforms.uChannelAmpC.value = 0
    return m
  }, [sign])

  // Drive channel-banding amplitude + frequency from sim params so the user
  // sees thinner/denser stripes as they adjust channel geometry. Honeycomb
  // profile overlays its own banding to suggest cell texture; flat blades
  // use channel banding too (since no ribs).
  useMemo(() => {
    const useBands = profile === 'flat' || profile === 'honeycomb'
    heatmapMat.uniforms.uChannelAmpC.value = useBands ? Math.max(channelAmpVisC, 6) : channelAmpVisC
    heatmapMat.uniforms.uChannelFreqX.value = Math.max(1, channelCount / Math.max(finW, 0.001))
  }, [heatmapMat, profile, channelAmpVisC, channelCount, finW])

  const bladeGeom = useMemo(
    () => new THREE.BoxGeometry(finW, finH, finD),
    [finW, finH, finD],
  )

  const ribGeom = useMemo(
    () => buildRibGeom(profile, ribBase, ribDepth, finH),
    [profile, ribBase, ribDepth, finH],
  )

  const ribPositions = useMemo(() => {
    const out: number[] = []
    const spacing = finW / Math.max(1, ribCount)
    for (let i = 0; i < ribCount; i++) {
      out.push(-finW / 2 + (i + 0.5) * spacing)
    }
    return out
  }, [finW, ribCount])

  // Honeycomb stacks 30 cells vertically per rib column. Pre-compute Y offsets.
  const honeyYs = useMemo(() => {
    if (profile !== 'honeycomb') return null
    const N = 30
    const out: number[] = []
    const cellH = finH / N
    for (let j = 0; j < N; j++) {
      const y = -finH / 2 + (j + 0.5) * cellH
      // Stagger every other row by half-cell along the rib axis for a true
      // honeycomb feel.
      out.push(y)
    }
    return out
  }, [profile, finH])

  // Stub arm — radius proportional to inlet port diameter so a bigger port
  // visibly thickens the hinge boss. Stays small relative to the blade.
  const stubRadius = Math.min(0.05, inletPortMm / 1000)
  const stubGeom = useMemo(
    () => new THREE.CylinderGeometry(stubRadius, stubRadius, RAD_GAP, 10),
    [stubRadius],
  )

  const bladeRef = useRef<THREE.Group>(null)
  const bladeMeshRef = useRef<THREE.Mesh>(null)

  useFrame(() => {
    // Outside sim, follow the live sat cold-side temp. Inside sim, the
    // SimulateApp-level effect overrides uBaseC each frame with the computed
    // radiatorMeanC — so this assignment is harmless (sim coupler runs later
    // in the same frame).
    if (!simActive && sat) heatmapMat.uniforms.uBaseC.value = sat.coldTemp + 30
    if (bladeRef.current) {
      bladeRef.current.rotation.y = Math.atan2(-currentEffSunDir.z, currentEffSunDir.x)
    }
    // Push both wings' inverse world matrices into the material so the
    // fragment shader can run its per-pixel OBB shadow test for either
    // wing's silhouette landing on the blade. Wings are published into
    // the registry by SolarWing's useFrame above, which runs before any
    // child component reads (R3F mounts parents first). If a slot is
    // still null on frame 1, uWingCount falls back to 0 and the shader
    // skips the test for that wing.
    const u = heatmapMat.uniforms
    const port = getWingInverseMatrix('port')
    const stbd = getWingInverseMatrix('starboard')
    let n = 0
    if (port) {
      ;(u.uWing0InvMat.value as THREE.Matrix4).copy(port)
      n = 1
    }
    if (stbd) {
      const slot = n === 0 ? u.uWing0InvMat : u.uWing1InvMat
      ;(slot.value as THREE.Matrix4).copy(stbd)
      n += 1
    }
    u.uWingCount.value = n
    ;(u.uWingHalfExtents.value as THREE.Vector3).copy(WING_HALF_EXTENTS_BASE)
  })

  // Sample the blade's +X face (the medium-area face that's sun-facing
  // under edge-on tracking). Local frame: (finW/2, y∈±finH/2, z∈±finD/2).
  // cosθ between this face's world normal and the sun is positive for
  // every daylight orbit phase (the edge-on tracking guarantees it), so
  // the hook's 0.05-along-sun origin offset moves origins cleanly outside
  // the blade — fixing the AA.3 / AA.4 degeneracy where the broad ±Z face
  // had zero offset and every ray self-intersected.
  const bladeSamplePoints = useMemo(() => {
    const N = 10
    const out: THREE.Vector3[] = []
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const u = (i + 0.5) / N - 0.5
        const v = (j + 0.5) / N - 0.5
        out.push(new THREE.Vector3(finW / 2, u * finH, v * finD))
      }
    }
    return out
  }, [finW, finH, finD])
  useShadingFactor({
    targetRef: bladeMeshRef,
    samplePoints: bladeSamplePoints,
    throttleFrames: 3,
    onUpdate: (factor) => {
      if (sat) setShadingFactor(`${sat.id}.blade.${side}`, factor)
      // No shader write — visual wing shadow on the blade comes from
      // the per-fragment OBB path. A uniform CPU darkening on top of
      // the OBB would dim the unshaded fragments toward the surface
      // average and lose the vacuum-sharp edge. See AA.6.
    },
  })

  // Material renderer for non-rib surfaces.
  const renderMaterial = () =>
    heatmapMode ? (
      <primitive object={heatmapMat} attach="material" />
    ) : (
      <meshStandardMaterial
        color={SLATE_200}
        roughness={0.55}
        metalness={0.2}
        side={THREE.DoubleSide}
      />
    )

  return (
    <group>
      <mesh castShadow receiveShadow position={[0, stubCenterY, 0]} geometry={stubGeom}>
        <meshStandardMaterial color={SLATE_700} roughness={0.45} metalness={0.5} />
      </mesh>
      <group ref={bladeRef}>
        <group
          position={[0, centerY, 0]}
          userData={{
            heatmapLabel: side === 'top' ? 'RADIATOR · TOP BLADE' : 'RADIATOR · BOTTOM BLADE',
            satHeatmapMat: heatmapMat,
          }}
          {...hoverHandlers}
        >
          <mesh
            ref={bladeMeshRef}
            castShadow
            receiveShadow
            geometry={bladeGeom}
            userData={{ shadingTarget: true }}
          >
            {renderMaterial()}
          </mesh>
          {/* Profile-specific protrusions. */}
          {ribGeom && profile !== 'honeycomb' && ribPositions.map((x, i) => (
            <group key={i}>
              <mesh castShadow receiveShadow geometry={ribGeom} position={[x, 0, finD / 2]}>{renderMaterial()}</mesh>
              <mesh castShadow receiveShadow
                geometry={ribGeom}
                position={[x, 0, -finD / 2]}
                rotation={[0, Math.PI, 0]}
              >
                {renderMaterial()}
              </mesh>
            </group>
          ))}
          {ribGeom && profile === 'honeycomb' && honeyYs && ribPositions.map((x, i) => (
            <group key={i}>
              {honeyYs.map((y, j) => (
                <group key={j}>
                  <mesh castShadow receiveShadow
                    geometry={ribGeom}
                    position={[x + (j % 2 ? ribBase * 0.25 : 0), y, finD / 2 + ribDepth * 0.35]}
                  >
                    {renderMaterial()}
                  </mesh>
                  <mesh castShadow receiveShadow
                    geometry={ribGeom}
                    position={[x + (j % 2 ? ribBase * 0.25 : 0), y, -(finD / 2 + ribDepth * 0.35)]}
                  >
                    {renderMaterial()}
                  </mesh>
                </group>
              ))}
            </group>
          ))}
        </group>
      </group>
    </group>
  )
}

// Parabolic dish on the -Y (Earth-facing) face — bowl opens toward Earth.
// 2× wider than v1 and proportionally shallower (saucer-style, ~2:1 width to
// depth) so it reads as a ground-tracking Ku-band antenna rather than a
// deep-cup reflector. Slowly sweeps in pitch / roll around the bus mount
// point to suggest active ground-station tracking.
//
// Dimensions:
//   diameter D    = 1.0  (radius 0.5)
//   focal depth f = 0.25 → parabola y = x² / 1.0
//   width:depth   = 2:1
const DISH_RADIUS = 0.5
const DISH_FOCAL_DENOM = 1.0 // parabola y = x² / DISH_FOCAL_DENOM
const DISH_DEPTH = (DISH_RADIUS * DISH_RADIUS) / DISH_FOCAL_DENOM // 0.25
const DISH_RIM_R = 0.44 // tripod attaches near rim
const DISH_RIM_Y = DISH_DEPTH * 0.95
const DISH_FEED_Y = 0.18
const DISH_PYLON_LEN = 0.22

function Dish({ side }: { side: 'fore' | 'aft' }) {
  const sign = side === 'fore' ? 1 : -1
  // Mount near the end face of the elongated bus, slightly inboard so the
  // pylon hangs cleanly from the -Y/-Z corner without clipping the bus mesh.
  const mountZ = sign * (BUS.d / 2 - 0.18)
  // Each dish gets a distinct gimbal phase so the two don't sweep in lockstep.
  const phaseOffset = side === 'fore' ? 0 : Math.PI * 0.5
  const heatmapMode = useStore((s) => s.heatmapMode)
  const heatmapMat = useMemo(() => makeSatHeatmapMaterial('dish'), [])
  const hoverHandlers = useSatHeatmapHover()
  const dishGeom = useMemo(() => {
    const points: THREE.Vector2[] = []
    const samples = 18
    for (let i = 0; i <= samples; i++) {
      const x = (i / samples) * DISH_RADIUS
      const y = (x * x) / DISH_FOCAL_DENOM
      points.push(new THREE.Vector2(x, y))
    }
    return new THREE.LatheGeometry(points, 40)
  }, [])
  const dishMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: SLATE_200,
        roughness: 0.45,
        metalness: 0.55,
        side: THREE.DoubleSide,
      }),
    [],
  )

  // Tripod struts: drei <Line> straight from rim point to feedhorn tip —
  // local frame here is the dish's pre-rotation frame (bowl opens +Y locally).
  const tripod = useMemo(() => {
    const lines: { from: [number, number, number]; to: [number, number, number] }[] = []
    for (const deg of [0, 120, 240]) {
      const a = (deg * Math.PI) / 180
      lines.push({
        from: [Math.cos(a) * DISH_RIM_R, DISH_RIM_Y, Math.sin(a) * DISH_RIM_R],
        to: [0, DISH_FEED_Y, 0],
      })
    }
    return lines
  }, [])

  // Tracking gimbal — slow pitch / roll oscillation at incommensurate periods
  // so the bowl axis traces a Lissajous-like sweep across a small patch of
  // sky. Reads as "actively tracking a ground station" without any explicit
  // target math.
  const gimbalRef = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (gimbalRef.current) {
      // Pitch (around X) → tilts bowl toward ±Z. Period 14 s, amp ~16°.
      gimbalRef.current.rotation.x = 0.28 * Math.sin((t * 2 * Math.PI) / 14 + phaseOffset)
      // Roll (around Z) → tilts bowl toward ±X. Period 9 s, amp ~12°.
      gimbalRef.current.rotation.z = 0.21 * Math.cos((t * 2 * Math.PI) / 9 + phaseOffset)
    }
  })

  return (
    // Outer group is the gimbal pivot at the bus mount point. The pylon +
    // dish hang from it, so the whole tracking assembly tilts together.
    <group
      ref={gimbalRef}
      position={[0, -BUS.h / 2, mountZ]}
      userData={{
        heatmapLabel: side === 'fore' ? 'DISH · Ku-band fore' : 'DISH · Ku-band aft',
        satHeatmapMat: heatmapMat,
      }}
      {...hoverHandlers}
    >
      {/* Pylon: short vertical strut dropping from the -Y face to the dish base. */}
      <mesh castShadow receiveShadow position={[0, -DISH_PYLON_LEN / 2, 0]}>
        <cylinderGeometry args={[0.03, 0.03, DISH_PYLON_LEN, 12]} />
        {heatmapMode ? (
          <primitive object={heatmapMat} attach="material" />
        ) : (
          <meshStandardMaterial color={SLATE_500} roughness={0.5} metalness={0.4} />
        )}
      </mesh>
      {/* Dish + feedhorn + struts: rotation π around X flips the bowl to open -Y. */}
      <group position={[0, -DISH_PYLON_LEN, 0]} rotation={[Math.PI, 0, 0]}>
        <mesh castShadow receiveShadow geometry={dishGeom}>
          {heatmapMode ? (
            <primitive object={heatmapMat} attach="material" />
          ) : (
            <primitive object={dishMat} attach="material" />
          )}
        </mesh>
        {/* Feedhorn extends from focus (y=0 local) into the bowl (+y local;
            after the π-flip this is world -Y, i.e. toward Earth). */}
        <mesh castShadow receiveShadow position={[0, DISH_FEED_Y * 0.55, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.14, 12]} />
          {heatmapMode ? (
            <primitive object={heatmapMat} attach="material" />
          ) : (
            <meshStandardMaterial color={SLATE_500} roughness={0.4} metalness={0.6} />
          )}
        </mesh>
        {/* Tripod struts read as wireframe — hide in heatmap so the dish
            surface is the only thermal element here. */}
        {!heatmapMode &&
          tripod.map((seg, i) => (
            <Line
              key={i}
              points={[seg.from, seg.to]}
              color={SLATE_500}
              lineWidth={1.4}
              transparent
              opacity={0.7}
            />
          ))}
      </group>
    </group>
  )
}

// Inter-sat link lasers — four telescopes, one at each corner of the bus
// (fore-port, fore-starboard, aft-port, aft-starboard). Each beam aims at a
// distinct off-axis target with its own slow drift, so they read as four
// independent ISLs to neighbors at different points around the constellation
// rather than a single parallel array.
//
// Per-laser config:
//   sign         +1 = fore (+Z axial), -1 = aft (-Z axial)
//   baseYawDeg   azimuth from axial direction (positive → +X / starboard)
//   basePitchDeg downward tilt toward Earth (-Y); always non-negative
//   driftPeriodY drift period for yaw oscillation (seconds)
//   driftPeriodP drift period for pitch oscillation (seconds)
//   driftAmpDeg  ±amplitude of the drift on each axis
//   phase        phase offset so the 4 beams don't move in lockstep
type LaserCfg = {
  pos: [number, number, number]
  sign: 1 | -1
  baseYawDeg: number
  basePitchDeg: number
  driftPeriodY: number
  driftPeriodP: number
  driftAmpDeg: number
  phase: number
}

const LASER_CFGS: LaserCfg[] = [
  // Fore-port: forward + port + Earthward
  {
    pos: [-0.18, -0.18, BUS.d / 2 + 0.02],
    sign: 1,
    baseYawDeg: -12,
    basePitchDeg: 9,
    driftPeriodY: 11,
    driftPeriodP: 7,
    driftAmpDeg: 3,
    phase: 0,
  },
  // Fore-starboard: forward + starboard + Earthward
  {
    pos: [0.18, -0.18, BUS.d / 2 + 0.02],
    sign: 1,
    baseYawDeg: 12,
    basePitchDeg: 9,
    driftPeriodY: 13,
    driftPeriodP: 9,
    driftAmpDeg: 3,
    phase: 1.4,
  },
  // Aft-port: rearward + port + Earthward. Yaw matches the corner side so
  // the beam diverges outward instead of crossing its starboard partner.
  {
    pos: [-0.18, -0.18, -BUS.d / 2 - 0.02],
    sign: -1,
    baseYawDeg: -9,
    basePitchDeg: 7,
    driftPeriodY: 10,
    driftPeriodP: 12,
    driftAmpDeg: 3,
    phase: 2.8,
  },
  // Aft-starboard: rearward + starboard + Earthward.
  {
    pos: [0.18, -0.18, -BUS.d / 2 - 0.02],
    sign: -1,
    baseYawDeg: 9,
    basePitchDeg: 7,
    driftPeriodY: 14,
    driftPeriodP: 11,
    driftAmpDeg: 3,
    phase: 4.2,
  },
]

function Lasers() {
  return (
    <>
      {LASER_CFGS.map((cfg, i) => (
        <Laser key={i} cfg={cfg} />
      ))}
    </>
  )
}

// Cylindrical telescope body + lens + a long tapered beam that exits the
// frame. The beam tapers from thick (at lens) to thin (far end) so it keeps
// a 3D feel rather than reading as a flat painted streak.
//
// The body / lens / beam all live in an inner group whose orientation is
// updated per frame: we build a unit direction vector from (cfg.baseYaw +
// drift, cfg.basePitch + drift) and align the local +Y axis to it via a
// quaternion. That way the lens stays attached to the body face and the
// beam stays attached to the lens face regardless of how the orientation
// animates.
function Laser({ cfg }: { cfg: LaserCfg }) {
  const heatmapMode = useStore((s) => s.heatmapMode)
  const heatmapMat = useMemo(() => makeSatHeatmapMaterial('laser'), [])
  const hoverHandlers = useSatHeatmapHover()
  // Identify which corner this is, for the hover label. Encoded from the
  // sign + sign of pos.x in the cfg.
  const label = useMemo(() => {
    const fore = cfg.sign === 1 ? 'FORE' : 'AFT'
    const side = cfg.pos[0] < 0 ? 'PORT' : 'STBD'
    return `ISL LASER · ${fore}-${side}`
  }, [cfg])
  const bodyGeom = useMemo(() => new THREE.CylinderGeometry(0.04, 0.05, 0.18, 16), [])
  const lensGeom = useMemo(() => new THREE.CylinderGeometry(0.045, 0.045, 0.012, 16), [])
  const BEAM_LEN = 25
  const beamGeom = useMemo(
    () => new THREE.CylinderGeometry(0.0008, 0.004, BEAM_LEN, 8),
    [],
  )

  const beamMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const orientRef = useRef<THREE.Group>(null)

  // Scratch objects reused per frame to avoid allocations.
  const scratch = useMemo(
    () => ({
      target: new THREE.Vector3(),
      up: new THREE.Vector3(0, 1, 0),
      quat: new THREE.Quaternion(),
    }),
    [],
  )

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (beamMatRef.current) {
      // Slight per-laser phase offset so the four beams don't pulse in unison.
      const pulse = 0.5 + Math.sin(t * 3.4 + cfg.phase) * 0.25
      beamMatRef.current.opacity = pulse
    }
    if (orientRef.current) {
      // Apply drift on top of the base angles.
      const yawDeg =
        cfg.baseYawDeg +
        cfg.driftAmpDeg * Math.sin((t * 2 * Math.PI) / cfg.driftPeriodY + cfg.phase)
      const pitchDeg =
        cfg.basePitchDeg +
        cfg.driftAmpDeg * Math.cos((t * 2 * Math.PI) / cfg.driftPeriodP + cfg.phase * 0.7)
      const yawRad = (yawDeg * Math.PI) / 180
      const pitchRad = (pitchDeg * Math.PI) / 180
      // Build world-frame target direction. Yaw rotates around Y (turn the
      // beam port/starboard); pitch tilts it toward -Y (Earthward).
      // For fore (sign=+1) the axial is +Z; for aft (sign=-1) it's -Z.
      const cosP = Math.cos(pitchRad)
      const sinP = Math.sin(pitchRad)
      scratch.target.set(
        Math.sin(yawRad) * cosP,
        -sinP,
        cfg.sign * Math.cos(yawRad) * cosP,
      )
      scratch.quat.setFromUnitVectors(scratch.up, scratch.target)
      orientRef.current.quaternion.copy(scratch.quat)
    }
  })

  // Geometry sits along the local +Y axis of the orient group. After the
  // quaternion is applied each frame, +Y maps to the current target dir,
  // so lens + beam stay aligned with the body without further math.
  const lensDist = 0.18 / 2 + 0.006
  const beamDist = 0.18 / 2 + BEAM_LEN / 2 + 0.01

  return (
    <group
      position={cfg.pos}
      userData={{ heatmapLabel: label, satHeatmapMat: heatmapMat }}
      {...hoverHandlers}
    >
      <group ref={orientRef}>
        <mesh castShadow receiveShadow geometry={bodyGeom}>
          {heatmapMode ? (
            <primitive object={heatmapMat} attach="material" />
          ) : (
            <meshStandardMaterial color={SLATE_700} roughness={0.4} metalness={0.6} />
          )}
        </mesh>
        <mesh castShadow receiveShadow geometry={lensGeom} position={[0, lensDist, 0]}>
          {heatmapMode ? (
            <primitive object={heatmapMat} attach="material" />
          ) : (
            <meshStandardMaterial
              color={'#fde68a'}
              emissive={'#fde68a'}
              emissiveIntensity={0.6}
              roughness={0.2}
              metalness={0.1}
            />
          )}
        </mesh>
        {/* Beam is energy, not thermal — hide in heatmap mode so it doesn't
            read as a hot streak. The telescope still pulses when toggled back. */}
        {!heatmapMode && (
          <mesh geometry={beamGeom} position={[0, beamDist, 0]}>
            <meshBasicMaterial
              ref={beamMatRef}
              color={'#fde68a'}
              transparent
              opacity={0.55}
              toneMapped={false}
            />
          </mesh>
        )}
      </group>
    </group>
  )
}

function Antennas() {
  return (
    <>
      <PhasedArray pos={[BUS.w / 2 + 0.001, 0.15, 0.2]} rotY={Math.PI / 2} />
      <PhasedArray pos={[BUS.w / 2 + 0.001, -0.15, -0.2]} rotY={Math.PI / 2} />
      <PhasedArray pos={[-BUS.w / 2 - 0.001, 0.15, -0.2]} rotY={-Math.PI / 2} />
      <PhasedArray pos={[-BUS.w / 2 - 0.001, -0.15, 0.2]} rotY={-Math.PI / 2} />
      <WhipAntenna />
    </>
  )
}

function PhasedArray({ pos, rotY }: { pos: [number, number, number]; rotY: number }) {
  const heatmapMode = useStore((s) => s.heatmapMode)
  const heatmapMat = useMemo(() => makeSatHeatmapMaterial('antennaPatch'), [])
  const hoverHandlers = useSatHeatmapHover()
  return (
    <group
      position={pos}
      rotation={[0, rotY, 0]}
      userData={{ heatmapLabel: 'PHASED ARRAY', satHeatmapMat: heatmapMat }}
      {...hoverHandlers}
    >
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.01, 0.18, 0.18]} />
        {heatmapMode ? (
          <primitive object={heatmapMat} attach="material" />
        ) : (
          <meshStandardMaterial color={SLATE_700} emissive={'#1e3a5f'} emissiveIntensity={0.3} />
        )}
      </mesh>
    </group>
  )
}

function WhipAntenna() {
  const heatmapMode = useStore((s) => s.heatmapMode)
  const heatmapMat = useMemo(() => makeSatHeatmapMaterial('whip'), [])
  const hoverHandlers = useSatHeatmapHover()
  return (
    <group
      position={[0, BUS.h / 2 + 0.18, -BUS.d / 2 + 0.1]}
      userData={{ heatmapLabel: 'WHIP ANTENNA', satHeatmapMat: heatmapMat }}
      {...hoverHandlers}
    >
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[0.01, 0.01, 0.36, 8]} />
        {heatmapMode ? (
          <primitive object={heatmapMat} attach="material" />
        ) : (
          <meshStandardMaterial color={SLATE_500} />
        )}
      </mesh>
    </group>
  )
}

function Thrusters() {
  const heatmapMode = useStore((s) => s.heatmapMode)
  const heatmapMat = useMemo(() => makeSatHeatmapMaterial('thruster'), [])
  const hoverHandlers = useSatHeatmapHover()
  const positions: [number, number, number][] = [
    [BUS.w / 2 - 0.05, BUS.h / 2 - 0.05, -BUS.d / 2 - 0.04],
    [-BUS.w / 2 + 0.05, BUS.h / 2 - 0.05, -BUS.d / 2 - 0.04],
    [BUS.w / 2 - 0.05, -BUS.h / 2 + 0.05, -BUS.d / 2 - 0.04],
    [-BUS.w / 2 + 0.05, -BUS.h / 2 + 0.05, -BUS.d / 2 - 0.04],
  ]
  return (
    <>
      {positions.map((p, i) => (
        <group
          key={i}
          position={p}
          rotation={[Math.PI / 2, 0, 0]}
          userData={{ heatmapLabel: `THRUSTER ${i + 1}`, satHeatmapMat: heatmapMat }}
          {...hoverHandlers}
        >
          <mesh castShadow receiveShadow>
            <coneGeometry args={[0.04, 0.08, 12, 1, true]} />
            {heatmapMode ? (
              <primitive object={heatmapMat} attach="material" />
            ) : (
              <meshStandardMaterial color={SLATE_500} side={THREE.DoubleSide} />
            )}
          </mesh>
        </group>
      ))}
    </>
  )
}

function StatusLED() {
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (ref.current) {
      const pulse = 0.6 + Math.sin(clock.elapsedTime * 2.4) * 0.4
      ;(ref.current.material as THREE.MeshBasicMaterial).opacity = pulse
    }
  })
  return (
    <mesh ref={ref} position={[BUS.w / 2 + 0.002, BUS.h / 2 - 0.1, BUS.d / 2 - 0.1]}>
      <sphereGeometry args={[0.025, 12, 12]} />
      <meshBasicMaterial color={ACCENT_COLOR} transparent toneMapped={false} />
    </mesh>
  )
}

// ─────────────────────────────────────────────────────────────────────────
// Sat-24 — shadowed-rad design components.
// ─────────────────────────────────────────────────────────────────────────

// One consolidated double-sided fin per wing, parented inside the wing's
// rotating group so it inherits the per-frame sun-tracking X rotation. The
// fin sits at a 1.0-unit standoff below the wing's underside (anti-sun face
// after rotation) — far enough that the wing-to-radiator gap reads as a
// designed mechanical layout, not a fused panel.
//
// The fin is supported by a V-truss anchored at the wing yoke (rotation
// pivot at the wing root). Both struts pivot with the wing, so the join to
// the main arm stays at the wing's rotation axis and never moves.
//
// Visual story: both faces of the box are emissive (the shader runs
// per-fragment cosθ against world normal), so each face independently rejects
// heat — that's the "double-sided fin" win. Combined with the shadowed-rad
// material config (sunGainC = 5 vs baseline's 35), the fin reads distinctly
// cooler than the wing fronts in heatmap mode.
//
// The simulate coupler identifies radiator materials by the uniquely-non-zero
// uInletBoostC uniform and overrides their uBaseC with the phase-aware
// radiatorMeanC each frame; we keep uInletBoostC > 0 so slider behavior
// carries over.
function YokeMountedRadiators({ side }: { side: 'port' | 'starboard' }) {
  const heatmapMode = useStore((s) => s.heatmapMode)
  const hoverHandlers = useSatHeatmapHover()
  const sat = useSceneSat()
  const setShadingFactor = useStore((s) => s.setShadingFactor)

  const simActive = useSimStore((s) => s.active)
  const simExt = useSimStore((s) => s.params.exterior)
  const finW = simActive ? simExt.finW : RAD.w
  const finH = simActive ? simExt.finH : RAD.h
  const finD = simActive ? simExt.finD : RAD.d

  // Box args (X, Y, Z) → (finH, finD, finW): long axis along wing span (X),
  // thin axis in wing-local Y, width across chord (Z).
  const bladeGeom = useMemo(
    () => new THREE.BoxGeometry(finH, finD, finW),
    [finH, finD, finW],
  )

  const heatmapMat = useMemo(() => {
    const m = makeSatHeatmapMaterial('liquidRadiatorShadowed' as SatHeatmapKind)
    m.uniforms.uInletBoostC.value = 25
    m.uniforms.uInletY.value = 0
    m.uniforms.uFalloffLen.value = 8.0
    m.uniforms.uChannelAmpC.value = 0
    return m
  }, [])

  useFrame(() => {
    if (!simActive && sat) heatmapMat.uniforms.uBaseC.value = sat.coldTemp + 30
    // Push only this side's wing OBB into the material — the yoke
    // radiator sits inside its own wing's rotating group, so the
    // adjacent wing is irrelevant as an occluder (it can't reach this
    // fin without passing through the bus). One OBB is enough.
    const u = heatmapMat.uniforms
    const own = getWingInverseMatrix(side)
    if (own) {
      ;(u.uWing0InvMat.value as THREE.Matrix4).copy(own)
      u.uWingCount.value = 1
      ;(u.uWingHalfExtents.value as THREE.Vector3).copy(WING_HALF_EXTENTS_BASE)
    } else {
      u.uWingCount.value = 0
    }
  })

  // Inboard direction in wing-local frame: starboard wing's inboard end is at
  // local -X; port wing's inboard end is at +X.
  const inboardSign = side === 'starboard' ? -1 : 1
  // Inboard edge of the wing — also the rotation pivot (yoke). The V-truss
  // anchors here and the radiator's inboard short edge sits directly below.
  const xInboardEnd = inboardSign * (WING.w / 2)
  // Blade center: long axis extends outboard from the inboard edge, so the
  // blade reads as cantilevered off the V-truss.
  const xCenter = xInboardEnd - inboardSign * (finH / 2)
  // 1.0-unit standoff below the wing surface. yOffset puts the blade's
  // center such that its top face sits at Y = -WING.h/2 - STANDOFF.
  const STANDOFF = 1.0
  const yOffset = -WING.h / 2 - STANDOFF - finD / 2

  // V-truss support: two slim struts from the yoke (top vertex at wing
  // surface, chord-center) diverging out to the radiator's two inboard
  // corners (top face of the blade, ±Z). Both struts live in the wing's
  // rotating group, so they pivot with the wing — the top-vertex stays at
  // the rotation axis and visually stays bolted to the main arm.
  const struts = useMemo(() => {
    const top = new THREE.Vector3(xInboardEnd, 0, 0)
    const radTopY = yOffset + finD / 2
    const bots = [
      new THREE.Vector3(xInboardEnd, radTopY, +finW / 2),
      new THREE.Vector3(xInboardEnd, radTopY, -finW / 2),
    ]
    return bots.map((bot) => {
      const dir = new THREE.Vector3().subVectors(bot, top)
      const length = dir.length()
      const mid = new THREE.Vector3().addVectors(top, bot).multiplyScalar(0.5)
      const quat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        dir.clone().normalize(),
      )
      return {
        pos: [mid.x, mid.y, mid.z] as [number, number, number],
        quat: [quat.x, quat.y, quat.z, quat.w] as [number, number, number, number],
        length,
      }
    })
  }, [xInboardEnd, yOffset, finD, finW])
  const STRUT_RADIUS = 0.06
  const strutGeoms = useMemo(
    () => struts.map((s) => new THREE.CylinderGeometry(STRUT_RADIUS, STRUT_RADIUS, s.length, 10)),
    [struts],
  )

  // CPU-side parallel raycasting from the fin's sun-facing face toward the
  // sun. Returns a 0..1 fraction of rays blocked by other sat surfaces —
  // the design's "how effective is the sunshade?" number. Pushed to the
  // store as side-shading; the SatInspector averages across both fins for
  // its readout, and useSimCoupler folds it into radiator load.
  const finRef = useRef<THREE.Mesh>(null)
  const samplePoints = useMemo(
    () => topFaceGridSampler(finH, finD, finW, 100),
    [finH, finD, finW],
  )
  useShadingFactor({
    targetRef: finRef,
    samplePoints,
    throttleFrames: 3,
    onUpdate: (factor) => {
      if (sat) setShadingFactor(`${sat.id}.fin.${side}`, factor)
      // No shader write — visual wing shadow on the fin comes from
      // the per-fragment OBB path. See AA.6.
    },
  })

  const renderMaterial = () =>
    heatmapMode ? (
      <primitive object={heatmapMat} attach="material" />
    ) : (
      <meshStandardMaterial
        color={SLATE_200}
        roughness={0.55}
        metalness={0.2}
        side={THREE.DoubleSide}
      />
    )

  return (
    <group
      userData={{
        heatmapLabel: `RADIATOR · ${side.toUpperCase()} FIN`,
        satHeatmapMat: heatmapMat,
      }}
      {...hoverHandlers}
    >
      {/* Single double-sided fin — both ±Y faces are emissive in the shader. */}
      <mesh
        ref={finRef}
        castShadow
        receiveShadow
        geometry={bladeGeom}
        position={[xCenter, yOffset, 0]}
        userData={{ shadingTarget: true }}
      >
        {renderMaterial()}
      </mesh>
      {/* V-truss support arm — no heatmap material; reads as cool structure. */}
      {struts.map((s, i) => (
        <mesh castShadow receiveShadow
          key={i}
          geometry={strutGeoms[i]}
          position={s.pos}
          quaternion={s.quat}
        >
          <meshStandardMaterial color={SLATE_700} roughness={0.45} metalness={0.5} />
        </mesh>
      ))}
    </group>
  )
}

// Small fittings that occupy the ±Y bus faces the radiators vacate in the
// shadowed-rad design — purely visual, ride the bus heatmap material so they
// don't leave the bus skin reading as bare.
//   +Y: star tracker — short angled cylinder with a darker "lens" disk,
//       mounted near the forward (+Z) end where it'd actually look at stars.
//   -Y: omni antenna — short whip rod with a small ball tip, centered on
//       the bus underside.
function BusFittings() {
  const heatmapMode = useStore((s) => s.heatmapMode)
  const hoverHandlers = useSatHeatmapHover()
  const heatmapMat = useMemo(() => makeSatHeatmapMaterial('bus'), [])

  return (
    <group
      userData={{ heatmapLabel: 'BUS FITTINGS', satHeatmapMat: heatmapMat }}
      {...hoverHandlers}
    >
      {/* Star tracker: ~15 cm angled cylinder near forward end of bus top. */}
      <group position={[0.06, BUS.h / 2 + 0.06, BUS.d / 2 - 0.4]} rotation={[0.25, 0.0, 0.15]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.06, 0.07, 0.15, 16]} />
          {heatmapMode ? (
            <primitive object={heatmapMat} attach="material" />
          ) : (
            <meshStandardMaterial color={SLATE_700} roughness={0.45} metalness={0.5} />
          )}
        </mesh>
        {/* Dark lens disk at the top — reads as the aperture. */}
        <mesh castShadow receiveShadow position={[0, 0.078, 0]}>
          <cylinderGeometry args={[0.058, 0.058, 0.008, 16]} />
          {heatmapMode ? (
            <primitive object={heatmapMat} attach="material" />
          ) : (
            <meshStandardMaterial color={'#0a0e14'} roughness={0.2} metalness={0.6} />
          )}
        </mesh>
      </group>
      {/* Omni antenna: short rod with ball tip, centered on bus bottom. */}
      <group position={[0, -BUS.h / 2 - 0.2, 0]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.4, 8]} />
          {heatmapMode ? (
            <primitive object={heatmapMat} attach="material" />
          ) : (
            <meshStandardMaterial color={SLATE_500} roughness={0.5} metalness={0.4} />
          )}
        </mesh>
        <mesh castShadow receiveShadow position={[0, -0.215, 0]}>
          <sphereGeometry args={[0.028, 12, 12]} />
          {heatmapMode ? (
            <primitive object={heatmapMat} attach="material" />
          ) : (
            <meshStandardMaterial color={SLATE_300} roughness={0.35} metalness={0.45} />
          )}
        </mesh>
      </group>
    </group>
  )
}
