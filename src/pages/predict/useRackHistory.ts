import { useEffect } from 'react'
import { useStore } from '../../store'
import { backfillRackHistory, pushRackSample } from '../../sim/predict'

// Streams every rack's outletTemp + powerDraw into the per-rack history
// buffer at the engine's 1-Hz drift cadence. `tickVersion` increments only
// on a drift step (not every render frame), so subscribing to it keeps the
// history sample rate aligned with the sim, not the UI.
//
// Mount once at the page root; the buffer is a module-level singleton so
// every prediction component reads the same series.
//
// On first mount we backfill ~10 min of synthetic history per rack so the
// chart opens with a populated baseline. backfillRackHistory is a no-op for
// racks that already have samples, so revisiting the page doesn't clobber
// real data accumulated from a prior visit.
export function useRackHistoryDriver(): void {
  useEffect(() => {
    const { racks, simTime } = useStore.getState()
    for (const r of racks) {
      backfillRackHistory(r.id, {
        t: simTime,
        outletTemp: r.outletTemp,
        powerDraw: r.powerDraw,
      })
    }
    const unsub = useStore.subscribe(
      (s) => s.tickVersion,
      () => {
        const { racks, simTime } = useStore.getState()
        for (const r of racks) {
          pushRackSample(r.id, {
            t: simTime,
            outletTemp: r.outletTemp,
            powerDraw: r.powerDraw,
          })
        }
      },
      { fireImmediately: true },
    )
    return unsub
  }, [])
}
