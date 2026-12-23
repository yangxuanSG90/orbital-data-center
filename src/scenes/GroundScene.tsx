import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { SCENE_SUN_LIGHT_POS } from '../sim/constants'
import { useStore } from '../store'
import { Starfield } from './fleet/Starfield'
import { GroundBeams } from './ground/GroundBeams'
import { GroundCamera } from './ground/GroundCamera'
import { GroundSatellites } from './ground/GroundSatellites'
import { GroundSky } from './ground/GroundSky'

// Phase B scaffold: dark sky + starfield only. Camera, sats, beams, and
// horizon ring land in Phases C–E. Rendered as the Outlet content inside the
// existing SceneCanvas, so the App shell (left context, right inspector) is
// preserved.
//
// Validity of `:stationId` is enforced one level up, inside <App>, so this
// component can assume the param is valid. Router hooks (useNavigate) don't
// reliably reach down into the R3F Canvas tree in this app, which is why the
// redirect lives in App and not here.
//
// Selection sync on mount makes the right-hand GroundStationInspector
// auto-populate; cleared on unmount so leaving the route doesn't leave the
// inspector lingering on a station that the URL no longer matches.
export function GroundScene() {
  const { stationId } = useParams<{ stationId: string }>()

  useEffect(() => {
    if (!stationId) return
    useStore.getState().setSelection({ groundStationId: stationId, satId: null })
    return () => {
      useStore.getState().setSelection({ groundStationId: null })
    }
  }, [stationId])

  if (!stationId) return null

  return (
    <>
      {/* Darker than fleet (#0f172a) — reads as night sky rather than space. */}
      <color attach="background" args={['#03060d']} />
      {/* Match fleet's ambient + sun directional so the shared sat material
          shades consistently across views. Sun position is fixed in the
          topocentric frame for v1 — physically incorrect (sun should move
          with the world frame, not the station's local) but visually fine
          and avoids per-frame light rebuilds. */}
      <ambientLight intensity={0.55} />
      <directionalLight position={[...SCENE_SUN_LIGHT_POS]} intensity={0.9} />
      <Starfield />
      <GroundCamera />
      <GroundSky />
      <GroundBeams stationId={stationId} />
      <GroundSatellites stationId={stationId} />
    </>
  )
}
