import * as THREE from 'three'
import { RACK_COLS } from './dims'
import { HEATMAP_SCHEMES, loadHeatmapSettings, type HeatmapScheme } from '../../state/heatmapSettings'

// Temperature scale used by the hover tooltip. t (the shader's clamped 0..1
// scalar) is mapped linearly: t=0 → TEMP_C_MIN, t=1 → TEMP_C_MAX. These
// numbers are picked so a fully cool spot (manifold area) reads near chiller
// supply (~20°C) and a hot rack site reads in the sim's hot-end range (~60°C).
const TEMP_C_MIN = 20
const TEMP_C_MAX = 60

// Infrared-style procedural heatmap shader applied to every equipment surface
// when the inspector "Heatmap" toggle is on.
//
// Field model (computed per-fragment in world space):
//   warm  = sum over 12 rack centers of  heat_i * exp(-r^2 / RACK_SIGMA^2)
//   cool  = max(chiller point falloff, supply-manifold line falloff)
//   t     = clamp(BIAS + warm - COOL_WEIGHT*cool + noise_unevenness, 0, 1)
//   color = cold→mid→hot 3-stop ramp at t
//
// Unevenness is two octaves of value noise sampled at uNoiseScale. Frequency
// is tuned so a viewer can see distinct hot/cool blotches per equipment face
// without it dissolving into static — "medium resolution" per the brief.
//
// uRackPositions / uRackHeats are updated per frame so warm spots track racks
// during the explode animation and per-rack outletTemp drives their intensity.

const N_RACKS = 2 * RACK_COLS // 12

// Shared singleton — every equipment mesh that needs heatmap shading uses
// this exact instance, so we only update uniforms once per frame.
let _heatmapMat: THREE.ShaderMaterial | null = null

export function getHeatmapMaterial(): THREE.ShaderMaterial {
  if (_heatmapMat) return _heatmapMat
  _heatmapMat = makeHeatmapMaterial()
  return _heatmapMat
}

// Swap the interior heatmap's 3-stop palette (uCold/uMid/uHot) to match the
// user's selected scheme. Stops are sampled at t=0/.5/1.0 of the SAT shader's
// 5-stop scheme so the two views stay visually consistent. The interior's
// temperature range is intentionally fixed (20..60 °C — tied to the rack
// outletTemp simulation), so only the palette swap is exposed here.
export function setInteriorHeatmapPalette(scheme: HeatmapScheme): void {
  const stops = HEATMAP_SCHEMES[scheme].stops
  const mat = getHeatmapMaterial()
  ;(mat.uniforms.uCold.value as THREE.Color).set(stops[1])
  ;(mat.uniforms.uMid.value as THREE.Color).set(stops[2])
  ;(mat.uniforms.uHot.value as THREE.Color).set(stops[3])
}

// JS mirror of the GLSL field. Reads live uniforms from the shared singleton
// so the value at a hover point matches what's rendered on-screen this frame.
// Returns temperature in °C (caller can derive K = °C + 273.15).
export function sampleHeatmapTempC(worldPos: THREE.Vector3): number {
  const u = getHeatmapMaterial().uniforms
  const rackPositions = u.uRackPositions.value as THREE.Vector3[]
  const rackHeats = u.uRackHeats.value as Float32Array
  const chillerPos = u.uChillerPos.value as THREE.Vector3
  const manifoldY = u.uManifoldY.value as number
  const manifoldZRange = u.uManifoldZRange.value as THREE.Vector2

  // Warm — sum of Gaussian rack seeds.
  let warm = 0
  const rackSigma2 = u.uRackSigma2.value as number
  for (let i = 0; i < rackPositions.length; i++) {
    const rp = rackPositions[i]
    const dx = worldPos.x - rp.x
    const dy = worldPos.y - rp.y
    const dz = worldPos.z - rp.z
    const r2 = dx * dx + dy * dy + dz * dz
    warm += rackHeats[i] * Math.exp(-r2 / rackSigma2)
  }

  // Cool — chiller point + supply manifold line (max of the two).
  const dcx = worldPos.x - chillerPos.x
  const dcy = worldPos.y - chillerPos.y
  const dcz = worldPos.z - chillerPos.z
  const coolChiller = Math.exp(
    -(dcx * dcx + dcy * dcy + dcz * dcz) / (u.uChillerSigma2.value as number),
  )
  const zc = Math.max(manifoldZRange.x, Math.min(manifoldZRange.y, worldPos.z))
  const dmx = worldPos.x
  const dmy = worldPos.y - manifoldY
  const dmz = worldPos.z - zc
  const coolManifold =
    Math.exp(-(dmx * dmx + dmy * dmy + dmz * dmz) / (u.uManifoldSigma2.value as number)) * 0.7
  const cool = Math.max(coolChiller, coolManifold)

  // Noise — two octaves of the same value noise the shader uses, so the
  // tooltip exactly matches the visible blotch under the cursor.
  const ns = u.uNoiseScale.value as number
  let n = vnoise(worldPos.x * ns, worldPos.y * ns, worldPos.z * ns)
  n += 0.5 * vnoise(worldPos.x * ns * 2.2 + 11.3, worldPos.y * ns * 2.2 + 11.3, worldPos.z * ns * 2.2 + 11.3)
  n /= 1.5

  let t =
    (u.uBias.value as number) +
    warm -
    (u.uCoolWeight.value as number) * cool +
    (n - 0.5) * (u.uNoiseAmount.value as number)
  if (t < 0) t = 0
  else if (t > 1) t = 1
  return TEMP_C_MIN + (TEMP_C_MAX - TEMP_C_MIN) * t
}

function fract(x: number): number {
  return x - Math.floor(x)
}
function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t
}
// Mirror of GLSL hash13 — must produce the same scalar for the same vec3 input.
function hash13(x: number, y: number, z: number): number {
  let px = fract(x * 0.3183099 + 0.71)
  let py = fract(y * 0.3183099 + 0.113)
  let pz = fract(z * 0.3183099 + 0.419)
  px *= 17
  py *= 17
  pz *= 17
  return fract(px * py * pz * (px + py + pz))
}
function vnoise(px: number, py: number, pz: number): number {
  const ix = Math.floor(px)
  const iy = Math.floor(py)
  const iz = Math.floor(pz)
  const fx = px - ix
  const fy = py - iy
  const fz = pz - iz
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

function makeHeatmapMaterial(): THREE.ShaderMaterial {
  const rackPositions = new Array(N_RACKS).fill(0).map(() => new THREE.Vector3())
  const rackHeats = new Float32Array(N_RACKS)
  return new THREE.ShaderMaterial({
    uniforms: {
      uRackPositions: { value: rackPositions },
      uRackHeats: { value: rackHeats },
      uChillerPos: { value: new THREE.Vector3(0, 0, 0) },
      uManifoldY: { value: 0 },
      uManifoldZRange: { value: new THREE.Vector2(-3, 3) },
      // Seed the 3-stop palette from the persisted user scheme. Stops 1/2/3
      // of the SAT 5-stop palette map to cold/mid/hot here.
      uCold: { value: new THREE.Color(HEATMAP_SCHEMES[loadHeatmapSettings().scheme].stops[1]) },
      uMid:  { value: new THREE.Color(HEATMAP_SCHEMES[loadHeatmapSettings().scheme].stops[2]) },
      uHot:  { value: new THREE.Color(HEATMAP_SCHEMES[loadHeatmapSettings().scheme].stops[3]) },
      // Spatial frequency of the unevenness noise — higher = finer blotches.
      // ~3 gives a blob every ~30cm in scene units, which reads as "medium".
      uNoiseScale: { value: 3.0 },
      uNoiseAmount: { value: 0.35 },
      // Global bias so empty space defaults to mid-cool rather than full cold.
      uBias: { value: 0.18 },
      // How strongly the cool sinks pull the field down.
      uCoolWeight: { value: 0.85 },
      // Falloff sigmas (squared) — tuned against scene scale (~5m long module).
      uRackSigma2: { value: 0.55 },
      uChillerSigma2: { value: 1.6 },
      uManifoldSigma2: { value: 0.7 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      #define N_RACKS ${N_RACKS}
      uniform vec3  uRackPositions[N_RACKS];
      uniform float uRackHeats[N_RACKS];
      uniform vec3  uChillerPos;
      uniform float uManifoldY;
      uniform vec2  uManifoldZRange;
      uniform vec3  uCold;
      uniform vec3  uMid;
      uniform vec3  uHot;
      uniform float uNoiseScale;
      uniform float uNoiseAmount;
      uniform float uBias;
      uniform float uCoolWeight;
      uniform float uRackSigma2;
      uniform float uChillerSigma2;
      uniform float uManifoldSigma2;
      varying vec3 vWorldPos;

      // Hash-based value noise (cheap, deterministic; good enough for a
      // medium-frequency "thermal blotch" pattern).
      float hash13(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float vnoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        vec3 u = f * f * (3.0 - 2.0 * f);
        float a = hash13(i + vec3(0.0, 0.0, 0.0));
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
        vec3 p = vWorldPos;

        // Warm contribution from each rack — Gaussian falloff, scaled by the
        // rack's live heat (driven by outletTemp).
        float warm = 0.0;
        for (int i = 0; i < N_RACKS; i++) {
          vec3 d = p - uRackPositions[i];
          float r2 = dot(d, d);
          warm += uRackHeats[i] * exp(-r2 / uRackSigma2);
        }

        // Cool sink 1: chiller (point source at +Z end of module).
        vec3 dc = p - uChillerPos;
        float coolChiller = exp(-dot(dc, dc) / uChillerSigma2);

        // Cool sink 2: supply manifold (line along Z at x=0, y=uManifoldY).
        float zc = clamp(p.z, uManifoldZRange.x, uManifoldZRange.y);
        vec3 dm = vec3(p.x, p.y - uManifoldY, p.z - zc);
        float coolManifold = exp(-dot(dm, dm) / uManifoldSigma2) * 0.7;

        float cool = max(coolChiller, coolManifold);

        // Two octaves of value noise → organic blotches.
        float n = vnoise(p * uNoiseScale);
        n += 0.5 * vnoise(p * uNoiseScale * 2.2 + 11.3);
        n /= 1.5;

        float t = uBias + warm - uCoolWeight * cool + (n - 0.5) * uNoiseAmount;
        t = clamp(t, 0.0, 1.0);

        vec3 col;
        if (t < 0.5) {
          col = mix(uCold, uMid, t * 2.0);
        } else {
          col = mix(uMid, uHot, (t - 0.5) * 2.0);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
}
