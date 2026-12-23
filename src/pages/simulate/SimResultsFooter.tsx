import { useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { DEFAULT_SAT_ID } from '../../sim/constants'
import { useSatById } from '../../store'
import {
  computeDerivedAtPhase,
  computeOrbitSweep,
  useSimStore,
} from '../../state/simParams'
import { OrbitCycleChart } from './OrbitCycleChart'

// Sticky results block at the bottom of the right panel. Two layers:
//   1. Instantaneous equilibrium at the selected orbit phase (updates with
//      both the parameter sliders and the phase slider).
//   2. Orbit-cycle summary: mini phase chart + min/max envelope + battery
//      min SoC + extrapolated 24h totals.
// Bottleneck name is highlighted red when there's excess heat; battery
// row flips red when the orbit is power-unsustainable.

const BOTTLENECK_LABEL: Record<'pump' | 'chiller' | 'radiator', string> = {
  pump:     'Pump',
  chiller:  'Chiller',
  radiator: 'Radiator',
}

export function SimResultsFooter() {
  const params = useSimStore((s) => s.params)
  const phase = useSimStore((s) => s.phase)
  const selectedOrbit = useSimStore((s) => s.selectedOrbit)
  const { id: routeId } = useParams<{ id: string }>()
  const satId =
    selectedOrbit?.satId ?? (routeId ? `SAT-${routeId.padStart(2, '0')}` : DEFAULT_SAT_ID)
  const routedSat = useSatById(satId)
  const plane = routedSat?.plane ?? 0
  const slot = routedSat?.slot ?? 0
  const d = computeDerivedAtPhase(params, plane, slot, phase)
  // 64-sample sweep is trivial math; memo on (params, plane, slot) — phase
  // moves the marker, not the curves; plane/slot change the eclipse window.
  const sweep = useMemo(
    () => computeOrbitSweep(params, plane, slot),
    [params, plane, slot],
  )

  return (
    <div className="border-t border-border bg-bg/60 p-4">
      <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-muted">
        Equilibrium · phase {(phase * 360).toFixed(0)}°
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 font-mono text-[11px] tabular-nums">
        <Row label="Q gen" value={d.qItKw.toFixed(1)} unit="kW" />
        <Row label="Q out" value={d.qDissipatedKw.toFixed(1)} unit="kW" />
        <Row label="Equip mean" value={d.equipmentMeanC.toFixed(1)} unit="°C" />
        <Row label="Rad mean" value={d.radiatorMeanC.toFixed(1)} unit="°C" />
        <Row label="PV gen" value={d.pvGenKw.toFixed(1)} unit="kW" />
        <Row label="Net pwr" value={d.netPowerKw.toFixed(1)} unit="kW" />
      </div>
      <div className="mt-3 flex items-baseline justify-between border-t border-border pt-2">
        <span className="text-[10px] uppercase tracking-wider text-muted">Bottleneck</span>
        <span
          className={`font-mono text-[12px] uppercase tracking-wider ${
            d.excessKw > 0.1 ? 'text-crit' : 'text-line'
          }`}
        >
          {BOTTLENECK_LABEL[d.bottleneck]}
          {d.excessKw > 0.1 ? `  +${d.excessKw.toFixed(1)} kW excess` : '  ◌ headroom'}
        </span>
      </div>

      {/* Orbit-cycle summary. */}
      <div className="mt-3 border-t border-border pt-2">
        <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-muted">
          Orbit cycle
        </div>
        <OrbitCycleChart sweep={sweep} currentPhase={phase} plane={plane} slot={slot} height={110} />
        <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 font-mono text-[11px] tabular-nums">
          <Row
            label="Equip min/max"
            value={`${sweep.minEquipC.toFixed(1)} / ${sweep.maxEquipC.toFixed(1)}`}
            unit="°C"
          />
          <Row
            label="Rad min/max"
            value={`${sweep.minRadC.toFixed(1)} / ${sweep.maxRadC.toFixed(1)}`}
            unit="°C"
          />
        </div>
        <div className="mt-1.5 flex items-baseline justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
            Battery min SoC
          </span>
          <span
            className={`font-mono text-[12px] uppercase tracking-wider tabular-nums ${
              sweep.powerSustainable ? 'text-line' : 'text-crit'
            }`}
          >
            {sweep.batteryMinSocPct.toFixed(0)}%
            {sweep.powerSustainable ? '  ◌ sustainable' : '  ● deficit'}
          </span>
        </div>
        {/* 24h extrapolation — identical orbits all day, so daily totals are
            mean-power × 24h. */}
        <div className="mt-1.5 border-t border-border pt-1.5 font-mono text-[10px] uppercase tracking-wider text-muted">
          24h · {sweep.kwhRejectedPerDay.toFixed(0)} kWh rejected ·{' '}
          {sweep.kwhGeneratedPerDay.toFixed(0)} kWh gen · {sweep.eclipseMinPerDay.toFixed(0)} min
          eclipse
        </div>
      </div>
    </div>
  )
}

function Row({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <span className="text-[10px] uppercase tracking-wider text-muted">{label}</span>
      <span className="text-line">
        {value}
        {unit ? <span className="ml-0.5 text-muted">{unit}</span> : null}
      </span>
    </div>
  )
}
