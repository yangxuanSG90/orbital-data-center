import { useStore } from '../store'
import {
  HEATMAP_RANGES,
  HEATMAP_SCHEMES,
  type HeatmapRangeKey,
  type HeatmapScheme,
} from '../state/heatmapSettings'

// Inline two-dropdown row sitting under the Heatmap toggle button. Lets the
// user pick a color scheme (Thermal RWC / Grayscale / Inferno) and a
// temperature range (±50 / ±150 / Full). Changes are pushed into every live
// material immediately and persisted to localStorage.
//
// Visible only while heatmapMode is on so the row doesn't add chrome to the
// inspector when irrelevant — matches the same hide-when-off pattern the
// legend uses in SceneCanvas.

// `showRenderMode` exposes the Temp / Solar flux toggle. The live SAT view
// keeps the toggle in its dedicated InspectorPanel section, so we leave it
// off by default here; the simulate page passes it in so users picking an
// orbit can see flux on the rebound sat without navigating to /sat/N.
export function HeatmapSettings({
  showRenderMode = false,
}: { showRenderMode?: boolean } = {}) {
  const heatmapMode = useStore((s) => s.heatmapMode)
  const scheme = useStore((s) => s.heatmapScheme)
  const rangeKey = useStore((s) => s.heatmapRangeKey)
  const renderMode = useStore((s) => s.satHeatmapRenderMode)
  const setRenderMode = useStore((s) => s.setSatHeatmapRenderMode)
  if (!heatmapMode) return null
  return (
    <div className="flex flex-col gap-1.5">
      {showRenderMode && (
        <div className="flex gap-2">
          <button
            onClick={() => setRenderMode('temp')}
            className={`flex-1 border px-2 py-1.5 font-mono text-[10px] uppercase tracking-wider hover:bg-bg/60 ${renderMode === 'temp' ? 'border-line bg-bg/60 text-line' : 'border-border bg-bg/40 text-muted'}`}
          >
            Temp
          </button>
          <button
            onClick={() => setRenderMode('flux')}
            className={`flex-1 border px-2 py-1.5 font-mono text-[10px] uppercase tracking-wider hover:bg-bg/60 ${renderMode === 'flux' ? 'border-line bg-bg/60 text-line' : 'border-border bg-bg/40 text-muted'}`}
          >
            Solar flux
          </button>
        </div>
      )}
      <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-muted">
        <label className="w-12 shrink-0">Palette</label>
        <select
          value={scheme}
          onChange={(e) => useStore.getState().setHeatmapScheme(e.target.value as HeatmapScheme)}
          className="flex-1 border border-border bg-bg/60 px-2 py-1 font-mono text-[11px] tracking-wider text-line outline-none hover:bg-bg/80 focus:border-line"
        >
          {(Object.keys(HEATMAP_SCHEMES) as HeatmapScheme[]).map((k) => (
            <option key={k} value={k}>
              {HEATMAP_SCHEMES[k].label}
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-muted">
        <label className="w-12 shrink-0">Range</label>
        <select
          value={rangeKey}
          onChange={(e) => useStore.getState().setHeatmapRange(e.target.value as HeatmapRangeKey)}
          className="flex-1 border border-border bg-bg/60 px-2 py-1 font-mono text-[11px] tracking-wider text-line outline-none hover:bg-bg/80 focus:border-line"
        >
          {(Object.keys(HEATMAP_RANGES) as HeatmapRangeKey[]).map((k) => (
            <option key={k} value={k}>
              {HEATMAP_RANGES[k].label}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
