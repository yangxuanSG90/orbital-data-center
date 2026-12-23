import { useSimStore, type FinProfile } from '../../state/simParams'
import { ParamGroup, SelectRow, SliderRow } from './SimControls'

const PROFILE_OPTIONS: { value: FinProfile; label: string }[] = [
  { value: 'flat',        label: 'Flat slab' },
  { value: 'half_cyl',    label: 'Half-cylinder ribs' },
  { value: 'trapezoidal', label: 'Trapezoidal ribs' },
  { value: 'honeycomb',   label: 'Honeycomb cells' },
]

export function ExteriorParamsTab({ wide = false }: { wide?: boolean } = {}) {
  const ext = useSimStore((s) => s.params.exterior)
  const patch = useSimStore((s) => s.patchExterior)

  return (
    <div className={wide ? 'grid grid-cols-2 gap-x-6 gap-y-4 p-4' : 'space-y-4 p-4'}>
      <ParamGroup title="Fin dimensions">
        <SliderRow
          label="Broadside (W)"
          unit="m"
          value={ext.finW}
          min={0.4} max={2.0} step={0.05}
          decimals={2}
          onChange={(v) => patch({ finW: v })}
        />
        <SliderRow
          label="Height (H)"
          unit="m"
          value={ext.finH}
          min={4} max={14} step={0.25}
          decimals={1}
          onChange={(v) => patch({ finH: v })}
        />
        <SliderRow
          label="Thickness (D)"
          unit="m"
          value={ext.finD}
          min={0.02} max={0.15} step={0.005}
          decimals={3}
          onChange={(v) => patch({ finD: v })}
        />
      </ParamGroup>

      <ParamGroup title="Extrusion profile">
        <SelectRow
          label="Shape"
          value={ext.profile}
          options={PROFILE_OPTIONS}
          onChange={(v) => patch({ profile: v })}
        />
        {ext.profile !== 'flat' && (
          <>
            <SliderRow
              label="Rib count"
              value={ext.ribCount}
              min={2} max={16} step={1}
              decimals={0}
              onChange={(v) => patch({ ribCount: Math.round(v) })}
            />
            <SliderRow
              label="Rib base"
              unit="m"
              value={ext.ribBase}
              min={0.04} max={0.30} step={0.01}
              decimals={2}
              onChange={(v) => patch({ ribBase: v })}
            />
            <SliderRow
              label="Rib depth"
              unit="m"
              value={ext.ribDepth}
              min={0.05} max={0.40} step={0.01}
              decimals={2}
              onChange={(v) => patch({ ribDepth: v })}
            />
          </>
        )}
      </ParamGroup>

      <ParamGroup title="Water opening">
        <SliderRow
          label="Inlet port"
          unit="mm"
          value={ext.inletPortMm}
          min={10} max={60} step={1}
          decimals={0}
          onChange={(v) => patch({ inletPortMm: Math.round(v) })}
        />
      </ParamGroup>

      <ParamGroup title="Internal channels">
        <SliderRow
          label="Channel count"
          value={ext.channelCount}
          min={2} max={24} step={1}
          decimals={0}
          onChange={(v) => patch({ channelCount: Math.round(v) })}
        />
        <SliderRow
          label="Channel width"
          unit="mm"
          value={ext.channelWidthMm}
          min={2} max={20} step={0.5}
          decimals={1}
          onChange={(v) => patch({ channelWidthMm: v })}
        />
        <SliderRow
          label="Channel depth"
          unit="mm"
          value={ext.channelDepthMm}
          min={1} max={10} step={0.25}
          decimals={2}
          onChange={(v) => patch({ channelDepthMm: v })}
        />
      </ParamGroup>
    </div>
  )
}
