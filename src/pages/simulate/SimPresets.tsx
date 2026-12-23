import { PRESET_LABELS, PRESET_SLOTS, useSimStore, type PresetSlot } from '../../state/simParams'

// Preset selector row. Session-scoped per Phase R spec: Default is read-only;
// Custom 1/2/3 are user-editable slots that can be overwritten with the
// current params via the Save button. Slots persist for the page lifetime;
// reload starts fresh with all 4 = Default.

export function SimPresets() {
  const activePreset = useSimStore((s) => s.activePreset)
  const loadPreset = useSimStore((s) => s.loadPreset)
  const savePresetFromCurrent = useSimStore((s) => s.savePresetFromCurrent)
  const resetToDefault = useSimStore((s) => s.resetToDefault)

  return (
    <div className="border-b border-border p-3">
      <div className="mb-2 flex items-baseline justify-between">
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
          Presets
        </span>
        <button
          onClick={resetToDefault}
          className="font-mono text-[10px] uppercase tracking-wider text-muted hover:text-line"
        >
          Reset →
        </button>
      </div>
      <div className="grid grid-cols-4 gap-1">
        {PRESET_SLOTS.map((slot) => (
          <button
            key={slot}
            onClick={() => loadPreset(slot)}
            className={`border px-2 py-1.5 font-mono text-[10px] uppercase tracking-wider ${
              activePreset === slot
                ? 'border-accent bg-accent/10 text-line'
                : 'border-border bg-bg/40 text-muted hover:text-line hover:border-line'
            }`}
          >
            {PRESET_LABELS[slot]}
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1">
        {PRESET_SLOTS.filter((s) => s !== 'default').map((slot) => (
          <button
            key={slot}
            onClick={() => savePresetFromCurrent(slot as PresetSlot)}
            className="border border-border bg-bg/40 px-2 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted hover:text-line hover:border-line"
            title={`Save current params as ${PRESET_LABELS[slot]}`}
          >
            Save → {PRESET_LABELS[slot].replace('Custom ', 'C')}
          </button>
        ))}
      </div>
    </div>
  )
}
