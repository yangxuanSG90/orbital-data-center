import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

// Was previously a warp-with-overlay transition; per stakeholder direction
// we ship instant navigation. Kept as a thin wrapper so callers don't need
// to change and we can reintroduce transitions later if needed.
export function useWarpNavigate() {
  const navigate = useNavigate()
  return useCallback((path: string) => navigate(path), [navigate])
}
