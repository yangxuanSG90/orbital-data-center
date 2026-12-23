import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  computeDerivedAtPhase,
  computeOrbitSweep,
  useSimStore,
} from '../../state/simParams'
import { DEFAULT_SAT_ID } from '../../sim/constants'
import { useSatById } from '../../store'
import { OrbitCycleChart } from './OrbitCycleChart'
// SimulationReportPdf + @react-pdf/renderer are loaded lazily on the first
// Export PDF click (see handleExportPdf below) — they add ~1.4 MB to the JS
// bundle and most page visits never trigger the export. Eager-importing them
// would double the page's first-paint cost for no reason.

// Report modal — collates the current sim parameters + computed equilibrium
// (at the selected orbit phase) + the one-orbit sweep with 24h extrapolation.
// PDF export uses @react-pdf/renderer's imperative `pdf(...).toBlob()` API so
// we keep the rest of the modal as plain React/Tailwind and only pay the
// react-pdf cost when the user hits Export.

export function SimulationReport({ onClose }: { onClose: () => void }) {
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
  const sweep = useMemo(
    () => computeOrbitSweep(params, plane, slot),
    [params, plane, slot],
  )
  const [exporting, setExporting] = useState(false)

  async function handleExportPdf() {
    if (exporting) return
    setExporting(true)
    try {
      // Lazy-load @react-pdf/renderer + the Document component — first click
      // pays a ~1.4 MB chunk fetch; subsequent clicks are instant (HTTP cache
      // + ES module cache). The button shows "Exporting…" during the fetch
      // so the user knows the click registered.
      const [{ pdf }, { SimulationReportPdf, defaultPdfFilename }] = await Promise.all([
        import('@react-pdf/renderer'),
        import('./SimulationReportPdf'),
      ])
      const generatedAt = new Date()
      const blob = await pdf(
        <SimulationReportPdf
          params={params}
          derived={d}
          sweep={sweep}
          phase={phase}
          generatedAt={generatedAt}
          satId={satId}
          plane={plane}
          slot={slot}
        />,
      ).toBlob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = defaultPdfFilename(generatedAt)
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      // Revoke after a tick so the browser has time to start the download
      // — Safari is finicky about same-frame revokes.
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      console.error('[SimulationReport] PDF export failed', err)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-bg/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-[640px] overflow-y-auto border border-border bg-bg shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-border bg-bg/60 px-4 py-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-muted">
              Report
            </div>
            <h2 className="font-mono text-[16px] tracking-wider text-line">
              Simulation result
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportPdf}
              disabled={exporting}
              className={`border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider ${
                exporting
                  ? 'border-border bg-bg/40 text-muted opacity-60'
                  : 'border-border bg-bg/40 text-muted hover:text-line hover:border-line'
              }`}
              title="Export the current simulation parameters + equilibrium as a PDF report"
            >
              {exporting ? 'Exporting…' : 'Export PDF ⤓'}
            </button>
            <button
              onClick={onClose}
              className="border border-border bg-bg/40 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted hover:text-line hover:border-line"
            >
              Close ✕
            </button>
          </div>
        </header>

        <div className="space-y-5 p-4">
          {/* Equilibrium summary at the top — the headline number. */}
          <section>
            <SectionTitle title={`Equilibrium · phase ${(phase * 360).toFixed(0)}°`} />
            <div className="grid grid-cols-3 gap-3">
              <StatCard label="Q generated" value={d.qItKw.toFixed(1)} unit="kW" />
              <StatCard label="Q dissipated" value={d.qDissipatedKw.toFixed(1)} unit="kW" />
              <StatCard
                label="Bottleneck"
                value={d.bottleneck.toUpperCase()}
                accent={d.excessKw > 0.1 ? 'warn' : 'ok'}
              />
              <StatCard label="Equip mean" value={d.equipmentMeanC.toFixed(1)} unit="°C" />
              <StatCard label="Rad mean" value={d.radiatorMeanC.toFixed(1)} unit="°C" />
              <StatCard label="ΔT excess" value={d.deltaTexcessC.toFixed(1)} unit="°C"
                accent={d.deltaTexcessC > 1 ? 'warn' : 'ok'} />
            </div>
          </section>

          {/* Heat budget bar — visual share of generated vs dissipated. */}
          <section>
            <SectionTitle title="Heat budget" />
            <HeatBudgetBar
              qIt={d.qItKw}
              qPump={d.qPumpMaxKw}
              qChiller={d.qChillerKw}
              qRad={d.qRadKw}
              bottleneck={d.bottleneck}
            />
          </section>

          {/* Orbit cycle — one orbit is the repeating unit; daily totals are
              extrapolated (×16 identical orbits). */}
          <section>
            <SectionTitle title="Orbit cycle" />
            <OrbitCycleChart sweep={sweep} currentPhase={phase} plane={plane} slot={slot} height={140} showLegend />
            <div className="mt-3">
              <KVTable rows={[
                ['Equipment min / mean / max', `${sweep.minEquipC.toFixed(1)} / ${sweep.meanEquipC.toFixed(1)} / ${sweep.maxEquipC.toFixed(1)} °C`],
                ['Radiator min / mean / max', `${sweep.minRadC.toFixed(1)} / ${sweep.meanRadC.toFixed(1)} / ${sweep.maxRadC.toFixed(1)} °C`],
                ['Worst-case phase', `${(sweep.worstPhase * 360).toFixed(0)}°`],
                ['Eclipse fraction', `${(sweep.eclipseFrac * 100).toFixed(0)} % of orbit`],
                ['Battery min SoC', `${sweep.batteryMinSocPct.toFixed(0)} %`],
                ['Power budget', sweep.powerSustainable ? 'Sustainable (orbit net ≥ 0)' : 'DEFICIT — load exceeds generation'],
              ]} />
            </div>
          </section>

          <section>
            <SectionTitle title="24h totals (16 orbits)" />
            <KVTable rows={[
              ['Heat rejected', `${sweep.kwhRejectedPerDay.toFixed(0)} kWh / day`],
              ['PV generated', `${sweep.kwhGeneratedPerDay.toFixed(0)} kWh / day`],
              ['Eclipse time', `${sweep.eclipseMinPerDay.toFixed(0)} min / day`],
              ['Time above setpoint', `${sweep.minAboveSetpointPerDay.toFixed(0)} min / day`],
            ]} />
          </section>

          {/* Parameter dumps. */}
          <section>
            <SectionTitle title="Exterior parameters" />
            <KVTable rows={[
              ['Fin W × H × D', `${params.exterior.finW.toFixed(2)} × ${params.exterior.finH.toFixed(1)} × ${params.exterior.finD.toFixed(3)} m`],
              ['Profile', params.exterior.profile],
              ['Ribs', `${params.exterior.ribCount} × base ${params.exterior.ribBase.toFixed(2)} m × depth ${params.exterior.ribDepth.toFixed(2)} m`],
              ['Inlet port', `${params.exterior.inletPortMm} mm`],
              ['Channels', `${params.exterior.channelCount} × ${params.exterior.channelWidthMm.toFixed(1)} × ${params.exterior.channelDepthMm.toFixed(2)} mm`],
              ['Effective area', `${d.areaM2.toFixed(2)} m² (×${d.surfaceMult.toFixed(2)} multiplier)`],
            ]} />
          </section>

          <section>
            <SectionTitle title="Interior parameters" />
            <KVTable rows={[
              ['IT load', `${params.interior.rackCount} racks × ${params.interior.serversPerRack} servers × ${params.interior.wattsPerServer} W`],
              ['Compressor', `${params.interior.compressorKw.toFixed(1)} kW (nominal COP ${params.interior.chillerCopNominal.toFixed(1)})`],
              ['Pump', `${params.interior.pumpKw.toFixed(1)} kW · ${params.interior.pumpCapacityLps.toFixed(2)} L/s`],
              ['Battery', `${params.interior.batteryCapacityKwh} kWh`],
              ['Effective flow', `${d.flowEffectiveLps.toFixed(3)} L/s`],
              ['Load fraction', `${(d.loadFrac * 100).toFixed(0)} %`],
              ['Effective COP', `${d.copEffective.toFixed(2)}`],
            ]} />
          </section>
        </div>
      </div>
    </div>
  )
}

function SectionTitle({ title }: { title: string }) {
  return (
    <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-muted">
      {title}
    </div>
  )
}

function StatCard({ label, value, unit, accent }: {
  label: string; value: string; unit?: string; accent?: 'ok' | 'warn'
}) {
  return (
    <div className={`border px-3 py-2 ${accent === 'warn' ? 'border-crit bg-crit/10' : 'border-border bg-bg/40'}`}>
      <div className="font-mono text-[10px] uppercase tracking-wider text-muted">{label}</div>
      <div className="mt-1 font-mono text-[15px] text-line tabular-nums">
        {value}
        {unit ? <span className="ml-1 text-[10px] text-muted">{unit}</span> : null}
      </div>
    </div>
  )
}

function HeatBudgetBar({ qIt, qPump, qChiller, qRad, bottleneck }: {
  qIt: number; qPump: number; qChiller: number; qRad: number;
  bottleneck: 'pump' | 'chiller' | 'radiator'
}) {
  const max = Math.max(qIt, qPump, qChiller, qRad, 1)
  const rows: { name: string; value: number; isBn: boolean }[] = [
    { name: 'Generated',     value: qIt,      isBn: false },
    { name: 'Pump max',      value: qPump,    isBn: bottleneck === 'pump' },
    { name: 'Chiller cap',   value: qChiller, isBn: bottleneck === 'chiller' },
    { name: 'Radiator cap',  value: qRad,     isBn: bottleneck === 'radiator' },
  ]
  return (
    <div className="space-y-1.5">
      {rows.map((r) => (
        <div key={r.name} className="flex items-center gap-2">
          <div className="w-24 shrink-0 font-mono text-[10px] uppercase tracking-wider text-muted">
            {r.name}
          </div>
          <div className="h-3 flex-1 border border-border bg-bg/40">
            <div
              className={`h-full ${r.isBn ? 'bg-accent' : 'bg-line/40'}`}
              style={{ width: `${(r.value / max) * 100}%` }}
            />
          </div>
          <div className="w-16 shrink-0 text-right font-mono text-[10px] text-line tabular-nums">
            {r.value.toFixed(1)} kW
          </div>
        </div>
      ))}
    </div>
  )
}

function KVTable({ rows }: { rows: [string, string][] }) {
  return (
    <div className="border border-border">
      {rows.map(([k, v], i) => (
        <div
          key={k}
          className={`flex justify-between gap-2 px-3 py-1.5 font-mono text-[11px] ${
            i % 2 === 0 ? 'bg-bg/40' : 'bg-bg/20'
          }`}
        >
          <span className="text-muted">{k}</span>
          <span className="text-line">{v}</span>
        </div>
      ))}
    </div>
  )
}
