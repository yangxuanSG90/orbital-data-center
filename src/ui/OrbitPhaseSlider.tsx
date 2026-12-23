import { useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { useStore, useSatById } from '../store'
import { ORBITAL_PERIOD_S, DEFAULT_SAT_ID } from '../sim/constants'
import { findEclipseWindow, umbraFraction } from '../sim/umbra'

// Per-sat orbital-phase slider. Phase is 0..1; what "lit" vs "eclipsed"
// means depends on which sat we're showing. The label band and the ⏾
// glyph position both come from the umbra window for THIS plane/slot
// (Phase GG) — pre-GG used hardcoded phase 0.5 = eclipse, which was a lie
// for any plane except plane 2 slot 2.
//
// Default: phase derives from simTime → slider oscillates automatically as
// the sat orbits. When the user grabs the thumb, an override snaps in and
// the slider value is locked to whatever they drag to. Press AUTO to clear
// the override and resume.

export function OrbitPhaseSlider() {
  const override = useStore((s) => s.orbitPhaseOverride)
  const setOverride = useStore((s) => s.setOrbitPhaseOverride)
  // Subscribe to simTime via a derived selector. Reduces to a 1/360-resolution
  // value so the component only re-renders when the displayed integer-degree
  // value would change — roughly 4× per orbit-second, calm enough for HUD.
  const liveDegInt = useStore((s) =>
    Math.round((((s.simTime / ORBITAL_PERIOD_S) % 1) + 1) % 1 * 360),
  )
  const phase = override ?? (liveDegInt / 360)
  const isManual = override !== null
  const degrees = Math.round(phase * 360)
  // Resolve the live sat to drive the per-sat umbra window.
  const { id: routeId } = useParams<{ id: string }>()
  const satId = routeId ? `SAT-${routeId.padStart(2, '0')}` : DEFAULT_SAT_ID
  const sat = useSatById(satId)
  const plane = sat?.plane ?? 0
  const slot = sat?.slot ?? 0
  const window = useMemo(() => findEclipseWindow(plane, slot), [plane, slot])
  // Subsolar (full sun, sat's "warmest" position) — for circular orbits it's
  // opposite the eclipse arc, so eclipse-window's mid ±0.5 lands on it.
  const subsolarPhase = window ? (window.mid + 0.5) % 1 : 0
  const eclipsePhase = window?.mid ?? 0.5
  // Build the tick list dynamically. Eclipse glyph only appears for orbits
  // that actually eclipse.
  const TICKS: Array<{ at: number; glyph: string; label: string }> = [
    { at: subsolarPhase, glyph: '☀', label: 'Subsolar' },
  ]
  if (window) TICKS.push({ at: eclipsePhase, glyph: '⏾', label: 'Eclipse' })
  // Three discrete label states — Subsolar / Daylit / Eclipse — driven by
  // the same umbra check the heatmap shader uses, so the slider's text
  // can't disagree with the rendered sat. Threshold 0.5 on the
  // smoothstepped umbra fraction → Eclipse. Otherwise: Subsolar within
  // 5% of subsolar phase, else Daylit.
  const eclF = umbraFraction(plane, slot, phase)
  const distToSubsolar = Math.min(
    Math.abs(phase - subsolarPhase),
    Math.abs(phase - subsolarPhase + 1),
    Math.abs(phase - subsolarPhase - 1),
  )
  const phaseLabel = eclF > 0.5
    ? 'Eclipse'
    : distToSubsolar < 0.05
      ? 'Subsolar'
      : 'Daylit'
  const inSun = phaseLabel !== 'Eclipse'

  return (
    <section>
      <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-wider text-muted">
        <span>Orbit phase</span>
        <button
          onClick={() => setOverride(isManual ? null : phase)}
          className={`border px-2 py-0.5 font-mono ${
            isManual
              ? 'border-accent bg-accent/10 text-line'
              : 'border-border bg-bg/40 text-muted hover:text-line hover:border-line'
          }`}
          title={isManual ? 'Resume auto-oscillation' : 'Lock to current phase'}
        >
          {isManual ? 'Manual ●' : 'Auto'}
        </button>
      </div>
      <div className="border border-border bg-bg/40 px-3 py-2">
        <div className="mb-1 flex items-baseline justify-between">
          <span className={`font-mono text-[16px] tabular ${inSun ? 'text-line' : 'text-amber-400'}`}>
            {degrees}°
          </span>
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
            {phaseLabel}
          </span>
        </div>
        <div className="relative h-6 select-none">
          {/* Tick row — positions reflect THIS sat's umbra window (Phase GG).
              ⏾ glyph is absent for full-sun orbits. */}
          <div className="absolute inset-x-0 top-0 h-3 font-mono text-[11px] text-muted pointer-events-none">
            {TICKS.map((t) => (
              <span
                key={t.glyph}
                title={t.label}
                className="absolute -translate-x-1/2"
                style={{ left: `${t.at * 100}%` }}
              >
                {t.glyph}
              </span>
            ))}
          </div>
          {/* Eclipse-band shading on the track, behind the slider thumb. */}
          {window && (
            <div className="pointer-events-none absolute inset-x-0 bottom-1 h-1">
              {(() => {
                const bands: Array<{ left: number; width: number }> = []
                if (window.exit > window.entry) {
                  bands.push({ left: window.entry * 100, width: (window.exit - window.entry) * 100 })
                } else {
                  bands.push({ left: window.entry * 100, width: (1 - window.entry) * 100 })
                  bands.push({ left: 0, width: window.exit * 100 })
                }
                return bands.map((b, i) => (
                  <div
                    key={i}
                    className="absolute h-1 bg-slate-600/60"
                    style={{ left: `${b.left}%`, width: `${b.width}%` }}
                  />
                ))
              })()}
            </div>
          )}
          {/* Slider input — overlays the tick row visually */}
          <input
            type="range"
            min={0}
            max={1000}
            step={1}
            value={Math.round(phase * 1000)}
            onChange={(e) => setOverride(Number(e.target.value) / 1000)}
            onDoubleClick={() => setOverride(null)}
            title="Drag to scrub orbit phase · double-click to resume auto"
            className="absolute inset-x-0 bottom-0 h-4 w-full cursor-pointer appearance-none bg-transparent
                       [&::-webkit-slider-runnable-track]:h-1
                       [&::-webkit-slider-runnable-track]:bg-border
                       [&::-webkit-slider-thumb]:appearance-none
                       [&::-webkit-slider-thumb]:h-3
                       [&::-webkit-slider-thumb]:w-3
                       [&::-webkit-slider-thumb]:-translate-y-1
                       [&::-webkit-slider-thumb]:rounded-none
                       [&::-webkit-slider-thumb]:bg-accent
                       [&::-moz-range-track]:h-1
                       [&::-moz-range-track]:bg-border
                       [&::-moz-range-thumb]:h-3
                       [&::-moz-range-thumb]:w-3
                       [&::-moz-range-thumb]:rounded-none
                       [&::-moz-range-thumb]:bg-accent
                       [&::-moz-range-thumb]:border-0"
          />
        </div>
        <div className="mt-1 font-mono text-[10px] text-muted">
          {isManual ? 'Drag · or double-click to resume auto' : 'Auto-orbiting · drag to scrub'}
        </div>
      </div>
    </section>
  )
}
