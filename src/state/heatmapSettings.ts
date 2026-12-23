// Heatmap color scheme + temperature range presets.
//
// The SAT heatmap shader (satHeatmapMaterial.ts) uses 5 palette uniforms
// (uC0..uC4) interpolated across [uTempMinC, uTempMaxC]. To support multiple
// schemes/ranges without re-compiling the shader, we just push different
// values into those uniforms when the user picks a different preset.
//
// The interior heatmap shader (interior/heatmapMaterial.ts) uses 3 stops
// (uCold/uMid/uHot) over a fixed sim range (20..60 °C — tied to the rack
// outletTemp simulation, not user-tunable). We swap its 3 stops when the
// scheme changes to keep both views visually consistent.
//
// Persistence: settings are written to localStorage under a versioned key
// so future schema changes don't break existing installs.

export type HeatmapScheme = 'thermal' | 'grayscale' | 'inferno'
export type HeatmapRangeKey = 'narrow' | 'wide' | 'full'

// 5-stop palettes for the SAT shader. Stops correspond to t = 0, .25, .5,
// .75, 1.0 along the temperature ramp.
export const HEATMAP_SCHEMES: Record<
  HeatmapScheme,
  { label: string; short: string; stops: [string, string, string, string, string] }
> = {
  thermal: {
    label: 'Thermal (Red–White–Cyan)',
    short: 'RWC',
    // Deep blue → cyan → pale → amber → red. Current default; the
    // engineering-thermal look established in earlier phases.
    stops: ['#1e3a8a', '#7dd3fc', '#f1f5f9', '#f59e0b', '#dc2626'],
  },
  grayscale: {
    label: 'Grayscale (Black–White)',
    short: 'Gray',
    // Linear black → white. Useful for B&W exports + CVD-safe by definition.
    stops: ['#000000', '#404040', '#808080', '#c0c0c0', '#ffffff'],
  },
  inferno: {
    label: 'Inferno (CVD-safe)',
    short: 'Inferno',
    // Matplotlib's Inferno colormap sampled at 0, .25, .5, .75, 1.0.
    // Perceptually uniform, colorblind-safe, reads as thermal.
    stops: ['#000004', '#420a68', '#dd513a', '#fca50a', '#fcffa4'],
  },
}

export const HEATMAP_RANGES: Record<
  HeatmapRangeKey,
  { minC: number; maxC: number; label: string; short: string }
> = {
  narrow: { minC: -50, maxC: 50, label: '−50 … +50 °C', short: '±50' },
  wide:   { minC: -150, maxC: 150, label: '−150 … +150 °C', short: '±150' },
  full:   { minC: -273, maxC: 300, label: '−273 … +300 °C', short: 'Full' },
}

export const HEATMAP_DEFAULT_SCHEME: HeatmapScheme = 'thermal'
export const HEATMAP_DEFAULT_RANGE: HeatmapRangeKey = 'wide'

const STORAGE_KEY = 'orbitaldc.heatmap.v1'

type Stored = { scheme: HeatmapScheme; rangeKey: HeatmapRangeKey }

export function loadHeatmapSettings(): Stored {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { scheme: HEATMAP_DEFAULT_SCHEME, rangeKey: HEATMAP_DEFAULT_RANGE }
    const parsed = JSON.parse(raw) as Partial<Stored>
    const scheme =
      parsed.scheme && parsed.scheme in HEATMAP_SCHEMES
        ? (parsed.scheme as HeatmapScheme)
        : HEATMAP_DEFAULT_SCHEME
    const rangeKey =
      parsed.rangeKey && parsed.rangeKey in HEATMAP_RANGES
        ? (parsed.rangeKey as HeatmapRangeKey)
        : HEATMAP_DEFAULT_RANGE
    return { scheme, rangeKey }
  } catch {
    return { scheme: HEATMAP_DEFAULT_SCHEME, rangeKey: HEATMAP_DEFAULT_RANGE }
  }
}

export function saveHeatmapSettings(s: Stored): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
  } catch {
    /* ignore quota / disabled-storage */
  }
}

// Mid-stop helper for legend labels.
export function midC(rangeKey: HeatmapRangeKey): number {
  const r = HEATMAP_RANGES[rangeKey]
  return (r.minC + r.maxC) / 2
}
