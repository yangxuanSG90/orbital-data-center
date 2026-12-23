import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mesh as topoMesh } from 'topojson-client'
import worldData from 'world-atlas/countries-50m.json'
import type { Topology, GeometryCollection } from 'topojson-specification'
import { latLonToXyz } from '../../sim/geo'
import { EXTERIOR_EARTH_R } from '../../sim/constants'
import { satWorldPositionRef } from './satTransform'

// Earth at world origin in the exterior scene. Phase DD relocated this from
// a backdrop at (0, −54, 0) — sat-at-origin model with cosmetic sun rotation
// — to a true inertial-frame model: Earth here, sat orbits at radius
// EXTERIOR_ORBIT_R, sun direction fixed in world. Visual radius unchanged
// (30u — same asset, same country lines, same atmospheric rim) so the
// scaled-up scene reuses everything but the position.
// Slow Y-rotation kept for "Earth spinning" cue at the cosmetic rate that
// useGlobalDay / ground tracks already use elsewhere — orbital eclipse
// behavior is independent of Earth's own spin.
const EARTH_R = EXTERIOR_EARTH_R
const SCROLL_RATE = 0.012 // rad / sec

export function EarthBackdrop() {
  const group = useRef<THREE.Group>(null)
  // Outer group handles the floating-origin translation; inner group keeps
  // its cosmetic Y-spin independent.
  const outerRef = useRef<THREE.Group>(null)

  // Dark sphere base.
  const baseMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#0b1220', roughness: 1, metalness: 0 }),
    [],
  )

  // Two-tier outlines: bright coastlines + faint country borders.
  const { coastGeom, borderGeom } = useMemo(() => {
    const topology = worldData as unknown as Topology<{ countries: GeometryCollection }>
    const buildLine = (filter: (a: unknown, b: unknown) => boolean, offset: number) => {
      const multi = topoMesh(topology, topology.objects.countries, filter) as {
        type: 'MultiLineString'
        coordinates: [number, number][][]
      }
      const segments: number[] = []
      const r = EARTH_R * offset
      for (const line of multi.coordinates) {
        for (let i = 0; i < line.length - 1; i++) {
          const a = line[i]
          const b = line[i + 1]
          const pa = latLonToXyz(a[1], a[0], r)
          const pb = latLonToXyz(b[1], b[0], r)
          segments.push(pa[0], pa[1], pa[2], pb[0], pb[1], pb[2])
        }
      }
      const geom = new THREE.BufferGeometry()
      geom.setAttribute('position', new THREE.Float32BufferAttribute(segments, 3))
      return geom
    }
    return {
      coastGeom: buildLine((a, b) => a === b, 1.0015),
      borderGeom: buildLine((a, b) => a !== b, 1.001),
    }
  }, [])

  // Lat/lon grid every 30°.
  const gridGeom = useMemo(() => {
    const segments: number[] = []
    const segCount = 96
    const r = EARTH_R
    const pushArc = (fn: (t: number) => THREE.Vector3) => {
      for (let i = 0; i < segCount; i++) {
        const a = fn(i / segCount)
        const b = fn((i + 1) / segCount)
        segments.push(a.x, a.y, a.z, b.x, b.y, b.z)
      }
    }
    for (const lat of [-60, -30, 0, 30, 60]) {
      const phi = (lat * Math.PI) / 180
      const rp = r * Math.cos(phi)
      const y = r * Math.sin(phi)
      pushArc((t) => {
        const lambda = t * 2 * Math.PI
        return new THREE.Vector3(rp * Math.cos(lambda), y, -rp * Math.sin(lambda))
      })
    }
    for (let lonDeg = 0; lonDeg < 360; lonDeg += 30) {
      const lambda = (lonDeg * Math.PI) / 180
      pushArc((t) => {
        const phi = -Math.PI / 2 + t * Math.PI
        return new THREE.Vector3(
          r * Math.cos(phi) * Math.cos(lambda),
          r * Math.sin(phi),
          -r * Math.cos(phi) * Math.sin(lambda),
        )
      })
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(segments, 3))
    return g
  }, [])

  // Atmospheric rim glow.
  const atmoMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color('#cbd5e1') },
          uPower: { value: 2.5 },
          uIntensity: { value: 1.4 },
        },
        vertexShader: /* glsl */ `
          #include <common>
          #include <logdepthbuf_pars_vertex>
          varying vec3 vNormalW;
          varying vec3 vPositionW;
          void main() {
            vNormalW = normalize(normalMatrix * normal);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vPositionW = -mv.xyz;
            gl_Position = projectionMatrix * mv;
            #include <logdepthbuf_vertex>
          }
        `,
        fragmentShader: /* glsl */ `
          #include <common>
          #include <logdepthbuf_pars_fragment>
          uniform vec3 uColor;
          uniform float uPower;
          uniform float uIntensity;
          varying vec3 vNormalW;
          varying vec3 vPositionW;
          void main() {
            #include <logdepthbuf_fragment>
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

  useFrame(({ clock }) => {
    if (group.current) group.current.rotation.y = clock.elapsedTime * SCROLL_RATE
    // Floating origin: Earth's canonical center is at world (0,0,0); the
    // sat orbits to canonicalSatPos in inertial frame. Under floating
    // origin we keep the sat at render (0,0,0) and translate Earth by
    // -canonicalSatPos, which keeps render-frame coords near the sat
    // small (sat-fragment shaders survive) while still depicting the
    // canonical geometry.
    if (outerRef.current) {
      const s = satWorldPositionRef.current
      outerRef.current.position.set(-s.x, -s.y, -s.z)
    }
  })

  return (
    <group ref={outerRef}>
      <group ref={group}>
        <mesh material={baseMat}>
          <sphereGeometry args={[EARTH_R, 64, 64]} />
        </mesh>
        <lineSegments geometry={coastGeom}>
          <lineBasicMaterial color={'#cbd5e1'} transparent opacity={0.6} />
        </lineSegments>
        <lineSegments geometry={borderGeom}>
          <lineBasicMaterial color={'#64748b'} transparent opacity={0.3} />
        </lineSegments>
        <lineSegments geometry={gridGeom}>
          <lineBasicMaterial color={'#334155'} transparent opacity={0.35} />
        </lineSegments>
      </group>
      <mesh material={atmoMat} scale={EARTH_R * 1.05}>
        <sphereGeometry args={[1, 64, 64]} />
      </mesh>
    </group>
  )
}
