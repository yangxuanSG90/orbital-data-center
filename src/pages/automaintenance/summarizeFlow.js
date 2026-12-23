import { FLOWS, AGENTS, formatT } from './autoMaintenanceData';

/* Compute a per-flow summary used by SummaryModal, SummaryStrip, and the PDF
   export. Reads from the same runner state — no extra plumbing required.

   This module is artifact-driven: the chain is built by iterating
   `state.artifacts` in chronological order and dispatching each one to a
   per-artifact-name builder in `BUILDERS`. Adding a new artifact type means
   adding a builder, not editing the orchestration here.

   Output shape (consumed by SummaryModal / SummaryStrip / IncidentReportPdf):
     { flowId, outcomeBadge, outcomeColor, outcomeHeadline, narrative,
       stats: [{label, value, sub}],
       chain: [{label, detail, meta, summary, expanded: [{label, value}]}],
       audit: {ticketId, archiveId, sealed} }
*/

/* Match an artifact name against a builder key.
   Matches exact name OR `<key>(...)` variants (e.g. Notification(initial)). */
function builderKeyFor(name) {
  for (const key of Object.keys(BUILDERS)) {
    if (name === key) return key;
    if (name.startsWith(key + '(')) return key;
  }
  return null;
}

/* ─── Builders ───────────────────────────────────────────────────────── */

function buildAlarm(art) {
  const b = art.body;
  const loc = b.location || {};
  const neighboursClean = (b.neighbors || []).every(n => n.value < b.threshold);
  const detections = b.detections || [];
  return {
    label:  'ALARM',
    detail: `${b.value}${b.unit} · ${loc.rack || ''} ${loc.unit || ''}`.trim(),
    meta:   `threshold ${b.threshold}${b.unit} · +${b.deviation}${b.unit}`,
    summary: `BMS flagged ${loc.rack || 'the rack'}${loc.unit ? ' ' + loc.unit : ''} at ${b.value}${b.unit}, ${b.deviation > 0 ? '+' : ''}${b.deviation}${b.unit} over the ${b.threshold}${b.unit} threshold.${neighboursClean && (b.neighbors || []).length ? ' Neighbours clean.' : ''}${detections.length > 1 ? ` ${detections.length} detection signals captured.` : ''}`,
    expanded: [
      { label: 'Alarm ID',     value: b.alarmId },
      { label: 'Source',       value: b.source },
      { label: 'Kind',         value: b.kind },
      { label: 'Location',     value: [loc.hall, loc.row, loc.rack, loc.unit].filter(Boolean).join(' / ') },
      { label: 'Reading',      value: `${b.value} ${b.unit}` },
      { label: 'Threshold',    value: `${b.threshold} ${b.unit}` },
      { label: 'Deviation',    value: `+${b.deviation} ${b.unit}` },
      { label: 'Timestamp',    value: b.timestamp },
      { label: 'Neighbors',    value: (b.neighbors || []).map(n => `${n.sensorId} ${n.value}${b.unit}`).join(' · ') || '—' },
      { label: 'Dedup key',    value: b.dedupKey || '—' },
      ...detections.map(d => ({
        label: `Detection · ${d.kind}`,
        value: detectionValueLine(d),
      })),
    ],
  };
}

function detectionValueLine(d) {
  /* Build a one-line description per detection kind. Falls back to a generic
     key-value join if the kind is unknown. */
  if (d.kind === 'threshold_breach') {
    return `${d.sensorId || '—'} · ${d.value}${d.unit || ''} > ${d.threshold}${d.unit || ''}  ·  Δ +${d.deviation || '?'}  ·  severity ${d.severity || '—'}`;
  }
  if (d.kind === 'buffer_narrowing') {
    return `${d.metric || '—'} current ${d.current} (baseline ${d.baseline}) · trend ${d.trend || '—'} · severity ${d.severity || '—'}`;
  }
  if (d.kind === 'unhealthy_pattern') {
    return `${d.pattern || '—'} over ${d.windowMin || '?'} min · matched ${d.matchedSignature || '—'} · severity ${d.severity || '—'}`;
  }
  const skip = new Set(['kind']);
  return Object.entries(d).filter(([k]) => !skip.has(k)).map(([k, v]) => `${k}=${v}`).join(' · ');
}

function buildDiagnosis(art) {
  const b = art.body;
  const conf = Math.round((b.confidence || 0) * 100);
  const summary = b.verdict === 'sensor_fault'
    ? `Trend looks like drift, not a real fault. Neighbours clean, no comms gap. Calling it sensor fault at ${conf}%.`
    : `Single-sensor spike with a steady climb. Neighbours clean, no comms gap. Pattern matches airflow obstruction, not drift. Calling it ${(b.suspectedCause || 'real fault').replace(/_/g, ' ')} at ${conf}%.`;
  return {
    label:  'DIAGNOSIS',
    detail: `${b.verdict} @ ${conf}%`,
    meta:   b.suspectedCause || '',
    summary,
    expanded: [
      { label: 'Verdict',         value: b.verdict },
      { label: 'Confidence',      value: `${conf}%` },
      { label: 'Suspected cause', value: b.suspectedCause || '—' },
      { label: 'Evidence',        value: (b.evidence || []).join('; ') || '—' },
      { label: 'Rationale',       value: b.rationale || '—' },
    ],
  };
}

function buildImpact(art) {
  const b = art.body;
  const sla = b.slaRisk || {};
  const red = b.redundancy || {};
  const noCust = !b.customerImpact || b.customerImpact === 'none';
  return {
    label:  'IMPACT',
    detail: `customer ${b.customerImpact || '—'} · SLA ${sla.level || '—'}`,
    meta:   `redundancy ${red.status || '—'}`,
    summary: `${noCust ? 'No customer hit.' : `Customer impact: ${b.customerImpact}.`} SLA risk ${sla.level || 'unknown'}${sla.minutesToBreach != null ? ` — about ${sla.minutesToBreach} min of headroom` : ''}. Redundancy ${red.status || 'unknown'}${red.n_plus ? ` (${red.n_plus})` : ''}.`,
    expanded: [
      { label: 'Customer impact', value: b.customerImpact || '—' },
      { label: 'Affected customers', value: (b.affectedCustomers && b.affectedCustomers.length) ? b.affectedCustomers.join(', ') : '(none)' },
      { label: 'SLA risk',        value: `${sla.level || '—'}${sla.minutesToBreach != null ? ` · ${sla.minutesToBreach} min to breach` : ''}` },
      { label: 'Redundancy',      value: `${red.status || '—'}${red.n_plus ? ` (${red.n_plus})` : ''}` },
      { label: 'Load rate',       value: b.loadRate != null ? `${Math.round(b.loadRate * 100)}%` : '—' },
      { label: 'Downstream deps', value: (b.downstreamDeps || []).join('; ') || '—' },
      ...(b.note ? [{ label: 'Note', value: b.note }] : []),
    ],
  };
}

function buildPlan(art) {
  const b = art.body;
  const gv = b.globalVerify || {};
  const taskList = (b.tasks || []).map(t => t.label.toLowerCase()).join(' and ');
  const verifyClause = gv.metric ? ` Verify ${gv.metric} ${gv.expect || ''}.` : '';
  return {
    label:  'PLAN',
    detail: b.planId,
    meta:   `risk ${b.riskTier} · ${b.requiresAuthorization ? 'auth required' : 'no auth'}`,
    summary: `${b.title || b.planId}. ${taskList ? `Plan is to ${taskList}.` : ''} Risk tier ${b.riskTier}${b.requiresAuthorization ? ' — needs sign-off before we go' : ' — no auth needed'}.${verifyClause}`,
    expanded: [
      { label: 'Plan ID',         value: b.planId },
      { label: 'Title',           value: b.title || '—' },
      { label: 'Risk tier',       value: b.riskTier },
      { label: 'Authorization',   value: b.requiresAuthorization ? `required (${(b.authRequirement || []).join(' + ')})` : 'not required' },
      { label: 'Tasks',           value: (b.tasks || []).map(t => `${t.id} ${t.label}`).join('  ·  ') || '—' },
      { label: 'Global verify',   value: gv.metric ? `${gv.metric} ${gv.expect || ''}${gv.timeoutMin ? ` · timeout ${gv.timeoutMin} min` : ''}` : '—' },
      ...(b.branches && b.branches.length
        ? [{ label: 'Branches', value: b.branches.map(br => `${br.condition} → ${br.thenPlanId}`).join('  ·  ') }]
        : []),
    ],
  };
}

function buildDispatch(art) {
  const b = art.body;
  const assignments = b.assignments || [];
  const people = assignments.map(a => a.person || a.role).filter(Boolean).join(', ') || 'crew';
  const summaryTail = assignments.some(a => a.schedule)
    ? ` Scheduled (${assignments.find(a => a.schedule).schedule}).`
    : '';
  return {
    label:  'DISPATCH',
    detail: `${assignments.length} ${assignments.length === 1 ? 'assignment' : 'assignments'}`,
    meta:   `${b.dispatchId || '—'} · issued ${b.issuedAt || '—'}`,
    summary: `Dispatched ${people}${b.instructionChannel ? ` via ${b.instructionChannel}` : ''}.${summaryTail}`,
    expanded: [
      { label: 'Dispatch ID',  value: b.dispatchId || '—' },
      { label: 'For plan',     value: b.forPlan || '—' },
      { label: 'Issued at',    value: b.issuedAt || '—' },
      { label: 'Channel',      value: b.instructionChannel || '—' },
      ...assignments.flatMap((a, i) => {
        const head = `${a.person || '—'} (${a.role || '—'})${a.etaMin != null ? ` · ETA ${a.etaMin} min` : ''}${a.schedule ? ` · ${a.schedule}` : ''}`;
        const tools = (a.tools || []).join(', ') || '—';
        const keys  = (a.keys  || []).join(', ') || '—';
        return [
          { label: `Assignee ${i + 1}`,        value: head  },
          { label: `Assignee ${i + 1} tools`,  value: tools },
          { label: `Assignee ${i + 1} keys`,   value: keys  },
        ];
      }),
    ],
  };
}

function buildAuthGrant(art, ctx) {
  const g = art.body;
  /* Pair with the most recent AuthRequest emitted before this grant. */
  const requestArt = ctx.allArtifacts
    .filter(a => a.name === 'AuthRequest' && a.t <= art.t)
    .sort((a, b) => b.t - a.t)[0];
  const r = requestArt?.body || {};
  const roles = (g.chain || []).map(c => c.role).join(' + ');
  return {
    label:  'AUTHORIZATION',
    detail: `${g.chain?.length || 0} acks · ${roles}`,
    meta:   `gate fired at ${r.requestedAt || '—'} · granted ${g.grantedAt || '—'}`,
    summary: `Plan was high risk so the gate fired. Needed ${roles}. Acks came in by ${g.grantedAt} and the action was unlocked.`,
    expanded: [
      { label: 'Request ID',   value: r.requestId   || '—' },
      { label: 'For plan',     value: r.forPlan     || '—' },
      { label: 'Reason',       value: r.reason      || '—' },
      { label: 'Required',     value: (r.requires || []).join(' + ') || '—' },
      { label: 'Requested at', value: r.requestedAt || '—' },
      { label: 'Granted at',   value: g.grantedAt   || '—' },
      { label: 'Ack chain',    value: (g.chain || []).map(c => `${c.actor} (${c.role}) @ ${c.ackAt}`).join('  ·  ') },
    ],
  };
}

function buildExecution(art) {
  const b = art.body;
  const nodes = b.nodes || [];
  const doneCount = nodes.filter(n => n.status === 'done').length;
  const rollback = b.rollbackArmed || [];
  return {
    label:  'EXECUTE',
    detail: `${nodes.length} task${nodes.length === 1 ? '' : 's'} · ${doneCount}/${nodes.length} done`,
    meta:   `${b.planId || '—'} · started ${b.startedAt || '—'}`,
    summary: `Executed ${nodes.length} task${nodes.length === 1 ? '' : 's'} from ${b.planId || 'plan'}; ${doneCount} completed.${rollback.length ? ` Rollback armed: ${rollback.join(', ')}.` : ''}`,
    expanded: [
      { label: 'Plan ID',    value: b.planId    || '—' },
      { label: 'Started at', value: b.startedAt || '—' },
      ...nodes.map(n => ({
        label: `Task ${n.id}`,
        value: `${n.label} · ${n.status || '—'}${n.actor ? ` · by ${n.actor}` : ''}${n.finishedAt ? ` · ${n.finishedAt}` : ''}${n.evidence ? ` · ${n.evidence}` : ''}`,
      })),
      ...(rollback.length ? [{ label: 'Rollback armed', value: rollback.join(', ') }] : []),
    ],
  };
}

function buildVerification(art) {
  const b = art.body;
  const v = (b.verdict || '').toLowerCase();
  const isPass = v === 'pass';
  const isFail = v === 'fail';
  const readingStr = b.reading != null ? `${b.reading}${b.unit ? ' ' + b.unit : ''}` : '—';
  return {
    label:  'VERIFY',
    detail: isPass ? 'PASS — sustained recovery' : (isFail ? 'FAIL — re-plan' : v.toUpperCase() || '—'),
    meta:   `${b.verifiedAt || '—'} · ${b.metric || ''}`,
    summary: isPass
      ? `Held in spec at ${b.verifiedAt}. ${b.metric} = ${readingStr} sustained ${b.sustainedMin} min.`
      : (isFail
        ? `Didn't hold at ${b.verifiedAt}. ${b.metric} = ${readingStr}${b.note ? '. ' + b.note : ''}. Kicking back to planning.`
        : `${b.verifiedAt || ''} verification result: ${v || '—'}.`),
    expanded: [
      { label: 'Verify ID',   value: b.verifyId    || '—' },
      { label: 'Result',      value: v ? v.toUpperCase() : '—' },
      { label: 'Verified at', value: b.verifiedAt  || '—' },
      { label: 'Metric',      value: b.metric      || '—' },
      { label: 'Reading',     value: readingStr },
      { label: 'Sustained',   value: b.sustainedMin != null ? `${b.sustainedMin} min` : '—' },
      { label: 'State',       value: b.state       || '—' },
      { label: 'Evidence',    value: (b.evidence || []).join(', ') || '—' },
      ...(b.note ? [{ label: 'Note', value: b.note }] : []),
    ],
  };
}

function buildArchive(art) {
  const b = art.body;
  const summary = b.falsePositive
    ? `Sealed ${b.archiveId} as a false positive${b.sealedAt ? ` at ${b.sealedAt}` : ''}.${b.followUp ? ` Follow-up: ${String(b.followUp).toLowerCase()}.` : ''}`
    : `Sealed ${b.archiveId}${b.sealedAt ? ` at ${b.sealedAt}` : ''} with the BMS trend and field photos.${b.followUp ? ` Follow-up: ${String(b.followUp).toLowerCase()}.` : ''}`;
  return {
    label:  'ARCHIVE',
    detail: b.archiveId,
    meta:   b.falsePositive ? 'sealed as false positive' : `sealed at ${b.sealedAt || '—'}`,
    summary,
    expanded: [
      { label: 'Archive ID',     value: b.archiveId },
      { label: 'Sealed at',      value: b.sealedAt || '—' },
      { label: 'Storage',        value: 'WORM · SHA-256 hash-chained' },
      { label: 'Classification', value: b.falsePositive ? 'false positive' : 'real incident' },
      { label: 'References',     value: (b.refs || []).join(', ') || '—' },
      ...(b.evidence ? [{ label: 'Evidence', value: b.evidence.join(', ') }] : []),
      ...(b.authChain ? [{ label: 'Auth chain', value: b.authChain.map(c => `${c.actor} (${c.role}) @ ${c.ackAt}`).join('  ·  ') }] : []),
      ...(b.followUp ? [{ label: 'Follow-up', value: b.followUp }] : []),
    ],
  };
}

/* Registry of per-artifact-name builders. Keys are matched exactly OR as
   `<key>(...)` variants. Builders returning null are skipped. Artifact names
   not listed here (Ticket, Notification, etc.) are intentionally omitted —
   they're surfaced as stats or implicit in other steps. */
const BUILDERS = {
  AlarmEvent:          buildAlarm,
  DiagnosisVerdict:    buildDiagnosis,
  ImpactAssessment:    buildImpact,
  EOPPlan:             buildPlan,
  DispatchInstruction: buildDispatch,
  AuthRequest:         () => null,    /* rolled into AuthGrant */
  AuthGrant:           buildAuthGrant,
  ExecutionGraph:      buildExecution,
  VerificationResult:  buildVerification,
  Archive:             buildArchive,
};

/* ─── Main entry ──────────────────────────────────────────────────────── */

export function summarizeFlow(state) {
  const flow = FLOWS[state.currentFlowId];
  if (!flow) return null;

  /* state.artifacts is stored newest-first (see useRunner.js). Iterate in
     chronological order to build the chain in narrative order. */
  const artifacts = [...(state.artifacts || [])].reverse();

  const find = (name) => artifacts.find(a => a.name === name || a.name.startsWith(name + '('));
  const alarm     = find('AlarmEvent');
  const verdict   = find('DiagnosisVerdict');
  const authReq   = find('AuthRequest');
  const authGrant = find('AuthGrant');
  const archive   = find('Archive');

  /* Engaged-agent + skip counts (unchanged behaviour). */
  const engagedSet = new Set();
  state.firedBeats.forEach(i => engagedSet.add(flow.beats[i].agent));
  const engaged = engagedSet.size;
  const skipped = (flow.skips || []).length;

  const notifyCount = artifacts.filter(a => a.name.startsWith('Notification')).length;
  const auditCount  = artifacts.length;

  /* Outcome banner — same heuristic as before, just driven by artifacts. */
  const verdictKind = verdict?.body?.verdict;
  let outcomeBadge, outcomeColor, outcomeHeadline, narrative;
  if (verdictKind === 'sensor_fault') {
    outcomeBadge    = 'FALSE ALARM CLEARED';
    outcomeColor    = 'amber';
    outcomeHeadline = 'False alarm cleared at Cognition';
    narrative       = 'Trigger was sensor drift, not a real thermal event. Booked the sensor for calibration on the next shift and sealed the chain in under 5 min. No ops dispatched, no cooling action.';
  } else if (authReq && authGrant) {
    outcomeBadge    = 'HIGH-RISK ACTION · AUTHORIZED · CONTAINED';
    outcomeColor    = 'red';
    outcomeHeadline = 'High-risk action authorized and contained';
    narrative       = "Initial containment did not hold — inlet temp kept climbing through T+8. Re-scored to HIGH and gated standby coolant loop + workload migration. Ground flight director ack came in inside 90s and brought RACK-07 back in spec.";
  } else {
    outcomeBadge    = 'INCIDENT CONTAINED';
    outcomeColor    = 'green';
    outcomeHeadline = 'Incident contained at the rack';
    narrative       = 'Single-rack thermal anomaly at SAT-23 RACK-07. Diagnosed as radiator-2 micrometeoroid pit at 84% confidence — low risk, no uplink auth required. Adjusted louver-2, opened RACK-07 valve +30%, ramped pump VFD +10%; inlet held at 23.7 °C for 2 min with zero SLA breach.';
  }

  const stats = [
    { label: 'Total response',    value: formatT(flow.totalMinutes),  sub: 'sim time' },
    { label: 'Agents engaged',    value: `${engaged} / ${AGENTS.length}`, sub: `${skipped} intentionally skipped` },
    { label: 'Notifications sent', value: `${notifyCount}`,           sub: notifyCount > 0 ? 'across ops + customer' : 'no channels engaged' },
    { label: 'Audit entries',     value: `${auditCount}`,             sub: archive ? 'WORM sealed' : 'not sealed' },
  ];

  /* Build the chain by dispatching each artifact to its builder. */
  const ctx = { state, flow, allArtifacts: artifacts };
  const chain = [];
  for (const art of artifacts) {
    const key = builderKeyFor(art.name);
    if (!key) continue;
    const step = BUILDERS[key](art, ctx);
    if (step) chain.push(step);
  }

  return {
    flowId:          state.currentFlowId,
    outcomeBadge,
    outcomeColor,
    outcomeHeadline,
    narrative,
    stats,
    chain,
    audit: {
      ticketId:  alarm ? `TKT-${alarm.body.alarmId?.slice(-4) || '0142'}` : 'TKT-0142',
      archiveId: archive?.body?.archiveId || '—',
      sealed:    !!archive,
    },
  };
}

/* Flow completion check — decides when to reveal the post-incident summary. */
export function isFlowComplete(state) {
  const flow = FLOWS[state.currentFlowId];
  if (!flow) return false;
  if (state.firedBeats.length !== flow.beats.length) return false;
  /* Last fired beat's agent must be 'done' (settled), not 'active'. */
  const lastBeatIdx = state.firedBeats[state.firedBeats.length - 1];
  const lastAgent = flow.beats[lastBeatIdx].agent;
  return state.agentStates[lastAgent] === 'done';
}
