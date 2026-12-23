import { SCENE_SUN_LIGHT_POS } from '../sim/constants'
import { Globe } from './fleet/Globe'
import { Starfield } from './fleet/Starfield'
import { OrbitArcs } from './fleet/OrbitArcs'
import { Satellites } from './fleet/Satellites'
import { GroundStations } from './fleet/GroundStations'
import { ISLMesh } from './fleet/ISLMesh'
import { Downlinks } from './fleet/Downlinks'
import { FleetCamera } from './fleet/FleetCamera'
import { SelectedSatHighlight } from './fleet/SelectedSatHighlight'
import { HoveredSatPreview } from './fleet/HoveredSatPreview'
import { SelectedStationHighlight } from './fleet/SelectedStationHighlight'
import { HoveredStationPreview } from './fleet/HoveredStationPreview'

export function FleetScene() {
  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[...SCENE_SUN_LIGHT_POS]} intensity={0.9} />
      <Starfield />
      <Globe />
      <OrbitArcs />
      <ISLMesh />
      <Satellites />
      <GroundStations />
      <Downlinks />
      <SelectedSatHighlight />
      <HoveredSatPreview />
      <SelectedStationHighlight />
      <HoveredStationPreview />
      <FleetCamera />
    </>
  )
}
