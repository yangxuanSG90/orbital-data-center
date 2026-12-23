import { useSimStore } from '../../state/simParams'
import { ParamGroup, SliderRow } from './SimControls'

export function InteriorParamsTab({ wide = false }: { wide?: boolean } = {}) {
  const inn = useSimStore((s) => s.params.interior)
  const patch = useSimStore((s) => s.patchInterior)

  const totalKw = (inn.rackCount * inn.serversPerRack * inn.wattsPerServer * 0.96) / 1000

  return (
    <div className={wide ? 'grid grid-cols-2 gap-x-6 gap-y-4 p-4' : 'space-y-4 p-4'}>
      <ParamGroup title="IT load">
        <SliderRow
          label="Rack count"
          value={inn.rackCount}
          min={4} max={24} step={1}
          decimals={0}
          onChange={(v) => patch({ rackCount: Math.round(v) })}
        />
        <SliderRow
          label="Servers / rack"
          value={inn.serversPerRack}
          min={2} max={12} step={1}
          decimals={0}
          onChange={(v) => patch({ serversPerRack: Math.round(v) })}
        />
        <SliderRow
          label="Watts / server"
          unit="W"
          value={inn.wattsPerServer}
          min={150} max={1500} step={25}
          decimals={0}
          onChange={(v) => patch({ wattsPerServer: Math.round(v) })}
        />
        <div className="flex items-baseline justify-between border-t border-border pt-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
            Q<sub>IT</sub> generated
          </span>
          <span className="font-mono text-[13px] text-line tabular-nums">
            {totalKw.toFixed(1)}
            <span className="ml-1 text-[10px] text-muted">kW</span>
          </span>
        </div>
      </ParamGroup>

      <ParamGroup title="Chiller / compressor">
        <SliderRow
          label="Compressor power"
          unit="kW"
          value={inn.compressorKw}
          min={4} max={32} step={0.5}
          decimals={1}
          onChange={(v) => patch({ compressorKw: v })}
        />
        <SliderRow
          label="Nominal COP"
          value={inn.chillerCopNominal}
          min={1.5} max={5.0} step={0.1}
          decimals={1}
          onChange={(v) => patch({ chillerCopNominal: v })}
        />
      </ParamGroup>

      <ParamGroup title="Pump">
        <SliderRow
          label="Pump power"
          unit="kW"
          value={inn.pumpKw}
          min={0.3} max={6.0} step={0.1}
          decimals={1}
          onChange={(v) => patch({ pumpKw: v })}
        />
        <SliderRow
          label="Pump capacity"
          unit="L/s"
          value={inn.pumpCapacityLps}
          min={0.1} max={2.0} step={0.05}
          decimals={2}
          onChange={(v) => patch({ pumpCapacityLps: v })}
        />
      </ParamGroup>

      <ParamGroup title="Battery">
        <SliderRow
          label="Capacity"
          unit="kWh"
          value={inn.batteryCapacityKwh}
          min={10} max={200} step={5}
          decimals={0}
          onChange={(v) => patch({ batteryCapacityKwh: Math.round(v) })}
        />
      </ParamGroup>
    </div>
  )
}
