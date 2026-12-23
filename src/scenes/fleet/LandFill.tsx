import { useMemo } from 'react'
import * as THREE from 'three'
import { feature } from 'topojson-client'
import earcut from 'earcut'
import worldData from 'world-atlas/countries-50m.json'
import type { Topology, GeometryCollection } from 'topojson-specification'
import { latLonToXyz } from '../../sim/geo'

// Triangulated land polygons projected onto the globe. Renders one mesh per
// continent fill, sitting slightly below the outline radius so the slate-300
// continent outlines remain crisply visible on top.
//
// Earcut treats the polygons as planar in lon/lat space, then we project the
// triangulated vertices onto the sphere. Polygons that pre-cross the
// antimeridian in the source dataset are usually already split.
export function LandFill({ radius }: { radius: number }) {
  const geom = useMemo(() => {
    const topology = worldData as unknown as Topology<{ countries: GeometryCollection }>
    const collection = feature(topology, topology.objects.countries) as unknown as {
      features: {
        geometry:
          | { type: 'Polygon'; coordinates: [number, number][][] }
          | { type: 'MultiPolygon'; coordinates: [number, number][][][] }
      }[]
    }

    const positions: number[] = []
    const r = radius * 0.999 // sit just under the outline radius

    for (const feat of collection.features) {
      const g = feat.geometry
      const polygons: [number, number][][][] =
        g.type === 'Polygon' ? [g.coordinates] : g.coordinates

      for (const polygon of polygons) {
        const outer = polygon[0]
        const holes = polygon.slice(1)

        // Build flat [lon, lat, lon, lat, …] for earcut + remember hole-index boundaries.
        const flat: number[] = []
        for (const [lon, lat] of outer) flat.push(lon, lat)
        const holeIndices: number[] = []
        for (const hole of holes) {
          holeIndices.push(flat.length / 2)
          for (const [lon, lat] of hole) flat.push(lon, lat)
        }

        const triangles = earcut(flat, holeIndices, 2)
        // Pre-project every unique vertex onto the sphere once.
        const sphereVerts: number[] = []
        const vertCount = flat.length / 2
        for (let i = 0; i < vertCount; i++) {
          const lon = flat[i * 2]
          const lat = flat[i * 2 + 1]
          const [x, y, z] = latLonToXyz(lat, lon, r)
          sphereVerts.push(x, y, z)
        }
        for (let i = 0; i < triangles.length; i++) {
          const idx = triangles[i]
          positions.push(
            sphereVerts[idx * 3],
            sphereVerts[idx * 3 + 1],
            sphereVerts[idx * 3 + 2],
          )
        }
      }
    }

    const out = new THREE.BufferGeometry()
    out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    out.computeVertexNormals()
    return out
  }, [radius])

  return (
    <mesh geometry={geom}>
      <meshStandardMaterial
        color="#1e293b"
        emissive="#1e293b"
        emissiveIntensity={0.25}
        roughness={0.85}
        metalness={0.05}
      />
    </mesh>
  )
}
