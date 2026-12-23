import { Document, Line, Page, Polyline, Rect, StyleSheet, Svg, Text, View } from '@react-pdf/renderer'
import { type OrbitSweep, type SimDerived, type SimParams } from '../../state/simParams'
import { findEclipseWindow } from '../../sim/umbra'
import { sweepToPolylinePoints, tempBounds } from './OrbitCycleChart'

// Print-friendly PDF rendering of the on-screen Simulation Report.
//
// react-pdf uses RN-style styling (no CSS classes). We rebuild the report
// layout with a light-on-white theme — easier to read printed and to share
// over email — using aerospace sky accents for phase/bottleneck markers and red for warning callouts so
// bottleneck + excess stay visually identifiable.

// ─── Palette ─────────────────────────────────────────────────────────────

const C = {
  bg:        '#ffffff',
  line:      '#0f172a',
  muted:     '#64748b',
  border:    '#cbd5e1',
  borderLt:  '#e2e8f0',
  surface:   '#f8fafc',
  surface2:  '#f1f5f9',
  accent:    '#0284c7',
  warnRed:   '#dc2626',
  warnRedBg: '#fee2e2',
  barFill:   '#94a3b8',
}

const styles = StyleSheet.create({
  page: {
    backgroundColor: C.bg,
    color: C.line,
    fontFamily: 'Helvetica',
    fontSize: 9,
    padding: 32,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    paddingBottom: 8,
    marginBottom: 14,
  },
  headerLeftCode: { fontSize: 8, color: C.muted, letterSpacing: 1, marginBottom: 2 },
  headerLeftTitle: { fontSize: 18, color: C.line, letterSpacing: 0.5 },
  headerRightLabel: { fontSize: 8, color: C.muted, letterSpacing: 1, marginBottom: 2, textAlign: 'right' },
  headerRightVal: { fontSize: 10, color: C.line, textAlign: 'right' },

  section: { marginBottom: 14 },
  sectionTitle: {
    fontSize: 8,
    color: C.muted,
    letterSpacing: 1.2,
    marginBottom: 6,
    textTransform: 'uppercase',
  },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  statCard: {
    width: '32%',
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surface,
    padding: 8,
  },
  statCardWarn: {
    width: '32%',
    borderWidth: 1,
    borderColor: C.warnRed,
    backgroundColor: C.warnRedBg,
    padding: 8,
  },
  statLabel: { fontSize: 7, color: C.muted, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 3 },
  statValue: { fontSize: 14, color: C.line },
  statUnit:  { fontSize: 7, color: C.muted },

  budgetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
  },
  budgetName: { width: 72, fontSize: 8, color: C.muted, textTransform: 'uppercase', letterSpacing: 1 },
  budgetTrack: {
    flex: 1,
    height: 9,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surface,
    marginHorizontal: 6,
  },
  budgetFill: { height: '100%', backgroundColor: C.barFill },
  budgetFillBn: { height: '100%', backgroundColor: C.accent },
  budgetVal: { width: 48, fontSize: 8, color: C.line, textAlign: 'right' },

  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderBottomWidth: 0.5,
    borderBottomColor: C.borderLt,
  },
  kvRowAlt: { backgroundColor: C.surface2 },
  kvKey: { fontSize: 8, color: C.muted },
  kvVal: { fontSize: 8, color: C.line },

  footer: {
    position: 'absolute',
    bottom: 16,
    left: 32,
    right: 32,
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 0.5,
    borderTopColor: C.borderLt,
    paddingTop: 6,
  },
  footerText: { fontSize: 7, color: C.muted, letterSpacing: 0.8 },
})

// ─── Data shaping ────────────────────────────────────────────────────────

const BOTTLENECK_LABEL: Record<'pump' | 'chiller' | 'radiator', string> = {
  pump: 'PUMP',
  chiller: 'CHILLER',
  radiator: 'RADIATOR',
}

function exteriorRows(p: SimParams, d: SimDerived): [string, string][] {
  const ext = p.exterior
  return [
    ['Fin W × H × D', `${ext.finW.toFixed(2)} × ${ext.finH.toFixed(1)} × ${ext.finD.toFixed(3)} m`],
    ['Profile', ext.profile],
    ['Ribs', `${ext.ribCount} × base ${ext.ribBase.toFixed(2)} m × depth ${ext.ribDepth.toFixed(2)} m`],
    ['Inlet port', `${ext.inletPortMm} mm`],
    ['Channels', `${ext.channelCount} × ${ext.channelWidthMm.toFixed(1)} × ${ext.channelDepthMm.toFixed(2)} mm`],
    ['Effective area', `${d.areaM2.toFixed(2)} m² (×${d.surfaceMult.toFixed(2)} multiplier)`],
  ]
}

function interiorRows(p: SimParams, d: SimDerived): [string, string][] {
  const inn = p.interior
  return [
    ['IT load', `${inn.rackCount} racks × ${inn.serversPerRack} servers × ${inn.wattsPerServer} W`],
    ['Compressor', `${inn.compressorKw.toFixed(1)} kW (nominal COP ${inn.chillerCopNominal.toFixed(1)})`],
    ['Pump', `${inn.pumpKw.toFixed(1)} kW · ${inn.pumpCapacityLps.toFixed(2)} L/s`],
    ['Battery', `${inn.batteryCapacityKwh} kWh`],
    ['Effective flow', `${d.flowEffectiveLps.toFixed(3)} L/s`],
    ['Load fraction', `${(d.loadFrac * 100).toFixed(0)} %`],
    ['Effective COP', `${d.copEffective.toFixed(2)}`],
  ]
}

function orbitRows(s: OrbitSweep): [string, string][] {
  return [
    ['Equipment min / mean / max', `${s.minEquipC.toFixed(1)} / ${s.meanEquipC.toFixed(1)} / ${s.maxEquipC.toFixed(1)} °C`],
    ['Radiator min / mean / max', `${s.minRadC.toFixed(1)} / ${s.meanRadC.toFixed(1)} / ${s.maxRadC.toFixed(1)} °C`],
    ['Worst-case phase', `${(s.worstPhase * 360).toFixed(0)}°`],
    ['Eclipse fraction', `${(s.eclipseFrac * 100).toFixed(0)} % of orbit`],
    ['Battery min SoC', `${s.batteryMinSocPct.toFixed(0)} %`],
    ['Power budget', s.powerSustainable ? 'Sustainable (orbit net >= 0)' : 'DEFICIT - load exceeds generation'],
  ]
}

function dailyRows(s: OrbitSweep): [string, string][] {
  return [
    ['Heat rejected', `${s.kwhRejectedPerDay.toFixed(0)} kWh / day`],
    ['PV generated', `${s.kwhGeneratedPerDay.toFixed(0)} kWh / day`],
    ['Eclipse time', `${s.eclipseMinPerDay.toFixed(0)} min / day`],
    ['Time above setpoint', `${s.minAboveSetpointPerDay.toFixed(0)} min / day`],
  ]
}

// Orbit-cycle chart for print — same polyline math + axis layout as the
// on-screen SVG (no hover; static). Matches the screen variant so screen +
// print read consistently.
function OrbitChartPdf({
  sweep,
  phase,
  plane,
  slot,
}: {
  sweep: OrbitSweep
  phase: number
  plane: number
  slot: number
}) {
  const W = 480
  const H = 150
  const M = { l: 40, r: 40, t: 8, b: 22 }
  const plotW = W - M.l - M.r
  const plotH = H - M.t - M.b
  const { min: tMin, max: tMax } = tempBounds(sweep)
  const tMid = (tMin + tMax) / 2
  const equipPts = sweepToPolylinePoints(sweep.equipmentC, plotW, plotH, tMin, tMax, M.l, M.t)
  const radPts   = sweepToPolylinePoints(sweep.radiatorC,  plotW, plotH, tMin, tMax, M.l, M.t)
  const socPts   = sweepToPolylinePoints(sweep.socPct,     plotW, plotH, 0,    100,  M.l, M.t)
  // Phase GG: per-sat eclipse band(s). Wrap-around handled.
  const win = findEclipseWindow(plane, slot)
  const eclipseBands: Array<{ x: number; w: number }> = []
  if (win) {
    if (win.exit > win.entry) {
      eclipseBands.push({ x: M.l + win.entry * plotW, w: (win.exit - win.entry) * plotW })
    } else {
      eclipseBands.push({ x: M.l + win.entry * plotW, w: (1 - win.entry) * plotW })
      eclipseBands.push({ x: M.l, w: win.exit * plotW })
    }
  }
  const markerX  = M.l + Math.max(0, Math.min(1, phase)) * plotW
  const yTempTicks = [
    { v: tMax, y: M.t + 2 },
    { v: tMid, y: M.t + plotH / 2 },
    { v: tMin, y: M.t + plotH - 2 },
  ]
  const ySocTicks = [
    { v: 100, y: M.t + 2 },
    { v: 50,  y: M.t + plotH / 2 },
    { v: 0,   y: M.t + plotH - 2 },
  ]
  const xTicks = [0, 0.25, 0.5, 0.75, 1.0]
  return (
    <View>
      <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <Rect x={M.l} y={M.t} width={plotW} height={plotH} fill={C.surface} stroke={C.border} strokeWidth={1} />
        {eclipseBands.map((b, i) => (
          <Rect key={`ecl-${i}`} x={b.x} y={M.t} width={b.w} height={plotH} fill={C.borderLt} />
        ))}
        {/* Axis frame */}
        <Line x1={M.l} y1={M.t} x2={M.l} y2={M.t + plotH} stroke={C.muted} strokeWidth={0.5} />
        <Line x1={W - M.r} y1={M.t} x2={W - M.r} y2={M.t + plotH} stroke={C.muted} strokeWidth={0.5} />
        <Line x1={M.l} y1={M.t + plotH} x2={W - M.r} y2={M.t + plotH} stroke={C.muted} strokeWidth={0.5} />
        {/* Y left (temp) */}
        {yTempTicks.map((t, i) => (
          <Line key={`yl-${i}`} x1={M.l - 3} y1={t.y} x2={M.l} y2={t.y} stroke={C.muted} strokeWidth={0.5} />
        ))}
        {/* Y right (SoC) */}
        {ySocTicks.map((t, i) => (
          <Line key={`yr-${i}`} x1={W - M.r} y1={t.y} x2={W - M.r + 3} y2={t.y} stroke={C.muted} strokeWidth={0.5} />
        ))}
        {/* X ticks */}
        {xTicks.map((p, i) => {
          const x = M.l + p * plotW
          return (
            <Line key={`xt-${i}`} x1={x} y1={M.t + plotH} x2={x} y2={M.t + plotH + 3} stroke={C.muted} strokeWidth={0.5} />
          )
        })}
        {/* Series */}
        <Polyline points={socPts}   fill="none" stroke={C.muted}    strokeWidth={1}   strokeDasharray="3 2" />
        <Polyline points={radPts}   fill="none" stroke={C.barFill}  strokeWidth={1.2} />
        <Polyline points={equipPts} fill="none" stroke={C.line}     strokeWidth={1.4} />
        <Line x1={markerX} y1={M.t} x2={markerX} y2={M.t + plotH} stroke={C.accent} strokeWidth={1.2} />
      </Svg>
      {/* Tick labels — rendered as plain react-pdf <Text> overlays via an
          absolutely positioned wrapper. Easier than inlining <Text> in SVG
          which has known kerning issues across reader fonts. */}
      <View style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }}>
        {yTempTicks.map((t, i) => (
          <Text key={`ylt-${i}`} style={{ position: 'absolute', left: 4, top: t.y - 4, fontSize: 7, color: C.muted, width: M.l - 8, textAlign: 'right' }}>
            {Math.round(t.v)}
          </Text>
        ))}
        {ySocTicks.map((t, i) => (
          <Text key={`yrt-${i}`} style={{ position: 'absolute', left: W - M.r + 5, top: t.y - 4, fontSize: 7, color: C.muted }}>
            {t.v}
          </Text>
        ))}
        {xTicks.map((p, i) => {
          const x = M.l + p * plotW
          return (
            <Text key={`xtl-${i}`} style={{ position: 'absolute', left: x - 12, top: M.t + plotH + 4, fontSize: 7, color: C.muted, width: 24, textAlign: 'center' }}>
              {Math.round(p * 360)}°
            </Text>
          )
        })}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: W, marginTop: 2 }}>
        <Text style={{ fontSize: 7, color: C.muted }}>°C ←</Text>
        <Text style={{ fontSize: 7, color: C.muted }}>← °C    PHASE °    SoC % →</Text>
        <Text style={{ fontSize: 7, color: C.muted }}>→ %</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 3 }}>
        <Text style={{ fontSize: 7, color: C.line }}>— Equip °C</Text>
        <Text style={{ fontSize: 7, color: C.barFill }}>— Radiator °C</Text>
        <Text style={{ fontSize: 7, color: C.muted }}>- - Battery SoC %</Text>
        <Text style={{ fontSize: 7, color: C.accent }}>| Selected phase</Text>
      </View>
    </View>
  )
}

// ─── Sub-components ──────────────────────────────────────────────────────

function Stat({
  label, value, unit, warn,
}: { label: string; value: string; unit?: string; warn?: boolean }) {
  return (
    <View style={warn ? styles.statCardWarn : styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>
        {value}
        {unit ? <Text style={styles.statUnit}>  {unit}</Text> : null}
      </Text>
    </View>
  )
}

function HeatBudget({ d }: { d: SimDerived }) {
  const rows: { name: string; value: number; isBn: boolean }[] = [
    { name: 'Generated',    value: d.qItKw,        isBn: false },
    { name: 'Pump max',     value: d.qPumpMaxKw,   isBn: d.bottleneck === 'pump' },
    { name: 'Chiller cap',  value: d.qChillerKw,   isBn: d.bottleneck === 'chiller' },
    { name: 'Radiator cap', value: d.qRadKw,       isBn: d.bottleneck === 'radiator' },
  ]
  const max = Math.max(...rows.map(r => r.value), 1)
  return (
    <View>
      {rows.map((r) => (
        <View key={r.name} style={styles.budgetRow}>
          <Text style={styles.budgetName}>{r.name}</Text>
          <View style={styles.budgetTrack}>
            <View
              style={[
                r.isBn ? styles.budgetFillBn : styles.budgetFill,
                { width: `${(r.value / max) * 100}%` } as never,
              ]}
            />
          </View>
          <Text style={styles.budgetVal}>{r.value.toFixed(1)} kW</Text>
        </View>
      ))}
    </View>
  )
}

function KVTable({ rows }: { rows: [string, string][] }) {
  return (
    <View style={{ borderWidth: 0.5, borderColor: C.border }}>
      {rows.map(([k, v], i) => (
        <View key={k} style={[styles.kvRow, i % 2 === 0 ? styles.kvRowAlt : {}]}>
          <Text style={styles.kvKey}>{k}</Text>
          <Text style={styles.kvVal}>{v}</Text>
        </View>
      ))}
    </View>
  )
}

// ─── Document ────────────────────────────────────────────────────────────

export function SimulationReportPdf(props: {
  params: SimParams
  derived: SimDerived
  sweep: OrbitSweep
  phase: number
  generatedAt: Date
  satId?: string
  plane: number
  slot: number
}) {
  const { params, derived, sweep, phase, generatedAt, satId = 'SAT-23', plane, slot } = props
  const excessWarn = derived.excessKw > 0.1
  const excessTempWarn = derived.deltaTexcessC > 1
  return (
    <Document title="Orbital Data Center — Simulation Report">
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.headerLeftCode}>ORBITAL DATA CENTER · {satId} · SIMULATION</Text>
            <Text style={styles.headerLeftTitle}>Simulation result</Text>
          </View>
          <View>
            <Text style={styles.headerRightLabel}>Generated</Text>
            <Text style={styles.headerRightVal}>{fmtTimestamp(generatedAt)}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Equilibrium · phase {(phase * 360).toFixed(0)}°</Text>
          <View style={styles.statsGrid}>
            <Stat label="Q generated"  value={derived.qItKw.toFixed(1)} unit="kW" />
            <Stat label="Q dissipated" value={derived.qDissipatedKw.toFixed(1)} unit="kW" />
            <Stat
              label="Bottleneck"
              value={BOTTLENECK_LABEL[derived.bottleneck]}
              warn={excessWarn}
            />
            <Stat label="Equip mean" value={derived.equipmentMeanC.toFixed(1)} unit="°C" />
            <Stat label="Rad mean"   value={derived.radiatorMeanC.toFixed(1)} unit="°C" />
            <Stat
              label="ΔT excess"
              value={derived.deltaTexcessC.toFixed(1)}
              unit="°C"
              warn={excessTempWarn}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Heat budget</Text>
          <HeatBudget d={derived} />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Orbit cycle</Text>
          <OrbitChartPdf sweep={sweep} phase={phase} plane={plane} slot={slot} />
          <View style={{ marginTop: 8 }}>
            <KVTable rows={orbitRows(sweep)} />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>24h totals (16 orbits)</Text>
          <KVTable rows={dailyRows(sweep)} />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Exterior parameters</Text>
          <KVTable rows={exteriorRows(params, derived)} />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Interior parameters</Text>
          <KVTable rows={interiorRows(params, derived)} />
        </View>

        {/* Fixed footer — repeats on every page. */}
        <View fixed style={styles.footer}>
          <Text style={styles.footerText}>ORBITAL DATA CENTER — {satId} SIMULATION REPORT</Text>
          <Text
            style={styles.footerText}
            render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  )
}

function fmtTimestamp(d: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0')
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  )
}

// Filename helper used by the export trigger — kebab-case timestamp slug so
// repeat exports sort chronologically without colliding.
export function defaultPdfFilename(d: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0')
  return (
    `orbital-dc-sim-report-${d.getFullYear()}` +
    `${pad(d.getMonth() + 1)}${pad(d.getDate())}-` +
    `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.pdf`
  )
}
