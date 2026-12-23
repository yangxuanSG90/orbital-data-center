// Each scene's camera component registers its reset() callback on mount.
// The global `R` key handler invokes whatever is registered. One-slot
// registry — only one active scene at a time, so a slot is sufficient.
export const cameraResetRegistry: { current: (() => void) | null } = {
  current: null,
}
