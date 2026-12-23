import { useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import {
  inViewSatsForStation,
  stationPassSchedule,
  useJobs,
  useStationMetricsById,
  useStore,
} from '../store'
import { GROUND_STATIONS, JOB_PROCESS_RATE_TB_PER_S } from '../sim/constants'
import { useWarpNavigate } from '../transitions/useWarpNavigate'
import { BigReadout } from './BigReadout'
import { BarGauge } from './BarGauge'
import { Panel } from './Panel'
import { Sparkline } from './Sparkline'

// Right-panel inspector for the currently-selected ground station.
//
// Reads simTime/earthRotation imperatively — those advance every frame and
// we don't want a 60 Hz re-render. Re-renders are triggered by the 1 Hz tick
// via subscriptions on `satellites` / `jobs` / `groundStations` (all
// reference-stable per tick) and `sampleVersion` for the pass-schedule
// recompute.
export function GroundStationInspector({ stationId }: { stationId: string }) {
  const station = GROUND_STATIONS.find((g) => g.id === stationId)
  const sats = useStore((s) => s.satellites)
  const jobs = useJobs()
  const metrics = useStationMetricsById(stationId)
  // 1 Hz-stable tick — gates the pass-schedule recompute below.
  const sampleVersion = useStore((s) => s.sampleVersion)
  const earthRotation = useStore.getState().earthRotation
  const simTime = useStore.getState().simTime

  const { queued, running } = useMemo(() => {
    const q: typeof jobs = []
    const r: typeof jobs = []
    for (const j of jobs) {
      if (j.sourceStationId !== stationId) continue
      if (j.status === 'queued') q.push(j)
      else if (j.status === 'running') r.push(j)
    }
    return { queued: q, running: r }
  }, [jobs, stationId])

  const links = useMemo(
    () => inViewSatsForStation(stationId, sats, jobs, simTime, earthRotation),
    // Driven by 1 Hz tick — sats/jobs change ref per tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stationId, sats, jobs, sampleVersion],
  )
  const passSchedule = useMemo(
    () => stationPassSchedule(stationId, sats, simTime, earthRotation),
    // Same 1 Hz cadence — pass schedule recompute is a HUD copy refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stationId, sats, sampleVersion],
  )

  const location = useLocation()
  const warp = useWarpNavigate()
  const onGroundRoute = location.pathname.startsWith(`/ground/`)

  if (!station) {
    return (
      <Panel code="GROUND / —" title="No station selected">
        {null}
      </Panel>
    )
  }

  const queuedVolumeTb = queued.reduce((a, j) => a + j.remainingTb, 0)
  const runningVolumeTb = running.reduce((a, j) => a + j.remainingTb, 0)

  return (
    <Panel code={`GROUND / ${station.id}`} title={station.name}>
      <div className="space-y-4 p-4">
        {!onGroundRoute && (
          <button
            onClick={() => warp(`/ground/${station.id}`)}
            className="w-full border border-accent bg-accent/10 px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-line hover:bg-accent/20"
          >
            Open ground view →
          </button>
        )}

        <Section title="Position">
          <Grid>
            <BigReadout
              label="Latitude"
              value={`${Math.abs(station.lat).toFixed(2)}°${station.lat >= 0 ? 'N' : 'S'}`}
              size="sm"
            />
            <BigReadout
              label="Longitude"
              value={`${Math.abs(station.lon).toFixed(2)}°${station.lon >= 0 ? 'E' : 'W'}`}
              size="sm"
            />
          </Grid>
        </Section>

        <Section title="Pass schedule">
          <Grid>
            <BigReadout
              label="In view"
              value={`${passSchedule.currentInView}`}
              unit="sats"
              size="sm"
            />
            <BigReadout
              label="Next AOS"
              value={formatCountdown(passSchedule.nextAosSec)}
              size="sm"
            />
          </Grid>
          <div className="mt-2 flex items-center justify-between font-mono text-[11px] uppercase tracking-wider">
            <span className="text-muted">Current pass ends</span>
            <span className="text-line tabular">
              {formatCountdown(passSchedule.currentPassRemainSec)}
            </span>
          </div>
        </Section>

        {metrics && (
          <>
            <Section title="Backhaul">
              <Grid>
                <TrendCell
                  label="Ingress"
                  value={metrics.ingressGbps.toFixed(1)}
                  unit="Gbps"
                  sparkKey={`station.${station.id}.ingressGbps`}
                />
                <TrendCell
                  label="Egress"
                  value={metrics.egressGbps.toFixed(1)}
                  unit="Gbps"
                  sparkKey={`station.${station.id}.egressGbps`}
                />
              </Grid>
              <div className="mt-3">
                <div className="flex items-baseline justify-between font-mono text-[11px] uppercase tracking-wider">
                  <span className="text-muted">Saturation</span>
                  <span className="text-line tabular">{metrics.backhaulPct.toFixed(0)}%</span>
                </div>
                <div className="mt-1.5">
                  <BarGauge value={metrics.backhaulPct} warnAt={80} critAt={92} />
                </div>
              </div>
            </Section>

            <Section title="Edge buffer">
              <TrendCell
                label="Buffer fill"
                value={metrics.edgeBufferTb.toFixed(1)}
                unit="TB"
                sparkKey={`station.${station.id}.edgeBufferTb`}
              />
            </Section>

            <Section title="Ground compute">
              <Grid>
                <BigReadout
                  label="Power"
                  value={metrics.groundComputeKw.toFixed(0)}
                  unit="kW"
                  size="sm"
                />
                <BigReadout
                  label="Util"
                  value={`${metrics.groundComputeUtilPct.toFixed(0)}`}
                  unit="%"
                  size="sm"
                />
              </Grid>
            </Section>
          </>
        )}

        <Section title="Active links">
          {links.length === 0 ? (
            <div className="font-mono text-[11px] uppercase tracking-wider text-muted">
              No sats above the horizon
            </div>
          ) : (
            <ul className="divide-y divide-border border border-border bg-bg/40 font-mono text-[10px] uppercase tracking-wider">
              {links.slice(0, 6).map(({ sat, angleDegFromZenith, assignedJobId }) => {
                const elev = 90 - angleDegFromZenith
                const snr = estimateSnrDb(angleDegFromZenith, sat.downlinkThroughput)
                const assigned = assignedJobId !== null
                return (
                  <li
                    key={sat.id}
                    className={`flex cursor-pointer items-center justify-between gap-2 px-2 py-1.5 hover:bg-bg/60 ${assigned ? 'bg-accent/10' : ''}`}
                    onClick={() =>
                      useStore
                        .getState()
                        .setSelection({ satId: sat.id, groundStationId: null })
                    }
                  >
                    <span className="flex items-center gap-2 text-line">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${assigned ? 'bg-accent' : 'border border-muted'}`}
                      />
                      {sat.id}
                      {assigned && <span className="text-muted">· LINK</span>}
                    </span>
                    <span className="flex items-center gap-2 text-muted tabular">
                      <span>{elev.toFixed(0)}°</span>
                      <span className="text-line">{snr.toFixed(0)} dB</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </Section>

        <Section title="IT load queue">
          <Grid>
            <BigReadout label="Queued" value={`${queued.length}`} unit="jobs" />
            <BigReadout
              label="Volume"
              value={queuedVolumeTb.toFixed(0)}
              unit="TB"
            />
          </Grid>
          {queued.length === 0 && running.length === 0 ? (
            <div className="mt-2 font-mono text-[11px] uppercase tracking-wider text-muted">
              No outbound jobs
            </div>
          ) : (
            <ul className="mt-2 divide-y divide-border border border-border bg-bg/40 font-mono text-[10px] uppercase tracking-wider">
              {[...queued, ...running].slice(0, 6).map((j) => {
                const etaSec = j.remainingTb / JOB_PROCESS_RATE_TB_PER_S
                return (
                  <li key={j.id} className="flex items-center justify-between gap-2 px-2 py-1.5">
                    <span className="flex min-w-0 flex-1 items-center gap-2">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${j.status === 'running' ? 'bg-accent' : 'border border-muted'}`}
                      />
                      <span className="truncate text-line">{j.type}</span>
                    </span>
                    <span className="text-muted tabular">
                      {j.remainingTb.toFixed(0)} TB · {formatEta(etaSec)}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
          {running.length > 0 && (
            <div className="mt-2 flex items-center justify-between font-mono text-[11px] uppercase tracking-wider">
              <span className="text-muted">Running</span>
              <span className="text-line tabular">
                {running.length} jobs · {runningVolumeTb.toFixed(0)} TB
              </span>
            </div>
          )}
        </Section>

        <div className="pt-2">
          <button
            onClick={() => useStore.getState().setSelection({ groundStationId: null })}
            className="w-full border border-border bg-bg/60 px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-muted hover:bg-bg hover:text-line"
          >
            Clear selection
          </button>
        </div>
      </div>
    </Panel>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-2 text-[10px] uppercase tracking-wider text-muted">{title}</div>
      {children}
    </section>
  )
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-x-4 gap-y-3">{children}</div>
}

function TrendCell({
  label,
  value,
  unit,
  sparkKey,
}: {
  label: string
  value: string
  unit?: string
  sparkKey: string
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-[10px] uppercase tracking-wider text-muted">{label}</span>
        <span className="font-mono text-[12px] text-line tabular">
          {value}
          {unit && <span className="ml-0.5 text-muted">{unit}</span>}
        </span>
      </div>
      <div className="mt-1">
        <Sparkline bufferKey={sparkKey} width={150} height={24} />
      </div>
    </div>
  )
}

function formatEta(s: number): string {
  if (!Number.isFinite(s) || s <= 0) return '—'
  if (s < 60) return `${s.toFixed(0)}s`
  const m = Math.floor(s / 60)
  const r = Math.round(s - m * 60)
  return `${m}m ${String(r).padStart(2, '0')}s`
}

// Pass-schedule countdowns: `null` means "no transition within the scan
// window" — show an em-dash rather than confusing the viewer with "0s".
function formatCountdown(secs: number | null): string {
  if (secs === null || !Number.isFinite(secs)) return '—'
  if (secs <= 0) return '—'
  if (secs < 60) return `${Math.round(secs)}s`
  const m = Math.floor(secs / 60)
  const r = Math.round(secs - m * 60)
  return `${m}m ${String(r).padStart(2, '0')}s`
}

// Rough SNR readout for the active-links table. Not a real link-budget calc
// — just a plausible-looking function of zenith angle (overhead = stronger)
// and the sat's current downlink throughput (proxy for available power).
// Result is clamped to a presentable HUD range.
function estimateSnrDb(zenithAngleDeg: number, downlinkGbps: number): number {
  const base = 36
  const elevationPenalty = (zenithAngleDeg / 90) * 16 // overhead: 0 dB, horizon: -16 dB
  const throughputBoost = Math.log10(Math.max(1, downlinkGbps) / 30) * 6
  return Math.max(8, Math.min(42, base - elevationPenalty + throughputBoost))
}
