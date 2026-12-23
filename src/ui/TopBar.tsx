import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { StatusDot } from './Panel'
import { useFleetAggregates, useStore } from '../store'
import { GROUND_STATIONS, TOTAL_SATS } from '../sim/constants'
import { useWarpNavigate } from '../transitions/useWarpNavigate'

export function TopBar() {
  const clock = useUtcClock()
  const paused = useStore((s) => s.paused)
  const agg = useFleetAggregates()
  const warp = useWarpNavigate()
  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-surface/60 px-3">
      <div className="flex items-center gap-4">
        <button
          onClick={() => warp('/fleet')}
          className="flex items-center gap-2 text-left hover:opacity-90"
          title="Return to constellation overview"
        >
          <svg className="h-5 w-5 shrink-0" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <ellipse cx="32" cy="32" rx="24" ry="10" transform="rotate(-28 32 32)" stroke="#38bdf8" strokeWidth="3.5" />
            <circle cx="32" cy="32" r="9.5" fill="#1e293b" stroke="#cbd5e1" strokeWidth="2.5" />
            <circle cx="32" cy="32" r="3.5" fill="#38bdf8" />
            <circle cx="50" cy="20" r="4" fill="#38bdf8" />
          </svg>
          <span className="font-sans text-[13px] font-semibold tracking-wide text-white">
            Orbital Data Center
          </span>
        </button>
        <span className="h-4 w-px bg-border" />
        <FleetSelector />
        <Breadcrumb />
      </div>
      <div className="flex items-center gap-4 text-[11px] uppercase tracking-wider">
        {paused && <span className="font-mono text-muted">paused</span>}
        <div className="flex items-center gap-2 text-muted">
          <StatusDot state="nominal" />
          <span className="tabular">
            {agg.nominalCount} / {TOTAL_SATS} nominal
          </span>
        </div>
        <span className="font-mono text-line tabular">
          {clock} <span className="text-muted">UTC</span>
        </span>
      </div>
    </header>
  )
}

function FleetSelector() {
  const [fleet, setFleet] = useState('FLEET-01')
  return (
    <div className="relative">
      <select
        value={fleet}
        onChange={(e) => setFleet(e.target.value)}
        className="appearance-none rounded-none border border-border bg-bg px-2 py-1 pr-6 font-mono text-[11px] uppercase tracking-wider text-line focus:border-line focus:outline-none"
      >
        <option value="FLEET-01">FLEET-01 · Orbital</option>
        <option value="FLEET-02">FLEET-02 · Polar</option>
        <option value="FLEET-03">FLEET-03 · Equatorial</option>
      </select>
      <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-muted">▾</span>
    </div>
  )
}

function Breadcrumb() {
  const loc = useLocation()
  const warp = useWarpNavigate()
  const parts = loc.pathname.split('/').filter(Boolean)
  const crumbs: { label: string; to: string }[] = []
  if (parts[0] === 'fleet') crumbs.push({ label: 'FLEET-01', to: '/fleet' })
  if (parts[0] === 'ground') {
    crumbs.push({ label: 'FLEET-01', to: '/fleet' })
    crumbs.push({ label: 'GROUND', to: '/ground' })
    if (parts[1]) {
      const station = GROUND_STATIONS.find((g) => g.id === parts[1])
      crumbs.push({ label: station?.id ?? parts[1], to: `/ground/${parts[1]}` })
    }
  }
  if (parts[0] === 'sat') {
    crumbs.push({ label: 'FLEET-01', to: '/fleet' })
    crumbs.push({ label: `SAT-${parts[1]}`, to: `/sat/${parts[1]}` })
    if (parts[2] === 'interior') {
      crumbs.push({ label: 'INTERIOR', to: `/sat/${parts[1]}/interior` })
      if (parts[3] === 'rack' && parts[4]) {
        crumbs.push({
          label: `RACK-${parts[4]}`,
          to: `/sat/${parts[1]}/interior/rack/${parts[4]}`,
        })
        if (parts[5] === 'server' && parts[6]) {
          crumbs.push({
            label: `SRV-${parts[6]}`,
            to: `/sat/${parts[1]}/interior/rack/${parts[4]}/server/${parts[6]}`,
          })
        }
      }
    }
    if (parts[2] === 'predict') {
      crumbs.push({ label: 'THERMAL PREDICTION', to: `/sat/${parts[1]}/predict` })
    }
    if (parts[2] === 'automaintenance') {
      crumbs.push({ label: 'AUTOMAINTENANCE', to: `/sat/${parts[1]}/automaintenance` })
    }
    if (parts[2] === 'simulate') {
      crumbs.push({ label: 'SIMULATE', to: `/sat/${parts[1]}/simulate` })
    }
  }
  if (crumbs.length === 0) crumbs.push({ label: 'FLEET-01', to: '/fleet' })
  return (
    <nav className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider">
      {crumbs.map((c, i) => (
        <span key={c.to} className="flex items-center gap-1.5">
          {i > 0 && <span className="text-muted">›</span>}
          <button
            onClick={() => warp(c.to)}
            className={i === crumbs.length - 1 ? 'text-line' : 'text-muted hover:text-line'}
          >
            {c.label}
          </button>
        </span>
      ))}
    </nav>
  )
}

function useUtcClock() {
  const [now, setNow] = useState(() => fmt(new Date()))
  useEffect(() => {
    const id = setInterval(() => setNow(fmt(new Date())), 1000)
    return () => clearInterval(id)
  }, [])
  return now
}

function fmt(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
}
