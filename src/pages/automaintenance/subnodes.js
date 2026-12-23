/* Subnodes per agent — the tools and sub-agents each main agent coordinates.
   Type:  'tool'      = onboard telemetry/actuator bus or ground-link API.
          'sub-agent' = internal reasoning module the agent orchestrates. */

export const SUBNODES_BY_AGENT = {
  orchestration: [
    { id: 'sn.orch.sm',    type: 'sub-agent', icon: '🧭', label: 'State Machine',      desc: 'Drives flow transitions, parallel tasks, closure conditions', screenshot: { template: 'state-machine-diagram', color: 'indigo' } },
    { id: 'sn.orch.to',    type: 'sub-agent', icon: '⏱',  label: 'Timeout Manager',    desc: 'Tracks SLA windows, escalates on breach',                       screenshot: { template: 'eta-clock',             color: 'amber'  } },
    { id: 'sn.orch.retry', type: 'sub-agent', icon: '↻',  label: 'Retry Engine',       desc: 'Backs off, retries failed beats with policy',                   screenshot: { template: 'python-editor',         color: 'slate'  } },
    { id: 'sn.orch.audit', type: 'tool',      icon: '🧾', label: 'Audit Trail Writer', desc: 'Appends every transition to the flight-data audit log',         screenshot: { template: 'audit-log',             color: 'slate'  } },
  ],

  safety_auth: [
    { id: 'sn.auth.risk',     type: 'sub-agent', icon: '⚖️', label: 'Risk Tier Evaluator', desc: 'Scores proposed actions against policy thresholds',      screenshot: { template: 'risk-tier-badge',     color: 'red'    } },
    { id: 'sn.auth.custplat', type: 'tool',      icon: '🌐', label: 'Tenant Console API',  desc: 'Posts authorisation requests to tenant console',         screenshot: { template: 'customer-portal-web', color: 'teal'   } },
    { id: 'sn.auth.mgr',      type: 'tool',      icon: '📲', label: 'Ground NOC Pager',    desc: 'On-call push to Ground Flight Director with action ack', screenshot: { template: 'chat-im',             color: 'pager'  } },
    { id: 'sn.auth.rules',    type: 'sub-agent', icon: '📜', label: 'Escalation Rules',    desc: 'Picks approval chain based on action class',             screenshot: { template: 'rules-yaml',          color: 'slate'  } },
    { id: 'sn.auth.audit',    type: 'tool',      icon: '🔏', label: 'Auth Chain Writer',   desc: 'Records who approved what, when, on what evidence',      screenshot: { template: 'audit-log',           color: 'slate'  } },
  ],

  event_sensing: [
    { id: 'sn.sense.bms',    type: 'tool',      icon: '🌡',  label: 'MEMS Telemetry Bus',  desc: 'Streams rack inlet temp, coolant flow, pressure',       screenshot: { template: 'bms-stream',            color: 'red'    } },
    { id: 'sn.sense.ba',     type: 'tool',      icon: '🛰',  label: 'Avionics Event Feed', desc: 'Onboard telemetry bus events (CAN/SpaceWire)',          screenshot: { template: 'bms-panel',             color: 'blue'   } },
    { id: 'sn.sense.power',  type: 'tool',      icon: '⚡',  label: 'Power Bus Monitor',   desc: 'PDU / battery SoC / solar array generation state',      screenshot: { template: 'power-distribution',    color: 'amber'  } },
    { id: 'sn.sense.sec',    type: 'tool',      icon: '🚨',  label: 'Hull & SEU Monitor',  desc: 'Piezo impact strips + single-event upset counters',     screenshot: { template: 'list-security-events',  color: 'red'    } },
    { id: 'sn.sense.hall3d', type: 'tool',      icon: '🏗',  label: 'Module · 3D Thermal', desc: 'Isometric bay render · rack-level thermal ramp',        screenshot: { template: 'hall-3d',               color: 'red'    } },
    { id: 'sn.sense.dedup',  type: 'sub-agent', icon: '🧹',  label: 'Dedup Engine',        desc: 'Collapses duplicate alarms · emits detection table',    screenshot: { template: 'detection-table',       color: 'red'    } },
    { id: 'sn.sense.locate', type: 'sub-agent', icon: '📍',  label: 'Location Resolver',   desc: 'Maps sensor IDs to sat / bay / rack / unit',            screenshot: { template: 'map-pin',               color: 'indigo' } },
    { id: 'sn.sense.analyze',type: 'sub-agent', icon: '📐',  label: 'Signal Analyzer',     desc: 'Multi-line analytics · raw / z-score / dT/dt / ρ',      screenshot: { template: 'multivariate-analysis', color: 'indigo' } },
  ],

  status_verify: [
    { id: 'sn.verify.live',    type: 'tool',      icon: '🌡', label: 'Live Telemetry Bus', desc: 'Pulls current readings on the affected metrics',      screenshot: { template: 'bms-stream',         color: 'red'   } },
    { id: 'sn.verify.trend',   type: 'sub-agent', icon: '📈', label: 'Trend Calculator',   desc: 'Pre- vs post-intervention overlay · sustained band',  screenshot: { template: 'trend-comparison',   color: 'green' } },
    { id: 'sn.verify.rack2d',  type: 'tool',      icon: '🗄', label: 'Rack · 2D Profile',  desc: 'Per-unit inlet / outlet / Tj on the affected rack',   screenshot: { template: 'rack-hall-2d',       color: 'green' } },
    { id: 'sn.verify.photo',   type: 'tool',      icon: '📷', label: 'Radiator IR Strip',  desc: 'Pulls post-action infrared capture from RAD-2 array', screenshot: { template: 'evidence-tile-grid', color: 'amber' } },
    { id: 'sn.verify.manual',  type: 'tool',      icon: '🗣', label: 'Ground NOC Confirm', desc: 'Ops chat channel for optional ground verification',   screenshot: { template: 'chat-im',            color: 'ops'   } },
    { id: 'sn.verify.sustain', type: 'sub-agent', icon: '⏳', label: 'Sustain Checker',    desc: 'PASS/FAIL verdict · sustained-time radial · evidence',screenshot: { template: 'verify-card',        color: 'green' } },
  ],

  diagnosis: [
    { id: 'sn.diag.neighbor', type: 'tool',      icon: '🔗', label: 'Neighbor Sensor Query', desc: 'query_neighbors(rack, radius) — adjacent MEMS nodes',  screenshot: { template: 'node-graph',            color: 'blue'   } },
    { id: 'sn.diag.trend',    type: 'sub-agent', icon: '📈', label: 'Trend Analyzer',        desc: 'Analyses 8-min window for monotonic rise / spike',     screenshot: { template: 'bms-stream',            color: 'red'    } },
    { id: 'sn.diag.drift',    type: 'tool',      icon: '📚', label: 'SEU & Drift DB',        desc: 'get_drift_history(sensor_id) — calibration & SEU log', screenshot: { template: 'sql-query',             color: 'slate'  } },
    { id: 'sn.diag.pattern',  type: 'sub-agent', icon: '🧠', label: 'Pattern Library',       desc: 'Matches symptoms against 142 orbital fault patterns',  screenshot: { template: 'list-pattern-cards',    color: 'indigo' } },
    { id: 'sn.diag.rules',    type: 'sub-agent', icon: '📜', label: 'Rules Engine',          desc: 'Evaluates declarative diagnosis rules · fired tree',   screenshot: { template: 'rules-evaluation-tree', color: 'slate'  } },
    { id: 'sn.diag.analyze',  type: 'sub-agent', icon: '📐', label: 'Multivariate Analyzer', desc: 'Cross-signal trend analysis · z-score / dT/dt / ρ',    screenshot: { template: 'multivariate-analysis', color: 'indigo' } },
    { id: 'sn.diag.thermal',  type: 'tool',      icon: '🌋', label: 'IR Imaging Pipeline',   desc: 'analyze_thermal(frame) — radiator IR strip analysis',  screenshot: { template: 'thermal-image',         color: 'red'    } },
    { id: 'sn.diag.conf',     type: 'sub-agent', icon: '🎯', label: 'Confidence Scorer',     desc: 'Produces verdict confidence (0–1)',                    screenshot: { template: 'confidence-meter',      color: 'green'  } },
  ],

  impact: [
    { id: 'sn.imp.cust',   type: 'tool',      icon: '👥', label: 'Tenant Lookup',       desc: 'get_tenants_at(rack) — affected workloads',            screenshot: { template: 'list-tickets',          color: 'teal'   } },
    { id: 'sn.imp.sla',    type: 'tool',      icon: '📋', label: 'SLA Resolver',        desc: 'resolve_sla(tenant) — current commitments',            screenshot: { template: 'kpi-tiles',             color: 'teal'   } },
    { id: 'sn.imp.topo',   type: 'tool',      icon: '🕸', label: 'Redundancy Topology', desc: 'get_topology(sat) — N+1 / 2N radiator & loop state',   screenshot: { template: 'redundancy-strip',      color: 'indigo' } },
    { id: 'sn.imp.nodal',  type: 'tool',      icon: '🧬', label: 'System · 1D Nodal',   desc: 'Cooling-loop topology · downstream deps on hot path',  screenshot: { template: 'system-nodal-1d',       color: 'blue'   } },
    { id: 'sn.imp.cfd',    type: 'tool',      icon: '🌋', label: 'Thermal Field Sim',   desc: 'Bay-level thermal distribution — high-fidelity',       screenshot: { template: 'cfd-airflow-field',     color: 'red'    } },
    { id: 'sn.imp.orbit',  type: 'tool',      icon: '⚡', label: 'Orbit Load Model',    desc: 'Orbital power + thermal-load trajectory simulation',   screenshot: { template: 'orbit-load-chart', color: 'amber'  } },
    { id: 'sn.imp.hybrid', type: 'sub-agent', icon: '🧪', label: 'Surrogate Model',     desc: 'Fuses 1D nodal + thermal field + orbit model',         screenshot: { template: 'surrogate-blend',       color: 'indigo' } },
    { id: 'sn.imp.load',   type: 'sub-agent', icon: '📊', label: 'Load Calculator',     desc: 'Computes load_rate, headroom, projected breach time',  screenshot: { template: 'confidence-meter',      color: 'amber'  } },
    { id: 'sn.imp.deps',   type: 'sub-agent', icon: '🔀', label: 'Dependency Walker',   desc: 'Walks intra-sat and cross-sat workload dependencies',  screenshot: { template: 'dependency-tree',       color: 'blue'   } },
  ],

  planning: [
    { id: 'sn.plan.lib',      type: 'tool',      icon: '📖', label: 'EOP Library',        desc: 'match_eop(verdict, impact) — selects starting plan', screenshot: { template: 'list-eop-tree',   color: 'teal'   } },
    { id: 'sn.plan.risk',     type: 'sub-agent', icon: '⚠️', label: 'Risk Scorer',        desc: 'Assigns risk tier; flags need for authorisation',    screenshot: { template: 'risk-tier-badge', color: 'amber'  } },
    { id: 'sn.plan.decomp',   type: 'sub-agent', icon: '🪓', label: 'Task Decomposer',    desc: 'Breaks EOP into ordered task graph with deps',       screenshot: { template: 'dag-task-graph',  color: 'indigo' } },
    { id: 'sn.plan.branch',   type: 'sub-agent', icon: '🌿', label: 'Branch Generator',   desc: 'Authors conditional branches for verify-fail',       screenshot: { template: 'decision-tree',   color: 'green'  } },
    { id: 'sn.plan.rollback', type: 'sub-agent', icon: '↩',  label: 'Rollback Generator', desc: 'Generates inverse effector actions per task',        screenshot: { template: 'rollback-stack',  color: 'red'    } },
  ],

  dispatch: [
    { id: 'sn.disp.roster', type: 'tool',      icon: '🗓', label: 'Actuator Registry',  desc: 'list_effectors(bay) — online louvers, valves, pumps', screenshot: { template: 'list-roster',       color: 'teal'   } },
    { id: 'sn.disp.inv',    type: 'tool',      icon: '🧰', label: 'Spare Capacity DB',  desc: 'check_spares(sat) — standby pumps & redundant rails', screenshot: { template: 'list-inventory',    color: 'slate'  } },
    { id: 'sn.disp.keys',   type: 'tool',      icon: '🔑', label: 'Bus Lock Manager',   desc: 'acquire_lock(bus) — exclusive actuator command token',screenshot: { template: 'list-inventory',    color: 'amber'  } },
    { id: 'sn.disp.tools',  type: 'tool',      icon: '🔧', label: 'Effector Catalog',   desc: 'Resolves required actuators per EOP step',            screenshot: { template: 'list-inventory',    color: 'slate'  } },
    { id: 'sn.disp.eta',    type: 'sub-agent', icon: '⏲', label: 'Actuation Timer',    desc: 'Estimates slew and ramp time per effector',           screenshot: { template: 'eta-clock',         color: 'indigo' } },
    { id: 'sn.disp.run',    type: 'sub-agent', icon: '📋', label: 'Command Compiler',   desc: 'Compiles effector runsheet (actuators · locks · ETA)',screenshot: { template: 'dispatch-runsheet', color: 'teal'   } },
  ],

  execution: [
    { id: 'sn.exec.bms',    type: 'tool',      icon: '🎛', label: 'Thermal Bus API',     desc: 'set_louver, set_pump_vfd — signed bus commands',   screenshot: { template: 'bms-control-grid',       color: 'red'    } },
    { id: 'sn.exec.pump',   type: 'tool',      icon: '❄️', label: 'Pump VFD Controller', desc: 'ramp_pump, trim_loop — primary coolant loop',      screenshot: { template: 'precision-ac-panel',     color: 'blue'   } },
    { id: 'sn.exec.damper', type: 'tool',      icon: '🪟', label: 'Valve & Louver Ctrl', desc: 'set_valve(rack_id, pct) — radiator/rack flow',     screenshot: { template: 'damper-percent-strip',   color: 'amber'  } },
    { id: 'sn.exec.door',   type: 'tool',      icon: '🚪', label: 'Bypass Isolation',    desc: 'Reads coolant manifold isolation valve state',     screenshot: { template: 'kpi-tiles',              color: 'slate'  } },
    { id: 'sn.exec.field',  type: 'tool',      icon: '📸', label: 'Telemetry Ack Feed',  desc: 'confirm_action(effector_id) — closed-loop proof',  screenshot: { template: 'chat-im',                color: 'ops'    } },
    { id: 'sn.exec.rb',     type: 'sub-agent', icon: '🛡', label: 'Rollback Arm',        desc: 'Pre-arms rollback path before action executes',    screenshot: { template: 'rollback-stack',         color: 'red'    } },
    { id: 'sn.exec.mon',    type: 'sub-agent', icon: '📺', label: 'Execution Monitor',   desc: 'Live task-graph view · per-node status / elapsed', screenshot: { template: 'dag-task-graph-runtime', color: 'indigo' } },
  ],

  ticketing: [
    { id: 'sn.tkt.db',     type: 'tool',      icon: '💾', label: 'Incident Log DB',    desc: 'create_ticket, update_ticket — system of record',   screenshot: { template: 'list-tickets',               color: 'ticket' } },
    { id: 'sn.tkt.tmpl',   type: 'sub-agent', icon: '📝', label: 'Template Engine',    desc: 'Renders ticket body from alarm + diagnosis + plan', screenshot: { template: 'template-form',              color: 'slate'  } },
    { id: 'sn.tkt.assign', type: 'sub-agent', icon: '👤', label: 'Assignment Engine',  desc: 'Assigns ground flight-controller owner on shift',   screenshot: { template: 'list-roster',                color: 'teal'   } },
    { id: 'sn.tkt.time',   type: 'sub-agent', icon: '⏱', label: 'Lifecycle Tracker',  desc: 'Ticket timeline · open → enrichments → seal',       screenshot: { template: 'ticket-enrichment-timeline', color: 'ticket' } },
  ],

  notification: [
    { id: 'sn.notify.ops',    type: 'tool',      icon: '💬', label: 'Ground NOC Chat',   desc: 'Primary flight-ops channel push',              screenshot: { template: 'chat-im',             color: 'ops'    } },
    { id: 'sn.notify.pager',  type: 'tool',      icon: '🔔', label: 'On-Call Pager API', desc: 'Flight director / thermal engineer alerts',    screenshot: { template: 'chat-im',             color: 'pager'  } },
    { id: 'sn.notify.portal', type: 'tool',      icon: '🪶', label: 'Tenant Feed API',   desc: 'Tenant-facing status webhook push',            screenshot: { template: 'chat-im',             color: 'portal' } },
    { id: 'sn.notify.cust',   type: 'tool',      icon: '🌐', label: 'Tenant Console',    desc: 'Posts to tenant-visible incident status page', screenshot: { template: 'customer-portal-web', color: 'teal'   } },
    { id: 'sn.notify.sms',    type: 'tool',      icon: '📨', label: 'SMS Relay',         desc: 'Fallback text alert for high-severity events', screenshot: { template: 'chat-sms',            color: 'slate'  } },
    { id: 'sn.notify.voice',  type: 'tool',      icon: '📞', label: 'Voice Uplink',      desc: 'Automated voice bridge for P1 escalations',    screenshot: { template: 'chat-voice',          color: 'red'    } },
    { id: 'sn.notify.tmpl',   type: 'sub-agent', icon: '🖋', label: 'Template Engine',   desc: 'Selects template by event class + audience',   screenshot: { template: 'template-form',       color: 'slate'  } },
    { id: 'sn.notify.aud',    type: 'sub-agent', icon: '🎯', label: 'Audience Selector', desc: 'Picks recipients per SLA + impact assessment', screenshot: { template: 'list-tickets',        color: 'teal'   } },
  ],

  archiving: [
    { id: 'sn.arc.doc',    type: 'tool',      icon: '📄', label: 'Flight Log Store',    desc: 'Persists ticket + verdicts + EOP plans',        screenshot: { template: 'formal-report',      color: 'slate' } },
    { id: 'sn.arc.ev',     type: 'tool',      icon: '🗃', label: 'Evidence Store',      desc: 'Stores IR frames, MEMS traces, piezo logs',     screenshot: { template: 'evidence-tile-grid', color: 'amber' } },
    { id: 'sn.arc.kpi',    type: 'sub-agent', icon: '📐', label: 'KPI Aggregator',      desc: 'Updates sensor-health, MTTR, SLA counters',     screenshot: { template: 'kpi-tiles',          color: 'green' } },
    { id: 'sn.arc.idx',    type: 'sub-agent', icon: '🔖', label: 'Index Writer',        desc: 'Builds searchable index across downlink logs',  screenshot: { template: 'sql-query',          color: 'slate' } },
    { id: 'sn.arc.follow', type: 'sub-agent', icon: '✏️', label: 'Follow-up Generator', desc: 'Produces post-incident inspection tasks',       screenshot: { template: 'list-tickets',       color: 'teal'  } },
  ],
};
