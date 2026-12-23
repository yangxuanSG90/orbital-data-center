import { useFrame } from '@react-three/fiber'
import { useStore } from '../../store'

// Shared smoothly-animated progress for assemble ↔ explode transitions.
// 0 = assembled, 1 = exploded. Mutated in place to avoid React re-renders
// every frame; components read `explodeProgress.current` inside their useFrame.
export const explodeProgress = { current: 0 }

// Exponential smoothing so the animation feels organic (not linear).
const SETTLE_HALF_LIFE_S = 0.35

export function useExplodeProgressDriver() {
  useFrame((_, dt) => {
    const target = useStore.getState().exploded ? 1 : 0
    const k = 1 - Math.pow(0.5, dt / SETTLE_HALF_LIFE_S)
    explodeProgress.current = explodeProgress.current * (1 - k) + target * k
  })
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

// Smoothstep-eased interpolation for the explode animation.
export function easeLerp(a: number, b: number, t: number) {
  const e = t * t * (3 - 2 * t)
  return a + (b - a) * e
}
