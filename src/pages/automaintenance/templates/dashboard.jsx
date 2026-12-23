import { VB, TXT, MONO, WHITE, TEXT, TEXT_MUTED, MUTED, MUTED_FAINT, MUTED_BG, BG, BORDER, TopBar } from './_shared';
import { OrbitalMark } from './BrandMarks';

/* ─── redundancy-strip v2 (N+1 / 2N depletion view) ─────────────────── */
export function RedundancyStrip({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const groups = [
    {
      label: 'Radiator panels · SAT-23',
      mode: 'N+1',
      units: [
        { id: 'RAD-1', state: 'active' },
        { id: 'RAD-2', state: 'active' },
        { id: 'PUMP-1', state: 'active' },
        { id: 'PUMP-2', state: 'standby' },
      ],
    },
    {
      label: 'Power rails · SAT-23',
      mode: '2N',
      units: [
        { id: 'PDU-A1', state: 'active' },
        { id: 'PDU-A2', state: 'active' },
        { id: 'PDU-B1', state: 'active' },
        { id: 'PDU-B2', state: 'active' },
      ],
    },
    {
      label: 'UPS strings',
      mode: 'N+1',
      units: [
        { id: 'UPS-1', state: 'active' },
        { id: 'UPS-2', state: 'active' },
        { id: 'UPS-3', state: 'degraded' },
        { id: 'UPS-4', state: 'standby' },
      ],
    },
    {
      label: 'Chiller plant',
      mode: 'N+1',
      units: [
        { id: 'CHILL-1', state: 'active' },
        { id: 'CHILL-2', state: 'active' },
        { id: 'CHILL-3', state: 'standby' },
      ],
    },
  ];
  const stateStyle = (s) => {
    if (skip) return { fill: MUTED_BG, stroke: MUTED_FAINT, txt: MUTED, dot: MUTED_FAINT };
    if (s === 'active')   return { fill: '#d1fae5', stroke: '#10b981', txt: '#065f46', dot: '#10b981' };
    if (s === 'standby')  return { fill: BG,        stroke: MUTED_FAINT, txt: TEXT_MUTED, dot: MUTED_FAINT };
    if (s === 'degraded') return { fill: '#fef3c7', stroke: '#f59e0b', txt: '#92400E', dot: '#f59e0b' };
    return { fill: '#fee2e2', stroke: '#fca5a5', txt: '#991B1B', dot: '#dc2626' };
  };
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Redundancy · SAT-23"
              subtitle={skip ? 'redundancy not queried' : '4 groups · 1 degraded · NO loss of redundancy'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'N+1 OK'} />
      {/* Summary tiles */}
      <rect x="0" y="64" width="800" height="80" fill={WHITE} />
      <line x1="0" y1="144" x2="800" y2="144" stroke={BORDER} />
      {[
        { label: 'Active units',  value: skip ? '—' : '12 / 15', color: '#10b981' },
        { label: 'Standby',       value: skip ? '—' : '3',       color: TEXT_MUTED },
        { label: 'Degraded',      value: skip ? '—' : '1',       color: '#f59e0b' },
        { label: 'Failed',        value: skip ? '—' : '0',       color: '#10b981' },
      ].map((s, i) => (
        <g key={s.label} transform={`translate(${24 + i * 192} 78)`}>
          <text x="0" y="14" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.06em">{s.label.toUpperCase()}</text>
          <text x="0" y="48" fontFamily={TXT} fontSize="28" fontWeight="800" fill={s.color}>{s.value}</text>
        </g>
      ))}

      {/* Groups */}
      {groups.map((g, gi) => {
        const y = 164 + gi * 96;
        const activeCount = g.units.filter(u => u.state === 'active' || u.state === 'degraded').length;
        const total = g.units.length;
        const spare = g.units.filter(u => u.state === 'standby').length;
        const redundancyOk = !skip && (spare >= 1 || g.mode === '2N');
        return (
          <g key={g.label}>
            {/* Card */}
            <rect x="24" y={y} width="752" height="80" rx="10" fill={WHITE} stroke={MUTED_FAINT} />
            {/* Header */}
            <text x="48" y={y + 24} fontFamily={TXT} fontSize="13" fontWeight="800" fill={TEXT}>{g.label}</text>
            <rect x="48" y={y + 32} width="50" height="18" rx="4" fill={MUTED_BG} stroke={MUTED_FAINT} />
            <text x="73" y={y + 45} textAnchor="middle" fontFamily={MONO} fontSize="10" fontWeight="800" fill={TEXT_MUTED}>{g.mode}</text>
            {/* Status */}
            <rect x="104" y={y + 32} width="140" height="18" rx="4" fill={redundancyOk ? '#d1fae5' : '#fee2e2'} />
            <text x="174" y={y + 45} textAnchor="middle" fontFamily={TXT} fontSize="10" fontWeight="800" fill={redundancyOk ? '#065f46' : '#991B1B'}>
              {skip ? '—' : (redundancyOk ? `✓ ${activeCount} of ${total} · ${spare} spare` : `⚠ depleted`)}
            </text>
            {/* Unit capsules */}
            {g.units.map((u, ui) => {
              const s = stateStyle(u.state);
              const cx = 280 + ui * 116;
              return (
                <g key={u.id}>
                  <rect x={cx} y={y + 26} width="104" height="32" rx="6" fill={s.fill} stroke={s.stroke} strokeWidth="2" />
                  <circle cx={cx + 12} cy={y + 42} r="5" fill={s.dot}>
                    {u.state === 'degraded' && !skip && (
                      <animate attributeName="opacity" values="1;0.4;1" dur="1.2s" repeatCount="indefinite" />
                    )}
                  </circle>
                  <text x={cx + 22} y={y + 39} fontFamily={MONO} fontSize="10" fontWeight="800" fill={s.txt}>{u.id}</text>
                  <text x={cx + 22} y={y + 52} fontFamily={TXT} fontSize="9" fontWeight="600" fill={s.txt} opacity="0.8">{u.state.charAt(0).toUpperCase() + u.state.slice(1)}</text>
                </g>
              );
            })}
            {/* Per-group strip below capsules */}
            <rect x="280" y={y + 64} width={total * 116 - 12} height="6" rx="3" fill={MUTED_BG} />
            {!skip && (
              <rect x="280" y={y + 64} width={(activeCount / total) * (total * 116 - 12)} height="6" rx="3" fill={redundancyOk ? '#10b981' : '#dc2626'} />
            )}
          </g>
        );
      })}
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{skip ? '—' : 'UPS-3 degraded · maintenance scheduled · N+1 invariant maintained'}</text>
    </svg>
  );
}

/* ─── customer-portal-web v2 (800×600 — real web app proportions) ────── */
export function CustomerPortalWeb({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const NAV_W = 240;
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      {/* Browser chrome */}
      <rect x="0" y="0" width="800" height="56" fill="#f1f5f9" />
      <line x1="0" y1="56" x2="800" y2="56" stroke={BORDER} strokeWidth="1" />
      {/* Traffic lights */}
      <circle cx="28" cy="28" r="7" fill="#ef4444" />
      <circle cx="50" cy="28" r="7" fill="#f59e0b" />
      <circle cx="72" cy="28" r="7" fill="#10b981" />
      {/* Tab strip */}
      <rect x="110" y="14" width="220" height="32" rx="6" fill={WHITE} stroke={BORDER} strokeWidth="1" />
      <text x="124" y="34" fontFamily={TXT} fontSize="11" fontWeight="600" fill={TEXT_MUTED}>Orbital Data Center · Tenant Console</text>
      {/* URL bar */}
      <rect x="340" y="14" width="440" height="32" rx="6" fill={WHITE} stroke={BORDER} strokeWidth="1" />
      <circle cx="356" cy="30" r="5" fill={skip ? MUTED : '#10b981'} />
      <OrbitalMark x={368} y={20} size={20} />
      <text x="394" y="34" fontFamily={MONO} fontSize="11" fill={skip ? MUTED : TEXT_MUTED}>console.orbital-dc.local / incidents / TKT-S23-0142</text>
      <rect x="748" y="20" width="22" height="22" rx="4" fill="none" stroke={MUTED_FAINT} />
      <circle cx="754" cy="31" r="1.5" fill={MUTED} />
      <circle cx="759" cy="31" r="1.5" fill={MUTED} />
      <circle cx="764" cy="31" r="1.5" fill={MUTED} />

      {/* Side nav */}
      <rect x="0" y="56" width={NAV_W} height="544" fill={WHITE} />
      <line x1={NAV_W} y1="56" x2={NAV_W} y2="600" stroke={BORDER} strokeWidth="1" />
      <OrbitalMark x={20} y={76} size={28} />
      <text x="58" y="98" fontFamily={TXT} fontSize="16" fontWeight="800" fill={TEXT}>Orbital DC</text>
      <text x="58" y="114" fontFamily={TXT} fontSize="10" fontWeight="500" fill={MUTED}>Operations Portal</text>
      <line x1="20" y1="128" x2="220" y2="128" stroke={BORDER} strokeWidth="1" />
      <text x="20" y="150" fontFamily={TXT} fontSize="10" fontWeight="700" fill={MUTED} letterSpacing="0.06em">Workspace</text>
      {['Overview', 'Incidents', 'SLAs', 'Audit', 'Settings'].map((s, i) => {
        const y = 168 + i * 42;
        const active = i === 1;
        return (
          <g key={s}>
            {active && <rect x="12" y={y - 14} width="216" height="34" rx="6" fill={accent} opacity="0.12" />}
            {active && <rect x="12" y={y - 14} width="3" height="34" rx="2" fill={accent} />}
            <circle cx="36" cy={y + 3} r="4" fill={active ? accent : MUTED} />
            <text x="56" y={y + 7} fontFamily={TXT} fontSize="13" fontWeight={active ? '700' : '500'} fill={active ? accent : TEXT_MUTED}>{s}</text>
            {i === 1 && <text x="208" y={y + 7} textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="700" fill={accent}>4</text>}
            {i === 2 && <text x="208" y={y + 7} textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>12</text>}
          </g>
        );
      })}
      {/* Sidebar footer */}
      <line x1="20" y1="540" x2="220" y2="540" stroke={BORDER} strokeWidth="1" />
      <circle cx="36" cy="566" r="14" fill={accent} />
      <text x="36" y="571" textAnchor="middle" fontFamily={TXT} fontSize="12" fontWeight="800" fill={WHITE}>TA</text>
      <text x="58" y="566" fontFamily={TXT} fontSize="12" fontWeight="700" fill={TEXT}>Tenant Alpha</text>
      <text x="58" y="582" fontFamily={TXT} fontSize="10" fontWeight="500" fill={MUTED}>Workload · BAY-A</text>

      {/* Main content header */}
      <text x="270" y="100" fontFamily={TXT} fontSize="11" fontWeight="600" fill={MUTED} letterSpacing="0.06em">Incidents / TKT-S23-0142</text>
      <text x="270" y="130" fontFamily={TXT} fontSize="26" fontWeight="800" fill={skip ? MUTED : TEXT}>Hi-temp · RACK-07</text>
      <rect x="270" y="142" width="86" height="22" rx="4" fill={skip ? MUTED_BG : '#fee2e2'} stroke={skip ? MUTED_FAINT : '#fca5a5'} />
      <circle cx="284" cy="153" r="3" fill={skip ? MUTED : '#dc2626'} />
      <text x="294" y="158" fontFamily={TXT} fontSize="10" fontWeight="800" fill={skip ? MUTED : '#dc2626'}>● ACTIVE</text>
      <text x="368" y="158" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>opened 10:14 UTC · SAT-23 · BAY-A RACK-07</text>
      {/* Right-side actions */}
      <rect x="650" y="100" width="120" height="36" rx="6" fill={WHITE} stroke={MUTED_FAINT} strokeWidth="1" />
      <text x="710" y="122" textAnchor="middle" fontFamily={TXT} fontSize="12" fontWeight="600" fill={TEXT_MUTED}>Export PDF</text>

      {skip ? (
        <>
          <rect x="270" y="180" width="500" height="380" rx="10" fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="6 4" />
          <text x="520" y="370" textAnchor="middle" fontFamily={TXT} fontSize="20" fontWeight="700" fill={MUTED}>Not posted to tenant console</text>
        </>
      ) : (
        <>
          {/* Status cards row */}
          <rect x="270" y="180" width="244" height="124" rx="10" fill={WHITE} stroke={BORDER} strokeWidth="1" />
          <text x="290" y="208" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">SLA RISK</text>
          <text x="290" y="248" fontFamily={TXT} fontSize="32" fontWeight="800" fill={accent}>LOW</text>
          <text x="290" y="276" fontFamily={TXT} fontSize="12" fontWeight="500" fill={TEXT_MUTED}>30 min to breach</text>
          <rect x="290" y="284" width="200" height="6" rx="3" fill={MUTED_BG} />
          <rect x="290" y="284" width="40" height="6" rx="3" fill={accent} />

          <rect x="526" y="180" width="244" height="124" rx="10" fill={WHITE} stroke={BORDER} strokeWidth="1" />
          <text x="546" y="208" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">ESTIMATED RECOVERY</text>
          <text x="546" y="248" fontFamily={TXT} fontSize="32" fontWeight="800" fill={accent}>10 min</text>
          <text x="546" y="276" fontFamily={TXT} fontSize="12" fontWeight="500" fill={TEXT_MUTED}>by 10:24 local</text>
          <rect x="730" y="190" width="32" height="20" rx="4" fill="#d1fae5" />
          <text x="746" y="204" textAnchor="middle" fontFamily={TXT} fontSize="10" fontWeight="800" fill="#065f46">+0.02</text>

          {/* Timeline card */}
          <rect x="270" y="320" width="500" height="180" rx="10" fill={WHITE} stroke={BORDER} strokeWidth="1" />
          <text x="290" y="348" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">RESPONSE TIMELINE</text>
          <text x="750" y="348" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>auto-updated · 10:18</text>
          <line x1="310" y1="410" x2="730" y2="410" stroke={MUTED_FAINT} strokeWidth="1.5" />
          {[
            { x: 310, label: 'Detect',    t: '10:14', ok: true },
            { x: 390, label: 'Diagnose',  t: '10:14', ok: true },
            { x: 470, label: 'Plan',      t: '10:16', ok: true },
            { x: 550, label: 'Dispatch',  t: '10:17', ok: true },
            { x: 640, label: 'Execute',   t: '10:22', ok: false },
            { x: 730, label: 'Verify',    t: '10:24', ok: false },
          ].map((s) => (
            <g key={s.label}>
              <circle cx={s.x} cy="410" r="7" fill={s.ok ? accent : WHITE} stroke={accent} strokeWidth="2.5" />
              {s.ok && <path d={`M${s.x - 3} 410 l2 2 l4 -4`} stroke={WHITE} strokeWidth="1.6" fill="none" strokeLinecap="round" />}
              <text x={s.x} y="436" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight={s.ok ? '700' : '500'} fill={s.ok ? TEXT : MUTED}>{s.label}</text>
              <text x={s.x} y="450" textAnchor="middle" fontFamily={MONO} fontSize="9.5" fill={MUTED}>{s.t}</text>
            </g>
          ))}
          {/* Footer status */}
          <line x1="290" y1="470" x2="750" y2="470" stroke={BORDER} strokeWidth="1" />
          <circle cx="298" cy="488" r="4" fill={accent} />
          <text x="310" y="492" fontFamily={TXT} fontSize="12" fontWeight="700" fill={TEXT}>Orbital AutoOps Engine</text>
          <text x="500" y="492" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>· coordinating 12 agents · sealing audit chain</text>
          <text x="750" y="492" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>View Live Trace →</text>

          {/* Activity feed */}
          <text x="290" y="528" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">RECENT ACTIVITY</text>
          {[
            { t: '10:17', text: 'Dispatch · Louver-2, Valve-R07, Pump VFD queued' },
            { t: '10:16', text: 'Plan · EOP-S23-COOL-RACK-01 selected (risk=low)' },
            { t: '10:14', text: 'Diagnose · real_fault verdict @ 86%' },
          ].map((a, i) => (
            <g key={i}>
              <text x="290" y={552 + i * 14} fontFamily={MONO} fontSize="10" fill={MUTED}>{a.t}</text>
              <text x="330" y={552 + i * 14} fontFamily={TXT} fontSize="11" fill={TEXT_MUTED}>{a.text}</text>
            </g>
          ))}
        </>
      )}
    </svg>
  );
}

/* ─── kpi-tiles v2 (operations KPI dashboard) ───────────────────────── */
export function KpiTiles({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const tiles = [
    { label: 'MTTR · 30D',         value: skip ? '—' : '12.4', unit: 'min', trend: '−2.1 min', trendDir: 'down', good: true, sparkUp: false },
    { label: 'SLA · 30D',          value: skip ? '—' : '99.97', unit: '%',  trend: '+0.02%',  trendDir: 'up',   good: true,  sparkUp: true },
    { label: 'FALSE POSITIVE RATE', value: skip ? '—' : '4.2',   unit: '%',  trend: '−0.8%',   trendDir: 'down', good: true,  sparkUp: false },
    { label: 'SENSOR HEALTH',       value: skip ? '—' : '98.1',  unit: '%',  trend: '+0.4%',   trendDir: 'up',   good: true,  sparkUp: true },
  ];
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Operations KPI Dashboard"
              subtitle={skip ? 'KPIs not aggregated · idle' : 'SAT-23 · last 30 days · synced 10:14:22 UTC · 4 metrics'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'LIVE'} />
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      {['SAT-23', 'SAT-24', 'FLEET-01', 'Tenant Alpha', 'Tenant Beta'].map((s, i) => {
        const x = 24 + i * 96;
        const active = i === 0;
        return (
          <g key={s}>
            <rect x={x} y="78" width="88" height="24" rx="5" fill={active ? accent : WHITE} stroke={active ? accent : MUTED_FAINT} />
            <text x={x + 44} y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={active ? WHITE : TEXT_MUTED}>{s}</text>
          </g>
        );
      })}
      <text x="540" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>·  30 days  ·  zone filter on</text>

      {/* 2×2 tile grid */}
      {tiles.map((t, i) => {
        const x = 24 + (i % 2) * 384;
        const y = 140 + Math.floor(i / 2) * 200;
        const trendColor = t.good ? '#10b981' : '#dc2626';
        return (
          <g key={t.label}>
            <rect x={x} y={y} width="368" height="180" rx="12" fill={WHITE} stroke={BORDER} strokeWidth="1" />
            <text x={x + 24} y={y + 32} fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.08em">{t.label}</text>
            {!skip && (
              <>
                <rect x={x + 280} y={y + 22} width="72" height="22" rx="4" fill={t.good ? '#d1fae5' : '#fee2e2'} />
                <text x={x + 316} y={y + 38} textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill={t.good ? '#065f46' : '#991b1b'}>{t.trend}</text>
              </>
            )}
            {/* Big value (mono 60px → ~36px per digit) and unit just past its right edge. */}
            <text x={x + 24} y={y + 100} fontFamily={MONO} fontSize="60" fontWeight="800" fill={skip ? MUTED : accent}>{t.value}</text>
            <text x={x + 24 + (t.value || '').length * 36 + 10} y={y + 100} fontFamily={TXT} fontSize="20" fontWeight="600" fill={MUTED}>{t.unit}</text>
            {/* Sparkline */}
            {!skip && (
              <polyline
                fill="none"
                stroke={trendColor}
                strokeWidth="2.5"
                points={t.sparkUp
                  ? `${x + 24},${y + 150} ${x + 78},${y + 146} ${x + 132},${y + 144} ${x + 186},${y + 138} ${x + 240},${y + 132} ${x + 294},${y + 124} ${x + 344},${y + 118}`
                  : `${x + 24},${y + 118} ${x + 78},${y + 124} ${x + 132},${y + 132} ${x + 186},${y + 138} ${x + 240},${y + 144} ${x + 294},${y + 148} ${x + 344},${y + 150}`} />
            )}
            <text x={x + 24} y={y + 168} fontFamily={TXT} fontSize="10.5" fontWeight="500" fill={MUTED}>{skip ? 'no data' : 'vs prior 30 d · daily roll-up'}</text>
          </g>
        );
      })}

      {/* Footer events */}
      <rect x="24" y="552" width="752" height="40" rx="8" fill={WHITE} stroke={BORDER} />
      <text x="44" y="572" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">RECENT MILESTONES</text>
      {!skip ? (
        <text x="44" y="586" fontFamily={MONO} fontSize="11" fill={TEXT_MUTED}>10:23 · KPI Aggregator sealed TKT-0142 · MTTR 9:38 · SLA preserved · audit chain extended</text>
      ) : (
        <text x="400" y="586" textAnchor="middle" fontFamily={TXT} fontSize="11" fontStyle="italic" fill={MUTED}>no milestones</text>
      )}
    </svg>
  );
}
