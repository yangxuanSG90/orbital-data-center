import { create } from 'zustand'

// Simulation parameters + first-order steady-state thermal model.
//
// Mounted only on the /sat/:id/simulate route. While `active` is true, the
// derived equilibrium values are pushed into the heatmap shaders (radiator
// uBaseC; interior uRackHeats scaling) by a top-level effect in SimulateApp,
// so the visible 3D responds live to every slider move.
//
// The model is tier 2 (first-order steady-state with correct bottleneck):
// constants are tuned so the default preset sits at slight headroom and
// "Heavy load" + "Compact radiator" presets each show a different bottleneck.
// Values are not real SI numbers — they're calibrated to give visually
// coherent monotonic responses (bigger radiator → cooler; more IT load →
// hotter; cutting chiller → interior heats while radiator stays similar).

// ─── Types ───────────────────────────────────────────────────────────────

export type FinProfile = 'flat' | 'half_cyl' | 'trapezoidal' | 'honeycomb'

export type ExteriorParams = {
  // Radiator blade dimensions (one of two; both blades share the same shape).
  finW: number  // broadside (X), scene units. Real-world analog: ~1 m.
  finH: number  // height (Y). Real-world analog: ~10 m.
  finD: number  // thickness (Z). Real-world analog: ~5 cm.
  // Extruded rib profile + its own dimensions.
  profile: FinProfile
  ribCount: number       // number of ribs across the broadside
  ribBase: number        // chord (X) of one rib
  ribDepth: number       // depth (Z) of one rib
  // Inlet port diameter (mm). Bigger = lower flow resistance = better pump
  // efficiency but also less radiator surface near the inlet.
  inletPortMm: number
  // Internal channel layout — affects heat-transfer coefficient AND flow
  // resistance.
  channelCount: number   // channels across broadside
  channelWidthMm: number
  channelDepthMm: number
}

export type InteriorParams = {
  // IT load — 3 independent dimensions per spec.
  rackCount: number
  serversPerRack: number
  wattsPerServer: number
  // Chiller / compressor.
  compressorKw: number       // input electrical power
  chillerCopNominal: number  // COP at zero load (drops with load fraction)
  // Pump.
  pumpKw: number             // input electrical power
  pumpCapacityLps: number    // L/s at zero head
  // Battery — carries the full electrical load through eclipse (PV = 0).
  batteryCapacityKwh: number
}

export type SimParams = {
  exterior: ExteriorParams
  interior: InteriorParams
}

// ─── Defaults + presets ──────────────────────────────────────────────────

const DEFAULT_EXTERIOR: ExteriorParams = {
  finW: 1.0,
  finH: 9.5,
  finD: 0.05,
  profile: 'half_cyl',
  ribCount: 6,
  ribBase: 0.12,
  ribDepth: 0.18,
  inletPortMm: 25,
  channelCount: 8,
  channelWidthMm: 8,
  channelDepthMm: 3,
}

const DEFAULT_INTERIOR: InteriorParams = {
  rackCount: 12,
  serversPerRack: 6,
  wattsPerServer: 600,
  compressorKw: 12,
  chillerCopNominal: 3.5,
  pumpKw: 2.0,
  pumpCapacityLps: 0.5,
  // Default load ≈ 57 kW electrical; eclipse ≈ 34 min/orbit → ~33 kWh drain.
  // 60 kWh ⇒ min SoC ≈ 45% at default load — sustainable with margin.
  batteryCapacityKwh: 60,
}

export const DEFAULT_SIM_PARAMS: SimParams = {
  exterior: DEFAULT_EXTERIOR,
  interior: DEFAULT_INTERIOR,
}

// Built-in presets. "Default" is the baseline; "Custom 1/2/3" are user-editable
// slots that start as copies of "Default" but can be saved over with the
// current sim params (session-scoped — not persisted to localStorage by
// design, per Phase R spec).
export type PresetSlot = 'default' | 'custom1' | 'custom2' | 'custom3'
export const PRESET_SLOTS: PresetSlot[] = ['default', 'custom1', 'custom2', 'custom3']
export const PRESET_LABELS: Record<PresetSlot, string> = {
  default: 'Default',
  custom1: 'Custom 1',
  custom2: 'Custom 2',
  custom3: 'Custom 3',
}

// ─── Physics — first-order steady-state, phase-aware ────────────────────

export type SimDerived = {
  qItKw: number              // total IT heat generated
  qPumpMaxKw: number         // pump-limited heat carry capacity
  qChillerKw: number         // chiller-limited heat capacity at current load
  qRadKw: number             // radiator-limited heat rejection AT THIS PHASE
  qDissipatedKw: number      // min of the three bottlenecks
  bottleneck: 'pump' | 'chiller' | 'radiator'
  copEffective: number       // chiller COP at current load
  loadFrac: number           // qIt / qChillerMax (∈ [0, 1+])
  surfaceMult: number        // profile-derived radiator area multiplier
  areaM2: number             // effective radiator area (2 blades, both faces)
  excessKw: number           // qIt − qDissipated (clamped ≥ 0)
  deltaTexcessC: number      // °C above nominal equipment temp from excess
  equipmentMeanC: number     // mean equipment / rack temp
  radiatorMeanC: number      // mean radiator face temp (incl. subsolar kick)
  flowEffectiveLps: number   // pump flow at the channel restriction
  loopDeltaTC: number        // ΔT across the inlet→outlet of the radiator
  // Power model (phase-aware).
  sunFactor: number          // 1 = full sun, 0 = umbra
  pvGenKw: number            // PV generation at this phase
  loadKw: number             // total electrical load (IT + pump + compressor)
  netPowerKw: number         // pvGen − load (negative ⇒ battery discharge)
}

// Profile-driven surface-area multiplier. Honeycomb gets a fixed bump (it's
// inherently densely-folded); other profiles scale with (rib_count × rib_depth)
// per unit broadside.
export function profileSurfaceMult(p: ExteriorParams): number {
  const ribDensity = (p.ribCount * p.ribDepth) / Math.max(p.finW, 0.001)
  switch (p.profile) {
    case 'flat':        return 1.0
    case 'half_cyl':    return 1.0 + 0.5 * ribDensity
    case 'trapezoidal': return 1.0 + 0.7 * ribDensity
    case 'honeycomb':   return 1.8
  }
}

// Setpoint constants — tuned so the default preset has slight headroom and
// the bottleneck behavior is visible at the extreme presets.
const NOMINAL_EQUIPMENT_C = 25
const NOMINAL_RADIATOR_C = 30
const RADIATOR_RATING_KW_PER_M2 = 1.2   // tuned so a 19 m² baseline rejects ~22 kW
const PUMP_KW_TO_LPS_NOMINAL = 0.25     // L/s per kW pump electrical
const COOLANT_RHO_CP = 4.18              // kJ/(L·K) — water-like
const NOMINAL_LOOP_DT_C = 18             // design ΔT across the loop
const EXCESS_K_DEG_PER_KW = 0.9          // °C per kW of excess heat
const EXCESS_RAD_BIAS = 0.4              // fraction of equipment ΔT excess that reaches the radiator

// ─── Orbital constants ───────────────────────────────────────────────────
// Phase convention (matches OrbitPhaseSlider + the SAT heatmap bias):
//   phase 0   = subsolar (max sun)
//   phase 0.5 = eclipse mid (behind Earth)
//
// One orbit is the repeating thermal/power unit — there's no seasonal /
// beta-angle model, so a "24h" result is just ORBITS_PER_DAY identical
// cycles. Energy aggregates extrapolate from one orbit accordingly.
export const ORBIT_REAL_MINUTES = 90        // LEO mapping for energy/24h math
export const ORBITS_PER_DAY = (24 * 60) / ORBIT_REAL_MINUTES // = 16
// Phase GG: ECLIPSE_HALF_WIDTH / ECLIPSE_EDGE no longer drive the eclipse
// window — sunlightFactor uses per-sat umbra. Kept as a stale constant for
// any external script that might still import it; no callers in-tree.
export const ECLIPSE_HALF_WIDTH = 0.19
const PV_GEN_MAX_KW = 120                   // wing array capability at full sun
const PV_TRACK_EFF = 0.9                    // single-axis SADA cosine-loss factor
const RAD_SUN_PENALTY = 0.18                // max fractional Q_rad loss near subsolar
const RAD_ECLIPSE_BOOST = 0.08              // cold-space bonus in shadow
const RAD_SOLAR_KICK_C = 12                 // °C added to radiator face at subsolar
const SETPOINT_EXCEED_C = 27                // "above setpoint" threshold for daily mins

// Sunlight factor: 1 = full sun, 0 = umbra. Per-sat (Phase GG): runs the
// cylindrical-umbra slab check on the canonical orbit position for THIS
// (plane, slot, phase), so the equipment / radiator / battery curves agree
// with the heatmap shader's eclipse gate and the chart's eclipse band lands
// where the sat actually is shadowed. High-β orbits (plane 1, β ≈ +84°)
// never see umbra → always returns 1.
//
// Pre-GG this was a generic phase-only function (eclipse fixed at 0.5),
// which disagreed with the per-sat scene geometry for every plane except
// the canonical one.
import { umbraFraction as _umbraFraction } from '../sim/umbra'
export function sunlightFactor(plane: number, slot: number, phase: number): number {
  return 1 - _umbraFraction(plane, slot, phase)
}

export function computeDerivedAtPhase(
  p: SimParams,
  plane: number,
  slot: number,
  phase: number,
): SimDerived {
  const ext = p.exterior
  const inn = p.interior

  // Heat generated (phase-independent — IT load runs through eclipse on
  // battery; sustainability is reported by the orbit sweep, not enforced).
  const qItKw = (inn.rackCount * inn.serversPerRack * inn.wattsPerServer * 0.96) / 1000

  // Pump bottleneck.
  // Capacity scales with pump kW; restricted by channel geometry (smaller
  // channels → higher resistance → less effective flow). Inlet port also
  // affects the bottleneck (mm² area, normalized to 25-mm baseline).
  const channelArea = ext.channelCount * ext.channelWidthMm * ext.channelDepthMm
  const channelFactor = Math.min(1.5, Math.max(0.3, channelArea / 192)) // 8 × 8 × 3 = 192 baseline
  const inletFactor = Math.min(1.2, Math.max(0.5, ext.inletPortMm / 25))
  const pumpMaxLps = inn.pumpKw * PUMP_KW_TO_LPS_NOMINAL * (inn.pumpCapacityLps / 0.5)
  const flowEffectiveLps = Math.min(pumpMaxLps * channelFactor * inletFactor, pumpMaxLps)
  const qPumpMaxKw = COOLANT_RHO_CP * flowEffectiveLps * NOMINAL_LOOP_DT_C

  // Chiller bottleneck. COP drops as load rises (a small efficiency penalty,
  // not a thermodynamic limit — but visually defensible).
  const qChillerNominalKw = inn.compressorKw * inn.chillerCopNominal
  const loadFrac = Math.min(1.5, qItKw / Math.max(qChillerNominalKw, 0.01))
  const copEffective = Math.max(1.5, inn.chillerCopNominal - 0.5 * Math.min(1, loadFrac))
  const qChillerKw = inn.compressorKw * copEffective

  // Radiator bottleneck — phase-aware. Base rating from area × profile, then:
  //   - near subsolar: albedo + residual fin absorption eat into capacity
  //     (scaled by subsolar proximity, only while lit)
  //   - in eclipse: deep-space-only view factor gives a small boost
  const surfaceMult = profileSurfaceMult(ext)
  const areaM2 = 2 * ext.finW * ext.finH * 2 * surfaceMult // 2 blades × 2 faces
  const sunFactor = sunlightFactor(plane, slot, phase)
  const subsolar = Math.max(0, Math.cos(phase * Math.PI * 2))
  const qRadBaseKw = areaM2 * RADIATOR_RATING_KW_PER_M2
  const qRadKw = qRadBaseKw
    * (1 + RAD_ECLIPSE_BOOST * (1 - sunFactor) - RAD_SUN_PENALTY * sunFactor * subsolar)

  // Equilibrium — bottleneck is the weakest link.
  const qDissipatedKw = Math.min(qPumpMaxKw, qChillerKw, qRadKw)
  const bottleneck =
    qDissipatedKw === qPumpMaxKw ? 'pump'
    : qDissipatedKw === qChillerKw ? 'chiller'
    : 'radiator'

  const excessKw = Math.max(0, qItKw - qDissipatedKw)
  const deltaTexcessC = excessKw * EXCESS_K_DEG_PER_KW

  const equipmentMeanC = NOMINAL_EQUIPMENT_C + deltaTexcessC
  // Radiator runs hotter when we're dumping more heat (bigger load), gets a
  // kick from any excess bleeding through, plus direct solar warming of the
  // panel face near subsolar.
  const radiatorMeanC = NOMINAL_RADIATOR_C
    + (qDissipatedKw / Math.max(qRadKw, 0.001)) * 15
    + deltaTexcessC * EXCESS_RAD_BIAS
    + RAD_SOLAR_KICK_C * sunFactor * subsolar

  // Loop ΔT — actual rise across the inlet→outlet, based on effective flow.
  const loopDeltaTC = qDissipatedKw / Math.max(COOLANT_RHO_CP * flowEffectiveLps, 0.01)

  // Power model. Electrical IT load is the raw rack wattage (qIt is the 96%
  // that becomes heat); pump + compressor are overhead loads.
  const loadKw =
    (inn.rackCount * inn.serversPerRack * inn.wattsPerServer) / 1000
    + inn.pumpKw
    + inn.compressorKw
  const pvGenKw = PV_GEN_MAX_KW * PV_TRACK_EFF * sunFactor
  const netPowerKw = pvGenKw - loadKw

  return {
    qItKw,
    qPumpMaxKw,
    qChillerKw,
    qRadKw,
    qDissipatedKw,
    bottleneck,
    copEffective,
    loadFrac,
    surfaceMult,
    areaM2,
    excessKw,
    deltaTexcessC,
    equipmentMeanC,
    radiatorMeanC,
    flowEffectiveLps,
    loopDeltaTC,
    sunFactor,
    pvGenKw,
    loadKw,
    netPowerKw,
  }
}

// ─── Orbit sweep — one full cycle + battery integration + 24h totals ─────

export type OrbitSweep = {
  // Per-sample arrays (n points around the phase circle, phase[i] = i/n).
  phase: number[]
  equipmentC: number[]
  radiatorC: number[]
  qDissipatedKw: number[]
  pvGenKw: number[]
  socPct: number[]
  // Per-orbit aggregates.
  minEquipC: number
  meanEquipC: number
  maxEquipC: number
  minRadC: number
  meanRadC: number
  maxRadC: number
  worstPhase: number          // phase of max equipment temp
  eclipseFrac: number         // fraction of the orbit with sunFactor < 0.5
  batteryMinSocPct: number
  powerSustainable: boolean   // orbit net energy ≥ 0 AND min SoC > 0
  // Daily (24h = ORBITS_PER_DAY identical orbits) extrapolations.
  kwhRejectedPerDay: number
  kwhGeneratedPerDay: number
  eclipseMinPerDay: number
  minAboveSetpointPerDay: number
}

export function computeOrbitSweep(
  p: SimParams,
  plane: number,
  slot: number,
  n = 64,
): OrbitSweep {
  const phase: number[] = []
  const equipmentC: number[] = []
  const radiatorC: number[] = []
  const qDissipatedKw: number[] = []
  const pvGenKw: number[] = []
  const socPct: number[] = []

  const capKwh = Math.max(0.001, p.interior.batteryCapacityKwh)
  const dtH = ORBIT_REAL_MINUTES / 60 / n // hours per sample step

  let sumEquip = 0
  let sumRad = 0
  let sumDiss = 0
  let sumGen = 0
  let minEquip = Infinity, maxEquip = -Infinity, worstPhase = 0
  let minRad = Infinity, maxRad = -Infinity
  let eclipseCount = 0
  let aboveSetpointCount = 0
  let netEnergyKwh = 0

  // Battery starts full at phase 0 — subsolar, freshly recharged. Integrate
  // forward one orbit; clamped at [0, cap]. If orbit net energy < 0 the SoC
  // declines orbit-over-orbit and the config is flagged unsustainable.
  let socKwh = capKwh
  let minSocKwh = capKwh

  for (let i = 0; i < n; i++) {
    const ph = i / n
    const d = computeDerivedAtPhase(p, plane, slot, ph)
    phase.push(ph)
    equipmentC.push(d.equipmentMeanC)
    radiatorC.push(d.radiatorMeanC)
    qDissipatedKw.push(d.qDissipatedKw)
    pvGenKw.push(d.pvGenKw)

    socKwh = Math.max(0, Math.min(capKwh, socKwh + d.netPowerKw * dtH))
    minSocKwh = Math.min(minSocKwh, socKwh)
    socPct.push((socKwh / capKwh) * 100)
    netEnergyKwh += d.netPowerKw * dtH

    sumEquip += d.equipmentMeanC
    sumRad += d.radiatorMeanC
    sumDiss += d.qDissipatedKw
    sumGen += d.pvGenKw
    if (d.equipmentMeanC > maxEquip) { maxEquip = d.equipmentMeanC; worstPhase = ph }
    minEquip = Math.min(minEquip, d.equipmentMeanC)
    minRad = Math.min(minRad, d.radiatorMeanC)
    maxRad = Math.max(maxRad, d.radiatorMeanC)
    if (d.sunFactor < 0.5) eclipseCount++
    if (d.equipmentMeanC > SETPOINT_EXCEED_C) aboveSetpointCount++
  }

  const eclipseFrac = eclipseCount / n
  const batteryMinSocPct = (minSocKwh / capKwh) * 100

  return {
    phase,
    equipmentC,
    radiatorC,
    qDissipatedKw,
    pvGenKw,
    socPct,
    minEquipC: minEquip,
    meanEquipC: sumEquip / n,
    maxEquipC: maxEquip,
    minRadC: minRad,
    meanRadC: sumRad / n,
    maxRadC: maxRad,
    worstPhase,
    eclipseFrac,
    batteryMinSocPct,
    powerSustainable: netEnergyKwh >= 0 && minSocKwh > 0,
    // Daily totals: mean power × 24 h (identical orbits all day).
    kwhRejectedPerDay: (sumDiss / n) * 24,
    kwhGeneratedPerDay: (sumGen / n) * 24,
    eclipseMinPerDay: eclipseFrac * 24 * 60,
    minAboveSetpointPerDay: (aboveSetpointCount / n) * 24 * 60,
  }
}

// ─── Zustand slice ───────────────────────────────────────────────────────

type State = {
  // While `active`, components like LiquidRadiator + the heatmap coupler read
  // from this slice instead of falling back to module-default constants.
  // Toggled on by SimulateApp mount, off by unmount.
  active: boolean
  params: SimParams
  // Orbit phase (0..1; 0 = subsolar, 0.5 = eclipse mid) selected by the Sim
  // page's phase slider. Drives the instantaneous physics readouts AND (via
  // useSimCoupler → setOrbitPhaseOverride) the 3D sun/articulation/heatmap.
  phase: number
  // Stored preset slots (session-scoped). "default" stays read-only; the
  // three "custom" slots can be overwritten by the user via Save Preset.
  presets: Record<PresetSlot, SimParams>
  // Currently selected preset (UI only — doesn't gate edits).
  activePreset: PresetSlot
  // Sat selected by the Simulate page's Orbit tab. When non-null this overrides
  // the route-derived scene sat (so the user can swap which orbit the sim
  // models without leaving /simulate). null → fall back to the route param.
  // satId stays the source of truth; plane/slot are kept alongside so the
  // table UI can highlight the row without re-derivation.
  selectedOrbit: { satId: string; plane: number; slot: number } | null

  setActive: (active: boolean) => void
  setPhase: (phase: number) => void
  patchExterior: (patch: Partial<ExteriorParams>) => void
  patchInterior: (patch: Partial<InteriorParams>) => void
  loadPreset: (slot: PresetSlot) => void
  savePresetFromCurrent: (slot: PresetSlot) => void  // 'default' is no-op
  resetToDefault: () => void
  setSelectedOrbit: (o: { satId: string; plane: number; slot: number } | null) => void
}

const INITIAL_PRESETS: Record<PresetSlot, SimParams> = {
  default: DEFAULT_SIM_PARAMS,
  custom1: DEFAULT_SIM_PARAMS,
  custom2: DEFAULT_SIM_PARAMS,
  custom3: DEFAULT_SIM_PARAMS,
}

export const useSimStore = create<State>((set, get) => ({
  active: false,
  params: DEFAULT_SIM_PARAMS,
  phase: 0,
  presets: INITIAL_PRESETS,
  activePreset: 'default',
  selectedOrbit: null,

  setActive: (active) => set({ active }),
  setPhase: (phase) => set({ phase: Math.max(0, Math.min(1, phase)) }),
  patchExterior: (patch) =>
    set((s) => ({
      params: { ...s.params, exterior: { ...s.params.exterior, ...patch } },
    })),
  patchInterior: (patch) =>
    set((s) => ({
      params: { ...s.params, interior: { ...s.params.interior, ...patch } },
    })),
  loadPreset: (slot) => set({ params: get().presets[slot], activePreset: slot }),
  savePresetFromCurrent: (slot) => {
    if (slot === 'default') return
    set((s) => ({
      presets: { ...s.presets, [slot]: s.params },
      activePreset: slot,
    }))
  },
  resetToDefault: () =>
    set({ params: DEFAULT_SIM_PARAMS, activePreset: 'default' }),
  setSelectedOrbit: (o) => set({ selectedOrbit: o }),
}))
