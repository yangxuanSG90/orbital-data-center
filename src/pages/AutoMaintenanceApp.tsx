import { TopBar } from '../ui/TopBar'
import { AutoMaintenance } from './automaintenance/AutoMaintenance'
import { useSimTick } from '../sim/tick'
import { useGlobalKeys } from '../hooks/useGlobalKeys'

// Full-viewport route wrapper for /sat/:id/automaintenance. Mounts the sim
// tick + global keymap so navigation behaves identically. Routed outside the
// App shell so the agent stage takes the full width — no 3-column chrome.

export function AutoMaintenanceApp() {
  useSimTick()
  useGlobalKeys()
  return (
    <div className="flex h-full w-full flex-col bg-bg text-line">
      <TopBar />
      <div className="min-h-0 flex-1 overflow-hidden">
        <AutoMaintenance />
      </div>
    </div>
  )
}
