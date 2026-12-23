import { VB, TXT, MONO, WHITE, TEXT, TEXT_MUTED, MUTED, MUTED_FAINT, MUTED_BG, BG, BORDER, TopBar } from './_shared';

/* ─── orbit-load-chart v2 (stacked area: orbital thermal load) ──────── */
export function OrbitLoadChart({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const W = 720, H = 320;
  const X0 = 56, Y0 = 156;
  const hours = 24;
  const zones = [
    { name: 'SAT-23 IT', color: '#DC2626', base: 280, amp: 60 },
    { name: 'Hall 02 IT', color: '#F59E0B', base: 220, amp: 40 },
    { name: 'Offices',    color: '#2563EB', base: 70,  amp: 30 },
    { name: 'MEP',        color: '#14B8A6', base: 50,  amp: 10 },
  ];
  const yAt = (zoneIdx, h) => {
    let total = 0;
    for (let i = 0; i <= zoneIdx; i++) {
      const z = zones[i];
      total += z.base + Math.sin((h / hours) * Math.PI * 2 - 1) * z.amp + (i === 0 && h > 10 && h < 16 ? 25 : 0);
    }
    return total;
  };
  const maxKw = 720;
  const scaleY = (v) => Y0 + H - (v / maxKw) * H;
  const scaleX = (h) => X0 + (h / (hours - 1)) * W;
  const buildArea = (zoneIdx) => {
    const top = Array.from({ length: hours }, (_, h) => `${scaleX(h)} ${scaleY(yAt(zoneIdx, h))}`).join(' L ');
    const bot = zoneIdx === 0
      ? `${scaleX(hours - 1)} ${Y0 + H} L ${scaleX(0)} ${Y0 + H}`
      : Array.from({ length: hours }, (_, h) => h).reverse().map(h => `${scaleX(h)} ${scaleY(yAt(zoneIdx - 1, h))}`).join(' L ');
    return `M ${top} L ${bot} Z`;
  };
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={WHITE} />
      <TopBar title="Orbit Thermal Model · 24-hr Load"
              subtitle={skip ? 'simulation not run' : 'Orbit profile: LEO-550km-53deg · 16 orbits · 4 thermal zones'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'SIM OK'} />
      <rect x="0" y="64" width="800" height="48" fill={BG} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} />
      <text x="24" y="92" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">SCENARIO</text>
      <rect x="100" y="78" width="160" height="24" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="180" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>Peak cooling · Aug</text>
      <text x="280" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>·  Wx · CDD 12.4  ·  N+1 redundancy</text>
      <rect x="640" y="78" width="140" height="24" rx="5" fill={accent} />
      <text x="710" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={WHITE}>Export EIO</text>
      <text x="48" y="148" fontFamily={TXT} fontSize="10" fontWeight="700" fill={MUTED} letterSpacing="0.06em">kW</text>
      {[0, 180, 360, 540, 720].map(v => {
        const y = scaleY(v);
        return (
          <g key={v}>
            <line x1={X0} y1={y} x2={X0 + W} y2={y} stroke={BORDER} strokeWidth="0.5" />
            <text x={X0 - 6} y={y + 4} textAnchor="end" fontFamily={MONO} fontSize="9" fill={MUTED}>{v}</text>
          </g>
        );
      })}
      {[0, 6, 12, 18, 23].map(h => (
        <g key={h}>
          <line x1={scaleX(h)} y1={Y0 + H} x2={scaleX(h)} y2={Y0 + H + 4} stroke={MUTED} strokeWidth="1" />
          <text x={scaleX(h)} y={Y0 + H + 18} textAnchor="middle" fontFamily={MONO} fontSize="9" fill={MUTED}>{String(h).padStart(2, '0')}:00</text>
        </g>
      ))}
      {!skip && zones.map((z, i) => (
        <path key={z.name} d={buildArea(i)} fill={z.color} opacity={0.78} />
      ))}
      {skip && (
        <>
          <rect x={X0} y={Y0} width={W} height={H} fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="6 4" />
          <text x={X0 + W/2} y={Y0 + H/2} textAnchor="middle" fontFamily={TXT} fontSize="20" fontWeight="700" fill={MUTED}>simulation skipped</text>
        </>
      )}
      {!skip && (
        <>
          <line x1={scaleX(13)} y1={Y0} x2={scaleX(13)} y2={Y0 + H} stroke={TEXT} strokeWidth="1.5" strokeDasharray="3 3" />
          <rect x={scaleX(13) - 56} y={Y0 + 6} width="112" height="22" rx="4" fill={TEXT} />
          <text x={scaleX(13)} y={Y0 + 21} textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill={WHITE}>peak 13:00 · 642 kW</text>
        </>
      )}
      <rect x="24" y="500" width="752" height="80" rx="10" fill={BG} stroke={MUTED_FAINT} />
      {zones.map((z, i) => (
        <g key={z.name} transform={`translate(${48 + i * 180} 524)`}>
          <rect x="0" y="0" width="14" height="14" rx="3" fill={skip ? MUTED_FAINT : z.color} opacity={skip ? 1 : 0.85} />
          <text x="22" y="12" fontFamily={TXT} fontSize="12" fontWeight="700" fill={TEXT}>{z.name}</text>
          <text x="22" y="32" fontFamily={MONO} fontSize="10" fill={MUTED}>{skip ? '—' : `peak ${(z.base + z.amp).toFixed(0)} kW`}</text>
        </g>
      ))}
      <text x="48" y="568" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{skip ? '—' : 'Total annual cooling: 4.82 GWh · PUE projection 1.42'}</text>
    </svg>
  );
}

/* ─── trend-comparison v2 (pre/post intervention overlay + sustained band) */
export function TrendComparison({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const W = 720, H = 320;
  const X0 = 56, Y0 = 156;
  const points = Array.from({ length: 25 }, (_, i) => {
    if (i <= 12) return 24 + (i / 12) * 7.4;
    const dropI = i - 12;
    return Math.max(24, 31.4 - dropI * 1.4);
  });
  const minY = 18, maxY = 34;
  const sx = (i) => X0 + (i / 24) * W;
  const sy = (v) => Y0 + H - ((v - minY) / (maxY - minY)) * H;
  const interventionX = sx(12);
  const sustainStart = sx(18);
  const sustainEnd = sx(24);
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={WHITE} />
      <TopBar title="Trend Verification · rack_inlet_temp"
              subtitle={skip ? 'no trend data' : 'R13 U23 · pre-intervention vs post · sustained band'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'PASS'} />
      <rect x="0" y="64" width="800" height="48" fill={BG} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} />
      <text x="24" y="92" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">METRIC</text>
      <rect x="84" y="78" width="180" height="24" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="174" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>rack_inlet_temp · R13 U23</text>
      <text x="280" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>·  window 24 min  ·  sustain ≥ 2 min</text>
      <rect x="640" y="78" width="140" height="24" rx="5" fill="#d1fae5" stroke="#10b981" />
      <text x="710" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill="#065f46">{skip ? 'NO DATA' : '● Recovered'}</text>
      {[18, 22, 26, 30, 34].map(v => (
        <g key={v}>
          <line x1={X0} y1={sy(v)} x2={X0 + W} y2={sy(v)} stroke={BORDER} strokeWidth="0.5" />
          <text x={X0 - 6} y={sy(v) + 4} textAnchor="end" fontFamily={MONO} fontSize="9" fill={MUTED}>{v}°C</text>
        </g>
      ))}
      {[0, 6, 12, 18, 24].map(m => (
        <text key={m} x={sx(m)} y={Y0 + H + 18} textAnchor="middle" fontFamily={MONO} fontSize="9" fill={MUTED}>T+{m}m</text>
      ))}
      <line x1={X0} y1={sy(27)} x2={X0 + W} y2={sy(27)} stroke="#dc2626" strokeWidth="1.5" strokeDasharray="4 3" opacity="0.7" />
      <text x={X0 + W + 4} y={sy(27) + 4} fontFamily={MONO} fontSize="9" fontWeight="700" fill="#dc2626">threshold 27°C</text>
      {!skip && (
        <>
          <rect x={sustainStart} y={sy(26)} width={sustainEnd - sustainStart} height={sy(15) - sy(26)} fill="#d1fae5" opacity="0.5" />
          <text x={(sustainStart + sustainEnd) / 2} y={sy(16)} textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill="#065f46">SUSTAIN BAND · ≤26°C · 6 min</text>
        </>
      )}
      {!skip && (
        <>
          <line x1={interventionX} y1={Y0} x2={interventionX} y2={Y0 + H} stroke={accent} strokeWidth="2" />
          <rect x={interventionX - 56} y={Y0 - 24} width="112" height="22" rx="4" fill={accent} />
          <text x={interventionX} y={Y0 - 9} textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill={WHITE}>INTERVENTION T+12</text>
        </>
      )}
      {!skip && (
        <path d={`M ${points.slice(0, 13).map((v, i) => `${sx(i)} ${sy(v)}`).join(' L ')}`}
              fill="none" stroke="#dc2626" strokeWidth="3" />
      )}
      {!skip && (
        <path d={`M ${points.slice(12).map((v, i) => `${sx(i + 12)} ${sy(v)}`).join(' L ')}`}
              fill="none" stroke="#10b981" strokeWidth="3" />
      )}
      {!skip && <circle cx={sx(24)} cy={sy(24)} r="6" fill="#10b981" />}
      {skip && (
        <>
          <rect x={X0} y={Y0} width={W} height={H} fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="6 4" />
          <text x={X0 + W/2} y={Y0 + H/2} textAnchor="middle" fontFamily={TXT} fontSize="20" fontWeight="700" fill={MUTED}>no verification data</text>
        </>
      )}
      <rect x="24" y="500" width="752" height="80" rx="10" fill={BG} stroke={MUTED_FAINT} />
      {[
        { label: 'Pre-peak',     value: skip ? '—' : '31.4°C', color: '#dc2626' },
        { label: 'Post-final',   value: skip ? '—' : '24.1°C', color: '#10b981' },
        { label: 'Δ',            value: skip ? '—' : '−7.3°C', color: TEXT },
        { label: 'Sustained',    value: skip ? '—' : '6 min ≥ req 2 min', color: '#10b981' },
      ].map((s, i) => (
        <g key={s.label} transform={`translate(${48 + i * 180} 520)`}>
          <text x="0" y="0" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.06em">{s.label.toUpperCase()}</text>
          <text x="0" y="32" fontFamily={TXT} fontSize="20" fontWeight="800" fill={s.color}>{s.value}</text>
        </g>
      ))}
    </svg>
  );
}

/* ─── bms-stream v2 (800×600 — full monitoring console) ─────────────── */
export function BmsStream({ accent, light, variant }) {
  const skip = variant === 'skipped';

  /* Chart area: x=80→760, y=164→440. Y-axis range: 22°→460, 27°→380, 32°→200. */
  const TEMP_TO_Y = (t) => 460 - ((t - 22) / 10) * 260;
  const points = [22.8, 23.2, 23.7, 24.3, 25.0, 25.8, 26.7, 27.8, 28.7, 29.4, 30.0, 30.5, 30.9, 31.2, 31.4]
    .map((t, i) => `${80 + i * (680 / 14)},${TEMP_TO_Y(t)}`)
    .join(' ');

  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={WHITE} />
      <TopBar title="MEMS Telemetry · SAT-23 RACK-07"
              subtitle={skip ? 'no telemetry · channel offline' : 'rack inlet temp · sample rate 1 Hz · sensor S-R13-T'}
              accent={accent} skip={skip}
              badge={skip ? 'OFFLINE' : 'LIVE'} />

      {/* Sub-toolbar */}
      <rect x="0" y="64" width="800" height="44" fill={BG} />
      <line x1="0" y1="108" x2="800" y2="108" stroke={BORDER} strokeWidth="1" />
      {['1m', '8m', '1h', '24h', '7d'].map((w, i) => {
        const x = 24 + i * 56;
        const active = i === 1;
        return (
          <g key={w}>
            <rect x={x} y="76" width="48" height="22" rx="5"
                  fill={active ? accent : WHITE}
                  stroke={active ? accent : MUTED_FAINT} />
            <text x={x + 24} y="91" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700"
                  fill={active ? WHITE : TEXT_MUTED}>{w}</text>
          </g>
        );
      })}
      <text x="350" y="91" fontFamily={TXT} fontSize="12" fontWeight="500" fill={MUTED}>·  Window: 8 min  ·  442 samples</text>
      <rect x="640" y="76" width="140" height="22" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <circle cx="654" cy="87" r="4" fill={skip ? MUTED_FAINT : accent} />
      <text x="664" y="91" fontFamily={TXT} fontSize="11" fontWeight="600" fill={TEXT_MUTED}>{skip ? 'No stream' : 'streaming · 1.2 ms'}</text>

      {/* Chart area */}
      <rect x="40" y="140" width="720" height="320" rx="8" fill={skip ? MUTED_BG : BG} stroke={BORDER} />

      {/* Y-axis labels */}
      <text x="64" y="208" textAnchor="end" fontFamily={MONO} fontSize="12" fill={MUTED}>32°</text>
      <text x="64" y="328" textAnchor="end" fontFamily={MONO} fontSize="12" fill={MUTED}>27°</text>
      <text x="64" y="464" textAnchor="end" fontFamily={MONO} fontSize="12" fill={MUTED}>22°</text>
      {/* Threshold gridline */}
      <line x1="80" y1="204" x2="760" y2="204" stroke={BORDER} strokeWidth="1" strokeDasharray="2 3" />
      <line x1="80" y1="324" x2="760" y2="324" stroke={skip ? MUTED_FAINT : '#fca5a5'} strokeWidth="1.5" strokeDasharray="6 4" />
      <line x1="80" y1="460" x2="760" y2="460" stroke={BORDER} strokeWidth="1" strokeDasharray="2 3" />
      <rect x="650" y="314" width="100" height="20" rx="4" fill={skip ? MUTED_BG : '#fee2e2'} />
      <text x="700" y="328" textAnchor="middle" fontFamily={TXT} fontSize="10.5" fontWeight="700"
            fill={skip ? MUTED : '#dc2626'}>threshold 27.0°</text>

      {/* X-axis tick labels */}
      {['10:06', '10:08', '10:10', '10:12', '10:14'].map((t, i) => (
        <text key={t} x={80 + i * (680/4)} y="478" textAnchor="middle" fontFamily={MONO} fontSize="10" fill={MUTED}>{t}</text>
      ))}

      {skip ? (
        <>
          <line x1="80" y1="460" x2="760" y2="460" stroke={MUTED} strokeWidth="3" strokeDasharray="6 4" />
          <text x="400" y="290" textAnchor="middle" fontFamily={TXT} fontSize="22" fontWeight="700" fill={MUTED}>No signal</text>
          <text x="400" y="316" textAnchor="middle" fontFamily={TXT} fontSize="13" fontWeight="500" fill={MUTED}>BMS connector reports channel offline</text>
        </>
      ) : (
        <>
          <polygon fill={accent} opacity="0.12" points={`80,460 ${points} 760,460`} />
          <polyline fill="none" stroke={accent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" points={points} />
          {/* Last-point marker */}
          <circle cx="760" cy={TEMP_TO_Y(31.4)} r="6" fill={accent} />
          <circle cx="760" cy={TEMP_TO_Y(31.4)} r="14" fill={accent} opacity="0.2" />
          <line x1="760" y1={TEMP_TO_Y(31.4) - 14} x2="760" y2={TEMP_TO_Y(31.4) + 14} stroke={accent} strokeWidth="1" strokeDasharray="2 2" opacity="0.5" />
          {/* Annotation badge */}
          <rect x="660" y={TEMP_TO_Y(31.4) - 36} width="92" height="24" rx="5" fill={accent} />
          <text x="706" y={TEMP_TO_Y(31.4) - 20} textAnchor="middle" fontFamily={TXT} fontSize="12" fontWeight="800" fill={WHITE}>31.4 °C</text>
        </>
      )}

      {/* Stats panel — 4 cards */}
      <text x="40" y="498" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">CURRENT READING</text>
      <line x1="40" y1="506" x2="760" y2="506" stroke={BORDER} strokeWidth="1" />
      {[
        { x: 40,  label: 'NOW',      v: skip ? '—' : '31.4', unit: '°C', alert: !skip },
        { x: 220, label: 'Δ 8 MIN',  v: skip ? '—' : '+4.4', unit: '°C' },
        { x: 400, label: 'SLOPE',    v: skip ? '—' : '+0.55', unit: '°/min' },
        { x: 580, label: 'QUALITY',  v: skip ? '—' : 'OK',   unit: skip ? 'offline' : '442 samples' },
      ].map((c) => (
        <g key={c.label}>
          <text x={c.x} y="528" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">{c.label}</text>
          <text x={c.x} y="568" fontFamily={MONO} fontSize="32" fontWeight="800" fill={skip ? MUTED : (c.alert ? '#dc2626' : TEXT)}>{c.v}</text>
          <text x={c.x} y="586" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{c.unit}</text>
          {!skip && c.alert && (
            <circle cx={c.x + 124} cy="558" r="5" fill="#dc2626">
              <animate attributeName="opacity" values="1;0.4;1" dur="1.4s" repeatCount="indefinite" />
            </circle>
          )}
        </g>
      ))}
    </svg>
  );
}

/* ─── bms-panel v2 (onboard avionics telemetry multi-meter) ─────────── */
export function BmsPanel({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const meters = [
    { label: 'Hall T',       value: '24.1', unit: '°C',   accent: false, bar: 0.45 },
    { label: 'Humidity',     value: '47',   unit: '% RH', accent: false, bar: 0.55 },
    { label: 'Δ Pressure',   value: '15',   unit: 'Pa',   accent: false, bar: 0.35 },
    { label: 'Pump VFD-1',   value: '65',   unit: '%',    accent: true,  bar: 0.65 },
    { label: 'Supply T',     value: '18.2', unit: '°C',   accent: false, bar: 0.5 },
    { label: 'Return T',     value: '26.4', unit: '°C',   accent: false, bar: 0.7 },
  ];
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Avionics Bus · SAT-23 · SpaceWire"
              subtitle={skip ? 'panel offline · 0 / 162 points' : '162 points polled · 1.2 ms RTT · last sync 10:14:22'}
              accent={accent} skip={skip}
              badge={skip ? 'OFFLINE' : 'ONLINE'} />
      {/* Sub-toolbar */}
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="92" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">DEVICE</text>
      <text x="86" y="92" fontFamily={MONO} fontSize="12" fontWeight="700" fill={TEXT}>SpaceWire · Bus A · node 0x07 · telemetry frame 1024</text>
      <rect x="660" y="78" width="120" height="24" rx="5" fill={skip ? MUTED_BG : '#d1fae5'} stroke={skip ? MUTED_FAINT : '#10b981'} />
      <text x="720" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={skip ? MUTED : '#065f46'}>{skip ? 'OFFLINE' : '● 162 / 162'}</text>

      {/* Meter grid: 3 cols × 2 rows */}
      {meters.map((m, i) => {
        const x = 24 + (i % 3) * 256;
        const y = 132 + Math.floor(i / 3) * 180;
        return (
          <g key={m.label}>
            <rect x={x} y={y} width="240" height="160" rx="10"
                  fill={skip ? MUTED_BG : (m.accent ? `${accent}0d` : WHITE)}
                  stroke={skip ? MUTED_FAINT : (m.accent ? accent : BORDER)}
                  strokeWidth={m.accent ? 2 : 1}
                  strokeDasharray={skip ? '4 3' : undefined} />
            <text x={x + 20} y={y + 28} fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">{m.label.toUpperCase()}</text>
            {!skip && m.accent && (
              <circle cx={x + 220} cy={y + 24} r="6" fill={accent}>
                <animate attributeName="opacity" values="1;0.4;1" dur="1.6s" repeatCount="indefinite" />
              </circle>
            )}
            <text x={x + 20} y={y + 90} fontFamily={MONO} fontSize="48" fontWeight="800" fill={skip ? MUTED : (m.accent ? accent : TEXT)}>{skip ? '—' : m.value}</text>
            <text x={x + 154} y={y + 90} fontFamily={TXT} fontSize="18" fontWeight="600" fill={MUTED}>{m.unit}</text>
            {/* Trend bar */}
            <rect x={x + 20} y={y + 112} width="200" height="8" rx="4" fill={MUTED_BG} />
            {!skip && <rect x={x + 20} y={y + 112} width={200 * m.bar} height="8" rx="4" fill={m.accent ? accent : MUTED} />}
            {/* Trend sparkline */}
            {!skip && (
              <polyline fill="none" stroke={m.accent ? accent : MUTED} strokeWidth="1.5"
                points={`${x + 20},${y + 144} ${x + 56},${y + 138} ${x + 92},${y + 142} ${x + 128},${y + 132} ${x + 164},${y + 136} ${x + 200},${y + 128}`} />
            )}
          </g>
        );
      })}

      {/* Telemetry log */}
      <rect x="24" y="500" width="752" height="68" rx="8" fill="#0f172a" />
      <text x="44" y="524" fontFamily={MONO} fontSize="10.5" fontWeight="700" fill="#94a3b8" letterSpacing="0.06em">TELEMETRY LOG · LIVE</text>
      {!skip ? (
        [
          { t: '10:14:22.034', text: 'R13.inlet_T 31.4 °C ▲ +0.6' },
          { t: '10:14:21.012', text: 'R13.inlet_T 30.8 °C ▲ +0.4' },
          { t: '10:14:20.005', text: 'R13.inlet_T 30.4 °C ▲ +0.3' },
        ].map((l, i) => (
          <g key={i}>
            <text x="44" y={544 + i * 14} fontFamily={MONO} fontSize="11" fill="#94a3b8">{l.t}</text>
            <text x="200" y={544 + i * 14} fontFamily={MONO} fontSize="11" fill="#fbbf24">{l.text}</text>
          </g>
        ))
      ) : (
        <text x="400" y="544" textAnchor="middle" fontFamily={MONO} fontSize="12" fontStyle="italic" fill="#94a3b8">no telemetry</text>
      )}
      <text x="776" y="588" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>SpaceWire · 1.2 ms RTT · {skip ? 'disconnected' : 'streaming'}</text>
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>bus: Onboard Thermal Controller · rev 2.4.1 · CRC ok</text>
    </svg>
  );
}

/* ─── power-distribution v2 (PDU draw bar chart) ────────────────────── */
export function PowerDistribution({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const pdus = [
    { id: 'A1', kw: 18, max: 24 },
    { id: 'A2', kw: 21, max: 24 },
    { id: 'B1', kw: 14, max: 24 },
    { id: 'B2', kw: 16, max: 24 },
    { id: 'C1', kw: 22, max: 24 },
    { id: 'C2', kw: 11, max: 24 },
    { id: 'D1', kw: 19, max: 24 },
    { id: 'D2', kw: 15, max: 24 },
  ];
  const total = pdus.reduce((s, p) => s + p.kw, 0);
  const capacity = pdus.length * 24;
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Power Distribution · SAT-23"
              subtitle={skip ? 'no telemetry · meters offline' : `8 PDUs · ${total} / ${capacity} kW · N+1 redundancy ok`}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'LIVE'} />
      {/* Sub-toolbar */}
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      {['Now', 'Hourly', 'Daily', 'Weekly'].map((w, i) => {
        const x = 24 + i * 76;
        const active = i === 0;
        return (
          <g key={w}>
            <rect x={x} y="78" width="68" height="24" rx="5" fill={active ? accent : WHITE} stroke={active ? accent : MUTED_FAINT} />
            <text x={x + 34} y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={active ? WHITE : TEXT_MUTED}>{w}</text>
          </g>
        );
      })}
      <text x="350" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>· UPS-A 94% · UPS-B 92% · gen idle</text>
      <rect x="660" y="78" width="120" height="24" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="720" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>Export CSV</text>

      {/* Chart area */}
      <rect x="24" y="140" width="752" height="280" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="44" y="170" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">PER-PDU DRAW · kW</text>
      {/* Y-axis */}
      <text x="56" y="200" textAnchor="end" fontFamily={MONO} fontSize="11" fill={MUTED}>24</text>
      <text x="56" y="280" textAnchor="end" fontFamily={MONO} fontSize="11" fill={MUTED}>12</text>
      <text x="56" y="380" textAnchor="end" fontFamily={MONO} fontSize="11" fill={MUTED}>0</text>
      {/* Gridlines */}
      <line x1="64" y1="196" x2="760" y2="196" stroke={BORDER} strokeWidth="0.5" />
      <line x1="64" y1="276" x2="760" y2="276" stroke={BORDER} strokeWidth="0.5" />
      <line x1="64" y1="376" x2="760" y2="376" stroke={BORDER} strokeWidth="0.5" />
      {/* Threshold line at 20 kW */}
      <line x1="64" y1="216" x2="760" y2="216" stroke="#fca5a5" strokeWidth="1.5" strokeDasharray="6 4" />
      <text x="752" y="212" textAnchor="end" fontFamily={TXT} fontSize="10" fontWeight="700" fill="#dc2626">alert ≥ 20 kW</text>
      {/* Bars */}
      {pdus.map((p, i) => {
        const x = 86 + i * 86;
        const barH = 180 * (p.kw / 24);
        const high = p.kw >= 20;
        const color = skip ? MUTED_FAINT : (high ? '#f59e0b' : accent);
        return (
          <g key={p.id}>
            <rect x={x} y={376 - barH} width="56" height={barH} rx="3" fill={color} />
            {!skip && (
              <>
                <text x={x + 28} y={376 - barH - 12} textAnchor="middle" fontFamily={MONO} fontSize="13" fontWeight="800" fill={color}>{p.kw}</text>
                <text x={x + 28} y={376 - barH - 26} textAnchor="middle" fontFamily={TXT} fontSize="9" fill={MUTED}>kW</text>
              </>
            )}
            <text x={x + 28} y="396" textAnchor="middle" fontFamily={MONO} fontSize="12" fontWeight="700" fill={TEXT}>{p.id}</text>
            {high && !skip && (
              <circle cx={x + 28} cy={376 - barH - 38} r="3" fill="#f59e0b">
                <animate attributeName="opacity" values="1;0.3;1" dur="1.4s" repeatCount="indefinite" />
              </circle>
            )}
          </g>
        );
      })}

      {/* Summary cards */}
      <rect x="24" y="436" width="368" height="124" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="44" y="466" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">TOTAL DRAW</text>
      <text x="44" y="514" fontFamily={MONO} fontSize="44" fontWeight="800" fill={skip ? MUTED : accent}>{skip ? '—' : total}</text>
      <text x="172" y="514" fontFamily={TXT} fontSize="18" fontWeight="600" fill={MUTED}>kW</text>
      <text x="44" y="536" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{skip ? '0 / 192 kW' : `${total} / ${capacity} kW · ${Math.round(total/capacity*100)}% utilization`}</text>
      <rect x="44" y="544" width="324" height="6" rx="3" fill={MUTED_BG} />
      {!skip && <rect x="44" y="544" width={324 * (total / capacity)} height="6" rx="3" fill={accent} />}

      <rect x="408" y="436" width="368" height="124" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="428" y="466" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">HEADROOM &amp; REDUNDANCY</text>
      <text x="428" y="514" fontFamily={MONO} fontSize="44" fontWeight="800" fill={skip ? MUTED : '#10b981'}>{skip ? '—' : capacity - total}</text>
      <text x="556" y="514" fontFamily={TXT} fontSize="18" fontWeight="600" fill={MUTED}>kW free</text>
      <text x="428" y="536" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>N+1 redundancy intact · PUMP-2 standby</text>
      <rect x="688" y="446" width="80" height="22" rx="4" fill="#d1fae5" />
      <text x="728" y="461" textAnchor="middle" fontFamily={TXT} fontSize="10.5" fontWeight="800" fill="#065f46">✓ OK</text>

      <rect x="0" y="568" width="800" height="32" fill={WHITE} />
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>2 PDUs ≥ 20 kW · auto-load-shed armed at 22.5 kW · UPS healthy</text>
      <text x="776" y="588" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>Drill Into PDU →</text>
    </svg>
  );
}

/* ─── multivariate-analysis v2 (2×2: raw · z-score · dT/dt · corr matrix) ─── */
export function MultivariateAnalysis({ accent, light, variant }) {
  const skip = variant === 'skipped';

  /* 20 samples · 1 min apart · T-8 → T+11 */
  const TIMES = Array.from({ length: 20 }, (_, i) => i - 8);
  const RAW = {
    R13: [22.5, 22.6, 22.7, 22.8, 23.0, 23.3, 23.8, 24.4, 25.1, 25.9, 26.9, 28.0, 29.1, 30.0, 30.8, 31.3, 31.6, 31.8, 31.9, 32.0],
    R14: [22.5, 22.5, 22.6, 22.5, 22.6, 22.7, 22.7, 22.8, 22.8, 22.9, 23.0, 23.0, 23.1, 23.1, 23.2, 23.2, 23.3, 23.3, 23.3, 23.4],
    R12: [22.4, 22.5, 22.6, 22.4, 22.5, 22.6, 22.5, 22.7, 22.5, 22.6, 22.7, 22.8, 22.6, 22.7, 22.8, 22.6, 22.7, 22.8, 22.7, 22.8],
    Amb: [21.4, 21.5, 21.5, 21.5, 21.6, 21.6, 21.7, 21.7, 21.8, 21.9, 22.0, 22.0, 22.1, 22.2, 22.2, 22.3, 22.3, 22.4, 22.4, 22.5],
  };
  const SIGNALS = [
    { id: 'R13', label: 'RACK-07', color: '#DC2626' },
    { id: 'R14', label: 'Rack R14', color: '#F59E0B' },
    { id: 'R12', label: 'Rack R12', color: '#2563EB' },
    { id: 'Amb', label: 'Ambient',  color: '#14B8A6' },
  ];

  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const std  = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length); };
  const zscore = (a) => { const m = mean(a), s = std(a); return a.map(v => (v - m) / s); };
  const fdiff  = (a) => a.map((v, i) => i === 0 ? 0 : v - a[i - 1]);

  const NORM  = Object.fromEntries(SIGNALS.map(s => [s.id, zscore(RAW[s.id])]));
  const DERIV = Object.fromEntries(SIGNALS.map(s => [s.id, fdiff(RAW[s.id])]));

  /* Hardcoded Pearson ρ · matches a heat-coupling pattern */
  const CORR = {
    R12: { R12: 1.00, R13: 0.31, R14: 0.72, Amb: 0.45 },
    R13: { R12: 0.31, R13: 1.00, R14: 0.58, Amb: 0.87 },
    R14: { R12: 0.72, R13: 0.58, R14: 1.00, Amb: 0.61 },
    Amb: { R12: 0.45, R13: 0.87, R14: 0.61, Amb: 1.00 },
  };

  /* Line-chart renderer · placed inside an enclosing <g transform="..."> so all
     coords are cell-local. Returns JSX (called as `{drawLineChart({...})}`). */
  function drawLineChart({ title, unit, data, yTicks, hoverIdx, hoverPos, fmt, zeroLine = false }) {
    const X0 = 40, Y0 = 32, PW = 312, PH = 168;
    const xMin = TIMES[0], xMax = TIMES[TIMES.length - 1];
    const yMin = yTicks[0], yMax = yTicks[yTicks.length - 1];
    const sx = (t) => X0 + (t - xMin) / (xMax - xMin) * PW;
    const sy = (v) => Y0 + PH - (v - yMin) / (yMax - yMin) * PH;
    const path = (arr) => arr.map((v, i) => `${i === 0 ? 'M' : 'L'} ${sx(TIMES[i]).toFixed(1)} ${sy(v).toFixed(1)}`).join(' ');
    const hoverX = sx(TIMES[hoverIdx]);
    const hoverLines = SIGNALS.map(s => ({ ...s, value: data[s.id][hoverIdx] }));
    const TW = 124, TH = 22 + hoverLines.length * 14;
    let tx, ty;
    if (hoverPos === 'tl') { tx = hoverX + 8;      ty = Y0 + 6; }
    if (hoverPos === 'tr') { tx = hoverX - TW - 8; ty = Y0 + 6; }
    if (hoverPos === 'bl') { tx = hoverX + 8;      ty = Y0 + PH - TH - 6; }
    if (hoverPos === 'br') { tx = hoverX - TW - 8; ty = Y0 + PH - TH - 6; }
    tx = Math.max(8, Math.min(368 - TW - 8, tx));

    return (
      <>
        <text x="14" y="20" fontFamily={TXT} fontSize="12" fontWeight="800" fill={TEXT}>{title}</text>
        <text x="354" y="20" textAnchor="end" fontFamily={MONO} fontSize="9" fill={MUTED}>{unit}</text>

        {/* Horizontal grid + Y labels */}
        {yTicks.map((yt, i) => (
          <g key={`y${i}`}>
            <line x1={X0} y1={sy(yt)} x2={X0 + PW} y2={sy(yt)}
                  stroke={BORDER} strokeWidth="0.5" opacity={(yt === 0 && zeroLine) ? 0 : 0.7} />
            <text x={X0 - 4} y={sy(yt) + 3} textAnchor="end" fontFamily={MONO} fontSize="8.5" fill={MUTED}>{yt}</text>
          </g>
        ))}
        {/* Vertical grid + X labels */}
        {[-8, -4, 0, 4, 8].map(t => (
          <g key={`x${t}`}>
            <line x1={sx(t)} y1={Y0} x2={sx(t)} y2={Y0 + PH} stroke={BORDER} strokeWidth="0.4" opacity="0.5" />
            <text x={sx(t)} y={Y0 + PH + 14} textAnchor="middle" fontFamily={MONO} fontSize="8.5" fill={MUTED}>{`T${t < 0 ? '' : '+'}${t}`}</text>
          </g>
        ))}
        {/* Zero baseline accent */}
        {zeroLine && yTicks.includes(0) && (
          <line x1={X0} y1={sy(0)} x2={X0 + PW} y2={sy(0)} stroke={TEXT_MUTED} strokeWidth="1" strokeDasharray="4 3" />
        )}

        {skip ? (
          <>
            <rect x={X0} y={Y0} width={PW} height={PH} fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="4 3" />
            <text x={X0 + PW / 2} y={Y0 + PH / 2 + 4} textAnchor="middle" fontFamily={TXT} fontSize="13" fontWeight="700" fill={MUTED}>not run</text>
          </>
        ) : (
          <>
            {/* Signal lines · drawn in reverse so R13 is on top */}
            {[...SIGNALS].reverse().map(sig => (
              <path key={sig.id} d={path(data[sig.id])} fill="none" stroke={sig.color} strokeWidth="1.8" opacity="0.95" />
            ))}
            {/* Hover crosshair */}
            <line x1={hoverX} y1={Y0} x2={hoverX} y2={Y0 + PH} stroke={TEXT_MUTED} strokeWidth="1" strokeDasharray="3 2" opacity="0.7" />
            {hoverLines.map((hl) => (
              <circle key={hl.id} cx={hoverX} cy={sy(hl.value)} r="3" fill={hl.color} stroke={WHITE} strokeWidth="1.5" />
            ))}
            {/* Tooltip card */}
            <g transform={`translate(${tx} ${ty})`}>
              <rect width={TW} height={TH} rx="5" fill={WHITE} stroke={MUTED_FAINT} strokeWidth="1" />
              <text x="8" y="14" fontFamily={MONO} fontSize="9.5" fontWeight="800" fill={TEXT}>
                T{TIMES[hoverIdx] < 0 ? '' : '+'}{TIMES[hoverIdx]} min
              </text>
              <line x1="8" y1="18" x2={TW - 8} y2="18" stroke={BORDER} strokeWidth="0.5" />
              {hoverLines.map((hl, i) => (
                <g key={hl.id} transform={`translate(8 ${24 + i * 14})`}>
                  <circle cx="4" cy="6" r="3" fill={hl.color} />
                  <text x="14" y="9" fontFamily={MONO} fontSize="9" fontWeight="600" fill={TEXT_MUTED}>{hl.label}</text>
                  <text x={TW - 16} y="9" textAnchor="end" fontFamily={MONO} fontSize="9" fontWeight="800" fill={TEXT}>{fmt(hl.value)}</text>
                </g>
              ))}
            </g>
          </>
        )}
      </>
    );
  }

  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Multivariate Analysis · TKT-0142"
              subtitle={skip ? 'analysis not run' : '4 signals · 20 min window · raw · z-score · dT/dt · pairwise ρ'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'ANALYZED'} />

      {/* CELL 1 · Raw · top-left · hover T+5 */}
      <g transform="translate(24 80)">
        <rect width="368" height="232" rx="10" fill={WHITE} stroke={MUTED_FAINT} />
        {drawLineChart({
          title: 'Raw · °C',
          unit: '°C',
          data: RAW,
          yTicks: [20, 24, 28, 32],
          hoverIdx: 13,
          hoverPos: 'tr',
          fmt: (v) => `${v.toFixed(1)} °C`,
        })}
      </g>

      {/* CELL 2 · Normalized · top-right · hover T+10 */}
      <g transform="translate(408 80)">
        <rect width="368" height="232" rx="10" fill={WHITE} stroke={MUTED_FAINT} />
        {drawLineChart({
          title: 'Normalized · z-score',
          unit: 'σ',
          data: NORM,
          yTicks: [-2, -1, 0, 1, 2],
          hoverIdx: 18,
          hoverPos: 'bl',
          fmt: (v) => `${v.toFixed(2)}σ`,
          zeroLine: true,
        })}
      </g>

      {/* CELL 3 · Derivative · bottom-left · hover T+3 (peak) */}
      <g transform="translate(24 328)">
        <rect width="368" height="232" rx="10" fill={WHITE} stroke={MUTED_FAINT} />
        {drawLineChart({
          title: 'Derivative · dT/dt',
          unit: '°C/min',
          data: DERIV,
          yTicks: [-0.5, 0, 0.5, 1, 1.5],
          hoverIdx: 11,
          hoverPos: 'br',
          fmt: (v) => v.toFixed(2),
          zeroLine: true,
        })}
      </g>

      {/* CELL 4 · Cross-correlation heatmap · bottom-right · hover R13 × Amb */}
      <g transform="translate(408 328)">
        <rect width="368" height="232" rx="10" fill={WHITE} stroke={MUTED_FAINT} />
        <text x="14" y="20" fontFamily={TXT} fontSize="12" fontWeight="800" fill={TEXT}>Cross-Correlation · 4×4</text>
        <text x="354" y="20" textAnchor="end" fontFamily={MONO} fontSize="9" fill={MUTED}>ρ</text>
        {(() => {
          const HM_X = 60, HM_Y = 38;
          const cellW = 64, cellH = 34;
          const ids = ['R12', 'R13', 'R14', 'Amb'];
          const colorFor = (v) => {
            if (v >= 0.9) return '#7F1D1D';
            if (v >= 0.7) return '#dc2626';
            if (v >= 0.5) return '#F59E0B';
            if (v >= 0.3) return '#FCD34D';
            return '#FEF3C7';
          };
          const txtFor = (v) => v >= 0.7 ? WHITE : TEXT;
          const hoverRow = 1, hoverCol = 3; /* R13 × Amb */
          return (
            <>
              {/* Column labels */}
              {ids.map((id, ci) => (
                <text key={`c${ci}`} x={HM_X + ci * cellW + cellW / 2} y={HM_Y - 6}
                      textAnchor="middle" fontFamily={MONO} fontSize="9.5" fontWeight="700" fill={MUTED}>{id}</text>
              ))}
              {/* Row labels */}
              {ids.map((id, ri) => (
                <text key={`r${ri}`} x={HM_X - 8} y={HM_Y + ri * cellH + cellH / 2 + 3}
                      textAnchor="end" fontFamily={MONO} fontSize="9.5" fontWeight="700" fill={MUTED}>{id}</text>
              ))}
              {/* Cells */}
              {ids.map((rowId, ri) =>
                ids.map((colId, ci) => {
                  const v = CORR[rowId][colId];
                  const isHover = !skip && ri === hoverRow && ci === hoverCol;
                  return (
                    <g key={`${ri}-${ci}`}>
                      <rect x={HM_X + ci * cellW} y={HM_Y + ri * cellH}
                            width={cellW - 2} height={cellH - 2} rx="2"
                            fill={skip ? MUTED_BG : colorFor(v)}
                            stroke={isHover ? TEXT : 'none'} strokeWidth={isHover ? 2.5 : 0} />
                      <text x={HM_X + ci * cellW + (cellW - 2) / 2}
                            y={HM_Y + ri * cellH + (cellH - 2) / 2 + 4}
                            textAnchor="middle" fontFamily={MONO} fontSize="11" fontWeight="800"
                            fill={skip ? MUTED : txtFor(v)}>{v.toFixed(2)}</text>
                    </g>
                  );
                })
              )}

              {/* Color scale */}
              <text x="14" y="184" fontFamily={MONO} fontSize="8" fontWeight="700" fill={MUTED} letterSpacing="0.05em">SCALE</text>
              {[0.0, 0.3, 0.5, 0.7, 0.9].map((v, i) => (
                <g key={`sc${i}`}>
                  <rect x={56 + i * 52} y="176" width="48" height="12" rx="2" fill={skip ? MUTED_BG : colorFor(v)} />
                  <text x={56 + i * 52 + 24} y="185" textAnchor="middle"
                        fontFamily={MONO} fontSize="8.5" fontWeight="800"
                        fill={skip ? MUTED : (v >= 0.7 ? WHITE : TEXT)}>{v.toFixed(1)}</text>
                </g>
              ))}

              {/* Hover info strip · full-width along the bottom */}
              {!skip && (
                <g transform="translate(14 198)">
                  <rect width="340" height="28" rx="6" fill={WHITE} stroke="#dc2626" strokeWidth="1.5" />
                  <circle cx="14" cy="14" r="5" fill="#dc2626" />
                  <text x="26" y="18" fontFamily={MONO} fontSize="11" fontWeight="800" fill={TEXT}>R13 × Amb</text>
                  <text x="116" y="18" fontFamily={MONO} fontSize="11" fontWeight="800" fill="#dc2626">ρ = {CORR.R13.Amb.toFixed(2)}</text>
                  <text x="180" y="18" fontFamily={TXT} fontSize="11" fontWeight="500" fill={TEXT_MUTED}>strong · heat-coupling indicator</text>
                </g>
              )}
            </>
          );
        })()}
      </g>

      {/* Footer · legend + meta */}
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} />
      {!skip && SIGNALS.map((sig, i) => (
        <g key={sig.id} transform={`translate(${24 + i * 100} 583)`}>
          <line x1="0" y1="0" x2="16" y2="0" stroke={sig.color} strokeWidth="2.5" />
          <text x="22" y="3" fontFamily={MONO} fontSize="10" fontWeight="700" fill={TEXT_MUTED}>{sig.label}</text>
        </g>
      ))}
      <text x="776" y="586" textAnchor="end" fontFamily={TXT} fontSize="10" fontWeight="500" fill={MUTED}>
        {skip ? '—' : '20 samples · Pearson ρ · forward-diff dT/dt'}
      </text>
    </svg>
  );
}
