import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { eclipseFractionRef } from './satTransform'

// Eclipse-gated fill light + HDR environment intensity. Both used to be
// static and kept the sat visibly lit even when it was geometrically in
// Earth's umbra. Now both scale with (1 - eclipseFraction):
//
//   - Ambient light: provides faint blue earthshine fill. Scales to a
//     ~10% floor in full umbra (residual scatter from Earth's night side).
//   - scene.environmentIntensity: the HDR city preset gives the gold MLI
//     bus + glossy materials specular reflections. In space there's no
//     "sky" to reflect; the HDR is purely cinematic. In eclipse we drop
//     it to ~5% (just enough to keep specular highlights from looking
//     totally flat) so the sat reads as actually dark.
const BASE_AMBIENT_I = 0.18
const AMBIENT_FLOOR = 0.10
const BASE_ENV_I = 1.0
const ENV_FLOOR = 0.05

export function EclipsedAmbient() {
  const ref = useRef<THREE.AmbientLight>(null)
  const scene = useThree((s) => s.scene)
  useFrame(() => {
    const f = eclipseFractionRef.current
    const lit = 1 - f
    const a = ref.current
    if (a) a.intensity = BASE_AMBIENT_I * (lit + AMBIENT_FLOOR * f)
    // three R150+ supports scene.environmentIntensity as a global scalar
    // for the HDR contribution; cheaper than walking every material.
    ;(scene as THREE.Scene & { environmentIntensity?: number }).environmentIntensity =
      BASE_ENV_I * (lit + ENV_FLOOR * f)
  })
  return <ambientLight ref={ref} intensity={BASE_AMBIENT_I} color={'#7aa3ff'} />
}
