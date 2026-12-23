import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useWarpNavigate } from '../transitions/useWarpNavigate'
import { useRackHistoryDriver } from './predict/useRackHistory'
import { ExpandWrap, PanelChip } from './predict/primitives'
import { Hall3DPanel } from './predict/Hall3DPanel'
import { RackElev2D } from './predict/RackElev2D'
import { NodalDiagram } from './predict/NodalDiagram'
import { PredictionCharts } from './predict/PredictionCharts'
import { WarningRibbon } from './predict/WarningRibbon'

// Thermal Prediction page — 4 windows over the sat-23 thermal chain:
//   - 3D heatmap (toggleable interior / exterior + Now / T+5min)
//   - 2D rack elevation (2 rows × 6 racks × 8 slots)
//   - 1D nodal topology (power + thermal bands)
//   - Prediction charts (recharts: per-rack outletTemp forecast + PFLOPS gap)
//
// Layout: 3 top panels (each toggleable + expandable to fullscreen) over a
// wider bottom projection panel. ExpandWrap preserves React state across expand/collapse
// so the 3D scene + 1D zoom + chart hover all survive a full-screen pop.

type ExpandedPanel = 'hall3d' | 'rack2d' | 'nodal' | 'proj' | null
type RowPanel = 'hall3d' | 'rack2d' | 'nodal'

export function ThermalPrediction() {
  // Stream per-rack samples into the prediction history at the engine's
  // 1-Hz tick. Must mount before any panel reads `getRackHistory`.
  useRackHistoryDriver()

  const { id } = useParams<{ id: string }>()
  const warp = useWarpNavigate()
  const backTo = id ? `/sat/${id}` : '/fleet'
  const [picked, setPicked] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<ExpandedPanel>(null)
  const [visible, setVisible] = useState<Set<RowPanel>>(
    () => new Set<RowPanel>(['hall3d', 'rack2d', 'nodal']),
  )

  // ESC collapses any expanded panel.
  useEffect(() => {
    if (!expanded) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expanded])

  const togglePanel = (p: RowPanel) =>
    setVisible((prev) => {
      const next = new Set(prev)
      if (next.has(p)) {
        if (next.size > 1) next.delete(p) // never hide all three
      } else {
        next.add(p)
      }
      return next
    })

  const isAnyExpanded = expanded !== null

  return (
    <div className="h-[calc(100vh-3rem)] flex flex-col gap-3 p-3 relative">
      <WarningRibbon onPick={setPicked} />

      {/* ── TOP ROW — 3D · 2D · 1D ── */}
      <div className="flex flex-col gap-2 min-h-0" style={{ flex: '1 1 60%' }}>
        <div className="flex items-center gap-1.5 px-0.5 shrink-0">
          <button
            onClick={() => warp(backTo)}
            className="px-2.5 h-7 rounded-sm border border-border bg-bg/40 text-muted hover:text-line hover:border-line font-mono text-[11px] uppercase tracking-wide inline-flex items-center gap-1.5"
            title={`Back to ${id ? `SAT-${id}` : 'fleet'}`}
          >
            <span>←</span>
            <span>Back to {id ? `SAT-${id}` : 'fleet'}</span>
          </button>
          <span className="h-5 w-px bg-border mx-1" />
          <div className="text-[10px] uppercase tracking-wider text-muted mr-1 font-mono">
            Panels
          </div>
          <PanelChip
            label="3D"
            sub="model"
            active={visible.has('hall3d')}
            onClick={() => togglePanel('hall3d')}
          />
          <PanelChip
            label="2D"
            sub="racks"
            active={visible.has('rack2d')}
            onClick={() => togglePanel('rack2d')}
          />
          <PanelChip
            label="1D"
            sub="topology"
            active={visible.has('nodal')}
            onClick={() => togglePanel('nodal')}
          />
          <span className="ml-2 text-[10px] text-muted font-mono">
            {visible.size} of 3 visible · scroll ↔ if narrow
          </span>
        </div>

        <div className="flex-1 min-h-0 flex gap-3 overflow-x-auto overflow-y-hidden">
          {/* 3D */}
          <ExpandWrap active={expanded === 'hall3d'} hidden={!visible.has('hall3d')}>
            <Hall3DPanel
              expanded={expanded === 'hall3d'}
              onToggleExpand={() =>
                setExpanded(expanded === 'hall3d' ? null : 'hall3d')
              }
            />
          </ExpandWrap>

          {/* 2D rack elevation */}
          <ExpandWrap active={expanded === 'rack2d'} hidden={!visible.has('rack2d')}>
            <RackElev2D
              highlightRackId={picked}
              onPickRack={setPicked}
              expanded={expanded === 'rack2d'}
              onToggleExpand={() =>
                setExpanded(expanded === 'rack2d' ? null : 'rack2d')
              }
            />
          </ExpandWrap>

          {/* 1D nodal */}
          <ExpandWrap active={expanded === 'nodal'} hidden={!visible.has('nodal')}>
            <NodalDiagram
              highlightRackId={picked}
              onPickRack={setPicked}
              expanded={expanded === 'nodal'}
              onToggleExpand={() =>
                setExpanded(expanded === 'nodal' ? null : 'nodal')
              }
            />
          </ExpandWrap>
        </div>
      </div>

      {/* ── BOTTOM — projections ── */}
      <ExpandWrap active={expanded === 'proj'} bottomCell>
        <PredictionCharts
          highlightRackId={picked}
          onPick={setPicked}
          expanded={expanded === 'proj'}
          onToggleExpand={() => setExpanded(expanded === 'proj' ? null : 'proj')}
        />
      </ExpandWrap>

      {/* Backdrop behind any expanded panel */}
      {isAnyExpanded && (
        <div
          className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[1px]"
          onClick={() => setExpanded(null)}
        />
      )}
    </div>
  )
}
