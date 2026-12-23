import type { ThreeEvent } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { useStore } from '../../store'
import { sampleSatTempC } from './satHeatmapMaterial'

// Module-scope scratch so we don't allocate a Vector3 on every pointer move.
// Event dispatch is single-threaded so reusing this is safe.
const scratchNormal = new THREE.Vector3()

// Pointer handlers for any satellite surface that participates in the heatmap.
// Reads the component's ShaderMaterial from userData.satHeatmapMat so the
// sampled temp uses that component's tuned baseC / sunGainC.
export function useSatHeatmapHover(): {
  onPointerMove?: (e: ThreeEvent<PointerEvent>) => void
  onPointerOut?: (e: ThreeEvent<PointerEvent>) => void
} {
  const heatmapMode = useStore((s) => s.heatmapMode)
  return useMemo(() => {
    if (!heatmapMode) return {}
    return {
      onPointerMove: (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        const mat = e.eventObject.userData?.satHeatmapMat as
          | THREE.ShaderMaterial
          | undefined
        const label =
          (e.eventObject.userData?.heatmapLabel as string | undefined) ?? 'SAT-23'
        if (!mat || !e.face) return
        // Transform the face's object-local normal to world space. The sat
        // model has only rotation+translation transforms (no scaling), so
        // transformDirection (upper 3x3 of matrixWorld) is exact for normals.
        scratchNormal.copy(e.face.normal).transformDirection(e.object.matrixWorld).normalize()
        const tempC = sampleSatTempC(mat, e.point, scratchNormal)
        useStore.getState().setHeatmapHover({
          clientX: e.clientX,
          clientY: e.clientY,
          tempC,
          label,
        })
      },
      onPointerOut: (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        useStore.getState().setHeatmapHover(null)
      },
    }
  }, [heatmapMode])
}
