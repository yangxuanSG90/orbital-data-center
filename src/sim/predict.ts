// Prediction helpers for the Thermal Prediction page.
//
// Approach:
//   - Rolling per-rack history buffer (singleton Map), sampled at the engine's
//     1-Hz drift cadence via `pushRackSample`. Caller wires this up via the
//     `useRackHistoryDriver` hook.
//   - Linear-slope projection (least-squares over a configurable lookback)
//     extrapolates outletTemp to a 5-min horizon.
//   - Simple throttle model: outletTemp ≥ THROTTLE_ONSET_C derates delivered
//     compute linearly; ≥ THROTTLE_HARD_C delivers zero.
//
// No engine changes; everything here is read-only over the existing rack
// state stream, so the prediction view never alters the sim.

export const THROTTLE_ONSET_C = 55
export const THROTTLE_HARD_C = 65

// 600 sim-seconds (= 600 1-Hz samples) of rolling history per rack so the
// chart shows a long enough baseline before any projection.
export const HISTORY_LEN = 600

export type RackSample = { t: number; outletTemp: number; powerDraw: number }

const rackHistory = new Map<string, RackSample[]>()

export function pushRackSample(rackId: string, sample: RackSample): void {
  let arr = rackHistory.get(rackId)
  if (!arr) {
    arr = []
    rackHistory.set(rackId, arr)
  }
  // Skip duplicates (same t) — useFrame fires faster than the 1-Hz drift step.
  if (arr.length > 0 && arr[arr.length - 1].t === sample.t) return
  arr.push(sample)
  if (arr.length > HISTORY_LEN) arr.shift()
}

export function getRackHistory(rackId: string): RackSample[] {
  return rackHistory.get(rackId) ?? []
}

// Synthesize a full HISTORY_LEN of samples ending at `endT`, anchored on the
// current sample. Used on first mount of the prediction page so the chart
// opens with a populated history instead of building up over 10 minutes.
//
// Noise is small (±0.4°C on outletTemp, ±2% on powerDraw) and trend-free so
// the projection (least-squares slope) still anchors to the current value.
// Mulberry32 seeded on rackId chars → deterministic per-rack, varies between
// racks. No-op if the buffer already has samples (avoids clobbering a tab
// the user has been watching).
export function backfillRackHistory(
  rackId: string,
  current: RackSample,
  count: number = HISTORY_LEN,
): void {
  const existing = rackHistory.get(rackId)
  if (existing && existing.length > 0) return
  let seed = 0
  for (let i = 0; i < rackId.length; i++) seed = (seed * 31 + rackId.charCodeAt(i)) >>> 0
  const rand = (): number => {
    seed = (seed + 0x6d2b79f5) >>> 0
    let t = seed
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const arr: RackSample[] = []
  for (let i = count - 1; i >= 1; i--) {
    arr.push({
      t: current.t - i,
      outletTemp: current.outletTemp + (rand() - 0.5) * 0.8,
      powerDraw: current.powerDraw * (1 + (rand() - 0.5) * 0.04),
    })
  }
  arr.push(current)
  rackHistory.set(rackId, arr)
}

export function getAllRackIds(): string[] {
  return Array.from(rackHistory.keys()).sort()
}

// Least-squares slope of v vs t over the last `lookback` samples.
// Returns 0 if there aren't enough samples to fit a line.
export function linearSlope(
  samples: ReadonlyArray<{ t: number; v: number }>,
  lookback = 60,
): number {
  if (samples.length < 2) return 0
  const tail = samples.slice(-lookback)
  let n = 0
  let sx = 0
  let sy = 0
  let sxx = 0
  let sxy = 0
  for (const s of tail) {
    n++
    sx += s.t
    sy += s.v
    sxx += s.t * s.t
    sxy += s.t * s.v
  }
  const denom = n * sxx - sx * sx
  if (denom === 0) return 0
  return (n * sxy - sx * sy) / denom
}

// Returns a 5-min forecast as a series of (t, v) sample points sampled every
// `stepSec` from the last observation up to `horizonSec` ahead.
export function projectSeries(
  samples: ReadonlyArray<RackSample>,
  field: 'outletTemp' | 'powerDraw',
  horizonSec: number,
  stepSec = 5,
  lookback = 60,
): Array<{ t: number; v: number }> {
  if (samples.length === 0) return []
  const last = samples[samples.length - 1]
  const slope = linearSlope(
    samples.map((s) => ({ t: s.t, v: s[field] })),
    lookback,
  )
  const out: Array<{ t: number; v: number }> = []
  for (let dt = 0; dt <= horizonSec; dt += stepSec) {
    out.push({ t: last.t + dt, v: last[field] + slope * dt })
  }
  return out
}

// Returns the projected outletTemp at horizonSec ahead. Convenience for
// the WarningRibbon / inspector.
export function projectOutletAt(
  rackId: string,
  horizonSec: number,
  lookback = 60,
): number | null {
  const h = getRackHistory(rackId)
  if (h.length === 0) return null
  const series = h.map((s) => ({ t: s.t, v: s.outletTemp }))
  const slope = linearSlope(series, lookback)
  return h[h.length - 1].outletTemp + slope * horizonSec
}

// Linear derate factor for a given temperature. 1.0 means full throughput;
// 0.0 means fully throttled.
export function deliveredFactor(tempC: number): number {
  if (tempC <= THROTTLE_ONSET_C) return 1
  if (tempC >= THROTTLE_HARD_C) return 0
  return (THROTTLE_HARD_C - tempC) / (THROTTLE_HARD_C - THROTTLE_ONSET_C)
}

// Time-to-onset seconds — when the projected outletTemp first crosses
// THROTTLE_ONSET_C. Returns null if it's already above onset OR the slope
// is non-positive (not heating up).
export function timeToOnset(rackId: string, lookback = 60): number | null {
  const h = getRackHistory(rackId)
  if (h.length < 2) return null
  const last = h[h.length - 1]
  if (last.outletTemp >= THROTTLE_ONSET_C) return 0
  const slope = linearSlope(
    h.map((s) => ({ t: s.t, v: s.outletTemp })),
    lookback,
  )
  if (slope <= 0) return null
  return (THROTTLE_ONSET_C - last.outletTemp) / slope
}
