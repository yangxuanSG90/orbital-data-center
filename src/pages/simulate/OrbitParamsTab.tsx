import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useSimStore } from '../../state/simParams'
import { getAllOrbitMetrics, type OrbitMetrics } from '../../sim/orbitMetrics'

// Orbit tab — 50 sats × seven lighting/self-shadow metrics. Sortable; click
// a row to swap which orbit the simulate page models. Selection plumbs
// through useSceneSat → the 3D scene + sim physics + heatmap all rebind
// without a route change.
//
// Why these columns: β-angle is the single number that determines whether
// a plane ever enters eclipse (|β| > β* → full sun forever). Eclipse % +
// mean eclipse min make the eclipse story concrete. Max sun min is the
// answer to "give me the longest continuous full-sun window." Self-shadow
// avg/peak surface design-level penalties (SAT-24's yoke radiator pays a
// huge wing-shadow tax by design; SAT-23 baseline doesn't).

type SortKey =
  | 'satId'
  | 'plane'
  | 'betaDeg'
  | 'eclipseFraction'
  | 'maxSunMin'
  | 'meanEclipseMin'
  | 'selfShadowAvg'
  | 'selfShadowPeak'

// Numeric direction: 1 = ascending, -1 = descending. Defaults differ per
// column so the first click on each yields the "interesting" sort —
// max-sun → descending (best at top), eclipse % → ascending (lowest first).
const DEFAULT_DIR: Record<SortKey, 1 | -1> = {
  satId: 1,
  plane: 1,
  betaDeg: -1, // higher β = better (more sun-favoring plane)
  eclipseFraction: 1,
  maxSunMin: -1,
  meanEclipseMin: 1,
  selfShadowAvg: 1,
  selfShadowPeak: 1,
}

const PLANE_BG = [
  'bg-bg',
  'bg-bg/60',
  'bg-bg',
  'bg-bg/60',
  'bg-bg',
] as const

function fmtPct(v: number): string {
  return `${(v * 100).toFixed(1)}%`
}
function fmtMin(v: number): string {
  if (!isFinite(v)) return '∞'
  return v.toFixed(1)
}
function fmtDeg(v: number): string {
  // Signed because β > 0 means sun is above orbit plane; sign carries info.
  return `${v >= 0 ? '+' : ''}${v.toFixed(1)}°`
}

export function OrbitParamsTab() {
  const metrics = useMemo(() => getAllOrbitMetrics(), [])
  const selectedOrbit = useSimStore((s) => s.selectedOrbit)
  const setSelectedOrbit = useSimStore((s) => s.setSelectedOrbit)
  const { id: routeId } = useParams<{ id: string }>()
  const routeSatId = routeId ? `SAT-${routeId.padStart(2, '0')}` : null
  const activeSatId = selectedOrbit?.satId ?? routeSatId

  const [sortKey, setSortKey] = useState<SortKey>('maxSunMin')
  const [sortDir, setSortDir] = useState<1 | -1>(DEFAULT_DIR.maxSunMin)

  const sorted = useMemo(() => {
    const arr = metrics.slice()
    arr.sort((a, b) => {
      const va = (a as unknown as Record<SortKey, number | string>)[sortKey]
      const vb = (b as unknown as Record<SortKey, number | string>)[sortKey]
      // String compare for satId.
      if (typeof va === 'string' && typeof vb === 'string') {
        const cmp = va.localeCompare(vb)
        if (cmp !== 0) return cmp * sortDir
      } else {
        // Treat ∞ as the largest finite — already handled because Infinity
        // sorts naturally in JS subtraction. Use direct comparison so
        // Infinity doesn't produce NaN.
        if (va !== vb) return ((va as number) < (vb as number) ? -1 : 1) * sortDir
      }
      // Tie-break by plane, then slot — keeps each plane's 10 sats grouped
      // when the primary key is plane-uniform (β, eclipse %, max-sun, …).
      if (a.plane !== b.plane) return a.plane - b.plane
      return a.slot - b.slot
    })
    return arr
  }, [metrics, sortKey, sortDir])

  function onHeaderClick(k: SortKey) {
    if (sortKey === k) {
      setSortDir((d) => (d === 1 ? -1 : 1))
    } else {
      setSortKey(k)
      setSortDir(DEFAULT_DIR[k])
    }
  }

  return (
    <div className="space-y-3 p-3 font-mono text-[11px]">
      <div className="text-muted">
        50 sats · 5 planes × 10 slots · click a row to model that orbit.
        β · eclipse · self-shadow baked from current sun direction.
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead className="sticky top-0 bg-bg">
            <tr className="border-b border-border text-[10px] uppercase tracking-wider text-muted">
              <Th k="satId" current={sortKey} dir={sortDir} onClick={onHeaderClick}>Sat</Th>
              <Th k="plane" current={sortKey} dir={sortDir} onClick={onHeaderClick}>P/S</Th>
              <Th k="betaDeg" current={sortKey} dir={sortDir} onClick={onHeaderClick} right>β°</Th>
              <Th k="eclipseFraction" current={sortKey} dir={sortDir} onClick={onHeaderClick} right>ECL %</Th>
              <Th k="maxSunMin" current={sortKey} dir={sortDir} onClick={onHeaderClick} right>MAX SUN (min)</Th>
              <Th k="meanEclipseMin" current={sortKey} dir={sortDir} onClick={onHeaderClick} right>ECL DUR (min)</Th>
              <Th k="selfShadowAvg" current={sortKey} dir={sortDir} onClick={onHeaderClick} right>SS AVG</Th>
              <Th k="selfShadowPeak" current={sortKey} dir={sortDir} onClick={onHeaderClick} right>SS PEAK</Th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((m) => (
              <Row
                key={m.satId}
                m={m}
                active={m.satId === activeSatId}
                onClick={() => setSelectedOrbit({ satId: m.satId, plane: m.plane, slot: m.slot })}
              />
            ))}
          </tbody>
        </table>
      </div>
      {selectedOrbit && (
        <div className="flex items-center justify-between border-t border-border pt-2 text-muted">
          <span>
            Selected: <span className="text-line">{selectedOrbit.satId}</span> (P{selectedOrbit.plane}·S{selectedOrbit.slot})
          </span>
          <button
            className="border border-border bg-bg/40 px-2 py-0.5 text-[10px] uppercase tracking-wider hover:text-line hover:border-line"
            onClick={() => setSelectedOrbit(null)}
          >
            Clear override
          </button>
        </div>
      )}
    </div>
  )
}

function Th({
  k,
  current,
  dir,
  onClick,
  right,
  children,
}: {
  k: SortKey
  current: SortKey
  dir: 1 | -1
  onClick: (k: SortKey) => void
  right?: boolean
  children: React.ReactNode
}) {
  const active = current === k
  return (
    <th
      className={`cursor-pointer select-none px-2 py-1.5 ${right ? 'text-right' : 'text-left'} hover:text-line`}
    >
      <button
        type="button"
        onClick={() => onClick(k)}
        className={`${right ? 'flex-row-reverse' : ''} inline-flex w-full items-center gap-1 ${right ? 'justify-end' : 'justify-start'} ${active ? 'text-line' : ''}`}
      >
        <span>{children}</span>
        <span className="text-[8px] opacity-60">{active ? (dir === 1 ? '▲' : '▼') : '·'}</span>
      </button>
    </th>
  )
}

function Row({
  m,
  active,
  onClick,
}: {
  m: OrbitMetrics
  active: boolean
  onClick: () => void
}) {
  const planeBg = PLANE_BG[m.plane]
  // Full-sun planes get a green highlight on the eclipse columns so they
  // stand out as the user's "always lit" answer.
  const fullSun = m.eclipseFraction === 0
  const designClass = m.design === 'shadowed-rad' ? 'text-amber-300' : 'text-line'
  return (
    <tr
      onClick={onClick}
      className={`cursor-pointer border-b border-border/40 ${planeBg} ${active ? 'ring-1 ring-accent bg-accent/10' : 'hover:bg-bg/30'}`}
    >
      <td className={`px-2 py-1 ${designClass}`}>{m.satId}</td>
      <td className="px-2 py-1 text-muted">P{m.plane}·S{m.slot}</td>
      <td className="px-2 py-1 text-right tabular-nums">{fmtDeg(m.betaDeg)}</td>
      <td className={`px-2 py-1 text-right tabular-nums ${fullSun ? 'text-emerald-400' : ''}`}>
        {fullSun ? '0' : fmtPct(m.eclipseFraction)}
      </td>
      <td className={`px-2 py-1 text-right tabular-nums ${fullSun ? 'text-emerald-400' : ''}`}>
        {fmtMin(m.maxSunMin)}
      </td>
      <td className="px-2 py-1 text-right tabular-nums">{fmtMin(m.meanEclipseMin)}</td>
      <td className="px-2 py-1 text-right tabular-nums">{fmtPct(m.selfShadowAvg)}</td>
      <td className="px-2 py-1 text-right tabular-nums">{fmtPct(m.selfShadowPeak)}</td>
    </tr>
  )
}
