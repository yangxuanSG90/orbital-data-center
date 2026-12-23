/* Catalog of every registered SVG template, grouped by cluster, plus
   per-template default palette. Keep in sync with SubnodeScreenshot.jsx. */

export const CATALOG = [
  { cluster: 'chat',      templates: ['chat-im', 'chat-sms', 'chat-voice'] },
  { cluster: 'list',      templates: ['list-tickets', 'list-roster', 'list-inventory', 'list-eop-tree', 'list-pattern-cards', 'list-security-events', 'dispatch-runsheet', 'detection-table'] },
  { cluster: 'sensor',    templates: ['bms-stream', 'bms-panel', 'power-distribution', 'orbit-load-chart', 'trend-comparison', 'multivariate-analysis'] },
  { cluster: 'cognition', templates: ['confidence-meter', 'risk-tier-badge', 'eta-clock', 'dag-task-graph', 'decision-tree', 'rollback-stack', 'dag-task-graph-runtime', 'verify-card', 'state-machine-diagram', 'surrogate-blend', 'rules-evaluation-tree'] },
  { cluster: 'control',   templates: ['precision-ac-panel', 'damper-percent-strip', 'bms-control-grid'] },
  { cluster: 'code',      templates: ['python-editor', 'rules-yaml', 'sql-query'] },
  { cluster: 'document',  templates: ['audit-log', 'formal-report', 'template-form', 'ticket-enrichment-timeline'] },
  { cluster: 'spatial',   templates: ['node-graph', 'dependency-tree', 'thermal-image', 'evidence-tile-grid', 'map-pin', 'cfd-airflow-field'] },
  { cluster: 'dashboard', templates: ['kpi-tiles', 'customer-portal-web', 'redundancy-strip'] },
  { cluster: 'cooling',   templates: ['hall-3d', 'rack-hall-2d', 'system-nodal-1d'] },
];

export const NEW_TEMPLATES = new Set([
  'dispatch-runsheet', 'detection-table',
  'orbit-load-chart', 'trend-comparison',
  'dag-task-graph-runtime', 'verify-card', 'state-machine-diagram', 'surrogate-blend', 'rules-evaluation-tree',
  'ticket-enrichment-timeline', 'cfd-airflow-field', 'redundancy-strip',
  'multivariate-analysis',
]);

/* Default palette per template — matches how each is typically wired in subnodes.js. */
export const DEFAULT_COLOR = {
  'chat-im': 'ops', 'chat-sms': 'slate', 'chat-voice': 'red',
  'list-tickets': 'ticket', 'list-roster': 'teal', 'list-inventory': 'slate',
  'list-eop-tree': 'teal', 'list-pattern-cards': 'indigo', 'list-security-events': 'red',
  'dispatch-runsheet': 'teal', 'detection-table': 'red',
  'bms-stream': 'red', 'bms-panel': 'blue', 'power-distribution': 'amber',
  'orbit-load-chart': 'amber', 'trend-comparison': 'green', 'multivariate-analysis': 'indigo',
  'confidence-meter': 'green', 'risk-tier-badge': 'red', 'eta-clock': 'indigo',
  'dag-task-graph': 'indigo', 'decision-tree': 'green', 'rollback-stack': 'red',
  'dag-task-graph-runtime': 'indigo', 'verify-card': 'green', 'state-machine-diagram': 'indigo',
  'surrogate-blend': 'indigo', 'rules-evaluation-tree': 'slate',
  'precision-ac-panel': 'blue', 'damper-percent-strip': 'amber', 'bms-control-grid': 'red',
  'python-editor': 'slate', 'rules-yaml': 'slate', 'sql-query': 'slate',
  'audit-log': 'slate', 'formal-report': 'slate', 'template-form': 'slate',
  'ticket-enrichment-timeline': 'ticket',
  'node-graph': 'indigo', 'dependency-tree': 'blue', 'thermal-image': 'red',
  'evidence-tile-grid': 'amber', 'map-pin': 'indigo', 'cfd-airflow-field': 'red',
  'kpi-tiles': 'green', 'customer-portal-web': 'teal', 'redundancy-strip': 'indigo',
  'hall-3d': 'red', 'rack-hall-2d': 'green', 'system-nodal-1d': 'blue',
};
