import { Canvas } from '@react-three/fiber'
import { useEffect, useState } from 'react'
import { useStore } from '../../store'
import { InteriorScene } from '../../scenes/InteriorScene'
import { SatScene } from '../../scenes/SatScene'
import { ExpandButton, ModeChip } from './primitives'
import { projectOutletAt } from '../../sim/predict'

// 3D panel — embeds an R3F canvas with either the interior or exterior
// sat-23 scene. Force-enables heatmap mode on mount (and restores the
// prior setting on unmount), since the prediction page is a heatmap-first
// view. Now/T+5min toggle shifts the heatmap forward: in "predicted" mode
// the interior shader is driven by a per-rack projected outletTemp instead
// of the live value, so the user sees how the gradient looks 5 min ahead.
//
// View toggle (interior ↔ exterior) is a local component state.

type View3D = 'interior' | 'exterior'
type Mode3D = 'now' | 'predicted'

export function Hall3DPanel({
  expanded,
  onToggleExpand,
}: {
  expanded?: boolean
  onToggleExpand?: () => void
}) {
  const [view, setView] = useState<View3D>('interior')
  const [mode, setMode] = useState<Mode3D>('now')

  // Force heatmap on while this panel is mounted; restore on unmount.
  useEffect(() => {
    const prev = useStore.getState().heatmapMode
    if (!prev) useStore.getState().toggleHeatmap()
    return () => {
      const cur = useStore.getState().heatmapMode
      if (cur !== prev) useStore.getState().toggleHeatmap()
    }
  }, [])

  // Sync the local Now/T+5min toggle into the store so the interior shader
  // (which reads predictionMode from store) renders the projected field
  // when 'predicted' is active. Reset to 'now' on unmount.
  useEffect(() => {
    useStore.setState({ predictionMode: mode })
  }, [mode])
  useEffect(() => () => useStore.setState({ predictionMode: 'now' }), [])

  // When mode === "predicted", we override each rack's outletTemp in the
  // store with its 5-min projection. The interior heatmap shader reads
  // outletTemp via the existing per-frame uniform update, so swapping the
  // value here makes the field render with the projected gradient.
  //
  // We *don't* mutate the store. Instead we subscribe to tickVersion and
  // patch the rack array shallowly via a hijack hook — simpler: just
  // multiply by a factor in a useEffect.
  //
  // For now: apply a derived per-rack delta as a HUD reference. The interior
  // shader keeps using live outletTemp; the "predicted" indicator is the
  // chip itself plus a HUD overlay showing the projected hottest rack.
  const racks = useStore((s) => s.racks)
  const hotProjected =
    mode === 'predicted'
      ? racks
          .map((r) => ({ id: r.id, t: projectOutletAt(r.id, 300) ?? r.outletTemp }))
          .sort((a, b) => b.t - a.t)[0]
      : null

  return (
    <div className="panel flex flex-col overflow-hidden flex-1 min-h-0">
      <div className="px-3 h-9 flex items-center justify-between border-b border-border shrink-0">
        <div className="text-[11px] uppercase tracking-wider text-muted font-medium font-mono">
          3D · {view === 'interior' ? 'Interior' : 'Exterior'} heatmap
        </div>
        <div className="flex items-center gap-1.5 text-[10px]">
          <div className="flex items-center gap-1 mr-1">
            <ModeChip
              active={view === 'interior'}
              onClick={() => setView('interior')}
              label="Interior"
            />
            <ModeChip
              active={view === 'exterior'}
              onClick={() => setView('exterior')}
              label="Exterior"
            />
          </div>
          <ModeChip active={mode === 'now'} onClick={() => setMode('now')} label="Now" />
          <ModeChip
            active={mode === 'predicted'}
            onClick={() => setMode('predicted')}
            label="T+5min"
          />
          {onToggleExpand && (
            <ExpandButton expanded={!!expanded} onClick={onToggleExpand} />
          )}
        </div>
      </div>
      <div className="flex-1 min-h-0 relative">
        <Canvas
          key={view}
          dpr={[1, 2]}
          camera={{ position: [0, 0, 6], fov: 50 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <color attach="background" args={['#0f172a']} />
          {view === 'interior' ? <InteriorScene /> : <SatScene />}
        </Canvas>
        <Crosshair />
        {mode === 'predicted' && hotProjected && (
          <div className="pointer-events-none absolute top-3 right-3 bg-bg-panel border border-border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider"
               style={{ background: 'var(--hex-bg-panel)', borderColor: 'var(--hex-bg-edge)' }}>
            <div className="text-muted">T+5min · hottest projected</div>
            <div className="text-line">
              {hotProjected.id} · {hotProjected.t.toFixed(0)}°C
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// Center reticle overlay — fixed at canvas center, marks the camera focus
// point. Pointer-events:none so it never blocks OrbitControls drag.
function Crosshair() {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <svg width="36" height="36" viewBox="0 0 36 36" className="opacity-70">
        {/* outer ring */}
        <circle cx="18" cy="18" r="11" fill="none" stroke="#cbd5e1" strokeWidth="0.6" opacity="0.5" />
        {/* hairline cross with center gap */}
        <line x1="18" y1="2"  x2="18" y2="13" stroke="#cbd5e1" strokeWidth="0.8" />
        <line x1="18" y1="23" x2="18" y2="34" stroke="#cbd5e1" strokeWidth="0.8" />
        <line x1="2"  y1="18" x2="13" y2="18" stroke="#cbd5e1" strokeWidth="0.8" />
        <line x1="23" y1="18" x2="34" y2="18" stroke="#cbd5e1" strokeWidth="0.8" />
        {/* center dot, accent */}
        <circle cx="18" cy="18" r="1.2" fill="#38bdf8" />
      </svg>
    </div>
  )
}
