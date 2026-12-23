import { Suspense } from 'react'
import { Environment } from '@react-three/drei'
import { Starfield } from './fleet/Starfield'
import { SatelliteModel } from './sat/SatelliteModel'
import { EarthBackdrop } from './sat/EarthBackdrop'
import { EclipsedAmbient } from './sat/EclipsedAmbient'
import { SatCamera } from './sat/SatCamera'
import { Sun } from './sat/Sun'
import { SunLight } from './sat/SunLight'
import { UmbraCylinder } from './sat/UmbraCylinder'

export function SatScene() {
  return (
    <>
      {/* Faint blue earthshine fill, gated by eclipse fraction so the sat
          actually goes dark in Earth's umbra. ~10% floor kept as a residual
          night-side earthshine signal. */}
      <EclipsedAmbient />
      {/* Sun directional light + shadow map — position tracks the per-frame
          effective sun direction so the shadow of the wing actually falls on
          the radiator behind it. See SunLight for the shadow-camera setup. */}
      <SunLight />
      {/* HDR environment map → the gold MLI surface picks up real reflections,
          which is what makes the "glossy" treatment actually read as glossy. */}
      <Suspense fallback={null}>
        <Environment preset="city" background={false} />
      </Suspense>
      <Starfield count={500} radius={50} />
      <EarthBackdrop />
      <UmbraCylinder />
      <Sun />
      <SatelliteModel />
      <SatCamera />
    </>
  )
}
