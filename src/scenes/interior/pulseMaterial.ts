import * as THREE from 'three'

// Shared shader factories for the interior cooling visualization.
//
// Two variants:
//   1. PipePulse  — traveling pulses along a tube's length (manifolds + branches)
//   2. PlateHeat  — vertical cool→warm gradient with upward-traveling pulses (cold plates)
//
// Both expose a `uPulseRate` uniform driven per-frame from the rack's
// powerDraw so heavier-loaded racks visibly pulse faster, and a `uHeat` uniform
// (0..1) that biases color toward orange as the rack runs hotter.

const COOL = new THREE.Color('#7dd3fc') // cyan supply
const WARM = new THREE.Color('#f59e0b') // amber return
const COLD_PIPE = new THREE.Color('#94a3b8') // base tint for supply tubes
const HOT_PIPE = new THREE.Color('#cf7a30') // base tint for return tubes

export type PipeKind = 'supply' | 'return'

export function makePipePulse(kind: PipeKind): THREE.ShaderMaterial {
  const base = kind === 'supply' ? COLD_PIPE : HOT_PIPE
  const pulse = kind === 'supply' ? COOL : WARM
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPulseRate: { value: 1.0 },     // sim-driven; 1.0 is nominal
      uHeat: { value: 0.0 },          // sim-driven; 0..1
      uBase: { value: base.clone() },
      uPulse: { value: pulse.clone() },
      uSegments: { value: 4.0 },      // how many pulses along the tube
      uFlowDir: { value: 1.0 },       // +1 / -1 — visual direction along uv.x
      // 0..1 — multiplies pulse visibility. Set to 0 in heatmap mode so
      // pipes read as static colored tubes (no traveling pulses).
      uPulseAmp: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPulseRate;
      uniform float uHeat;
      uniform float uSegments;
      uniform float uFlowDir;
      uniform float uPulseAmp;
      uniform vec3 uBase;
      uniform vec3 uPulse;
      varying vec2 vUv;
      void main() {
        // Heat tints base color slightly hotter under high load.
        vec3 base = mix(uBase, uPulse, 0.25 * uHeat);
        float phase = mod(vUv.x * uSegments - uTime * uPulseRate * uFlowDir, 1.0);
        // Compact bright pulses with soft trailing edges.
        float pulse = smoothstep(0.78, 0.95, phase) * (1.0 - smoothstep(0.95, 1.0, phase));
        pulse *= uPulseAmp;
        // Pulse amplitude grows with heat so a hot loop looks more energetic.
        float amp = 0.6 + 0.4 * uHeat;
        vec3 col = mix(base, uPulse, pulse * amp);
        float a = 0.55 + 0.45 * pulse;
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    depthWrite: false,
  })
}

// Cold plate face material — vertical gradient cool (bottom inlet) → warm
// (top outlet), with upward-traveling pulses showing fluid flow.
// uv.y = 0 at the plate bottom, 1 at the top.
export function makePlateHeat(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPulseRate: { value: 1.0 },
      uHeat: { value: 0.5 },           // 0..1 — how hot the plate is overall
      uCold: { value: new THREE.Color('#7dd3fc') },
      uHot: { value: new THREE.Color('#f59e0b') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPulseRate;
      uniform float uHeat;
      uniform vec3 uCold;
      uniform vec3 uHot;
      varying vec2 vUv;
      void main() {
        // Base gradient: cool at bottom, warm at top scaled by uHeat.
        float g = clamp(vUv.y * (0.4 + 0.6 * uHeat), 0.0, 1.0);
        vec3 base = mix(uCold, uHot, g);
        // Three upward-traveling pulses.
        float phase = mod(vUv.y * 3.0 - uTime * uPulseRate, 1.0);
        float pulse = smoothstep(0.72, 0.92, phase) * (1.0 - smoothstep(0.92, 1.0, phase));
        // Brighter pulse line; tinted toward hot color as it rises.
        vec3 pulseCol = mix(uCold, uHot, vUv.y);
        vec3 col = mix(base, pulseCol + vec3(0.25), pulse * (0.5 + 0.4 * uHeat));
        // Bloom alpha so pulses pop on the plate face.
        float a = 0.85 + 0.15 * pulse;
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    depthWrite: false,
  })
}

