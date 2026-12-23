import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { TopBar } from './ui/TopBar'
import { ContextPanel } from './ui/ContextPanel'
import { InspectorPanel } from './ui/InspectorPanel'
import { SceneCanvas } from './scenes/SceneCanvas'
import { useSimTick } from './sim/tick'
import { useGlobalKeys } from './hooks/useGlobalKeys'
import { KeymapOverlay } from './ui/KeymapOverlay'
import { HeatmapTooltip } from './ui/HeatmapTooltip'
import { CollapsibleColumn } from './ui/CollapsibleColumn'
import { GROUND_STATIONS } from './sim/constants'

const LEFT_KEY  = 'orbitaldc.shell.left.collapsed.v1'
const RIGHT_KEY = 'orbitaldc.shell.right.collapsed.v1'

function readBool(key: string): boolean {
  try { return localStorage.getItem(key) === '1' } catch { return false }
}
function writeBool(key: string, v: boolean) {
  try { localStorage.setItem(key, v ? '1' : '0') } catch { /* ignore */ }
}

export function App() {
  useSimTick()
  useGlobalKeys()
  const [leftCollapsed, setLeftCollapsed] = useState(() => readBool(LEFT_KEY))
  const [rightCollapsed, setRightCollapsed] = useState(() => readBool(RIGHT_KEY))
  // Ground-route validity guard. Hooks (useNavigate) inside the R3F Canvas
  // tree don't reliably reach the router context, so the redirect lives here
  // — above SceneCanvas — instead of inside GroundScene. Called before any
  // early returns; the conditional return happens further down so the hook
  // order stays stable across renders.
  const location = useLocation()

  useEffect(() => { writeBool(LEFT_KEY, leftCollapsed) }, [leftCollapsed])
  useEffect(() => { writeBool(RIGHT_KEY, rightCollapsed) }, [rightCollapsed])

  // [ toggles left panel, ] toggles right. Ignored while typing in inputs.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === '[') { e.preventDefault(); setLeftCollapsed(v => !v) }
      if (e.key === ']') { e.preventDefault(); setRightCollapsed(v => !v) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const leftCol  = leftCollapsed  ? '32px' : '280px'
  const rightCol = rightCollapsed ? '32px' : '360px'

  const groundMatch = location.pathname.match(/^\/ground\/([^/]+)/)
  if (groundMatch && !GROUND_STATIONS.some((g) => g.id === groundMatch[1])) {
    return <Navigate to="/fleet" replace />
  }

  return (
    <div className="flex h-full w-full flex-col bg-bg text-line">
      <TopBar />
      <div
        className="grid min-h-0 flex-1 gap-3 p-3"
        style={{
          gridTemplateColumns: `${leftCol} 1fr ${rightCol}`,
          // Without an explicit row, CSS Grid sizes the row to the tallest
          // child (= the satellite list at ~1500px), forcing SceneCanvas
          // and Inspector to overflow the viewport. minmax(0,1fr) caps the
          // row at the available flex height (~672px on a 720vh viewport).
          gridTemplateRows: 'minmax(0, 1fr)',
        }}
      >
        <CollapsibleColumn
          side="left"
          collapsed={leftCollapsed}
          onToggle={() => setLeftCollapsed(v => !v)}
        >
          <ContextPanel />
        </CollapsibleColumn>
        <SceneCanvas>
          <Outlet />
        </SceneCanvas>
        <CollapsibleColumn
          side="right"
          collapsed={rightCollapsed}
          onToggle={() => setRightCollapsed(v => !v)}
        >
          <InspectorPanel />
        </CollapsibleColumn>
      </div>
      <KeymapOverlay />
      <HeatmapTooltip />
    </div>
  )
}
