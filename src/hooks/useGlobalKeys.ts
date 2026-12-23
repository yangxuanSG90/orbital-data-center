import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useStore } from '../store'
import { useWarpNavigate } from '../transitions/useWarpNavigate'
import { DEFAULT_SAT_ID } from '../sim/constants'
import { cameraResetRegistry } from '../scenes/cameraReset'

// Default satellite id stripped to its numeric segment ('SAT-23' → '23')
const DEFAULT_SAT_NUM = DEFAULT_SAT_ID.split('-')[1] ?? '23'

// All global keyboard shortcuts. Mounted once at app root.
// Ignores input elements so typing in the fleet selector doesn't trigger
// navigation.
export function useGlobalKeys() {
  const warpNavigate = useWarpNavigate()
  const loc = useLocation()

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return

      // Some browsers report '?' as e.key directly; on US keyboards it requires Shift+/
      if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
        e.preventDefault()
        useStore.setState((s) => ({ keymapOpen: !s.keymapOpen }))
        return
      }

      if (e.code === 'Space') {
        e.preventDefault()
        useStore.getState().togglePause()
        return
      }

      // Close keymap on Esc takes priority.
      if (e.key === 'Escape') {
        const open = useStore.getState().keymapOpen
        if (open) {
          useStore.setState({ keymapOpen: false })
          return
        }
        // Step up one level.
        if (loc.pathname.includes('/interior')) {
          warpNavigate(`/sat/${DEFAULT_SAT_NUM}`)
        } else if (loc.pathname.startsWith('/sat')) {
          warpNavigate('/fleet')
        } else if (loc.pathname.startsWith('/ground')) {
          warpNavigate('/fleet')
        }
        return
      }

      if (e.key === '1') {
        warpNavigate('/fleet')
        return
      }
      if (e.key === '2') {
        warpNavigate(`/sat/${DEFAULT_SAT_NUM}`)
        return
      }
      if (e.key === '3') {
        warpNavigate(`/sat/${DEFAULT_SAT_NUM}/interior`)
        return
      }
      if (e.key === '4') {
        // Ground view of the currently-selected station, or NYC as the default.
        const sid = useStore.getState().selection.groundStationId ?? 'NYC'
        warpNavigate(`/ground/${sid}`)
        return
      }
      if (e.key === 's' || e.key === 'S') {
        // Simulation page for SAT-23 (consistent with '2'/'3' always targeting
        // the default sat). Works from any route.
        warpNavigate(`/sat/${DEFAULT_SAT_NUM}/simulate`)
        return
      }
      if (e.key === 'p' || e.key === 'P') {
        warpNavigate(`/sat/${DEFAULT_SAT_NUM}/predict`)
        return
      }
      if (e.key === 'm' || e.key === 'M') {
        warpNavigate(`/sat/${DEFAULT_SAT_NUM}/automaintenance`)
        return
      }
      if (e.key === 'g' || e.key === 'G') {
        // Quick-open: on fleet/sat views with a station selected, jump
        // straight to its ground view. On the ground route, exit back to
        // fleet (mirrors how `e` toggles assemble/explode inside interior).
        if (loc.pathname.startsWith('/ground')) {
          warpNavigate('/fleet')
        } else {
          const sid = useStore.getState().selection.groundStationId
          if (sid) warpNavigate(`/ground/${sid}`)
        }
        return
      }

      if (e.key === 'e' || e.key === 'E') {
        if (loc.pathname.includes('/interior')) {
          useStore.getState().toggleExploded()
        }
        return
      }

      if (e.key === 'h' || e.key === 'H') {
        // Heatmap toggle works in both interior and sat views — they share the
        // same store flag, the active scene reads it.
        if (loc.pathname.includes('/interior') || loc.pathname.startsWith('/sat')) {
          useStore.getState().toggleHeatmap()
        }
        return
      }

      if (e.key === 'r' || e.key === 'R') {
        cameraResetRegistry.current?.()
        return
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [warpNavigate, loc.pathname])
}
