import { useEffect } from 'react'
import { useStore } from '../store'
import { Starfield } from './fleet/Starfield'
import { Hull } from './interior/Hull'
import { Racks } from './interior/Racks'
import { CoolingLoop } from './interior/CoolingLoop'
import { CoolingBranches } from './interior/CoolingBranches'
import { Equipment } from './interior/Equipment'
import { PDU } from './interior/PDU'
import { InteriorCamera } from './interior/InteriorCamera'
import { useExplodeProgressDriver } from './interior/explode'

// View 3 — Interior. Mounts assembled; user explodes manually via the
// inspector button or the "E" keyboard shortcut.
export function InteriorScene() {
  useExplodeProgressDriver()
  useEffect(() => {
    useStore.setState({ exploded: false })
  }, [])

  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 6, 4]} intensity={0.9} />
      <directionalLight position={[-4, -3, -2]} intensity={0.25} color="#7aa3ff" />
      <Starfield count={300} radius={60} />
      <Hull />
      <Racks />
      <CoolingLoop />
      <CoolingBranches />
      <Equipment />
      <PDU />
      <InteriorCamera />
    </>
  )
}
