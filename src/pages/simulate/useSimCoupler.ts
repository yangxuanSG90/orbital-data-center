import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { useSatById, useStore } from '../../store'
import { DEFAULT_SAT_ID } from '../../sim/constants'
import { useSimStore, computeDerivedAtPhase } from '../../state/simParams'
import { _allSatHeatmapMaterials } from '../../scenes/sat/satHeatmapMaterial'
import { getHeatmapMaterial } from '../../scenes/interior/heatmapMaterial'

// Activates the sim slice for the lifetime of the Simulate page, and on
// every parameter/phase change pushes the derived equilibrium into the
// heatmap shader uniforms — so the visible 3D (radiator surface temp,
// interior rack heat blotches) responds to slider moves in real time.
//
// Orbit-phase coupling: instead of fighting SatelliteModel's per-frame
// drivers (which is what the Phase-R `setSatHeatmapPhaseBiasC(0)` attempt
// did — and lost, because the per-frame writer overwrote it every frame),
// we drive the main store's `orbitPhaseOverride`. That's the exact mechanism
// the SAT inspector's OrbitPhaseSlider uses, so the sun disc, wing/fin
// articulation, AND the bus heatmap bias all follow the Sim page's phase
// slider through the existing per-frame path. Restored to null on unmount
// so the live views resume their wall-clock orbit swing.

export function useSimCoupler(): void {
  useEffect(() => {
    useSimStore.getState().setActive(true)
    return () => {
      useSimStore.getState().setActive(false)
      useStore.getState().setOrbitPhaseOverride(null)
      // No need to reset uEclipsedF — SatelliteModel writes it every frame
      // from the canonical sat position, so the value stays consistent
      // across mount/unmount transitions.
    }
  }, [])

  const params = useSimStore((s) => s.params)
  const phase = useSimStore((s) => s.phase)
  const selectedOrbit = useSimStore((s) => s.selectedOrbit)
  const { id: routeId } = useParams<{ id: string }>()
  // Effective sat id: Orbit-tab override > route id > default. Mirrors
  // the resolution order in useSceneSat.
  const satId =
    selectedOrbit?.satId ?? (routeId ? `SAT-${routeId.padStart(2, '0')}` : DEFAULT_SAT_ID)
  // Pull the routed/overridden sat's plane/slot so we can compute its
  // actual orbital position at the current phase for eclipse gating. Falls
  // back through the same chain so non-Orbit-tab users still get real
  // eclipse behavior for the routed sat they're simulating.
  const routedSat = useSatById(satId)

  useEffect(() => {
    // Pin the scene's orbit phase to the sim slider — articulation, sun disc
    // and bus phase bias all read this via SatelliteModel's parent useFrame.
    useStore.getState().setOrbitPhaseOverride(phase)

    // Eclipse gating moved to SatelliteModel (Phase EE-eclipse-followup) so
    // both the live SAT view and the simulate page get sat-surface darkening
    // through the umbra. Single per-frame writer there, instead of this
    // per-effect path that only fired when params/phase changed (and never
    // for the live view at all).

    const plane = routedSat?.plane ?? 0
    const slot = routedSat?.slot ?? 0
    const d = computeDerivedAtPhase(params, plane, slot, phase)

    // Sunshade coupling — unified across designs. SAT-24 yoke fins push
    // factors under `fin.{port,starboard}`; SAT-23 vertical blades push
    // under `blade.{top,bottom}`. We average across whichever entries
    // exist so the same `shadedRadiatorMeanC` formula handles both
    // (and any future design that populates either pattern). Missing
    // entries don't pull the average down toward 0 — a satellite with
    // no shading source at all just sees shading = 0 → no shadow
    // contribution to the steady-state radiator temp.
    const s = useStore.getState()
    const sources: number[] = []
    for (const key of ['fin.port', 'fin.starboard', 'blade.top', 'blade.bottom']) {
      const v = s.shadingFactor.get(`${satId}.${key}`)
      if (v !== undefined) sources.push(v)
    }
    const shading = sources.length > 0
      ? sources.reduce((a, b) => a + b, 0) / sources.length
      : 0
    // 18°C is the simParams' subsolar solar-gain contribution to radiator
    // temp (see ORBIT_PHASE_BIAS_AMP_C usage in simParams.ts). Scaling by
    // (1 - shading) means a fully shaded fin sees zero of this contribution
    // → cooler steady-state radiator → bigger heat-rejection headroom.
    const SOLAR_GAIN_AMP_C = 18
    const shadedRadiatorMeanC = d.radiatorMeanC - shading * SOLAR_GAIN_AMP_C * Math.max(0, Math.cos(phase * Math.PI * 2))

    // Radiator coupling — override uBaseC on every live radiator material.
    // Radiator materials are identified by their (uniquely non-zero)
    // uInletBoostC uniform set in LiquidRadiator's init. The value is the
    // phase-aware face temperature, so the blades warm near subsolar and
    // cool through eclipse as the user scrubs.
    for (const mat of _allSatHeatmapMaterials()) {
      const inletBoost = (mat.uniforms.uInletBoostC?.value as number) ?? 0
      if (inletBoost > 0) {
        mat.uniforms.uBaseC.value = shadedRadiatorMeanC
      }
    }

    // Interior coupling — scale uRackHeats up/down vs default rack thermal
    // intensity (~1.0 each). Default sim load (~43 kW) maps to 1.0; heavier
    // loads push >1.0 so racks glow brighter on the procedural field.
    const interiorMat = getHeatmapMaterial()
    const rackHeats = interiorMat.uniforms.uRackHeats.value as Float32Array
    const loadMult = clamp(0.5 + d.qItKw / 50, 0.5, 2.5)
    for (let i = 0; i < rackHeats.length; i++) {
      rackHeats[i] = loadMult
    }
    // Excess heat above dissipation capacity → push the global bias up,
    // making the whole interior field warmer (poor cooling reads as cabin
    // heat). Phase-aware: worse near subsolar when the radiator is the
    // bottleneck.
    interiorMat.uniforms.uBias.value = 0.18 + d.deltaTexcessC * 0.01
  }, [params, phase, routedSat])
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x))
}

// Eclipse-fraction computation moved to SatelliteModel.tsx as the single
// per-frame writer for both the heatmap-shader gate (uEclipsedF) and the
// directional-light intensity. See setEclipseFraction / umbraFraction there.
