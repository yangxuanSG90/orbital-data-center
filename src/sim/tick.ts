import { useEffect } from 'react'
import { useStore } from '../store'

// Single shared RAF loop. Mounted once at app root.
// Dispatches `tick(deltaMs)` to the store on every frame; the store internally
// throttles 1 Hz sparkline samples using its own accumulator.
export function useSimTick() {
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const tick = useStore.getState().tick

    function frame(now: number) {
      const dt = Math.min(50, now - last) // cap dt to 50ms (slow-frame safety)
      last = now
      tick(dt)
      raf = requestAnimationFrame(frame)
    }

    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])
}

// Note: keyboard handling moved to src/hooks/useGlobalKeys.ts (Phase G).
