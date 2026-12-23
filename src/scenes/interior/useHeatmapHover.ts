import type { ThreeEvent } from '@react-three/fiber'
import { useMemo } from 'react'
import { useStore } from '../../store'
import { sampleHeatmapTempC } from './heatmapMaterial'

// Pointer handlers for any equipment group that participates in the heatmap.
// Returns no handlers when heatmapMode is off, so meshes stay non-interactive
// in normal mode and OrbitControls drag isn't blocked by hover hits.
//
// The handlers stopPropagation so when nested groups are layered (rack chassis
// wraps slot panels, etc.) only the innermost surface fires — otherwise hovers
// would fire repeatedly as the event bubbles up.
export function useHeatmapHover(): {
  onPointerMove?: (e: ThreeEvent<PointerEvent>) => void
  onPointerOut?: (e: ThreeEvent<PointerEvent>) => void
} {
  const heatmapMode = useStore((s) => s.heatmapMode)
  return useMemo(() => {
    if (!heatmapMode) return {}
    return {
      onPointerMove: (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        const tempC = sampleHeatmapTempC(e.point)
        // Per-group label lives in userData.heatmapLabel — each rack, plate,
        // battery, downlink, and PDU sets its own. Falls back gracefully if
        // a future caller forgets to label.
        const label =
          (e.eventObject.userData?.heatmapLabel as string | undefined) ?? 'EQUIPMENT'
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
