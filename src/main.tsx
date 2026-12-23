import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './index.css'
import { App } from './App'
import { FleetScene } from './scenes/FleetScene'
import { SatScene } from './scenes/SatScene'
import { InteriorScene } from './scenes/InteriorScene'
import { GroundScene } from './scenes/GroundScene'
import { ThermalPredictionApp } from './pages/ThermalPredictionApp'
import { AutoMaintenanceApp } from './pages/AutoMaintenanceApp'
import { SimulateApp } from './pages/simulate/SimulateApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        {/* Predict, AutoMaintenance, and Simulate pages routed outside the App
            shell so they take the full viewport width instead of being clipped
            to the 3-column layout. */}
        <Route path="sat/:id/predict" element={<ThermalPredictionApp />} />
        <Route path="sat/:id/automaintenance" element={<AutoMaintenanceApp />} />
        <Route path="sat/:id/simulate" element={<SimulateApp />} />
        <Route element={<App />}>
          <Route index element={<Navigate to="/fleet" replace />} />
          <Route path="fleet" element={<FleetScene />} />
          <Route path="ground" element={<Navigate to="/ground/NYC" replace />} />
          <Route path="ground/:stationId" element={<GroundScene />} />
          <Route path="sat/:id" element={<SatScene />} />
          <Route path="sat/:id/interior" element={<InteriorScene />} />
          <Route path="sat/:id/interior/rack/:rackId" element={<InteriorScene />} />
          <Route
            path="sat/:id/interior/rack/:rackId/server/:serverId"
            element={<InteriorScene />}
          />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
