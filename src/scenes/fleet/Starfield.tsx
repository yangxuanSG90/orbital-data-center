import { useMemo } from 'react'

// Low-density slate-500 dots at infinity. Not a particle system —
// just a sphere of points at fixed large radius.
export function Starfield({ count = 800, radius = 40 }: { count?: number; radius?: number }) {
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3)
    // Deterministic placement using a tiny PRNG so the stars don't shimmer between mounts.
    let s = 0x4d2b
    const rng = () => {
      s = (s * 16807) % 2147483647
      return s / 2147483647
    }
    for (let i = 0; i < count; i++) {
      const u = rng()
      const v = rng()
      const theta = 2 * Math.PI * u
      const phi = Math.acos(2 * v - 1)
      arr[i * 3 + 0] = radius * Math.sin(phi) * Math.cos(theta)
      arr[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta)
      arr[i * 3 + 2] = radius * Math.cos(phi)
    }
    return arr
  }, [count, radius])

  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#64748b"
        size={0.035}
        sizeAttenuation
        depthWrite={false}
        transparent
        opacity={0.7}
      />
    </points>
  )
}
