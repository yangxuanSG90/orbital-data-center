import { useMemo } from 'react'
import * as THREE from 'three'
import { mesh } from 'topojson-client'
import worldData from 'world-atlas/countries-50m.json'
import type { Topology, GeometryCollection } from 'topojson-specification'
import { latLonToXyz } from '../../sim/geo'

// Two-tier outline:
//   coastlines (exterior arcs, a === b)  → slate-300 bright
//   country borders (interior arcs, a !== b) → slate-500 faint
// Uses world-atlas 50m for smoother detail (~250KB but worth it for
// recognizable country shapes at globe zoom).
export function Continents({ radius }: { radius: number }) {
  const { coastGeom, borderGeom } = useMemo(() => {
    const topology = worldData as unknown as Topology<{ countries: GeometryCollection }>

    const buildLineGeometry = (filter: (a: unknown, b: unknown) => boolean, offset: number) => {
      const multi = mesh(topology, topology.objects.countries, filter) as {
        type: 'MultiLineString'
        coordinates: [number, number][][]
      }
      const segments: number[] = []
      const r = radius * offset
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
      coastGeom: buildLineGeometry((a, b) => a === b, 1.0015),
      borderGeom: buildLineGeometry((a, b) => a !== b, 1.001),
    }
  }, [radius])

  return (
    <>
      <lineSegments geometry={coastGeom}>
        <lineBasicMaterial color="#cbd5e1" transparent opacity={0.85} />
      </lineSegments>
      <lineSegments geometry={borderGeom}>
        <lineBasicMaterial color="#64748b" transparent opacity={0.4} />
      </lineSegments>
    </>
  )
}
