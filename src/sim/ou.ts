import { gaussian, type Rng } from './rng'

// Exact-discretization Ornstein–Uhlenbeck step.
//
//   x_{t+Δ} = μ + (x_t − μ)·e^(−θΔ) + σ·√(1 − e^(−2θΔ))·N(0,1)
//
// Stationary std-dev = `amplitude` for any Δ. Works correctly whether
// Δ is small (≈1/60 s at 60 Hz) or large (≈5 s at 1 Hz metric ticks) —
// unlike Euler–Maruyama, it doesn't over-amplify noise at large Δ.
//
// Defensive against NaN inputs/outputs: if `value` has been corrupted
// it gets reset to the mean before the step runs; if the resulting
// value would be non-finite, the function returns the mean instead.
// NaN never persists past a single tick.
export function ouStep(
  value: number,
  mean: number,
  amplitude: number,
  theta: number,
  dt: number,
  rng: Rng,
): number {
  const safeValue = Number.isFinite(value) ? value : mean
  const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0
  const decay = Math.exp(-theta * safeDt)
  const noiseStd = amplitude * Math.sqrt(1 - Math.exp(-2 * theta * safeDt))
  const noise = gaussian(rng) * noiseStd
  const next = mean + (safeValue - mean) * decay + noise
  return Number.isFinite(next) ? next : mean
}

export type MetricSpec = {
  mean: number
  amplitude: number
  theta: number
}
