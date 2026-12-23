import { useId } from 'react'

// Small primitives for the Sim parameter panels — slider with numeric value
// and dropdown — styled to match the rest of the inspector chrome (mono,
// uppercase labels, slate borders, aerospace cyan accents).

export function SliderRow(props: {
  label: string
  unit?: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
  /** Optional decimal places for the readout; default 1. */
  decimals?: number
}) {
  const id = useId()
  const { label, unit, value, min, max, step = (max - min) / 100, onChange, decimals = 1 } = props
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="font-mono text-[10px] uppercase tracking-wider text-muted">
          {label}
        </label>
        <span className="font-mono text-[11px] text-line tabular-nums">
          {value.toFixed(decimals)}
          {unit ? <span className="ml-1 text-muted">{unit}</span> : null}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="h-1 w-full cursor-pointer appearance-none bg-border accent-accent"
      />
    </div>
  )
}

export function SelectRow<T extends string>(props: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-mono text-[10px] uppercase tracking-wider text-muted">
        {props.label}
      </label>
      <select
        id={id}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value as T)}
        className="border border-border bg-bg/60 px-2 py-1 font-mono text-[11px] tracking-wider text-line outline-none hover:bg-bg/80 focus:border-line"
      >
        {props.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}

export function ParamGroup(props: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-border pt-3">
      <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-muted">
        {props.title}
      </div>
      <div className="space-y-3">{props.children}</div>
    </div>
  )
}
