import { useStore } from '../store'

// Slide-in panel listing keyboard shortcuts. Toggled by `?`. Dims the scene
// behind it via a translucent backdrop. Click backdrop or press Esc/? to dismiss.
const KEYS: { key: string; label: string }[] = [
  { key: '1', label: 'Fleet view' },
  { key: '2', label: 'Satellite view (SAT-23)' },
  { key: '3', label: 'Interior view' },
  { key: '4', label: 'Ground view (NYC default)' },
  { key: 'S', label: 'Simulation page (SAT-23)' },
  { key: 'P', label: 'Thermal Prediction page (SAT-23)' },
  { key: 'M', label: 'AutoMaintenance page (SAT-23)' },
  { key: 'G', label: 'Open ground view of selected station' },
  { key: 'E', label: 'Toggle assemble / explode' },
  { key: 'H', label: 'Toggle heatmap (sat / interior)' },
  { key: 'Esc', label: 'Step up one level' },
  { key: 'Space', label: 'Pause / resume sim' },
  { key: 'R', label: 'Reset camera to default' },
  { key: '?', label: 'Toggle this overlay' },
]

export function KeymapOverlay() {
  const open = useStore((s) => s.keymapOpen)
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-bg/40 backdrop-blur-[2px]"
      onClick={() => useStore.setState({ keymapOpen: false })}
    >
      <aside
        className="relative h-full w-[340px] border-l border-border bg-surface/95 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted">Help</div>
            <h2 className="font-sans text-[18px] text-line">Keyboard shortcuts</h2>
          </div>
          <button
            className="border border-border px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-muted hover:bg-bg/80 hover:text-line"
            onClick={() => useStore.setState({ keymapOpen: false })}
          >
            close
          </button>
        </div>
        <ul className="space-y-2.5">
          {KEYS.map((k) => (
            <li key={k.key} className="flex items-center justify-between gap-4">
              <span className="text-[12px] text-line">{k.label}</span>
              <kbd className="rounded-none border border-border bg-bg px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider text-line">
                {k.key}
              </kbd>
            </li>
          ))}
        </ul>
        <p className="mt-6 border-t border-border pt-4 text-[10px] uppercase tracking-wider text-muted">
          Click anywhere outside to dismiss.
        </p>
      </aside>
    </div>
  )
}
