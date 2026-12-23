import { VB, TXT, MONO, WHITE, TEXT, TEXT_MUTED, MUTED, MUTED_FAINT, MUTED_BG, BG, BORDER, TopBar } from './_shared';

/* ─── ticket-enrichment-timeline v2 (ticket lifecycle: open → enriched → sealed) ─ */
export function TicketEnrichmentTimeline({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const events = [
    { t: 'T+0:00',  agent: 'Event Sensing',  badge: '📡', label: 'Ticket opened',                  detail: 'alarm 20260604-T-0142 · TKT-0142',           kind: 'open'    },
    { t: 'T+0:30',  agent: 'Fault Diagnosis',badge: '🔍', label: '+ verdict',                      detail: 'real_fault @ 0.86 · airflow_obstruction',    kind: 'enrich'  },
    { t: 'T+0:30',  agent: 'Impact',         badge: '📊', label: '+ impact assessment',            detail: 'SLA risk LOW · redundancy intact · loadRate 0.62', kind: 'enrich' },
    { t: 'T+2:00',  agent: 'Solution Plan',  badge: '📋', label: '+ plan',                         detail: 'EOP-COOL-RACK-01 · risk=low · 2 tasks',      kind: 'enrich'  },
    { t: 'T+2:30',  agent: 'Dispatch',       badge: '👷', label: '+ dispatch',                     detail: 'Louver-2 / Valve-R07 / Pump VFD · ETA 12 s',     kind: 'enrich'  },
    { t: 'T+10:00', agent: 'Status Verify',  badge: '✓',  label: '+ verification',                 detail: 'PASS · 24.1°C sustained 2 min',              kind: 'enrich'  },
    { t: 'T+13:00', agent: 'Archiving',      badge: '📦', label: 'Ticket sealed',                  detail: 'archive ARCH-0142 · 3 evidence files',       kind: 'seal'    },
  ];
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={WHITE} />
      <TopBar title="Ticket Timeline · TKT-0142"
              subtitle={skip ? 'ticket not opened' : `${events.length} entries · opened T+0 · sealed T+13`}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'SEALED'} />
      {/* Header strip */}
      <rect x="0" y="64" width="800" height="48" fill={BG} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} />
      <text x="24" y="92" fontFamily={MONO} fontSize="13" fontWeight="700" fill={TEXT}>TKT-0142</text>
      <text x="120" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={TEXT_MUTED}>Hi-temp · RACK-07 · SAT-23 BAY-A</text>
      <rect x="640" y="78" width="140" height="24" rx="5" fill="#d1fae5" stroke="#10b981" />
      <text x="710" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill="#065f46">{skip ? 'IDLE' : '● Closed · sealed'}</text>

      {skip ? (
        <>
          <rect x="40" y="160" width="720" height="380" rx="10" fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="6 4" />
          <text x="400" y="360" textAnchor="middle" fontFamily={TXT} fontSize="22" fontWeight="700" fill={MUTED}>Ticket not opened</text>
        </>
      ) : (
        <>
          {/* Spine */}
          <line x1="96" y1="148" x2="96" y2="544" stroke={accent} strokeWidth="3" opacity="0.4" />
          {events.map((e, i) => {
            const y = 148 + i * 60;
            const dotColor = e.kind === 'open' ? accent : (e.kind === 'seal' ? '#10b981' : accent);
            return (
              <g key={i}>
                {/* Dot */}
                <circle cx="96" cy={y + 20} r="14" fill={WHITE} stroke={dotColor} strokeWidth="3" />
                <text x="96" y={y + 26} textAnchor="middle" fontFamily={TXT} fontSize="14">{e.badge}</text>
                {/* Time */}
                <text x="84" y={y + 50} textAnchor="end" fontFamily={MONO} fontSize="10" fontWeight="700" fill={MUTED}>{e.t}</text>
                {/* Card */}
                <rect x="124" y={y + 4} width="652" height="48" rx="8" fill={e.kind === 'seal' ? '#d1fae5' : (e.kind === 'open' ? `${accent}1A` : BG)}
                      stroke={e.kind === 'seal' ? '#10b981' : (e.kind === 'open' ? accent : MUTED_FAINT)} />
                <text x="140" y={y + 24} fontFamily={TXT} fontSize="13" fontWeight="800" fill={TEXT}>{e.label}</text>
                <text x="140" y={y + 42} fontFamily={TXT} fontSize="11" fontWeight="500" fill={TEXT_MUTED}>{e.detail}</text>
                {/* Agent badge */}
                <rect x="624" y={y + 14} width="140" height="20" rx="4" fill={WHITE} stroke={MUTED_FAINT} />
                <text x="694" y={y + 28} textAnchor="middle" fontFamily={TXT} fontSize="10" fontWeight="700" fill={TEXT_MUTED}>{e.agent}</text>
              </g>
            );
          })}
        </>
      )}
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{skip ? '—' : 'fan-in pattern: 5 agents enriched the ticket before seal'}</text>
    </svg>
  );
}

/* ─── audit-log v2 (800×600 — compliance audit viewer) ──────────────── */
export function AuditLog({ accent, light, variant }) {
  const skip = variant === 'skipped';

  const entries = [
    { t: '10:14:22.034', actor: 'Orchestrator',   action: 'state→DIAGNOSE',           hash: '0x8a3f72c…' },
    { t: '10:14:38.812', actor: 'Diagnosis',      action: 'verdict=real_fault@0.86',  hash: '0xb12c4e9…' },
    { t: '10:14:39.117', actor: 'Impact',         action: 'sla_risk=low',             hash: '0x7d44a01…' },
    { t: '10:15:01.456', actor: 'Planning',       action: 'EOP-COOL-RACK-01',         hash: '0x4e7d83c…' },
    { t: '10:15:01.502', actor: 'Orchestrator',   action: 'auth_gate=skipped',        hash: '0xa9b2105…' },
    { t: '10:15:14.221', actor: 'Dispatch',       action: 'operator→R13',             hash: '0x9a02d77…' },
    { t: '10:18:02.987', actor: 'Execution',      action: 'damper.open(75)',          hash: '0xc55180b…' },
    { t: '10:18:09.413', actor: 'Execution',      action: 'fan_speed +10%',           hash: '0xe71c498…' },
    { t: '10:20:00.001', actor: 'StatusVerify',   action: 'sustained 2 min · PASS',   hash: '0x33ab9e1…' },
  ];

  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Audit Trail · TKT-0142"
              subtitle={skip ? 'no entries written' : 'WORM · hash-chained · 9 / 9 sealed'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'SEALED'} />

      {/* Filter / status bar */}
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <text x="32" y="92" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">FILTER</text>
      <rect x="100" y="78" width="260" height="22" rx="5" fill={BG} stroke={MUTED_FAINT} />
      <text x="112" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>actor:* · after 10:14:00 · within 8m</text>
      <text x="380" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>· 9 of 9 entries shown</text>
      <rect x="660" y="78" width="106" height="22" rx="5" fill={skip ? MUTED_BG : '#d1fae5'} stroke={skip ? MUTED_FAINT : '#10b981'} />
      <text x="713" y="92" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={skip ? MUTED : '#065f46'}>● WORM verified</text>

      {/* Column headers */}
      <rect x="0" y="112" width="800" height="32" fill={MUTED_BG} />
      <line x1="0" y1="144" x2="800" y2="144" stroke={BORDER} strokeWidth="1" />
      <text x="32"  y="132" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">TIMESTAMP</text>
      <text x="200" y="132" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">ACTOR</text>
      <text x="350" y="132" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">ACTION</text>
      <text x="600" y="132" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">SHA-256 (truncated)</text>
      <text x="768" y="132" textAnchor="end" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">CHAIN</text>

      {skip ? (
        <>
          <rect x="40" y="180" width="720" height="320" rx="10" fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="6 4" />
          <text x="400" y="340" textAnchor="middle" fontFamily={TXT} fontSize="22" fontWeight="700" fill={MUTED}>No entries written</text>
          <text x="400" y="368" textAnchor="middle" fontFamily={TXT} fontSize="13" fontWeight="500" fill={MUTED}>workflow did not invoke the audit writer</text>
        </>
      ) : (
        entries.map((e, i) => {
          const y = 144 + i * 36;
          const accentRow = i === 8; /* last entry highlighted */
          return (
            <g key={i}>
              <rect x="0" y={y} width="800" height="36"
                    fill={i % 2 === 0 ? WHITE : BG}
                    stroke={accentRow ? accent : 'none'}
                    strokeWidth={accentRow ? 1.5 : 0} />
              {/* Vertical hash-chain connector */}
              <line x1="640" y1={y} x2="640" y2={y + 36} stroke={accent} strokeWidth="1.5" opacity="0.4" />
              <circle cx="640" cy={y + 18} r="3.5" fill={accent} />
              <text x="32"  y={y + 22} fontFamily={MONO} fontSize="11.5" fill={TEXT}>{e.t}</text>
              <rect x="195" y={y + 8} width="120" height="20" rx="4" fill={accent} opacity="0.10" />
              <text x="255" y={y + 22} textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={accent}>{e.actor}</text>
              <text x="350" y={y + 22} fontFamily={MONO} fontSize="11.5" fill={TEXT}>{e.action}</text>
              <text x="652" y={y + 22} fontFamily={MONO} fontSize="11" fill={MUTED}>{e.hash}</text>
              <text x="768" y={y + 22} textAnchor="end" fontFamily={MONO} fontSize="11" fontWeight="700" fill={accent}>✓ {i + 1}</text>
            </g>
          );
        })
      )}

      {/* Footer status bar */}
      <rect x="0" y="568" width="800" height="32" fill={WHITE} />
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} strokeWidth="1" />
      <circle cx="32" cy="584" r="5" fill={skip ? MUTED : accent} />
      <text x="46" y="588" fontFamily={TXT} fontSize="12" fontWeight="700" fill={TEXT}>{skip ? 'Writer idle' : 'WORM · 9 / 9 sealed'}</text>
      <text x="180" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>· chain root: 0x8a3f72c4d2…</text>
      <text x="768" y="588" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>Export PDF / JSONL →</text>
    </svg>
  );
}

/* ─── formal-report v2 (incident report PDF preview) ────────────────── */
export function FormalReport({ accent, light, variant }) {
  const skip = variant === 'skipped';
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={MUTED_BG} />
      <TopBar title="Incident Report · TKT-0142.pdf"
              subtitle={skip ? 'document not authored' : 'sealed · 1 of 3 pages · last edit 10:23:11 · auto-archive'}
              accent={accent} skip={skip}
              badge={skip ? 'DRAFT' : 'SEALED'} />
      {/* Reader toolbar */}
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      {['◀', '▶'].map((b, i) => (
        <g key={i}>
          <rect x={24 + i * 40} y="78" width="32" height="24" rx="4" fill={WHITE} stroke={MUTED_FAINT} />
          <text x={40 + i * 40} y="94" textAnchor="middle" fontFamily={TXT} fontSize="12" fontWeight="700" fill={TEXT_MUTED}>{b}</text>
        </g>
      ))}
      <text x="120" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>page 1 of 3 · zoom 100% · 2.3 MB</text>
      <rect x="660" y="78" width="120" height="24" rx="5" fill={accent} />
      <text x="720" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={WHITE}>Download PDF</text>

      {/* Page */}
      <rect x="120" y="132" width="560" height="436" rx="4" fill={WHITE} stroke={BORDER} strokeWidth="1" />
      <path d="M650 132 L680 132 L680 162 Z" fill={MUTED_BG} stroke={BORDER} strokeWidth="1" />

      {/* Header bar with brand */}
      <rect x="120" y="132" width="560" height="48" fill={skip ? MUTED_BG : `${accent}1a`} />
      <text x="140" y="158" fontFamily={TXT} fontSize="14" fontWeight="800" fill={skip ? MUTED : accent}>ORBITAL DATA CENTER · AUTONOMOUS OPS</text>
      <text x="140" y="172" fontFamily={TXT} fontSize="10" fontWeight="500" fill={MUTED}>Confidential · for operations review</text>
      <text x="660" y="158" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="700" fill={skip ? MUTED : accent}>TKT-0142</text>
      <text x="660" y="172" textAnchor="end" fontFamily={TXT} fontSize="10" fontWeight="500" fill={MUTED}>10:14 → 10:24 · 10 min</text>

      {/* Title */}
      <text x="140" y="216" fontFamily={TXT} fontSize="22" fontWeight="800" fill={skip ? MUTED : TEXT}>Incident Report · High-temp containment</text>
      <text x="140" y="238" fontFamily={TXT} fontSize="13" fontWeight="500" fill={MUTED}>2026-06-09 · SAT-23 · BAY-A · RACK-07 · MEMS-R07-IN</text>

      <line x1="140" y1="252" x2="660" y2="252" stroke={BORDER} strokeWidth="1" />

      {skip ? (
        <>
          <rect x="140" y="272" width="520" height="240" rx="6" fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="4 3" />
          <text x="400" y="396" textAnchor="middle" fontFamily={TXT} fontSize="18" fontWeight="700" fill={MUTED}>Draft — content not authored</text>
        </>
      ) : (
        <>
          {/* Section: Alarm */}
          <text x="140" y="280" fontFamily={TXT} fontSize="11" fontWeight="800" fill={MUTED} letterSpacing="0.08em">1 · ALARM</text>
          <text x="140" y="302" fontFamily={TXT} fontSize="12.5" fontWeight="500" fill={TEXT}>BMS sensor S-R13-T detected rack inlet temperature of 31.4 °C against</text>
          <text x="140" y="318" fontFamily={TXT} fontSize="12.5" fontWeight="500" fill={TEXT}>a configured threshold of 27.0 °C. Trend was monotonic +4.4 °C over an</text>
          <text x="140" y="334" fontFamily={TXT} fontSize="12.5" fontWeight="500" fill={TEXT}>8-minute window. Neighbor sensors clean. No comms gap.</text>

          {/* Section: Verdict */}
          <text x="140" y="362" fontFamily={TXT} fontSize="11" fontWeight="800" fill={MUTED} letterSpacing="0.08em">2 · DIAGNOSIS</text>
          <text x="140" y="384" fontFamily={TXT} fontSize="12.5" fontWeight="500" fill={TEXT}>Verdict · <tspan fontWeight="800" fill={accent}>real_fault @ 86% confidence</tspan></text>
          <text x="140" y="402" fontFamily={TXT} fontSize="12.5" fontWeight="500" fill={TEXT}>Suspected cause · perforated tile partial block (R13)</text>

          {/* Section: EOP */}
          <text x="140" y="430" fontFamily={TXT} fontSize="11" fontWeight="800" fill={MUTED} letterSpacing="0.08em">3 · EXECUTED EOP</text>
          <text x="140" y="452" fontFamily={MONO} fontSize="12" fontWeight="700" fill={TEXT}>EOP-S23-COOL-RACK-01 · risk=low · no uplink auth required</text>
          <text x="140" y="468" fontFamily={TXT} fontSize="12.5" fontWeight="500" fill={TEXT}>Close louver-2 50% · open valve-R07 +30% · pump VFD +10% · verify ≤ 25 °C / 2 min</text>

          {/* Outcome */}
          <text x="140" y="496" fontFamily={TXT} fontSize="11" fontWeight="800" fill={MUTED} letterSpacing="0.08em">4 · OUTCOME</text>
          <text x="140" y="518" fontFamily={TXT} fontSize="12.5" fontWeight="500" fill={TEXT}>Recovery to 24.0 °C achieved 10:20 · No SLA breach · No redundancy loss</text>

          {/* Signature */}
          <line x1="140" y1="544" x2="280" y2="544" stroke={MUTED} strokeWidth="1" />
          <text x="140" y="556" fontFamily={TXT} fontSize="10" fontWeight="500" fill={MUTED}>Flight Director · Shift A</text>
          <rect x="540" y="540" width="120" height="22" rx="4" fill={`${accent}26`} />
          <text x="600" y="556" textAnchor="middle" fontFamily={TXT} fontSize="10.5" fontWeight="800" fill={accent}>✓ SEALED · 10:23</text>
        </>
      )}
    </svg>
  );
}

/* ─── template-form v2 (notification template editor) ───────────────── */
export function TemplateForm({ accent, light, variant }) {
  const skip = variant === 'skipped';
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Notification Template · Initial Alert"
              subtitle={skip ? 'template not bound · idle' : 'v3 · Ground NOC + Tenant Console · variables bound: 7 / 7'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'RENDER'} />
      {/* Sub-toolbar */}
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="92" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">TEMPLATE</text>
      <text x="106" y="92" fontFamily={MONO} fontSize="12" fontWeight="700" fill={TEXT}>notify-initial.v3 · authored by ops · 12 calls today</text>
      <rect x="540" y="78" width="100" height="24" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="590" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>Preview</text>
      <rect x="652" y="78" width="124" height="24" rx="5" fill={accent} />
      <text x="714" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={WHITE}>Save &amp; Publish</text>

      {/* Form area */}
      <rect x="24" y="140" width="480" height="416" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="44" y="168" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">FIELD MAPPINGS</text>

      {[
        { label: 'Subject',  bind: '{{severity}} · Hi-temp at {{location}}' },
        { label: 'Audience', bind: 'ops_chat · customer_a · mgr_duty' },
        { label: 'Channel',  bind: 'Ground NOC Chat · On-Call Pager · Tenant Console' },
      ].map((f, i) => {
        const y = 192 + i * 80;
        return (
          <g key={f.label}>
            <text x="44" y={y} fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">{f.label.toUpperCase()}</text>
            <rect x="44" y={y + 8} width="440" height="38" rx="6" fill={skip ? MUTED_BG : BG} stroke={MUTED_FAINT} />
            <text x="56" y={y + 32} fontFamily={MONO} fontSize="12" fontWeight={skip ? '500' : '700'} fill={skip ? MUTED : TEXT}>{skip ? 'not bound' : f.bind}</text>
            <circle cx="476" cy={y + 27} r="6" fill={skip ? MUTED_FAINT : '#10b981'} />
          </g>
        );
      })}

      {/* Body */}
      <text x="44" y="432" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">BODY</text>
      <rect x="44" y="440" width="440" height="100" rx="6" fill={skip ? MUTED_BG : BG} stroke={MUTED_FAINT} />
      {!skip ? (
        <>
          <text x="56" y="462" fontFamily={TXT} fontSize="12.5" fill={TEXT}>{`{{alarm.title}} at {{alarm.location}}.`}</text>
          <text x="56" y="480" fontFamily={TXT} fontSize="12.5" fill={TEXT}>{`Cause: {{diagnosis.cause}}. EOP: {{plan.id}}.`}</text>
          <text x="56" y="498" fontFamily={TXT} fontSize="12.5" fill={TEXT}>{`Investigation in progress · ETA {{plan.eta}}.`}</text>
          <text x="56" y="516" fontFamily={TXT} fontSize="12.5" fill={TEXT}>{`No SLA breach expected. Updates will follow.`}</text>
        </>
      ) : (
        <text x="264" y="498" textAnchor="middle" fontFamily={TXT} fontSize="13" fontStyle="italic" fill={MUTED}>no body bound</text>
      )}

      {/* Right panel: variables + preview */}
      <rect x="520" y="140" width="256" height="200" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="540" y="168" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">VARIABLES BOUND</text>
      {[
        { name: 'alarm.title',     val: skip ? '—' : 'Hi-temp alert' },
        { name: 'alarm.location',  val: skip ? '—' : 'SAT-23 BAY-A RACK-07' },
        { name: 'diagnosis.cause', val: skip ? '—' : 'perforated tile' },
        { name: 'plan.id',         val: skip ? '—' : 'EOP-COOL-RACK-01' },
        { name: 'plan.eta',        val: skip ? '—' : '8 min' },
      ].map((v, i) => {
        const y = 190 + i * 28;
        return (
          <g key={v.name}>
            <text x="540" y={y} fontFamily={MONO} fontSize="10.5" fontWeight="700" fill={skip ? MUTED : accent}>{v.name}</text>
            <text x="540" y={y + 12} fontFamily={TXT} fontSize="10.5" fontWeight="500" fill={MUTED}>{v.val}</text>
          </g>
        );
      })}

      {/* Preview */}
      <rect x="520" y="360" width="256" height="196" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="540" y="388" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">RENDERED PREVIEW</text>
      <rect x="540" y="400" width="216" height="140" rx="6" fill={skip ? MUTED_BG : `${accent}0d`} stroke={skip ? MUTED_FAINT : accent} />
      {!skip ? (
        <>
          <text x="554" y="424" fontFamily={TXT} fontSize="11" fontWeight="800" fill={TEXT}>Hi-temp alert at</text>
          <text x="554" y="440" fontFamily={TXT} fontSize="11" fontWeight="800" fill={TEXT}>SAT-23 RACK-07.</text>
          <text x="554" y="462" fontFamily={TXT} fontSize="10.5" fontWeight="500" fill={TEXT_MUTED}>Cause: perforated tile.</text>
          <text x="554" y="478" fontFamily={TXT} fontSize="10.5" fontWeight="500" fill={TEXT_MUTED}>EOP: EOP-COOL-RACK-01.</text>
          <text x="554" y="494" fontFamily={TXT} fontSize="10.5" fontWeight="500" fill={TEXT_MUTED}>ETA 8 min.</text>
          <text x="554" y="518" fontFamily={TXT} fontSize="10.5" fontWeight="500" fill={TEXT_MUTED}>No SLA breach expected.</text>
        </>
      ) : (
        <text x="648" y="478" textAnchor="middle" fontFamily={TXT} fontSize="11" fontStyle="italic" fill={MUTED}>preview pending</text>
      )}
    </svg>
  );
}
