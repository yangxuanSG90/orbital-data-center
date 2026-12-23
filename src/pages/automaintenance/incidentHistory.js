/* Synthetic log of previously-handled incidents for the autonomous ops rail.
   Renders in the left rail above the Stage as narrative context — frames
   the in-flight demo as "one of many" rather than a stand-alone trace.
   Grouped into Today / Yesterday / This week. Newest first within group. */

export const INCIDENT_HISTORY = [
  /* ── Today (resolved before the demo flow) ─────────────────────────── */
  { id: 'tkt-S23-0141', ticketId: 'TKT-S23-0141', time: '08:42', date: 'today',
    severity: 'warn', kind: 'COOL',
    headline: 'Coolant pressure drift · PUMP-VFD-1', asset: 'SAT-23 · BAY-A',
    outcome: 'auto-resolved', mttrMin: 9,  agents: 7 },

  { id: 'tkt-S23-0140', ticketId: 'TKT-S23-0140', time: '07:18', date: 'today',
    severity: 'info', kind: 'COMMS',
    headline: 'Telemetry bus retry · BAY-B',         asset: 'SAT-23 · BAY-B',
    outcome: 'auto-resolved', mttrMin: 4,  agents: 5 },

  { id: 'tkt-S23-0139', ticketId: 'TKT-S23-0139', time: '06:55', date: 'today',
    severity: 'warn', kind: 'SEU',
    headline: 'SEU burst · SRV-R03-04',              asset: 'SAT-23 · RACK-03',
    outcome: 'auto-resolved', mttrMin: 11, agents: 6 },

  { id: 'tkt-S23-0138', ticketId: 'TKT-S23-0138', time: '04:31', date: 'today',
    severity: 'crit', kind: 'PWR',
    headline: 'PDU overcurrent · RACK-02',           asset: 'SAT-23 · RACK-02',
    outcome: 'contained',     mttrMin: 18, agents: 9 },

  { id: 'tkt-S23-0137', ticketId: 'TKT-S23-0137', time: '02:09', date: 'today',
    severity: 'info', kind: 'NET',
    headline: 'ISL link reflap · SAT-22',            asset: 'SAT-23 · downlink',
    outcome: 'auto-resolved', mttrMin: 3,  agents: 4 },

  /* ── Yesterday ─────────────────────────────────────────────────────── */
  { id: 'tkt-S23-0135', ticketId: 'TKT-S23-0135', time: '19:02', date: 'yesterday',
    severity: 'warn', kind: 'COOL',
    headline: 'Standby pump rehearsal · PUMP-VFD-2', asset: 'SAT-23 · BAY-A',
    outcome: 'auto-resolved', mttrMin: 12, agents: 8 },

  { id: 'tkt-S23-0134', ticketId: 'TKT-S23-0134', time: '15:23', date: 'yesterday',
    severity: 'info', kind: 'SEU',
    headline: 'Sensor SEU transient · MEMS-R09-OUT', asset: 'SAT-23 · RACK-09',
    outcome: 'false alarm',   mttrMin: 5,  agents: 5 },

  { id: 'tkt-S23-0133', ticketId: 'TKT-S23-0133', time: '12:11', date: 'yesterday',
    severity: 'crit', kind: 'PWR',
    headline: 'Battery cell imbalance',              asset: 'SAT-23 · BATT-A',
    outcome: 'escalated',     mttrMin: 36, agents: 12 },

  { id: 'tkt-S23-0132', ticketId: 'TKT-S23-0132', time: '09:48', date: 'yesterday',
    severity: 'warn', kind: 'IMPACT',
    headline: 'Piezo impact event · HULL-5',         asset: 'SAT-23 · hull',
    outcome: 'auto-resolved', mttrMin: 6,  agents: 4 },

  /* ── This week ─────────────────────────────────────────────────────── */
  { id: 'tkt-S23-0131', ticketId: 'TKT-S23-0131', time: '21:14', date: 'this-week',
    dateLabel: 'Mon · 1 Jun',
    severity: 'crit', kind: 'HEAT',
    headline: 'Hi-temp · RACK-04',                   asset: 'SAT-23 · RACK-04',
    outcome: 'contained',     mttrMin: 13, agents: 11 },

  { id: 'tkt-S23-0130', ticketId: 'TKT-S23-0130', time: '16:32', date: 'this-week',
    dateLabel: 'Mon · 1 Jun',
    severity: 'warn', kind: 'COOL',
    headline: 'Louver drift · RAD-1',                asset: 'SAT-23 · radiator',
    outcome: 'auto-resolved', mttrMin: 8,  agents: 7 },

  { id: 'tkt-S23-0129', ticketId: 'TKT-S23-0129', time: '11:05', date: 'this-week',
    dateLabel: 'Sun · 31 May',
    severity: 'info', kind: 'NET',
    headline: 'Downlink window slip · pass-42',      asset: 'SAT-23 · downlink',
    outcome: 'auto-resolved', mttrMin: 2,  agents: 4 },

  { id: 'tkt-S23-0128', ticketId: 'TKT-S23-0128', time: '03:51', date: 'this-week',
    dateLabel: 'Sun · 31 May',
    severity: 'crit', kind: 'PWR',
    headline: 'Solar wing yaw drift recovery',       asset: 'SAT-23 · ADCS',
    outcome: 'auto-resolved', mttrMin: 22, agents: 9 },

  { id: 'tkt-S23-0127', ticketId: 'TKT-S23-0127', time: '20:38', date: 'this-week',
    dateLabel: 'Sat · 30 May',
    severity: 'warn', kind: 'COOL',
    headline: 'Coolant flow flutter · BAY-B',        asset: 'SAT-23 · BAY-B',
    outcome: 'contained',     mttrMin: 17, agents: 10 },

  { id: 'tkt-S23-0126', ticketId: 'TKT-S23-0126', time: '14:19', date: 'this-week',
    dateLabel: 'Sat · 30 May',
    severity: 'info', kind: 'SEU',
    headline: 'Sensor SEU transient · MEMS-R11-IN', asset: 'SAT-23 · RACK-11',
    outcome: 'false alarm',   mttrMin: 4,  agents: 5 },

  { id: 'tkt-S23-0124', ticketId: 'TKT-S23-0124', time: '05:47', date: 'this-week',
    dateLabel: 'Fri · 29 May',
    severity: 'warn', kind: 'IMPACT',
    headline: 'Micrometeoroid hit · HULL-1',         asset: 'SAT-23 · hull',
    outcome: 'auto-resolved', mttrMin: 9,  agents: 6 },
];

/* Group entries by date bucket — order matches presentation. */
export function groupIncidents(entries) {
  const groups = {
    today:       { label: 'Earlier today', rows: [] },
    yesterday:   { label: 'Yesterday',     rows: [] },
    'this-week': { label: 'This week',     rows: [] },
  };
  entries.forEach(e => groups[e.date]?.rows.push(e));
  return Object.values(groups).filter(g => g.rows.length > 0);
}

/* Per-flow live-entry seed (filled at runtime with current sim status). */
export const LIVE_INCIDENT_BY_FLOW = {
  A: {
    headline: 'Hi-temp · RACK-07 (radiator pit)',
    asset:    'SAT-23 · BAY-A · RACK-07',
    severity: 'crit',
    kind:     'HEAT',
    time:     '10:14',
    ticketId: 'TKT-S23-0142',
  },
};
