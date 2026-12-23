type Props = {
  label: string
  value: string | number
  unit?: string
  size?: 'sm' | 'md' | 'lg'
}

// Label + monospace number primitive. The standard KPI display.
export function BigReadout({ label, value, unit, size = 'md' }: Props) {
  const sizeCls =
    size === 'lg' ? 'text-[28px]' : size === 'sm' ? 'text-[16px]' : 'text-[20px]'
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-muted">{label}</div>
      <div className={`mt-1 font-mono leading-none text-line tabular ${sizeCls}`}>
        {value}
        {unit && <span className="ml-1 text-[12px] text-muted">{unit}</span>}
      </div>
    </div>
  )
}
