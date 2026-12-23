import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useStore } from '../../store'
import { LatLonGrid } from './LatLonGrid'
import { Continents } from './Continents'
import { LandFill } from './LandFill'
import { Atmosphere } from './Atmosphere'
import { EARTH_RADIUS, SCENE_SUN_DIR_VEC } from '../../sim/constants'

// Earth day/night shader. World-space normal · sun-direction → smoothstep
// across the terminator. Day side lifts to slate-700; night side stays at
// the deep-blue base. The mesh sits inside the rotating Earth group, but we
// transform normals by modelMatrix so the lit hemisphere stays fixed
// relative to the sun (only continents/grid rotate visually).
const SUN_DIR_NORMALIZED = new THREE.Vector3(...SCENE_SUN_DIR_VEC).normalize()

function makeEarthDayNightMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: SUN_DIR_NORMALIZED.clone() },
      // Slate-900 base — matches the space-void bg so the night side reads
      // as "Earth disappears into the dark".
      uNightColor: { value: new THREE.Color('#0a1730') },
      // Slate-400 — bold lift, clear hemispheric split readable at any zoom.
      // Continents (drawn on top in slate-300) still pop against both halves.
      uDayColor: { value: new THREE.Color('#94a3b8') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      void main() {
        // modelMatrix carries the Earth group's rotation; transforming the
        // mesh-local normal by it gives a normal in fixed scene space.
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uNightColor;
      uniform vec3 uDayColor;
      varying vec3 vWorldNormal;
      void main() {
        float diffuse = dot(normalize(vWorldNormal), normalize(uSunDir));
        // Smoothstep across ~20° (sin(20°)≈0.34): -0.1 fully night, +0.25 fully day.
        float lit = smoothstep(-0.10, 0.25, diffuse);
        vec3 col = mix(uNightColor, uDayColor, lit);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
}

const onEarthClick = (e: { stopPropagation: () => void }) => {
  e.stopPropagation()
  useStore.getState().setSelection({ satId: null, groundStationId: null })
}

// The Earth: dark sphere base + lat/lon grid + continent outlines + atmospheric rim glow.
// The whole group rotates with the store's `earthRotation` so ground stations and
// continents stay locked to the surface.
export function Globe() {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    if (ref.current) ref.current.rotation.y = useStore.getState().earthRotation
  })
  const dayNightMat = useMemo(() => makeEarthDayNightMaterial(), [])
  return (
    <>
      <group ref={ref}>
        {/* Ocean sphere — day side gets a slate-700 lift, night side stays at
            the deep-blue base. Lit hemisphere is fixed to the sun direction,
            so the terminator stays put as the Earth surface rotates beneath. */}
        <mesh onClick={onEarthClick} material={dayNightMat}>
          <sphereGeometry args={[EARTH_RADIUS, 64, 64]} />
        </mesh>
        <LandFill radius={EARTH_RADIUS} />
        <LatLonGrid radius={EARTH_RADIUS} />
        <Continents radius={EARTH_RADIUS} />
      </group>
      <Atmosphere radius={EARTH_RADIUS} />
    </>
  )
}
