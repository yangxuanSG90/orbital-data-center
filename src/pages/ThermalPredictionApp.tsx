import { TopBar } from '../ui/TopBar'
import { ThermalPrediction } from './ThermalPrediction'
import { useSimTick } from '../sim/tick'
import { useGlobalKeys } from '../hooks/useGlobalKeys'
import { HeatmapTooltip } from '../ui/HeatmapTooltip'

// Thin layout wrapper for the Thermal Prediction route. Mounts the sim tick
// (same as App.tsx for the main scene routes) and TopBar so navigation and
// telemetry continue to behave identically when the user is on /predict.
//
// Routed outside of the App shell so the prediction page takes the full
// viewport width — no ContextPanel / Inspector chrome.

export function ThermalPredictionApp() {
  useSimTick()
  useGlobalKeys()
  return (
    <div className="flex h-full w-full flex-col bg-bg text-line">
      <TopBar />
      <div className="min-h-0 flex-1">
        <ThermalPrediction />
      </div>
      <HeatmapTooltip />
    </div>
  )
}
