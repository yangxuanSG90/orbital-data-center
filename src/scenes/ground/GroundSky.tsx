import { Billboard, Line, Text } from '@react-three/drei'
import { useMemo } from 'react'
import { GROUND_HORIZON_RADIUS } from '../../sim/constants'

// Visible "horizon" ring + N/E/S/W cardinal labels for orientation. The plan
// originally specified a ring at y = 0, but a 140° perspective FOV only
// covers a 140° cone around the +Y zenith — anything at the literal horizon
// (zenith-angle 90°) sits outside the frame. So we place the ring at
// zenith-angle 65° (well inside the FOV edge) and call that the "horizon"
// for the viewer's purposes. Stations are still positioned in ENU
// coordinates: +Z = north, +X = east, −Z = south, −X = west.

// Camera FOV is 140° vertical; horizontal half-FOV is smaller in portrait
// aspect (~59° vs 70°). Cardinals must sit at zenith-angle < horizontal
// half-FOV or they clip off the side of the frame. 48° gives a safe margin.
const RING_ZENITH_DEG = 60
const LABEL_ZENITH_DEG = 48
const RING_RES = 96

function ringSamples(zenithDeg: number, radius: number, count: number): [number, number, number][] {
  const zenith = (zenithDeg * Math.PI) / 180
  const yr = Math.cos(zenith) * radius
  const horizR = Math.sin(zenith) * radius
  const out: [number, number, number][] = []
  for (let i = 0; i <= count; i++) {
    const a = (i / count) * Math.PI * 2
    out.push([Math.cos(a) * horizR, yr, Math.sin(a) * horizR])
  }
  return out
}

function cardinalPos(zenithDeg: number, radius: number, angleRad: number): [number, number, number] {
  const zenith = (zenithDeg * Math.PI) / 180
  const yr = Math.cos(zenith) * radius
  const horizR = Math.sin(zenith) * radius
  return [Math.cos(angleRad) * horizR, yr, Math.sin(angleRad) * horizR]
}

const CARDINALS = [
  // ENU: +Z = north, +X = east, −Z = south, −X = west.
  // Angles measured around +Y from +X axis (sin/cos of `angleRad` in
  // cardinalPos): +X is 0, +Z is π/2, −X is π, −Z is 3π/2.
  { label: 'N', angle: Math.PI / 2 },
  { label: 'E', angle: 0 },
  { label: 'S', angle: -Math.PI / 2 },
  { label: 'W', angle: Math.PI },
]

export function GroundSky() {
  const ringPoints = useMemo(
    () => ringSamples(RING_ZENITH_DEG, GROUND_HORIZON_RADIUS, RING_RES),
    [],
  )
  const cardinals = useMemo(
    () =>
      CARDINALS.map((c) => ({
        ...c,
        pos: cardinalPos(LABEL_ZENITH_DEG, GROUND_HORIZON_RADIUS, c.angle),
        // Tick: a short radial segment from ring position upward in zenith
        // angle (toward zenith) so it visually anchors the label to the ring.
        tickFrom: cardinalPos(RING_ZENITH_DEG, GROUND_HORIZON_RADIUS, c.angle),
        tickTo: cardinalPos(RING_ZENITH_DEG - 4, GROUND_HORIZON_RADIUS, c.angle),
      })),
    [],
  )

  return (
    <>
      <Line
        points={ringPoints}
        color="#334155"
        lineWidth={1.2}
        transparent
        opacity={0.85}
      />
      {cardinals.map((c) => (
        <group key={c.label}>
          <Line
            points={[c.tickFrom, c.tickTo]}
            color="#334155"
            lineWidth={1.2}
            transparent
            opacity={0.95}
          />
          {/* drei `Text` does NOT auto-face the camera — at +Z it would
              render its back side and appear mirrored. `Billboard` wraps
              it so the glyph always faces the camera at the origin. */}
          <Billboard position={c.pos}>
            <Text
              fontSize={0.9}
              color="#94a3b8"
              anchorX="center"
              anchorY="middle"
              outlineWidth={0.03}
              outlineColor="#03060d"
            >
              {c.label}
            </Text>
          </Billboard>
        </group>
      ))}
    </>
  )
}
