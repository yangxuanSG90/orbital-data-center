import { useMemo } from 'react'
import * as THREE from 'three'

// Thin slate-300 Fresnel rim glow on the limb of the Earth.
// Implemented as a back-facing sphere slightly larger than Earth, with a
// shader that emits intensity proportional to (1 - dot(normal, viewDir))^p.
export function Atmosphere({ radius }: { radius: number }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color('#cbd5e1') },
          uPower: { value: 3.0 },
          uIntensity: { value: 1.1 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vNormalW;
          varying vec3 vPositionW;
          void main() {
            vNormalW = normalize(normalMatrix * normal);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vPositionW = -mv.xyz;
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform float uPower;
          uniform float uIntensity;
          varying vec3 vNormalW;
          varying vec3 vPositionW;
          void main() {
            float fres = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vPositionW))), uPower);
            gl_FragColor = vec4(uColor * uIntensity, fres);
          }
        `,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )

  return (
    <mesh material={material} scale={radius * 1.08}>
      <sphereGeometry args={[1, 64, 64]} />
    </mesh>
  )
}
