import * as THREE from 'three'
import { SCENE_SUN_DIR_VEC } from '../../sim/constants'
import {
  HEATMAP_RANGES,
  HEATMAP_SCHEMES,
  loadHeatmapSettings,
  type HeatmapRangeKey,
  type HeatmapScheme,
} from '../../state/heatmapSettings'

// Sun-direction + per-component thermal shader for the SAT view.
//
// Field model:
//   tempC = uBaseC + cosθ * uSunGainC + (noise - 0.5) * uNoiseAmount
//   where cosθ = dot(worldNormal, uSunDir)  ∈ [-1, +1]
//
// Each component (bus, wings, radiator, dish, lasers, …) gets its own
// material instance with tuned uBaseC / uSunGainC / uNoiseAmount so the
// scene reads as a real engineering thermal sim:
//   - bus tracks live sim hotTemp
//   - radiator stays warm even in shadow (internal heat rejection)
//   - solar wings swing hardest (PV absorbs sun, back side radiates)
//   - small components (lasers, antennas, thrusters) get a flatter response
//     with reduced noise so they read as "roughly this temp" patches
//
// Output is mapped through a 5-stop ramp (deep blue → cyan → pale → amber →
// red) over a wide −150°C → +150°C range to match real orbital extremes.

// Initial palette + range come from the persisted user setting (or defaults
// on first load). After mount, the React store layer keeps these in sync
// across all live materials via setSatHeatmapPalette / setSatHeatmapRange.
const _initialSettings = loadHeatmapSettings()
const _initialRange = HEATMAP_RANGES[_initialSettings.rangeKey]
export const SAT_TEMP_MIN_C = _initialRange.minC
export const SAT_TEMP_MAX_C = _initialRange.maxC

function stopsToColors(stops: readonly string[]): THREE.Color[] {
  return stops.map((s) => new THREE.Color(s))
}

// 5-stop palette — initialized from the persisted scheme. Mutable across the
// session via setSatHeatmapPalette below.
const RAMP_COLORS: THREE.Color[] = stopsToColors(HEATMAP_SCHEMES[_initialSettings.scheme].stops)
const RAMP = {
  c0: RAMP_COLORS[0],
  c1: RAMP_COLORS[1],
  c2: RAMP_COLORS[2],
  c3: RAMP_COLORS[3],
  c4: RAMP_COLORS[4],
}

// Sun direction is canonical scene-wide — see SCENE_SUN_DIR_VEC in constants.
// Normalized once at module load and shared across all sat-heatmap instances.
export const SAT_SUN_DIR = new THREE.Vector3(...SCENE_SUN_DIR_VEC).normalize()

// Effective cosθ ceiling for fragments the shadow map flags as occluded.
// Negative → shadowed surfaces read slightly cooler than uBaseC even when
// their normal points at the sun. User picked -0.3 ("slightly cooler than
// ambient") during the Z.7 follow-up. Centralized here so the shader and any
// JS-side mirror (currently none; sampleSatTempC doesn't sample shadows) stay
// in sync.
export const SHADOWED_COS_CLAMP = -0.3

export type SatHeatmapConfig = {
  baseC: number       // °C — component "ambient" temperature
  sunGainC: number    // °C — full-sun (cosθ=1) lifts by this much; shadow pulls by same
  noiseAmount: number // °C peak-to-peak noise amplitude
  noiseScale: number  // spatial frequency of the noise (1/scene-unit)
  // Phase FF: in-eclipse cooling magnitude. tempC -= eclipseCoolingC ×
  // uEclipsedF, so during full umbra (uEclipsedF=1) the surface drops by
  // this much below its baseline. Thin radiative surfaces (wings, dish,
  // small fittings) cool fast → big number. Thermally massive or
  // actively-heated surfaces (bus, radiator with coolant flowing through)
  // cool less → smaller number / zero.
  eclipseCoolingC: number
  // Phase HH: cooling when a fragment is in shadow (GPU shadow map OR
  // per-fragment wing OBB — `shadow` in the fragment shader is max() of
  // both sources). tempC -= shadowCoolingC × shadow. Lets the radiator
  // visibly cool by ~30 °C when the wing's silhouette falls on it, which
  // the cosθ clamp alone only delivers ~10 °C of (radiators are
  // edge-on-tracking so cosθ is already near zero when lit). Same intent
  // as eclipseCoolingC but reacts to local shadow, not orbit-position
  // umbra. tooltip mirror in sampleSatTempC does NOT include this term —
  // sampleSatTempC doesn't run the OBB test, accepted mismatch.
  shadowCoolingC: number
}

// Tuned per component class. Approximate physics, picked for visual clarity:
//   - Bus base tracks sim hotTemp (~+15°C nominal); set live each frame
//   - Wings swing hardest — PV absorbs strongly, back face radiates to cold space
//   - Radiator stays warm in shadow because it's rejecting payload heat
//   - Dish runs cool — earth-facing, no PV, modest dissipation
//   - Small components: half-noise so they don't get visually distracting blotches
export const SAT_HEATMAP_CONFIGS = {
  // Bus has thermal mass + MLI insulation; cools moderately fast in eclipse.
  bus:           { baseC:  10, sunGainC: 70,  noiseAmount: 25, noiseScale: 1.5, eclipseCoolingC:  50, shadowCoolingC: 15 },
  // Wings are thin PV laminate — high surface-to-mass; radiate fast to deep
  // space. Real LEO PV temp drops ~120°C → −100°C across an eclipse arc.
  // Wings don't receive shadow (uReceiveShadow=0, no wing-OBB on self), so
  // shadowCoolingC is irrelevant — kept at 0.
  wing:          { baseC:  20, sunGainC: 100, noiseAmount: 30, noiseScale: 2.0, eclipseCoolingC: 130, shadowCoolingC:  0 },
  // Radiator stays warm — coolant loop keeps feeding payload heat through it.
  radiator:      { baseC:  45, sunGainC: 25,  noiseAmount: 20, noiseScale: 1.2, eclipseCoolingC:  10, shadowCoolingC: 25 },
  // Deployable liquid-radiator blades (vertical column above + below the core).
  // Run hot — actively rejecting payload heat. Less sun-driven than the bus
  // since the blade's normal is broadside, so cosθ averages low across the
  // panel. Low noiseScale → broad horizontal striations along the height,
  // evoking the stacked-panel look of the reference design.
  // Eclipse cooling small — pump keeps liquid warm.
  // Shadow cooling sizeable — when wing OBB shades the broadside, the
  // shaded region needs a visible delta over the edge-on-cosθ baseline.
  liquidRadiator:{ baseC:  38, sunGainC: 35,  noiseAmount: 18, noiseScale: 0.8, eclipseCoolingC:  10, shadowCoolingC: 35 },
  // sat-24 variant: blades sit on the wing's anti-sun face so their normal
  // averages ~perpendicular to the sun direction (or anti-sun while the wing
  // tracks). Solar gain collapses to a small residual — the shader's cosθ
  // clamp gives the rest of the shadow story for free. Slightly cooler base
  // reflects the shadowed steady-state. Same coolant-loop logic for eclipse.
  liquidRadiatorShadowed:{ baseC: 35, sunGainC: 5, noiseAmount: 18, noiseScale: 0.8, eclipseCoolingC: 10, shadowCoolingC: 35 },
  // Structural arm trusses between bus and solar wings. Cool, slate-toned.
  // Thin extruded geometry → cools fast.
  arm:           { baseC:  -5, sunGainC: 30,  noiseAmount: 6,  noiseScale: 2.0, eclipseCoolingC:  90, shadowCoolingC: 20 },
  // Earth-facing dish — already cool baseline; radiates further in shadow.
  dish:          { baseC: -10, sunGainC: 50,  noiseAmount: 12, noiseScale: 1.8, eclipseCoolingC:  80, shadowCoolingC: 20 },
  // Small electrical fittings — modest mass, modest survival heaters, so
  // their eclipse temps drop but not as drastically as bare structural truss.
  laser:         { baseC: -15, sunGainC: 35,  noiseAmount: 8,  noiseScale: 2.5, eclipseCoolingC:  60, shadowCoolingC: 20 },
  antennaPatch:  { baseC: -10, sunGainC: 45,  noiseAmount: 12, noiseScale: 2.5, eclipseCoolingC:  70, shadowCoolingC: 20 },
  whip:          { baseC: -15, sunGainC: 30,  noiseAmount: 6,  noiseScale: 2.5, eclipseCoolingC:  80, shadowCoolingC: 20 },
  thruster:      { baseC: -20, sunGainC: 40,  noiseAmount: 10, noiseScale: 2.5, eclipseCoolingC:  60, shadowCoolingC: 20 },
} satisfies Record<string, SatHeatmapConfig>

export type SatHeatmapKind = keyof typeof SAT_HEATMAP_CONFIGS

// Registry of every live sat-heatmap material. The orbit-phase driver
// iterates this set per-frame to push the same uPhaseBiasC into every
// material at once — cheaper than threading the uniform through 8 component
// kinds individually.
const SAT_HEATMAP_MATERIALS = new Set<THREE.ShaderMaterial>()

// Internal accessor for the Simulate page coupler — iterates every live
// SAT-heatmap material so it can push per-frame overrides (radiator uBaseC,
// etc.) without each component subscribing individually. Underscore prefix
// flags "not for general use."
export function _allSatHeatmapMaterials(): Iterable<THREE.ShaderMaterial> {
  return SAT_HEATMAP_MATERIALS
}

export function setSatHeatmapPhaseBiasC(biasC: number): void {
  for (const mat of SAT_HEATMAP_MATERIALS) {
    mat.uniforms.uPhaseBiasC.value = biasC
  }
}

// Push the (possibly orbit-phase-rotated) effective sun direction into every
// live sat-heatmap material. Keeps the shader's cosθ heat distribution in
// lockstep with the visible <Sun /> component and the wing/fin articulation
// — so when scrubbing orbit phase, the hot spot on the wing visibly tracks
// the sun disc instead of staying frozen at SCENE_SUN_DIR_VEC.
export function setSatHeatmapSunDir(dir: THREE.Vector3): void {
  for (const mat of SAT_HEATMAP_MATERIALS) {
    ;(mat.uniforms.uSunDir.value as THREE.Vector3).copy(dir)
  }
}

// Switch every live sat-heatmap material between temperature mode (0) and
// solar-flux mode (1). Solar-flux mode bypasses the temperature ramp and
// renders incident solar intensity (max(0, cosθ) × shadowMask) directly,
// giving a "where does sunlight land right now" view that pairs with the
// quantitative shading factor in the inspector.
export function setSatHeatmapMode(mode: 'temp' | 'flux'): void {
  const v = mode === 'flux' ? 1 : 0
  for (const mat of SAT_HEATMAP_MATERIALS) {
    mat.uniforms.uMode.value = v
  }
}

// Push the "fraction of eclipsed-ness" into every live sat heatmap material.
// 0 = fully lit (default; what the live SAT view stays on), 1 = fully in
// Earth's umbra. Smoothstepping through the penumbra is the caller's job —
// the shader just multiplies the sun-gain / flux contribution by (1 - this).
// The Sim page's coupler is the only writer right now; the live view never
// touches it so its sat surfaces stay fully lit during the cosmetic orbit
// rotation (matches existing behavior).
export function setSatHeatmapEclipsed(f: number): void {
  const clamped = Math.max(0, Math.min(1, f))
  for (const mat of SAT_HEATMAP_MATERIALS) {
    mat.uniforms.uEclipsedF.value = clamped
  }
}

// Push the sun directional light's shadow map texture + projection matrix
// into every live sat-heatmap material. Called from SatelliteModel's per-
// frame driver after positioning the light at currentEffSunDir, so the
// shadow render lands before the main render and uShadowMatrix reflects the
// light's current orientation. Pass (null, null) to disable shadow sampling
// (uShadowEnabled flips to 0 → fragment shader skips the shadow branch).
export function setSatHeatmapShadow(
  map: THREE.Texture | null,
  matrix: THREE.Matrix4 | null,
): void {
  const enabled = map && matrix ? 1.0 : 0.0
  for (const mat of SAT_HEATMAP_MATERIALS) {
    mat.uniforms.uShadowEnabled.value = enabled
    if (enabled > 0.5 && map && matrix) {
      mat.uniforms.uShadowMap.value = map
      ;(mat.uniforms.uShadowMatrix.value as THREE.Matrix4).copy(matrix)
    }
  }
}

// Swap the 5-stop palette on every live sat-heatmap material. Called by the
// store when the user picks a new color scheme. New materials created after
// this call read the latest palette from the module-level RAMP object.
export function setSatHeatmapPalette(scheme: HeatmapScheme): void {
  const stops = HEATMAP_SCHEMES[scheme].stops
  RAMP.c0.set(stops[0])
  RAMP.c1.set(stops[1])
  RAMP.c2.set(stops[2])
  RAMP.c3.set(stops[3])
  RAMP.c4.set(stops[4])
  for (const mat of SAT_HEATMAP_MATERIALS) {
    ;(mat.uniforms.uC0.value as THREE.Color).copy(RAMP.c0)
    ;(mat.uniforms.uC1.value as THREE.Color).copy(RAMP.c1)
    ;(mat.uniforms.uC2.value as THREE.Color).copy(RAMP.c2)
    ;(mat.uniforms.uC3.value as THREE.Color).copy(RAMP.c3)
    ;(mat.uniforms.uC4.value as THREE.Color).copy(RAMP.c4)
  }
}

// Swap the temperature range (uTempMinC/uTempMaxC) on every live sat-heatmap
// material. Out-of-range temps clip to the endpoint colors via the shader's
// existing clamp() — no extra logic needed.
export function setSatHeatmapRange(rangeKey: HeatmapRangeKey): void {
  const r = HEATMAP_RANGES[rangeKey]
  CURRENT_MIN_C = r.minC
  CURRENT_MAX_C = r.maxC
  for (const mat of SAT_HEATMAP_MATERIALS) {
    mat.uniforms.uTempMinC.value = r.minC
    mat.uniforms.uTempMaxC.value = r.maxC
  }
}

// Module-level cache of the latest range so freshly-created materials inherit
// the user's current choice (not the static SAT_TEMP_MIN_C/_MAX_C constants).
let CURRENT_MIN_C = SAT_TEMP_MIN_C
let CURRENT_MAX_C = SAT_TEMP_MAX_C

export function makeSatHeatmapMaterial(kind: SatHeatmapKind): THREE.ShaderMaterial {
  const cfg = SAT_HEATMAP_CONFIGS[kind]
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uBaseC: { value: cfg.baseC },
      uSunGainC: { value: cfg.sunGainC },
      uNoiseAmount: { value: cfg.noiseAmount },
      uNoiseScale: { value: cfg.noiseScale },
      uSunDir: { value: SAT_SUN_DIR.clone() },
      uTempMinC: { value: CURRENT_MIN_C },
      uTempMaxC: { value: CURRENT_MAX_C },
      uPhaseBiasC: { value: 0 },
      // Optional inlet-gradient + channel-banding for radiator-like surfaces.
      // Default values are no-ops so every other component kind is unaffected.
      // Liquid radiator blades set these per-instance (see LiquidRadiator
      // in SatelliteModel.tsx) to model coolant cooling along the flow
      // direction and faint vertical stripes for internal channel layout.
      uInletBoostC: { value: 0 },     // peak Δ°C added at the inlet
      uInletY: { value: 0 },          // world-Y of the inlet edge
      uFalloffLen: { value: 1 },      // scene units; exp(-d/falloff) decay
      uChannelAmpC: { value: 0 },     // ±Δ°C amplitude of channel stripes
      uChannelFreqX: { value: 1 },    // channels per scene-unit along X
      // Shadow sampling — set per-frame from the sun directional light's
      // shadow.matrix + shadow.map.texture (see setSatHeatmapShadow). When
      // uShadowEnabled < 0.5, the fragment skips shadow sampling entirely
      // (used as a fallback for the first frame before the light's shadow
      // map is allocated, and for places that mount the materials outside
      // a shadow-casting scene).
      uShadowMap: { value: null as THREE.Texture | null },
      uShadowMatrix: { value: new THREE.Matrix4() },
      uShadowEnabled: { value: 0 },
      // Per-kind opt-out of shadow *reception*. The wing kind sets this to 0
      // because the wing is razor-thin (h=0.0125) and is both caster and
      // receiver — the shader would sample its own depth back and false-shadow
      // an entire wing whenever the sub-texel projection lands on the unlucky
      // side of the bias. Wings can't geometrically occlude themselves anyway
      // (single thin plane, no concave folds), so dropping reception costs
      // nothing visually and removes the wing-self-shadow artifact. Other
      // kinds (radiator, bus, fins) still read this as 1 and pick up wing
      // shadows correctly.
      // wing/liquidRadiator/liquidRadiatorShadowed opt out of GPU shadow
      // reception. Wing: self-shadows on its own thin geometry (AA.2).
      // Radiators: pick up the wing's silhouette through the per-fragment
      // OBB path below instead — it's pixel-perfect where the shadow map
      // PCF kernel bands. Other kinds (bus, dish, fittings) keep shadow
      // reception so they show wing-cast shadow normally.
      uReceiveShadow: {
        value:
          kind === 'wing' ||
          kind === 'liquidRadiator' ||
          kind === 'liquidRadiatorShadowed'
            ? 0
            : 1,
      },
      // Per-fragment ray-vs-wing-OBB sun-shadow test — adds the wing's
      // pixel-perfect silhouette to the radiator render without relying on
      // the GPU shadow map's PCF kernel (which bands at thin-caster
      // precision). uWingCount = 0..2 active wings; their inverse world
      // matrices transform the fragment-to-sun ray into wing-local space
      // where we do a plain AABB slab test against ±halfExtents. Default
      // count=0 → no test runs. LiquidRadiator (SAT-23) passes both wings;
      // YokeMountedRadiators (SAT-24) passes only its own wing.
      uWingCount: { value: 0 },
      uWing0InvMat: { value: new THREE.Matrix4() },
      uWing1InvMat: { value: new THREE.Matrix4() },
      uWingHalfExtents: { value: new THREE.Vector3(1, 1, 1) },
      // Cinematic-only inflation of the wing OBB's local-Y (thin-axis) extent
      // used by the shadow ray test. The wing's rendered geometry stays
      // razor-thin (h=0.0125), but a thicker shadow slab catches receivers
      // that the physically-thin wing's umbra would otherwise miss to the
      // sub-millimeter precision the user can't possibly perceive. Default 0
      // → no inflation, behaves identically (radiator path stays exact).
      // The bus instance bumps this to BUS_WING_SHADOW_THICKEN so the wing
      // silhouette actually paints onto the small central body across the
      // orbit phases where the wing is visibly between the sun and the bus.
      uWingShadowThicken: { value: 0 },
      // 0 = temperature heatmap (default). 1 = solar-flux heatmap — render
      // max(0, cosθ) * shadowMask through a dark→yellow palette so the user
      // sees literally where sunlight is being absorbed right now. Toggled
      // via setSatHeatmapMode below.
      uMode: { value: 0 },
      // 0..1 fraction of "the sat is currently in Earth's umbra." 0 = fully
      // lit (no eclipse), 1 = fully eclipsed. Smoothstepped through penumbra
      // by the sim coupler. Multiplied into the flux output AND the
      // cosθ × uSunGainC term in temp mode so the sat visibly darkens /
      // cools during the eclipse arc of whatever orbit the user selected
      // in the Sim page's Orbit tab. Default 0 → behaves identically to
      // pre-feature (the live SAT view stays fully lit since no coupler
      // pushes a non-zero value there).
      uEclipsedF: { value: 0 },
      // Phase FF: per-kind in-eclipse cooling magnitude. tempC -= cooling ×
      // uEclipsedF, smoothstepped through penumbra. Wings/dish/arms cool a
      // lot (thin radiators to deep space). Bus moderates (thermal mass +
      // MLI). Radiator with coolant flow barely cools. See SAT_HEATMAP_CONFIGS.
      uEclipseCoolingC: { value: cfg.eclipseCoolingC },
      // Phase HH: tempC -= uShadowCoolingC × shadow, where shadow is the
      // max of GPU-shadow-map + per-fragment wing OBB. Per-kind tuned so
      // the radiator (designed to track edge-on; cosθ near zero when lit)
      // gets a visible cool-down when the wing silhouette falls on it.
      uShadowCoolingC: { value: cfg.shadowCoolingC },
      // cosθ ceiling applied when a fragment is in shadow. -0.3 ≈ "the
      // surface is in the wing's umbra; even if its normal points at the
      // sun, treat it as moderately heat-shedding." User-tunable via
      // SHADOWED_COS_CLAMP below.
      uShadowedCosClamp: { value: SHADOWED_COS_CLAMP },
      uC0: { value: RAMP.c0.clone() },
      uC1: { value: RAMP.c1.clone() },
      uC2: { value: RAMP.c2.clone() },
      uC3: { value: RAMP.c3.clone() },
      uC4: { value: RAMP.c4.clone() },
    },
    vertexShader: /* glsl */ `
      // Phase EE: logarithmicDepthBuffer is on for the SAT scene's Canvas
      // so the 25-SU sat can share a depth buffer with the 1.43M-SU Earth
      // without z-fighting. Custom ShaderMaterials don't get log-depth
      // writes for free — three's chunks have to be #included so this
      // shader writes the same log-depth value the standard materials do.
      // Without these, sat fragments end up in linear-depth space, Earth
      // is in log space, depth compare wins for whichever value is smaller
      // (Earth ~always), and the sat gets occluded by the planet.
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform mat4 uShadowMatrix;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec4 vShadowCoord;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        // Sat meshes use uniform-scale transforms (translations + rotations
        // only — no per-axis scaling), so mat3(modelMatrix) is the correct
        // world-normal transform without computing a full normal matrix.
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        // Project to the sun-light's shadow-map space. uShadowMatrix is the
        // texture-space projection three computes each frame from the
        // directional light's orthographic shadow camera; multiplying world
        // position by it gives a vec4 whose .xy/.w are UVs into the shadow
        // map and .z/.w is the fragment's normalized depth from the light.
        vShadowCoord = uShadowMatrix * wp;
        gl_Position = projectionMatrix * viewMatrix * wp;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <packing>
      #include <logdepthbuf_pars_fragment>
      uniform float uBaseC;
      uniform float uSunGainC;
      uniform float uNoiseAmount;
      uniform float uNoiseScale;
      uniform vec3  uSunDir;
      uniform float uTempMinC;
      uniform float uTempMaxC;
      uniform float uPhaseBiasC;
      uniform float uInletBoostC;
      uniform float uInletY;
      uniform float uFalloffLen;
      uniform float uChannelAmpC;
      uniform float uChannelFreqX;
      uniform sampler2D uShadowMap;
      uniform float uShadowEnabled;
      uniform float uReceiveShadow;
      uniform float uShadowedCosClamp;
      uniform int   uWingCount;
      uniform mat4  uWing0InvMat;
      uniform mat4  uWing1InvMat;
      uniform vec3  uWingHalfExtents;
      uniform float uWingShadowThicken;
      uniform float uMode;
      uniform float uEclipsedF;
      uniform float uEclipseCoolingC;
      uniform float uShadowCoolingC;
      uniform vec3  uC0;
      uniform vec3  uC1;
      uniform vec3  uC2;
      uniform vec3  uC3;
      uniform vec3  uC4;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec4 vShadowCoord;

      // Ray-vs-axis-aligned-box-centered-at-origin slab intersection. The
      // box's half-extents are passed as halfExt (positive). Returns true
      // when the ray (origin, direction) enters the box at any positive t
      // > epsilon (so a fragment that's *inside* an OBB doesn't count
      // itself as its own occluder, and the small epsilon avoids self-hit
      // at coincident-surface fragments). Caller has already transformed
      // the ray into the wing's local frame via uWingNInvMat.
      bool rayHitsLocalBox(vec3 ro, vec3 rd, vec3 halfExt) {
        vec3 invD = 1.0 / rd;
        vec3 t1 = (-halfExt - ro) * invD;
        vec3 t2 = ( halfExt - ro) * invD;
        vec3 tmin = min(t1, t2);
        vec3 tmax = max(t1, t2);
        float tNear = max(max(tmin.x, tmin.y), tmin.z);
        float tFar  = min(min(tmax.x, tmax.y), tmax.z);
        return tNear <= tFar && tFar > 0.001;
      }

      // Apply the OBB test to one wing slot. Returns 1.0 if shadowed, 0.0
      // if not. originW/dirW are the fragment's world-space ray (already
      // offset slightly along the sun direction to avoid self-intersection
      // at the receiving fragment).
      float wingObbShadow(mat4 invMat, vec3 originW, vec3 dirW) {
        vec3 oL = (invMat * vec4(originW, 1.0)).xyz;
        vec3 dL = (invMat * vec4(dirW,    0.0)).xyz;
        // Cinematic thicken: inflate the wing's thin (local-Y) axis only for
        // the shadow test. The wing's rendered geometry is unchanged; this
        // just widens the "behind-the-wing" slab so coplanar receivers like
        // the bus actually intersect it. Zero for radiators → exact test.
        vec3 he = uWingHalfExtents;
        he.y += uWingShadowThicken;
        return rayHitsLocalBox(oL, dL, he) ? 1.0 : 0.0;
      }

      // Returns 1.0 if lit, 0.0 if in shadow. PCF 3×3 around the sample for
      // soft edges so the wing's straight-edge shadow on the radiator doesn't
      // alias into a hard staircase. unpackRGBAToDepth comes from the packing
      // chunk above — three packs the shadow-pass depth across 4 channels for
      // precision, and we have to undo that to compare.
      float sampleShadowMask(vec4 shadowCoord) {
        vec3 sc = shadowCoord.xyz / shadowCoord.w;
        // Outside the light's frustum → treat as lit (we don't shadow there).
        if (sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0 || sc.z > 1.0) return 1.0;
        float bias = 0.0008; // peter-panning vs. acne tradeoff; tuned visually
        float compareZ = sc.z - bias;
        // 3×3 PCF — texel size is 1/2048 with current shadow.mapSize.
        float texel = 1.0 / 2048.0;
        float lit = 0.0;
        for (int dy = -1; dy <= 1; dy++) {
          for (int dx = -1; dx <= 1; dx++) {
            vec2 off = vec2(float(dx), float(dy)) * texel;
            float stored = unpackRGBAToDepth(texture2D(uShadowMap, sc.xy + off));
            lit += compareZ <= stored ? 1.0 : 0.0;
          }
        }
        return lit / 9.0;
      }

      float hash13(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float vnoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        vec3 u = f * f * (3.0 - 2.0 * f);
        float a = hash13(i + vec3(0.0));
        float b = hash13(i + vec3(1.0, 0.0, 0.0));
        float c = hash13(i + vec3(0.0, 1.0, 0.0));
        float d = hash13(i + vec3(1.0, 1.0, 0.0));
        float e = hash13(i + vec3(0.0, 0.0, 1.0));
        float f1 = hash13(i + vec3(1.0, 0.0, 1.0));
        float g = hash13(i + vec3(0.0, 1.0, 1.0));
        float h = hash13(i + vec3(1.0, 1.0, 1.0));
        return mix(
          mix(mix(a, b, u.x), mix(c, d, u.x), u.y),
          mix(mix(e, f1, u.x), mix(g, h, u.x), u.y),
          u.z
        );
      }

      void main() {
        #include <logdepthbuf_fragment>
        vec3 n = normalize(vWorldNormal);
        float cosTh = dot(n, uSunDir); // [-1, +1]

        // Shadow occlusion — when the fragment is in the directional sun
        // light's shadow (another sat surface is between it and the sun),
        // clamp cosTh from above to uShadowedCosClamp (default -0.3). The
        // surface can't be "facing the sun" through an occluder; its only
        // remaining gain term comes from the negative-cosTh side, leaving
        // it slightly cooler than uBaseC. Lit fragments are unchanged.
        // Two independent shading sources, composed with max() (whichever
        // says "more shaded" wins). shadow = 0 → fully lit (use raw cosTh).
        // shadow = 1 → use clamp.
        //
        //   GPU shadow map — three's directional-light shadow for the
        //     bus, dish, fittings. Disabled on radiators (and wings)
        //     because the wing's razor-thin caster + radiator's ~1u
        //     standoff sits below the PCF kernel's precision floor —
        //     produces banding. See AA.2 + AA.5 in DISCUSSION_LOG.
        //   Wing OBB ray test — per-fragment ray-vs-wing-OBB; adds the
        //     wing's pixel-perfect silhouette to radiator surfaces. Sole
        //     visual wing-shadow source for radiators. Vacuum-correct:
        //     fragment is either fully in or fully out of shadow, no
        //     soft penumbra.
        //
        // The CPU shading factor that useShadingFactor computes still
        // runs — it flows into the store for sim physics + the SUNSHADE
        // inspector. It does NOT drive the shader (see AA.6); the OBB
        // is per-fragment exact, so a per-surface CPU average would
        // dim the unshaded fragments toward "average of the whole face."
        float shadow = 0.0;
        if (uShadowEnabled > 0.5 && uReceiveShadow > 0.5) {
          float lit = sampleShadowMask(vShadowCoord);
          shadow = max(shadow, 1.0 - lit);
        }
        if (uWingCount > 0) {
          // Origin = vWorldPos pushed 0.01u along sun so we don't self-hit
          // the receiver's own surface. Direction = uSunDir (already unit).
          vec3 originW = vWorldPos + uSunDir * 0.01;
          float obb = wingObbShadow(uWing0InvMat, originW, uSunDir);
          if (uWingCount > 1) {
            obb = max(obb, wingObbShadow(uWing1InvMat, originW, uSunDir));
          }
          shadow = max(shadow, obb);
        }
        cosTh = mix(cosTh, min(cosTh, uShadowedCosClamp), shadow);

        float ns = uNoiseScale;
        float noise = vnoise(vWorldPos * ns);
        noise += 0.5 * vnoise(vWorldPos * ns * 2.2 + 11.3);
        noise /= 1.5;

        // Inlet gradient — exponential decay from a hot inlet edge toward
        // the outlet tip along Y. Zero contribution when uInletBoostC is 0
        // (the default for non-radiator kinds).
        float inletDist = abs(vWorldPos.y - uInletY);
        float inletDecay = exp(-inletDist / max(uFalloffLen, 0.0001));
        float gradC = uInletBoostC * inletDecay;
        // Channel banding — faint vertical stripes along X to evoke internal
        // coolant-channel layout. 0.5*(1+cos) gives a 0..1 mask; centered on
        // 0 by subtracting 0.5 so the average isn't biased. Zero when
        // uChannelAmpC = 0.
        float channelMask = 0.5 + 0.5 * cos(vWorldPos.x * uChannelFreqX * 6.28318);
        float channelC = uChannelAmpC * (channelMask - 0.5) * 2.0;

        // Eclipse gating — uEclipsedF is the fraction of "sat is in Earth
        // umbra" (smoothstepped through penumbra). The sun-gain term goes
        // to zero, AND a per-kind cooling term subtracts uEclipseCoolingC
        // °C from the surface to match real-LEO eclipse temperatures (wings
        // drop ~120°C, bus ~50°C, radiator barely moves because the coolant
        // loop keeps feeding heat). uBaseC and uPhaseBiasC carry the rest
        // of the orbit-cycle thermal story; this just adds the eclipse-cold
        // signal the user can read off the heatmap palette.
        float litF = 1.0 - uEclipsedF;
        float tempC = uBaseC
          + cosTh * uSunGainC * litF
          + (noise - 0.5) * uNoiseAmount
          + uPhaseBiasC
          + gradC + channelC
          - uEclipseCoolingC * uEclipsedF
          - uShadowCoolingC * shadow;
        float t = clamp((tempC - uTempMinC) / (uTempMaxC - uTempMinC), 0.0, 1.0);

        vec3 col;
        if (uMode > 0.5) {
          // Solar-flux mode: render incident sunlight intensity directly.
          // cosTh has already been shadow-clamped above when uShadowEnabled
          // is on, so this naturally goes to zero in shadow. Mapped through
          // a black → orange → bright-yellow ramp so the lit sun-facing
          // patches glow against the dark shadowed parts.
          float flux = max(0.0, cosTh) * litF;
          // Tone the noise contribution down so the flux read is clean.
          flux = clamp(flux, 0.0, 1.0);
          vec3 dark   = vec3(0.04, 0.04, 0.08);
          vec3 amber  = vec3(0.85, 0.45, 0.10);
          vec3 bright = vec3(1.00, 0.95, 0.55);
          col = flux < 0.5
            ? mix(dark, amber, flux / 0.5)
            : mix(amber, bright, (flux - 0.5) / 0.5);
        } else {
          if (t < 0.25)      col = mix(uC0, uC1, t / 0.25);
          else if (t < 0.50) col = mix(uC1, uC2, (t - 0.25) / 0.25);
          else if (t < 0.75) col = mix(uC2, uC3, (t - 0.50) / 0.25);
          else               col = mix(uC3, uC4, (t - 0.75) / 0.25);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
  SAT_HEATMAP_MATERIALS.add(mat)
  return mat
}

// JS mirror of the GLSL field. Hover sampling uses this so the tooltip
// temperature matches the color rendered at the hovered fragment.
// Caller passes world position AND world normal at the hit (R3F supplies
// both via `e.point` and `e.face.normal` transformed by the eventObject).
//
// Phase FF: now mirrors the shader's eclipse story too — sun-gain term
// scaled by (1 - uEclipsedF) and the eclipse-cooling term subtracted.
// Pre-FF the tooltip silently kept showing pre-eclipse temperatures while
// the shader correctly darkened the surface; user-reported as a "98°C wing
// inside Earth's shadow" surprise on /sat/23 at phase 252°.
export function sampleSatTempC(
  mat: THREE.ShaderMaterial,
  worldPos: THREE.Vector3,
  worldNormal: THREE.Vector3,
): number {
  const u = mat.uniforms
  const sunDir = u.uSunDir.value as THREE.Vector3
  const cosTh = worldNormal.x * sunDir.x + worldNormal.y * sunDir.y + worldNormal.z * sunDir.z
  const ns = u.uNoiseScale.value as number
  let noise = vnoise(worldPos.x * ns, worldPos.y * ns, worldPos.z * ns)
  noise += 0.5 * vnoise(worldPos.x * ns * 2.2 + 11.3, worldPos.y * ns * 2.2 + 11.3, worldPos.z * ns * 2.2 + 11.3)
  noise /= 1.5
  // Inlet gradient mirror — exp decay from inlet edge along Y.
  const inletBoostC = u.uInletBoostC.value as number
  const inletY = u.uInletY.value as number
  const falloffLen = Math.max(0.0001, u.uFalloffLen.value as number)
  const gradC = inletBoostC * Math.exp(-Math.abs(worldPos.y - inletY) / falloffLen)
  // Channel banding mirror — 0.5*(1+cos) → (mask-0.5)*2 → [-1,+1].
  const channelAmp = u.uChannelAmpC.value as number
  const channelFreq = u.uChannelFreqX.value as number
  const channelMask = 0.5 + 0.5 * Math.cos(worldPos.x * channelFreq * 2 * Math.PI)
  const channelC = channelAmp * (channelMask - 0.5) * 2
  const eclipsedF = (u.uEclipsedF.value as number) ?? 0
  const litF = 1 - eclipsedF
  const eclipseCoolingC = (u.uEclipseCoolingC?.value as number) ?? 0
  return (u.uBaseC.value as number)
    + cosTh * (u.uSunGainC.value as number) * litF
    + (noise - 0.5) * (u.uNoiseAmount.value as number)
    + (u.uPhaseBiasC.value as number)
    + gradC
    + channelC
    - eclipseCoolingC * eclipsedF
}

function fract(x: number): number {
  return x - Math.floor(x)
}
function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t
}
function hash13(x: number, y: number, z: number): number {
  let px = fract(x * 0.3183099 + 0.71)
  let py = fract(y * 0.3183099 + 0.113)
  let pz = fract(z * 0.3183099 + 0.419)
  px *= 17; py *= 17; pz *= 17
  return fract(px * py * pz * (px + py + pz))
}
function vnoise(px: number, py: number, pz: number): number {
  const ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz)
  const fx = px - ix, fy = py - iy, fz = pz - iz
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const uz = fz * fz * (3 - 2 * fz)
  const a = hash13(ix, iy, iz)
  const b = hash13(ix + 1, iy, iz)
  const c = hash13(ix, iy + 1, iz)
  const d = hash13(ix + 1, iy + 1, iz)
  const e = hash13(ix, iy, iz + 1)
  const f1 = hash13(ix + 1, iy, iz + 1)
  const g = hash13(ix, iy + 1, iz + 1)
  const h = hash13(ix + 1, iy + 1, iz + 1)
  return mix(
    mix(mix(a, b, ux), mix(c, d, ux), uy),
    mix(mix(e, f1, ux), mix(g, h, ux), uy),
    uz,
  )
}
