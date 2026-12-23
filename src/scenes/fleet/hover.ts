// Module-level scratch for the currently-hovered satellite index.
// Avoids React state churn — components read this in useFrame, raycast
// handlers write to it.
export const hoveredSatIdx: { current: number | null } = { current: null }
