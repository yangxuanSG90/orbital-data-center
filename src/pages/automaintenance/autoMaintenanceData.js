/* SAT-23 AutoMaintenance — agent registry + synthetic incident flow + artifacts.

   Models an autonomous thermal containment sequence for an unmanned orbital
   compute module using onboard telemetry buses, effectors, and ground NOC
   reporting.
*/

export const LAYERS = [
  { id: 'control',    name: 'Control',    hint: 'Govern · gate' },
  { id: 'perception', name: 'Perception', hint: 'Sense · verify' },
  { id: 'cognition',  name: 'Cognition',  hint: 'Diagnose · plan' },
  { id: 'actuation',  name: 'Actuation',  hint: 'Effect · execute' },
  { id: 'record',     name: 'Record',     hint: 'Ticket · notify · archive' },
];

/* 12 agents. `dispatch` id retained (runner refs it by id), label is now
   "Effector Dispatch" — the unmanned-sat equivalent of personnel dispatch. */
export const AGENTS = [
  { id: 'orchestration', layer: 'control',    label: 'Workflow Orchestration', icon: '⚙', col: 1,  colSpan: 3,
    role: 'Maintains the event state machine. Controls execution sequence, parallel tasks, timeout handling, escalation, rollback, and closure conditions.' },
  { id: 'safety_auth',   layer: 'control',    label: 'Safety Authorization',   icon: '🛡', col: 10, colSpan: 3,
    role: 'Determines whether ground uplink confirmation is required based on operation risk. Gates high-risk actions (redundancy / cross-sat / attitude).' },
  { id: 'event_sensing', layer: 'perception', label: 'Event Sensing',          icon: '📡', col: 1,  colSpan: 3,
    role: 'Ingests events from MEMS temp, coolant flow / pressure, radiator IR strips, hull piezo, SEU counters, ADCS sun-vector. Standardises, deduplicates, locates.' },
  { id: 'status_verify', layer: 'perception', label: 'Status Verification',    icon: '✓',  col: 10, colSpan: 3,
    role: 'Confirms recovery, safe state, or controllable state from MEMS trend + radiator IR re-image + flow telemetry.' },
  { id: 'diagnosis',     layer: 'cognition',  label: 'Fault Diagnosis',        icon: '🔍', col: 3,  colSpan: 3,
    role: 'Verdicts: real_fault / sensor_seu_transient / effector_fault / comms_loss. Cross-checks neighbors, piezo correlation, SEU history. Produces explainable diagnostic conclusions.' },
  { id: 'impact',        layer: 'cognition',  label: 'Impact Assessment',      icon: '📊', col: 6,  colSpan: 3,
    role: 'Assesses tenant impact, SLA risk, redundancy posture, load rate, intra-sat and cross-sat dependencies.' },
  { id: 'planning',      layer: 'cognition',  label: 'Solution Planning',      icon: '📋', col: 9,  colSpan: 3,
    role: 'Matches or generates the appropriate EOP, decomposed into a task graph with branching conditions, verification points, and rollback paths armed against telemetry.' },
  { id: 'dispatch',      layer: 'actuation',  label: 'Effector Dispatch',      icon: '🦾', col: 5,  colSpan: 3,
    role: 'Picks which onboard actuators (louvers, valves, pump VFD, power gates) to invoke. Schedules the scarce rail-mounted micro-manipulator.' },
  { id: 'execution',     layer: 'actuation',  label: 'Action Execution',       icon: '⚡', col: 8,  colSpan: 3,
    role: 'Invokes effectors: radiator louvers, per-rack airflow valves, coolant pump VFD, per-server power gates, workload migration. Telemetry confirms each step.' },
  { id: 'ticketing',     layer: 'record',     label: 'Ticketing',              icon: '🎫', col: 1,  colSpan: 3,
    role: 'Creates incident tickets, records alarm details, diagnosis, impact, responsible effectors, timeline, handling. Replicated to ground on next downlink.' },
  { id: 'notification',  layer: 'record',     label: 'Notification',           icon: '📣', col: 5,  colSpan: 4,
    role: 'Generates initial, confirmation, progress, and recovery notifications across Ground NOC chat, Tenant dashboard, and On-call NOC pager.' },
  { id: 'archiving',     layer: 'record',     label: 'Incident Archiving',     icon: '📦', col: 10, colSpan: 3,
    role: 'Archives alarm, diagnosis, impact, authorisations, effector telemetry, verification, notifications, ticket, evidence, and follow-up actions to the flight-data log.' },
];

export const AGENT_BY_ID = Object.fromEntries(AGENTS.map(a => [a.id, a]));

/* SAT-23 synthetic artifact payloads. */
const ART = {
  alarm: {
    alarmId: 'S23-0142',
    source: 'on_board_telemetry',
    kind: 'rack_inlet_temp_high',
    location: { sat: 'SAT-23', bay: 'BAY-A', rack: 'RACK-07', sensor: 'MEMS-R07-IN' },
    value: 28.4,
    unit: 'C',
    threshold: 24.0,
    deviation: 4.4,
    timestamp: '2026-06-09T10:14:22Z',
    detections: [
      { kind: 'threshold_breach',     sensorId: 'MEMS-R07-IN', value: 28.4, threshold: 24.0, deviation: 4.4, severity: 'high' },
      { kind: 'radiator_ir_hotspot',  panel: 'RAD-2', pixels: 6, peakTemp: 71.2, severity: 'high' },
      { kind: 'piezo_impact_correlation', strip: 'HULL-3', tMinus: 46, peakG: 0.42, severity: 'medium' },
    ],
    neighbors: [
      { sensorId: 'MEMS-R06-IN', value: 22.9 },
      { sensorId: 'MEMS-R08-IN', value: 23.1 },
    ],
    dedupKey: 'SAT-23.BAY-A.RACK-07.MEMS-R07-IN.rack_inlet_temp_high',
  },

  ticketOpen: {
    ticketId: 'TKT-S23-0142',
    status: 'investigating',
    openedAt: 'T+0:00',
    alarmRef: 'S23-0142',
    sat: 'SAT-23',
  },

  diagReal: {
    alarmId: 'S23-0142',
    verdict: 'real_fault',
    confidence: 0.84,
    evidence: [
      'neighbor_mems_normal (MEMS-R06-IN=22.9C, MEMS-R08-IN=23.1C)',
      'radiator_ir_localized_hotspot (RAD-2 pixel-71, 6px footprint)',
      'piezo_impact_T-46min (HULL-3, 0.42g peak)',
      'no_comms_gap_30min',
    ],
    suspectedCause: 'radiator_panel_2_micrometeoroid_pit',
    rationale: 'Single-rack inlet rise correlates with localized radiator hotspot and a hull impact 46 min prior. Neighbors clean, no comms gap. Pattern matches reduced radiative rejection, not sensor SEU.',
  },

  impactLow: {
    alarmId: 'S23-0142',
    tenantImpact: 'none_yet',
    affectedTenants: ['Tenant-Alpha'],
    slaRisk: { level: 'low', minutesToBreach: 28 },
    redundancy: { status: 'intact', n_plus: 'N+1 (RAD-1 healthy)' },
    loadRate: 0.62,
    intraSatDeps: ['RACK-07 — Tenant Alpha — 8 servers'],
    crossSatDeps: ['SAT-22 — spare capacity available'],
  },

  eopRadiator: {
    planId: 'EOP-S23-COOL-RACK-01',
    title: 'Single-rack rejection-loss containment',
    riskTier: 'low',
    requiresAuthorization: false,
    tasks: [
      { id: 't1', label: 'Close radiator-2 louver to 50%',  actuator: 'LOUVER-RAD-2', verify: { metric: 'radiator_2_panel_temp', expect: '>= baseline + 5C within 60s' }, rollback: 'louver_rad_2_to_baseline' },
      { id: 't2', label: 'Open RACK-07 airflow valve +30%', actuator: 'VLV-R07',      dependsOn: ['t1'], verify: { metric: 'rack_07_inlet_temp', expect: '<= 25C within 5min' }, rollback: 'valve_r07_to_baseline' },
      { id: 't3', label: 'Coolant pump VFD +10%',           actuator: 'PUMP-VFD-1',   dependsOn: ['t1'], verify: { metric: 'coolant_flow_lpm', expect: '>= baseline + 8%' }, rollback: 'pump_vfd_to_baseline' },
    ],
    branches: [{ condition: 'rack_07_inlet_temp > 32C after t2+t3', thenPlanId: 'EOP-S23-MIGRATE-RACK-07' }],
    globalVerify: { metric: 'rack_07_inlet_temp', expect: '<= 25C sustained 2min', timeoutMin: 13 },
  },

  effectorDispatch: {
    dispatchId: 'EFF-S23-0142',
    forPlan: 'EOP-S23-COOL-RACK-01',
    issuedAt: 'T+2:30',
    effectors: [
      { id: 'LOUVER-RAD-2', state: 'closing_to_50pct', etaSec: 8 },
      { id: 'VLV-R07',      state: 'opening_+30pct',   etaSec: 4 },
      { id: 'PUMP-VFD-1',   state: 'ramping_+10pct',   etaSec: 12 },
    ],
    manipulatorReserved: false,
    channel: 'on_board_bus',
  },

  execGraph: {
    planId: 'EOP-S23-COOL-RACK-01',
    startedAt: 'T+8:00',
    nodes: [
      { id: 't1', label: 'Louver-2 → 50%',  status: 'done', actor: 'LOUVER-RAD-2', finishedAt: 'T+8:10', evidence: 'louver_position_telemetry.csv' },
      { id: 't2', label: 'Valve R07 → +30%', status: 'done', actor: 'VLV-R07',      finishedAt: 'T+8:25', evidence: 'valve_r07_position.csv', dependsOn: ['t1'] },
      { id: 't3', label: 'Pump VFD → +10%',  status: 'done', actor: 'PUMP-VFD-1',   finishedAt: 'T+8:30', evidence: 'pump_vfd_command.log',  dependsOn: ['t1'] },
    ],
    rollbackArmed: ['louver_rad_2_to_baseline', 'valve_r07_to_baseline', 'pump_vfd_to_baseline'],
  },

  verify: {
    verifyId: 'VER-S23-0142',
    verifiedAt: 'T+10:00',
    verdict: 'pass',
    metric: 'rack_07_inlet_temp',
    reading: 23.7,
    unit: 'C',
    sustainedMin: 2,
    evidence: ['mems_r07_in_trend.csv', 'ir_rad_2_post.png', 'flow_telemetry.csv'],
    state: 'recovered',
  },

  notifyInit: {
    type: 'initial',
    audience: 'ground_noc',
    channel: 'NOC chat',
    sentAt: 'T+1:00',
    body: 'SAT-23 RACK-07 inlet-temp anomaly. Investigation in progress. Next update at T+5.',
  },

  notifyConfirm: {
    type: 'confirmation',
    audience: 'ground_noc + tenant_alpha',
    channel: 'NOC chat + Tenant dashboard',
    sentAt: 'T+5:00',
    body: 'Cause identified: radiator-2 micrometeoroid pit. EOP-S23-COOL-RACK-01 in progress. Recovery expected within SLA.',
  },

  notifyRecovery: {
    type: 'recovery',
    audience: 'ground_noc + tenant_alpha',
    channel: 'NOC chat + Tenant dashboard',
    sentAt: 'T+12:00',
    body: 'RACK-07 inlet recovered to 23.7°C sustained 2 min. Contained. No SLA breach, no redundancy loss. Downlink at next pass for full evidence.',
  },

  archive: {
    archiveId: 'ARCH-S23-0142',
    sealedAt: 'T+13:00',
    falsePositive: false,
    refs: ['TKT-S23-0142', 'EOP-S23-COOL-RACK-01', 'DIAG-real-84', 'IMP-low'],
    evidence: [
      'mems_r07_in_trend.csv',
      'ir_rad_2_pre.png',
      'ir_rad_2_post.png',
      'piezo_hull3.log',
      'louver_position_telemetry.csv',
      'valve_r07_position.csv',
    ],
    downlinkScheduled: 'pass_T+42:00',
    followUp: 'Add RAD-2 pixel-71 region to rolling IR delta monitor for 30 days; queue panel inspection on next service mission.',
  },
};

/* How far ahead (in sim minutes) an agent becomes "planned" (ghost) before it fires. */
export const PLAN_LOOK_AHEAD = 0.5;

/* V1 ships a single flow keyed 'A' (runner's default). Semantically it is
   SAT_23_A — real radiator-degradation event contained at RACK-07. */
export const FLOWS = {
  A: {
    id: 'A',
    title: 'SAT-23 · radiator degradation, contained',
    meta: 'Real fault contained at rack (micrometeoroid pit on RAD-2)',
    totalMinutes: 13,
    skips: [
      { t: 2, agent: 'safety_auth', reason: 'EOP risk tier = low — ground uplink confirmation not required' },
    ],
    beats: [
      { t: 0,    agent: 'event_sensing', cue: 'Ingest MEMS-R07-IN 28.4°C alarm · dedupe · locate BAY-A / RACK-07.',                                       artifact: { name: 'AlarmEvent',        body: ART.alarm } },
      { t: 0,    agent: 'orchestration', cue: 'Instantiate thermal-anomaly state machine. Spine armed.' },
      { t: 0,    agent: 'ticketing',     cue: 'Open incident ticket TKT-S23-0142.',                                                                       artifact: { name: 'Ticket(open)',      body: ART.ticketOpen }, edge: { from: 'event_sensing', to: 'ticketing', label: 'AlarmEvent' } },
      { t: 0.5,  agent: 'diagnosis',     cue: 'Piezo hull-3 impact T-46min · neighbor MEMS clean · no comms gap. Verdict: radiator pit @ 84%.',           artifact: { name: 'DiagnosisVerdict',  body: ART.diagReal }, edge: { from: 'event_sensing', to: 'diagnosis', label: 'AlarmEvent' } },
      { t: 0.5,  agent: 'impact',        cue: 'One rack. Tenant Alpha (8 servers). Redundancy intact (RAD-1 healthy). SLA risk low.',                     artifact: { name: 'ImpactAssessment',  body: ART.impactLow }, edge: { from: 'diagnosis', to: 'impact', label: 'verdict' } },
      { t: 1,    agent: 'ticketing',     cue: 'Enrich ticket with verdict + impact.',                                                                     edge: { from: 'impact', to: 'ticketing', label: 'verdict+impact' } },
      { t: 1,    agent: 'notification',  cue: 'Initial notify to Ground NOC (T+1, SLA met).',                                                             artifact: { name: 'Notification(initial)', body: ART.notifyInit }, edge: { from: 'impact', to: 'notification', label: 'context' } },
      { t: 2,    agent: 'planning',      cue: 'Match EOP-S23-COOL-RACK-01: louver-2 close 50% · valve-R07 +30% · pump VFD +10%.',                         artifact: { name: 'EOPPlan',           body: ART.eopRadiator }, edge: { from: 'ticketing', to: 'planning', label: 'ticket+context' } },
      { t: 2,    agent: 'orchestration', cue: 'EOP risk=low. Safety Auth not required — skip gate.' },
      { t: 2,    agent: 'ticketing',     cue: 'Enrich ticket with plan reference EOP-S23-COOL-RACK-01.',                                                  edge: { from: 'planning', to: 'ticketing', label: 'plan' } },
      { t: 2.5,  agent: 'dispatch',      cue: 'Queue 3 actuators. Micro-manipulator stays parked.',                                                       artifact: { name: 'EffectorDispatch',  body: ART.effectorDispatch }, edge: { from: 'planning', to: 'dispatch', label: 'EOPPlan' } },
      { t: 2.5,  agent: 'ticketing',     cue: 'Enrich ticket with effector assignment + ETA.',                                                            edge: { from: 'dispatch', to: 'ticketing', label: 'dispatch' } },
      { t: 5,    agent: 'notification',  cue: 'Confirmation: cause = radiator-2 pit. EOP in progress. Recovery expected within SLA.',                     artifact: { name: 'Notification(confirm)', body: ART.notifyConfirm } },
      { t: 8,    agent: 'execution',     cue: 'Louver-2 → 50% · Valve-R07 +30% · Pump VFD +10%. Telemetry confirms each step.',                           artifact: { name: 'ExecutionGraph',    body: ART.execGraph }, edge: { from: 'dispatch', to: 'execution', label: 'tasks' } },
      { t: 10,   agent: 'status_verify', cue: 'MEMS-R07-IN 28.4 → 23.7°C sustained 2 min. IR hotspot contained. Verify: PASS.',                            artifact: { name: 'VerificationResult', body: ART.verify }, edge: { from: 'execution', to: 'status_verify', label: 'verify' } },
      { t: 12,   agent: 'notification',  cue: 'Recovery notify to Ground NOC + Tenant Alpha.',                                                            artifact: { name: 'Notification(recovery)', body: ART.notifyRecovery } },
      { t: 13,   agent: 'archiving',     cue: 'Seal with telemetry trace · IR pre/post · piezo log. Downlink scheduled at next pass.',                    artifact: { name: 'Archive',           body: ART.archive }, edge: { from: 'status_verify', to: 'archiving', label: 'verify=pass' } },
    ],
  },
};

/* Beat key → gadget patches to apply when the beat fires.
   Key format: `${agent}@${t}`. The runner looks this up after firedBeats
   advances; setGadget / pulseGadget mutate the gadgetStates store slice
   so the interior 3D scene shows the incident state.

*/
export const BEAT_TO_GADGETS = {
  'event_sensing@0':  [
    { id: 'MEMS-R07-IN', patch: { pulse: true, severity: 'alarm' } },
    { id: 'PIEZO-HULL-3', patch: { pulse: true, severity: 'warn' } },
  ],
  'dispatch@2.5': [
    { id: 'VLV-R07',    patch: { actuation: 'opening', severity: 'warn' } },
    { id: 'PUMP-VFD-1', patch: { actuation: 'ramping', severity: 'warn' } },
  ],
  'execution@8': [
    { id: 'VLV-R07',    patch: { actuation: 'open', position: 1.3 } },
    { id: 'PUMP-VFD-1', patch: { position: 1.1 } },
  ],
  'status_verify@10': [
    { id: 'MEMS-R07-IN', patch: { pulse: false, severity: 'info' } },
  ],
};

export function formatT(simT) {
  const totalSecs = Math.round(simT * 60);
  const mm = Math.floor(totalSecs / 60);
  const ss = (totalSecs % 60).toString().padStart(2, '0');
  return `T+${mm}:${ss}`;
}
