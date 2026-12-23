import { VB, TXT, MONO, WHITE, TEXT, TEXT_MUTED, MUTED, MUTED_FAINT, MUTED_BG, BG, BORDER, TopBar } from './_shared';

/* ─── dispatch-runsheet v2 (incident dispatch — person cards w/ ETA, tools, keys) ─── */
export function DispatchRunsheet({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const rows = [
    { name: 'LOUVER-RAD-2', role: 'Radiator actuator', initials: 'L2', etaMin: 1, tools: ['slew_50pct', 'position_fb'], keys: ['SAT23.RAD2'],   channel: 'Bus',   status: 'enroute' },
    { name: 'VLV-R07',      role: 'Rack flow valve',   initials: 'V7', etaMin: 1, tools: ['open_+30pct', 'flow_fb'],    keys: ['SAT23.RACK07'], channel: 'Bus',   status: 'paged' },
    { name: 'PUMP-VFD-1',   role: 'Primary pump VFD',  initials: 'P1', etaMin: 2, tools: ['ramp_+10pct', 'rpm_fb'],     keys: ['SAT23.LOOP1'],  channel: 'Bus',   status: 'standby' },
  ];
  const statusColor = (s) => s === 'enroute' ? '#10b981' : (s === 'paged' ? '#f59e0b' : MUTED);
  const channelColor = (c) => c === 'Bus' ? '#0284C7' : (c === 'Pager' ? '#2563EB' : MUTED);
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Dispatch · DISP-0142-A"
              subtitle={skip ? 'no dispatch issued' : 'EOP-COOL-RACK-01 · 3 assignments · issued T+02:30'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'ISSUED'} />
      {/* Toolbar */}
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      {['All 3', 'Enroute 1', 'Paged 1', 'Standby 1'].map((f, i) => {
        const x = 24 + i * 92;
        const active = i === 0;
        return (
          <g key={f}>
            <rect x={x} y="78" width="84" height="24" rx="5" fill={active ? accent : WHITE} stroke={active ? accent : MUTED_FAINT} />
            <text x={x + 42} y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={active ? WHITE : TEXT_MUTED}>{f}</text>
          </g>
        );
      })}
      <rect x="640" y="78" width="140" height="24" rx="5" fill={accent} />
      <text x="710" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={WHITE}>Send Instructions</text>

      {skip ? (
        <>
          <rect x="40" y="160" width="720" height="380" rx="10" fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="6 4" />
          <text x="400" y="360" textAnchor="middle" fontFamily={TXT} fontSize="22" fontWeight="700" fill={MUTED}>No dispatch needed</text>
        </>
      ) : (
        rows.map((r, i) => {
          const y = 132 + i * 132;
          return (
            <g key={r.initials}>
              <rect x="24" y={y} width="752" height="116" rx="10" fill={WHITE} stroke={MUTED_FAINT} />
              {/* Avatar */}
              <circle cx="76" cy={y + 58} r="28" fill={accent} opacity="0.9" />
              <text x="76" y={y + 64} textAnchor="middle" fontFamily={TXT} fontSize="16" fontWeight="800" fill={WHITE}>{r.initials}</text>
              {/* Name + role */}
              <text x="120" y={y + 38} fontFamily={TXT} fontSize="17" fontWeight="800" fill={TEXT}>{r.name}</text>
              <text x="120" y={y + 56} fontFamily={TXT} fontSize="12" fontWeight="500" fill={TEXT_MUTED}>{r.role}</text>
              {/* Status pill */}
              <rect x="120" y={y + 68} width="80" height="20" rx="4" fill={`${statusColor(r.status)}22`} />
              <circle cx="132" cy={y + 78} r="4" fill={statusColor(r.status)} />
              <text x="142" y={y + 82} fontFamily={TXT} fontSize="11" fontWeight="700" fill={statusColor(r.status)}>{r.status.charAt(0).toUpperCase() + r.status.slice(1)}</text>
              {/* ETA */}
              <text x="120" y={y + 102} fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>ETA</text>
              <text x="148" y={y + 102} fontFamily={MONO} fontSize="12" fontWeight="700" fill={TEXT}>{r.etaMin} min</text>
              {/* Tools (column 2) */}
              <text x="340" y={y + 28} fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.06em">TOOLS</text>
              {r.tools.slice(0, 3).map((t, j) => (
                <g key={t}>
                  <rect x="340" y={y + 38 + j * 22} width="180" height="18" rx="4" fill={MUTED_BG} stroke={MUTED_FAINT} />
                  <text x="350" y={y + 51 + j * 22} fontFamily={TXT} fontSize="10.5" fill={TEXT_MUTED}>🔧 {t}</text>
                </g>
              ))}
              {/* Keys (column 3) */}
              <text x="540" y={y + 28} fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.06em">KEYS</text>
              {r.keys.slice(0, 2).map((k, j) => (
                <g key={k}>
                  <rect x="540" y={y + 38 + j * 22} width="160" height="18" rx="4" fill="#FEF3C7" stroke="#FCD34D" />
                  <text x="550" y={y + 51 + j * 22} fontFamily={MONO} fontSize="10" fontWeight="700" fill="#92400E">🔑 {k}</text>
                </g>
              ))}
              {/* Channel */}
              <rect x="700" y={y + 84} width="60" height="18" rx="4" fill={`${channelColor(r.channel)}22`} />
              <text x="730" y={y + 97} textAnchor="middle" fontFamily={TXT} fontSize="10" fontWeight="800" fill={channelColor(r.channel)}>{r.channel}</text>
            </g>
          );
        })
      )}

      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} strokeWidth="1" />
      <rect x="0" y="568" width="800" height="32" fill={WHITE} />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{skip ? 'no acks pending' : '3 assignments · 2 acks pending · auto-resend in 60s'}</text>
      <text x="776" y="588" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>{skip ? '—' : 'Resend All →'}</text>
    </svg>
  );
}

/* ─── detection-table v2 (Event Sensing: TimeSeries → Table) ────────── */
export function DetectionTable({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const rows = [
    { kind: 'threshold_breach',  metric: 'rack_inlet_temp',         value: '31.4 °C', context: 'threshold 27.0 · Δ +4.4', severity: 'high'   },
    { kind: 'buffer_narrowing',  metric: 'rack_inlet_headroom_C',   value: '1.6 °C',  context: 'baseline 5.0 · shrinking 8 min',  severity: 'medium' },
    { kind: 'unhealthy_pattern', metric: 'trend_signature',         value: 'monotonic_rise', context: 'matched airflow_obstruction', severity: 'high'   },
  ];
  const sevColor = (s) => s === 'high' ? '#dc2626' : (s === 'medium' ? '#f59e0b' : MUTED);
  const sevBg    = (s) => s === 'high' ? '#fee2e2' : (s === 'medium' ? '#fef3c7' : MUTED_BG);
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Detections · TKT-0142"
              subtitle={skip ? 'no detections' : 'SAT-23 · RACK-07 · 3 detections in 30 s window'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'NEW'} />
      {/* Mini timeseries preview strip */}
      <rect x="0" y="64" width="800" height="80" fill={WHITE} />
      <line x1="0" y1="144" x2="800" y2="144" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="82" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.06em">SOURCE TIMESERIES (8 MIN WINDOW)</text>
      {/* baseline */}
      <line x1="24" y1="120" x2="780" y2="120" stroke={MUTED_FAINT} strokeWidth="1" strokeDasharray="3 3" />
      <text x="788" y="123" textAnchor="end" fontFamily={MONO} fontSize="9" fill={MUTED}>27 °C</text>
      {/* signal line - monotonic rise */}
      {!skip && (
        <>
          <path d="M 24 116 L 80 116 L 140 114 L 200 110 L 260 105 L 320 100 L 380 96 L 440 92 L 500 88 L 560 86 L 620 84 L 680 82 L 740 82"
                fill="none" stroke="#dc2626" strokeWidth="2" />
          <circle cx="740" cy="82" r="4" fill="#dc2626" />
        </>
      )}
      <text x="24" y="138" fontFamily={MONO} fontSize="9" fill={MUTED}>10:06</text>
      <text x="780" y="138" textAnchor="end" fontFamily={MONO} fontSize="9" fill={MUTED}>10:14</text>

      {/* Table header */}
      <rect x="0" y="144" width="800" height="36" fill={MUTED_BG} />
      <line x1="0" y1="180" x2="800" y2="180" stroke={BORDER} strokeWidth="1" />
      <text x="24"  y="166" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">DETECTION KIND</text>
      <text x="260" y="166" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">METRIC</text>
      <text x="490" y="166" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">VALUE</text>
      <text x="610" y="166" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">CONTEXT</text>
      <text x="776" y="166" textAnchor="end" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">SEV</text>

      {skip ? (
        <>
          <rect x="40" y="220" width="720" height="320" rx="10" fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="6 4" />
          <text x="400" y="380" textAnchor="middle" fontFamily={TXT} fontSize="22" fontWeight="700" fill={MUTED}>No detections in window</text>
        </>
      ) : (
        rows.map((r, i) => {
          const y = 180 + i * 88;
          return (
            <g key={r.kind}>
              <rect x="0" y={y} width="800" height="88" fill={i % 2 === 0 ? WHITE : BG} />
              <line x1="0" y1={y + 88} x2="800" y2={y + 88} stroke={BORDER} strokeWidth="1" />
              <text x="24"  y={y + 38} fontFamily={MONO} fontSize="13" fontWeight="700" fill={TEXT}>{r.kind}</text>
              <text x="24"  y={y + 58} fontFamily={TXT}  fontSize="11" fontWeight="500" fill={MUTED}>row {i + 1} · captured T+0:00</text>
              <text x="260" y={y + 38} fontFamily={TXT}  fontSize="13" fontWeight="600" fill={TEXT_MUTED}>{r.metric}</text>
              <text x="490" y={y + 38} fontFamily={MONO} fontSize="14" fontWeight="800" fill={TEXT}>{r.value}</text>
              <text x="610" y={y + 38} fontFamily={TXT}  fontSize="11" fontWeight="500" fill={TEXT_MUTED}>{r.context}</text>
              <rect x="730" y={y + 24} width="50" height="22" rx="5" fill={sevBg(r.severity)} />
              <text x="755" y={y + 39} textAnchor="middle" fontFamily={TXT} fontSize="10.5" fontWeight="800" fill={sevColor(r.severity)}>{r.severity.toUpperCase()}</text>
              {/* Sparkline per row */}
              {r.kind === 'threshold_breach' && (
                <path d={`M 260 ${y + 70} L 320 ${y + 70} L 380 ${y + 66} L 440 ${y + 60} L 500 ${y + 52} L 560 ${y + 46}`}
                      fill="none" stroke={sevColor(r.severity)} strokeWidth="2" />
              )}
              {r.kind === 'buffer_narrowing' && (
                <>
                  <path d={`M 260 ${y + 52} L 320 ${y + 56} L 380 ${y + 60} L 440 ${y + 64} L 500 ${y + 68} L 560 ${y + 72}`}
                        fill="none" stroke={sevColor(r.severity)} strokeWidth="2" />
                  <path d={`M 260 ${y + 76} L 320 ${y + 76} L 380 ${y + 76} L 440 ${y + 76} L 500 ${y + 76} L 560 ${y + 76}`}
                        fill="none" stroke={MUTED_FAINT} strokeWidth="1.5" strokeDasharray="3 3" />
                </>
              )}
              {r.kind === 'unhealthy_pattern' && (
                <text x="260" y={y + 74} fontFamily={MONO} fontSize="11" fontWeight="700" fill={sevColor(r.severity)}>↗ ↗ ↗ ↗ ↗ ↗ ↗ ↗</text>
              )}
            </g>
          );
        })
      )}
      <rect x="0" y="568" width="800" height="32" fill={WHITE} />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{skip ? '—' : 'Output: AlarmEvent.detections[] → downstream agents'}</text>
      <text x="776" y="588" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>{skip ? '—' : 'Open Raw Stream →'}</text>
    </svg>
  );
}

/* ─── list-tickets v2 (incident ticket queue viewer) ────────────────── */
export function ListTickets({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const rows = [
    { id: 'TKT-0142', summary: 'Hi-temp · R13 U23',         pri: 'P1', stat: 'OPEN', who: 'WL', date: '10:14' },
    { id: 'TKT-0140', summary: 'Tile damper · R09',         pri: 'P2', stat: 'WIP',  who: 'CY', date: '09:42' },
    { id: 'TKT-0138', summary: 'Sensor cal · S-R12',        pri: 'P3', stat: 'DONE', who: 'JH', date: 'yesterday' },
    { id: 'TKT-S23-0135', summary: 'Standby pump check · BAY-A', pri: 'P3', stat: 'DONE', who: 'FD', date: 'yesterday' },
    { id: 'TKT-S23-0131', summary: 'Louver trim · RAD-1',        pri: 'P4', stat: 'DONE', who: 'TO', date: '2 days ago' },
    { id: 'TKT-0128', summary: 'PDU-B reroute',             pri: 'P4', stat: 'DONE', who: 'JH', date: '3 days ago' },
    { id: 'TKT-0124', summary: 'Cable tray inspection',     pri: 'P4', stat: 'DONE', who: 'WL', date: '5 days ago' },
    { id: 'TKT-0119', summary: 'Hall 02 zone calibration',  pri: 'P3', stat: 'DONE', who: 'CY', date: '6 days ago' },
  ];
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Incidents · SAT-23"
              subtitle={skip ? 'no records returned' : '8 of 142 tickets · last 7 days'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'LIVE'} />
      {/* Sub-toolbar */}
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <rect x="24" y="78" width="280" height="24" rx="5" fill={BG} stroke={MUTED_FAINT} />
      <circle cx="40" cy="90" r="5" fill="none" stroke={MUTED} strokeWidth="1.5" />
      <line x1="44" y1="94" x2="48" y2="98" stroke={MUTED} strokeWidth="1.5" />
      <text x="56" y="94" fontFamily={TXT} fontSize="12" fill={MUTED}>Search tickets…</text>
      {['Open 4', 'WIP 1', 'Done 137'].map((f, i) => {
        const x = 320 + i * 84;
        const active = i === 0;
        return (
          <g key={f}>
            <rect x={x} y="78" width="76" height="24" rx="5" fill={active ? accent : WHITE} stroke={active ? accent : MUTED_FAINT} />
            <text x={x + 38} y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={active ? WHITE : TEXT_MUTED}>{f}</text>
          </g>
        );
      })}
      <rect x="700" y="78" width="76" height="24" rx="5" fill={accent} />
      <text x="738" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={WHITE}>+ New Ticket</text>

      {/* Column headers */}
      <rect x="0" y="112" width="800" height="36" fill={MUTED_BG} />
      <line x1="0" y1="148" x2="800" y2="148" stroke={BORDER} strokeWidth="1" />
      <text x="24"  y="134" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">ID</text>
      <text x="160" y="134" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">SUMMARY</text>
      <text x="500" y="134" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">PRIORITY</text>
      <text x="580" y="134" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">STATUS</text>
      <text x="668" y="134" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">OWNER</text>
      <text x="776" y="134" textAnchor="end" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">UPDATED</text>

      {skip ? (
        <>
          <rect x="40" y="180" width="720" height="360" rx="10" fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="6 4" />
          <text x="400" y="360" textAnchor="middle" fontFamily={TXT} fontSize="22" fontWeight="700" fill={MUTED}>No records returned</text>
        </>
      ) : (
        rows.map((r, i) => {
          const y = 148 + i * 44;
          const priColor = r.pri === 'P1' ? '#dc2626' : (r.pri === 'P2' ? '#f59e0b' : MUTED);
          const statColor = r.stat === 'OPEN' ? '#dc2626' : (r.stat === 'WIP' ? '#f59e0b' : '#10b981');
          const statBg = r.stat === 'OPEN' ? '#fee2e2' : (r.stat === 'WIP' ? '#fef3c7' : '#d1fae5');
          return (
            <g key={r.id}>
              <rect x="0" y={y} width="800" height="44" fill={i === 0 ? `${accent}0d` : (i % 2 === 0 ? WHITE : BG)} />
              {i === 0 && <rect x="0" y={y} width="4" height="44" fill={accent} />}
              <text x="24"  y={y + 28} fontFamily={MONO} fontSize="12.5" fontWeight="700" fill={TEXT}>{r.id}</text>
              <text x="160" y={y + 28} fontFamily={TXT} fontSize="13" fontWeight={i === 0 ? '700' : '500'} fill={TEXT}>{r.summary}</text>
              <circle cx="510" cy={y + 24} r="5" fill={priColor} />
              <text x="522" y={y + 28} fontFamily={TXT} fontSize="11" fontWeight="700" fill={priColor}>{r.pri}</text>
              <rect x="580" y={y + 14} width="76" height="20" rx="4" fill={statBg} />
              <text x="618" y={y + 28} textAnchor="middle" fontFamily={TXT} fontSize="10.5" fontWeight="800" fill={statColor}>{r.stat}</text>
              <circle cx="676" cy={y + 24} r="9" fill={accent} opacity="0.85" />
              <text x="676" y={y + 28} textAnchor="middle" fontFamily={TXT} fontSize="10" fontWeight="800" fill={WHITE}>{r.who}</text>
              <text x="776" y={y + 28} textAnchor="end" fontFamily={MONO} fontSize="11" fill={MUTED}>{r.date}</text>
            </g>
          );
        })
      )}
      {/* Footer */}
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} strokeWidth="1" />
      <rect x="0" y="568" width="800" height="32" fill={WHITE} />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>Showing 8 of 142 · auto-refresh 30s</text>
      <text x="776" y="588" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>‹ 1 of 18 ›</text>
    </svg>
  );
}

/* ─── list-roster v2 (shift calendar) ───────────────────────────────── */
export function ListRoster({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const days = ['MON 8', 'TUE 9', 'WED 10', 'THU 11', 'FRI 12', 'SAT 13', 'SUN 14'];
  const shifts = ['DAY', 'EVE', 'NIGHT'];
  const grid = [
    ['WL', 'CY', 'JH', 'WL', 'CY', 'JH', 'WL'],
    ['JH', 'WL', 'CY', 'JH', 'WL', 'CY', 'JH'],
    ['CY', 'JH', 'WL', 'CY', 'JH', 'WL', 'CY'],
  ];
  const colors = { FD: '#0284c7', TO: '#2563eb', AO: '#10b981', WL: '#0284c7', CY: '#2563eb', JH: '#10b981' };
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={WHITE} />
      <TopBar title="Ground NOC Roster · FLEET-01"
              subtitle={skip ? 'roster not queried' : 'Week 23 · 8–14 Jun 2026 · 3 ops on rotation'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'LIVE'} />
      <rect x="0" y="64" width="800" height="48" fill={BG} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      {['‹', 'Week', '›'].map((b, i) => (
        <g key={i}>
          <rect x={24 + i * 56} y="78" width="48" height="24" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
          <text x={48 + i * 56} y="94" textAnchor="middle" fontFamily={TXT} fontSize="12" fontWeight="700" fill={TEXT_MUTED}>{b}</text>
        </g>
      ))}
      <text x="220" y="92" fontFamily={TXT} fontSize="13" fontWeight="700" fill={TEXT}>June 2026 · Week 23</text>
      <rect x="640" y="78" width="140" height="24" rx="5" fill={accent} />
      <text x="710" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={WHITE}>Export Schedule</text>
      {/* Day headers */}
      {days.map((d, i) => (
        <g key={d}>
          <text x={150 + i * 80} y="148" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill={i === 1 ? accent : MUTED} letterSpacing="0.06em">{d}</text>
        </g>
      ))}
      <line x1="100" y1="160" x2="780" y2="160" stroke={BORDER} strokeWidth="1" />
      {/* Shift rows */}
      {shifts.map((s, r) => (
        <g key={s}>
          <text x="40" y={208 + r * 110} fontFamily={TXT} fontSize="13" fontWeight="700" fill={TEXT}>{s}</text>
          <text x="40" y={224 + r * 110} fontFamily={TXT} fontSize="10" fontWeight="500" fill={MUTED}>{s === 'DAY' ? '07:00 – 15:00' : s === 'EVE' ? '15:00 – 23:00' : '23:00 – 07:00'}</text>
          {days.map((d, c) => {
            const x = 110 + c * 80;
            const y = 180 + r * 110;
            const active = !skip && c === 1 && r === 0;
            const op = grid[r][c];
            const color = colors[op] || accent;
            return (
              <g key={`${r}-${c}`}>
                <rect x={x} y={y} width="64" height="80" rx="6"
                      fill={skip ? MUTED_BG : (active ? color : `${color}1a`)}
                      stroke={skip ? MUTED_FAINT : (active ? color : MUTED_FAINT)}
                      strokeWidth={active ? 2 : 1}
                      strokeDasharray={skip ? '2 2' : undefined} />
                {!skip && (
                  <>
                    <circle cx={x + 32} cy={y + 28} r="14" fill={active ? WHITE : color} />
                    <text x={x + 32} y={y + 32} textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill={active ? color : WHITE}>{op}</text>
                    <text x={x + 32} y={y + 60} textAnchor="middle" fontFamily={TXT} fontSize="10" fontWeight="700" fill={active ? WHITE : TEXT}>{op === 'WL' ? 'Flight Dir A' : op === 'CY' ? 'Thermal Eng' : 'AutoOps Lead'}</text>
                    {active && <text x={x + 32} y={y + 73} textAnchor="middle" fontFamily={TXT} fontSize="9" fontWeight="700" fill={WHITE}>NOW</text>}
                  </>
                )}
              </g>
            );
          })}
        </g>
      ))}
      {/* Footer */}
      <line x1="0" y1="540" x2="800" y2="540" stroke={BORDER} strokeWidth="1" />
      <text x="40" y="568" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">ON DUTY NOW</text>
      <circle cx="44" cy="582" r="6" fill={skip ? MUTED : '#2563eb'} />
      <text x="58" y="586" fontFamily={TXT} fontSize="12" fontWeight="700" fill={skip ? MUTED : TEXT}>Thermal Eng · Shift A · monitoring SAT-23</text>
      <text x="776" y="586" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>Reassign →</text>
    </svg>
  );
}

/* ─── list-inventory v2 (bin counts + alerts) ────────────────────────── */
export function ListInventory({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const items = [
    { sku: 'IR-THERM-01',   name: 'IR thermometer',         qty: 4, min: 2, bin: 'WH-A · B3', low: false },
    { sku: 'WT-AXIAL-22',   name: 'Axial fan (220 V)',      qty: 1, min: 2, bin: 'WH-A · B7', low: true },
    { sku: 'KEY-CAB-A',     name: 'Hall A key set',         qty: 8, min: 4, bin: 'KEY-CAB · A',  low: false },
    { sku: 'CABLE-DUCT-2M', name: 'Cable duct kit · 2 m',   qty: 12, min: 5, bin: 'WH-A · C2', low: false },
    { sku: 'SENS-CAL-12',   name: 'Sensor calibrator',       qty: 3, min: 1, bin: 'WH-A · B1', low: false },
    { sku: 'PUMP-SEAL',     name: 'Coolant pump seal',       qty: 6, min: 4, bin: 'BAY-B · S4', low: false },
    { sku: 'DAMPER-RES',    name: 'Tile damper · reset key', qty: 2, min: 2, bin: 'KEY-CAB · B',  low: false },
  ];
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Onboard Spares & Effectors · SAT-23"
              subtitle={skip ? 'stock not queried' : '7 SKUs · 1 low-stock alert · last sync 10:08'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'LIVE'} />
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <rect x="24" y="78" width="240" height="24" rx="5" fill={BG} stroke={MUTED_FAINT} />
      <text x="36" y="94" fontFamily={TXT} fontSize="12" fill={MUTED}>Search SKU or name…</text>
      <rect x="280" y="78" width="124" height="24" rx="5" fill="#fee2e2" stroke="#fca5a5" />
      <circle cx="296" cy="90" r="4" fill="#dc2626" />
      <text x="306" y="94" fontFamily={TXT} fontSize="11" fontWeight="700" fill="#dc2626">⚠ 1 low stock</text>
      <text x="430" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>· total value $4 280 · 0 backorders</text>
      <rect x="660" y="78" width="120" height="24" rx="5" fill={accent} />
      <text x="720" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={WHITE}>Order resupply</text>
      {/* Column headers */}
      <rect x="0" y="112" width="800" height="36" fill={MUTED_BG} />
      <line x1="0" y1="148" x2="800" y2="148" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="134" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">SKU</text>
      <text x="180" y="134" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">NAME</text>
      <text x="420" y="134" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">STOCK</text>
      <text x="600" y="134" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">BIN</text>
      <text x="776" y="134" textAnchor="end" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">STATUS</text>

      {skip ? (
        <>
          <rect x="40" y="180" width="720" height="360" rx="10" fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="6 4" />
          <text x="400" y="360" textAnchor="middle" fontFamily={TXT} fontSize="22" fontWeight="700" fill={MUTED}>Stock not queried</text>
        </>
      ) : (
        items.map((it, i) => {
          const y = 148 + i * 54;
          const stockPct = Math.min(1, it.qty / (it.min * 3));
          const barColor = it.low ? '#dc2626' : accent;
          return (
            <g key={it.sku}>
              <rect x="0" y={y} width="800" height="54" fill={i % 2 === 0 ? WHITE : BG} />
              <rect x="24" y={y + 14} width="28" height="28" rx="4" fill={it.low ? '#fee2e2' : BG} stroke={it.low ? '#fca5a5' : MUTED_FAINT} />
              <line x1="24" y1={y + 22} x2="52" y2={y + 22} stroke={it.low ? '#fca5a5' : MUTED_FAINT} strokeWidth="1" />
              <line x1="38" y1={y + 14} x2="38" y2={y + 42} stroke={it.low ? '#fca5a5' : MUTED_FAINT} strokeWidth="0.6" />
              <text x="60" y={y + 24} fontFamily={MONO} fontSize="12" fontWeight="700" fill={TEXT}>{it.sku}</text>
              <text x="60" y={y + 40} fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>min stock {it.min}</text>
              <text x="180" y={y + 24} fontFamily={TXT} fontSize="13" fontWeight="600" fill={TEXT}>{it.name}</text>
              <text x="180" y={y + 40} fontFamily={TXT} fontSize="10.5" fontWeight="500" fill={MUTED}>last counted Tue 10:00</text>
              <rect x="420" y={y + 20} width="160" height="10" rx="5" fill={MUTED_BG} />
              <rect x="420" y={y + 20} width={160 * stockPct} height="10" rx="5" fill={barColor} />
              <text x="420" y={y + 44} fontFamily={MONO} fontSize="11" fontWeight="700" fill={it.low ? '#dc2626' : TEXT}>{it.qty}</text>
              <text x="436" y={y + 44} fontFamily={TXT} fontSize="10" fontWeight="500" fill={MUTED}>units</text>
              <text x="600" y={y + 24} fontFamily={MONO} fontSize="11.5" fontWeight="700" fill={TEXT}>{it.bin}</text>
              <text x="600" y={y + 40} fontFamily={TXT} fontSize="10" fontWeight="500" fill={MUTED}>physical · locked</text>
              {it.low ? (
                <g>
                  <rect x="716" y={y + 18} width="60" height="22" rx="4" fill="#dc2626" />
                  <text x="746" y={y + 33} textAnchor="middle" fontFamily={TXT} fontSize="10.5" fontWeight="800" fill={WHITE}>⚠ LOW</text>
                </g>
              ) : (
                <g>
                  <rect x="716" y={y + 18} width="60" height="22" rx="4" fill="#d1fae5" />
                  <text x="746" y={y + 33} textAnchor="middle" fontFamily={TXT} fontSize="10.5" fontWeight="800" fill="#065f46">✓ OK</text>
                </g>
              )}
            </g>
          );
        })
      )}
      <rect x="0" y="568" width="800" height="32" fill={WHITE} />
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>7 items shown · WH-A 6 · KEY-CAB 1 · alerts auto-route to facilities</text>
    </svg>
  );
}

/* ─── list-eop-tree v2 (hierarchical EOP catalog with detail pane) ──── */
export function ListEopTree({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const tree = [
    { d: 0, label: 'Thermal',        id: '',                       open: true,  active: false, count: 3 },
    { d: 1, label: 'Single-rack',    id: 'EOP-COOL-RACK-01',      open: true,  active: true,  count: null },
    { d: 1, label: 'Standby Loop',   id: 'EOP-S23-STANDBY-LOOP',  open: false, active: false, count: null },
    { d: 1, label: 'Migrate Rack',   id: 'EOP-S23-MIGRATE-R07',   open: false, active: false, count: null },
    { d: 0, label: 'Power',          id: '',                       open: false, active: false, count: 4 },
    { d: 0, label: 'Sensor',         id: '',                       open: true,  active: false, count: 2 },
    { d: 1, label: 'Calibration',    id: 'EOP-SENSOR-CAL-01',     open: false, active: false, count: null },
    { d: 1, label: 'Replacement',    id: 'EOP-SENSOR-REPL-01',    open: false, active: false, count: null },
    { d: 0, label: 'Security',       id: '',                       open: false, active: false, count: 3 },
  ];
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="EOP Library · v3.2"
              subtitle={skip ? 'library not consulted' : '142 plans · 7 categories · last updated 2026-05-30'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'INDEXED'} />
      {/* Sub-toolbar */}
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <rect x="24" y="78" width="260" height="24" rx="5" fill={BG} stroke={MUTED_FAINT} />
      <text x="36" y="94" fontFamily={TXT} fontSize="12" fill={MUTED}>Filter EOPs…</text>
      <rect x="300" y="78" width="100" height="24" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="350" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>Tag: thermal</text>
      <text x="420" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>3 matches</text>
      <rect x="640" y="78" width="140" height="24" rx="5" fill={accent} />
      <text x="710" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={WHITE}>Publish new EOP</text>

      {/* Tree pane */}
      <rect x="0" y="112" width="320" height="488" fill={WHITE} />
      <line x1="320" y1="112" x2="320" y2="600" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="142" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">CATEGORIES</text>

      {skip ? (
        <text x="160" y="320" textAnchor="middle" fontFamily={TXT} fontSize="14" fontWeight="600" fill={MUTED}>Library idle</text>
      ) : (
        tree.map((n, i) => {
          const y = 168 + i * 38;
          const x = 24 + n.d * 24;
          return (
            <g key={i}>
              {n.active && <rect x="8" y={y - 14} width="304" height="28" rx="4" fill={accent} opacity="0.12" />}
              {n.active && <rect x="8" y={y - 14} width="3" height="28" rx="2" fill={accent} />}
              {/* Chevron */}
              <path d={n.open ? `M${x} ${y - 4} l8 6 l-8 6 z` : `M${x} ${y - 4} l6 6 l-6 6 z`}
                    transform={n.open ? `rotate(90 ${x + 4} ${y + 2})` : ''}
                    fill={MUTED} />
              <text x={x + 18} y={y + 2} fontFamily={TXT} fontSize="13" fontWeight={n.d === 0 ? '800' : '600'} fill={n.active ? accent : TEXT}>{n.label}</text>
              {n.count !== null && (
                <text x="300" y={y + 2} textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="600" fill={MUTED}>{n.count}</text>
              )}
              {n.id && (
                <text x={x + 18} y={y + 14} fontFamily={MONO} fontSize="9.5" fill={n.active ? accent : MUTED}>{n.id}</text>
              )}
            </g>
          );
        })
      )}

      {/* Detail pane */}
      <rect x="320" y="112" width="480" height="488" fill={BG} />
      {skip ? (
        <>
          <rect x="360" y="200" width="400" height="280" rx="10" fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="6 4" />
          <text x="560" y="340" textAnchor="middle" fontFamily={TXT} fontSize="20" fontWeight="700" fill={MUTED}>Select an EOP</text>
        </>
      ) : (
        <>
          <text x="344" y="142" fontFamily={TXT} fontSize="10" fontWeight="700" fill={MUTED} letterSpacing="0.06em">SELECTED · EOP-COOL-RACK-01</text>
          <text x="344" y="172" fontFamily={TXT} fontSize="20" fontWeight="800" fill={TEXT}>Single-rack high-temp containment</text>
          <text x="344" y="192" fontFamily={TXT} fontSize="12" fontWeight="500" fill={TEXT_MUTED}>Thermal · Tier 1 · Version 3.2 · Used in 38 incidents</text>
          {/* Risk tier badge */}
          <rect x="344" y="208" width="80" height="24" rx="4" fill="#d1fae5" />
          <text x="384" y="224" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill="#065f46">LOW RISK</text>
          <rect x="432" y="208" width="92" height="24" rx="4" fill={accent} opacity="0.15" />
          <text x="478" y="224" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill={accent}>NO AUTH NEEDED</text>
          {/* Spec */}
          <text x="344" y="262" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">TASKS</text>
          {[
            'Close RAD-2 louver to 50%',
            'Open perforated tile damper at R13',
            'Adjust BMS fan speed +10%',
            'Verify sustained ≤26 °C for 2 min',
          ].map((t, i) => (
            <g key={i}>
              <circle cx="354" cy={283 + i * 22} r="6" fill={WHITE} stroke={accent} strokeWidth="1.5" />
              <text x="354" y={287 + i * 22} textAnchor="middle" fontFamily={TXT} fontSize="9" fontWeight="800" fill={accent}>{i + 1}</text>
              <text x="370" y={287 + i * 22} fontFamily={TXT} fontSize="12.5" fontWeight="500" fill={TEXT}>{t}</text>
            </g>
          ))}
          {/* Verify */}
          <line x1="344" y1="388" x2="784" y2="388" stroke={BORDER} strokeWidth="1" />
          <text x="344" y="412" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">VERIFICATION</text>
          <text x="344" y="436" fontFamily={MONO} fontSize="12" fill={TEXT_MUTED}>rack_inlet_temp ≤ 26 °C sustained 2 min · timeout 13 min</text>
          <text x="344" y="464" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">ROLLBACK</text>
          <text x="344" y="488" fontFamily={MONO} fontSize="12" fill={TEXT_MUTED}>reset_louver_rad2 · reset_valve_r07 · reset_pump_vfd</text>
          {/* Actions */}
          <rect x="344" y="528" width="160" height="36" rx="6" fill={accent} />
          <text x="424" y="552" textAnchor="middle" fontFamily={TXT} fontSize="13" fontWeight="700" fill={WHITE}>Apply to Incident</text>
          <rect x="516" y="528" width="120" height="36" rx="6" fill={WHITE} stroke={MUTED_FAINT} />
          <text x="576" y="552" textAnchor="middle" fontFamily={TXT} fontSize="13" fontWeight="700" fill={TEXT_MUTED}>Edit Draft</text>
          <text x="784" y="552" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>View Changelog →</text>
        </>
      )}
    </svg>
  );
}

/* ─── list-pattern-cards v2 (incident pattern matcher) ──────────────── */
export function ListPatternCards({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const cards = [
    { tag: 'AIRFLOW BLOCK',    detail: 'Perforated tile · partial block',     count: 38, conf: 86, match: true },
    { tag: 'SENSOR DRIFT',     detail: 'Calibration anomaly',                  count: 24, conf: 12, match: false },
    { tag: 'PUMP CAVITATION',  detail: 'Primary loop flow drop',               count: 17, conf: 8,  match: false },
    { tag: 'POWER FAULT',      detail: 'PDU brownout cascade',                 count: 9,  conf: 2,  match: false },
    { tag: 'SEU TRANSIENT',    detail: 'Single-event sensor upset',           count: 14, conf: 5,  match: false },
    { tag: 'WORKLOAD SPIKE',   detail: 'Sustained CPU load > 90%',             count: 11, conf: 3,  match: false },
  ];
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Pattern Library · Thermal incidents"
              subtitle={skip ? 'no patterns matched' : '142 priors indexed · 6 candidates evaluated'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'MATCH'} />
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="92" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">SYMPTOMS QUERIED</text>
      <rect x="180" y="78" width="92" height="24" rx="12" fill={accent} opacity="0.15" />
      <text x="226" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={accent}>+4.4 °C / 8m</text>
      <rect x="282" y="78" width="80" height="24" rx="12" fill={accent} opacity="0.15" />
      <text x="322" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={accent}>single rack</text>
      <rect x="372" y="78" width="124" height="24" rx="12" fill={accent} opacity="0.15" />
      <text x="434" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={accent}>neighbors clean</text>
      <text x="510" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>matched in 12 ms · scored 86%</text>

      {skip ? (
        <>
          <rect x="40" y="160" width="720" height="380" rx="10" fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="6 4" />
          <text x="400" y="350" textAnchor="middle" fontFamily={TXT} fontSize="22" fontWeight="700" fill={MUTED}>Pattern library not queried</text>
        </>
      ) : (
        cards.map((c, i) => {
          const x = 24 + (i % 3) * 256;
          const y = 132 + Math.floor(i / 3) * 220;
          return (
            <g key={c.tag}>
              <rect x={x} y={y} width="240" height="200" rx="10"
                    fill={c.match ? `${accent}0d` : WHITE}
                    stroke={c.match ? accent : BORDER}
                    strokeWidth={c.match ? 2 : 1} />
              <text x={x + 20} y={y + 32} fontFamily={TXT} fontSize="11" fontWeight="700" fill={c.match ? accent : MUTED} letterSpacing="0.06em">{c.tag}</text>
              <text x={x + 20} y={y + 56} fontFamily={TXT} fontSize="13.5" fontWeight="700" fill={TEXT}>{c.detail}</text>
              {/* Confidence bar */}
              <text x={x + 20} y={y + 92} fontFamily={TXT} fontSize="10" fontWeight="700" fill={MUTED}>MATCH CONFIDENCE</text>
              <rect x={x + 20} y={y + 100} width="200" height="10" rx="5" fill={MUTED_BG} />
              <rect x={x + 20} y={y + 100} width={200 * c.conf / 100} height="10" rx="5" fill={c.match ? accent : MUTED} />
              <text x={x + 20} y={y + 128} fontFamily={MONO} fontSize="22" fontWeight="800" fill={c.match ? accent : MUTED}>{c.conf}%</text>
              <text x={x + 220} y={y + 128} textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{c.count} priors</text>
              {/* Footer */}
              {c.match ? (
                <>
                  <rect x={x + 20} y={y + 154} width="200" height="32" rx="5" fill={accent} />
                  <text x={x + 120} y={y + 174} textAnchor="middle" fontFamily={TXT} fontSize="12" fontWeight="800" fill={WHITE}>✓ SELECTED FOR DIAG</text>
                </>
              ) : (
                <>
                  <text x={x + 20} y={y + 172} fontFamily={TXT} fontSize="10.5" fill={MUTED}>Outranked · used recently in</text>
                  <text x={x + 20} y={y + 184} fontFamily={MONO} fontSize="10" fill={MUTED}>TKT-0102 · TKT-0089</text>
                </>
              )}
            </g>
          );
        })
      )}
      {/* Footer */}
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>Indexed 142 priors · BM25 + symptom embedding · 12 ms match · v3.2</text>
    </svg>
  );
}

/* ─── list-security-events v2 (timeline-style event log) ────────────── */
export function ListSecurityEvents({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const events = [
    { t: '10:14:22', kind: 'MEMS', sev: 'CRIT', text: 'Hi-temp · RACK-07 · +4.4 °C deviation',    zone: 'SAT-23 · BAY-A' },
    { t: '10:12:08', kind: 'PIEZO',sev: 'WARN', text: 'Hull impact impulse · 0.42g peak',         zone: 'SAT-23 · HULL-3' },
    { t: '10:09:34', kind: 'COOL', sev: 'INFO', text: 'PUMP-VFD-1 trim · +2% nominal',            zone: 'SAT-23 · LOOP-1' },
    { t: '10:04:11', kind: 'PWR',  sev: 'WARN', text: 'PDU-A · bus voltage ripple · 1.4%',        zone: 'SAT-23 · PDU-A' },
    { t: '09:58:42', kind: 'SEU',  sev: 'INFO', text: 'ECC scrub completed · 0 uncorrectable',    zone: 'SAT-23 · RACK-03' },
    { t: '09:42:17', kind: 'COOL', sev: 'INFO', text: 'RAD-1 louver hold · 24.0 °C target',       zone: 'SAT-23 · RAD-1' },
    { t: '09:30:00', kind: 'SYS', sev: 'INFO', text: 'Shift handover · CY ← JH',                zone: 'NOC' },
  ];
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={WHITE} />
      <TopBar title="Security · Event Stream"
              subtitle={skip ? 'feed inactive' : 'last 60 min · 7 events · 1 critical'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'LIVE'} />
      <rect x="0" y="64" width="800" height="48" fill={BG} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      {['All 7', 'Crit 1', 'Warn 1', 'Info 5'].map((f, i) => {
        const x = 24 + i * 84;
        const active = i === 0;
        return (
          <g key={f}>
            <rect x={x} y="78" width="76" height="24" rx="5" fill={active ? accent : WHITE} stroke={active ? accent : MUTED_FAINT} />
            <text x={x + 38} y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={active ? WHITE : TEXT_MUTED}>{f}</text>
          </g>
        );
      })}
      <text x="380" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>· kind: BMS · BA · PWR · SEC · SYS</text>
      <rect x="660" y="78" width="120" height="24" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="720" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>Export JSONL</text>

      {/* Timeline spine */}
      <line x1="100" y1="140" x2="100" y2="560" stroke={MUTED_FAINT} strokeWidth="2" />

      {skip ? (
        <text x="400" y="360" textAnchor="middle" fontFamily={TXT} fontSize="22" fontWeight="700" fill={MUTED}>No events ingested</text>
      ) : (
        events.map((e, i) => {
          const y = 156 + i * 56;
          const sevColor = e.sev === 'CRIT' ? '#dc2626' : (e.sev === 'WARN' ? '#f59e0b' : MUTED);
          const sevBg = e.sev === 'CRIT' ? '#fee2e2' : (e.sev === 'WARN' ? '#fef3c7' : BG);
          return (
            <g key={i}>
              <circle cx="100" cy={y} r="9" fill={WHITE} stroke={sevColor} strokeWidth="2.5" />
              {e.sev === 'CRIT' && <circle cx="100" cy={y} r="14" fill={sevColor} opacity="0.2">
                <animate attributeName="opacity" values="0.2;0.4;0.2" dur="1.6s" repeatCount="indefinite" />
              </circle>}
              <text x="36" y={y + 4} fontFamily={MONO} fontSize="11.5" fontWeight="700" fill={MUTED}>{e.t}</text>
              <rect x="124" y={y - 12} width="48" height="22" rx="4" fill={sevBg} />
              <text x="148" y={y + 3} textAnchor="middle" fontFamily={TXT} fontSize="10.5" fontWeight="800" fill={sevColor}>{e.kind}</text>
              <text x="184" y={y - 2} fontFamily={TXT} fontSize="13" fontWeight={e.sev === 'CRIT' ? '800' : '600'} fill={TEXT}>{e.text}</text>
              <text x="184" y={y + 14} fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{e.zone}</text>
              {e.sev === 'CRIT' && (
                <>
                  <rect x="660" y={y - 11} width="116" height="22" rx="4" fill={sevColor} />
                  <text x="718" y={y + 4} textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill={WHITE}>● ESCALATED → TKT-0142</text>
                </>
              )}
            </g>
          );
        })
      )}
      {/* Footer */}
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>Stream lag · 0.4 s · de-dup window 30 s · feeds Diagnosis + Audit</text>
    </svg>
  );
}
