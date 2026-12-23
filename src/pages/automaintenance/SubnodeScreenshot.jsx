/* Router for SVG screenshot templates.
   Each subnode declares `screenshot: { template: '<key>', color: '<palette>' }`
   in subnodes.js. This file maps the template key → component and renders.

   All 34 templates are now v2 (800×600, 4:3 aspect — real-app proportions).
   v1 templates (200×100, 2:1) are kept in templates/ as a fallback. */

import { paletteFor } from './templates/_shared';

/* v2 templates (800×600, 4:3) — all 34 */
import { ChatIM, ChatSMS, ChatVoice } from './templates/chat';
import {
  ListTickets, ListRoster, ListInventory, ListEopTree,
  ListPatternCards, ListSecurityEvents,
  DispatchRunsheet, DetectionTable,
} from './templates/list';
import {
  BmsStream, BmsPanel, PowerDistribution,
  OrbitLoadChart, TrendComparison, MultivariateAnalysis,
} from './templates/sensor';
import {
  ConfidenceMeter, RiskTierBadge, EtaClock,
  DagTaskGraph, DecisionTree, RollbackStack,
  DagTaskGraphRuntime, VerifyCard, StateMachineDiagram, SurrogateBlend, RulesEvaluationTree,
} from './templates/cognition';
import { PrecisionAcPanel, DamperPercentStrip, BmsControlGrid } from './templates/control';
import { PythonEditor, RulesYaml, SqlQuery } from './templates/code';
import { AuditLog, FormalReport, TemplateForm, TicketEnrichmentTimeline } from './templates/document';
import {
  NodeGraph, DependencyTree, ThermalImage,
  EvidenceTileGrid, MapPin,
  CfdAirflowField,
} from './templates/spatial';
import { KpiTiles, CustomerPortalWeb, RedundancyStrip } from './templates/dashboard';
/* Snapshot fallbacks for 3D / 2D / 1D thermal views. */

export const TEMPLATES = {
  /* chat */
  'chat-im':                ChatIM,
  'chat-sms':               ChatSMS,
  'chat-voice':             ChatVoice,
  /* list */
  'list-tickets':           ListTickets,
  'list-roster':            ListRoster,
  'list-inventory':         ListInventory,
  'list-eop-tree':          ListEopTree,
  'list-pattern-cards':     ListPatternCards,
  'list-security-events':   ListSecurityEvents,
  /* sensor */
  'bms-stream':             BmsStream,
  'bms-panel':              BmsPanel,
  'power-distribution':     PowerDistribution,
  /* cognition */
  'confidence-meter':       ConfidenceMeter,
  'risk-tier-badge':        RiskTierBadge,
  'eta-clock':              EtaClock,
  'dag-task-graph':         DagTaskGraph,
  'decision-tree':          DecisionTree,
  'rollback-stack':         RollbackStack,
  /* control */
  'precision-ac-panel':     PrecisionAcPanel,
  'damper-percent-strip':   DamperPercentStrip,
  'bms-control-grid':       BmsControlGrid,
  /* code */
  'python-editor':          PythonEditor,
  'rules-yaml':             RulesYaml,
  'sql-query':              SqlQuery,
  /* document */
  'audit-log':              AuditLog,
  'formal-report':          FormalReport,
  'template-form':          TemplateForm,
  /* spatial */
  'node-graph':             NodeGraph,
  'dependency-tree':        DependencyTree,
  'thermal-image':          ThermalImage,
  'evidence-tile-grid':     EvidenceTileGrid,
  'map-pin':                MapPin,
  /* dashboard */
  'kpi-tiles':              KpiTiles,
  'customer-portal-web':    CustomerPortalWeb,
  /* cooling-view snapshots (sat-23: dropped, fall back to closest match) */
  'hall-3d':                ThermalImage,
  'rack-hall-2d':           BmsPanel,
  'system-nodal-1d':        NodeGraph,
  /* new 12 templates for v2 agent spec */
  'dispatch-runsheet':       DispatchRunsheet,
  'detection-table':         DetectionTable,
  'orbit-load-chart':   OrbitLoadChart,
  'trend-comparison':        TrendComparison,
  'dag-task-graph-runtime':  DagTaskGraphRuntime,
  'verify-card':             VerifyCard,
  'state-machine-diagram':   StateMachineDiagram,
  'surrogate-blend':         SurrogateBlend,
  'rules-evaluation-tree':   RulesEvaluationTree,
  'ticket-enrichment-timeline': TicketEnrichmentTimeline,
  'cfd-airflow-field':       CfdAirflowField,
  'redundancy-strip':        RedundancyStrip,
  'multivariate-analysis':   MultivariateAnalysis,
};

/* All templates are v2 (4:3 aspect). */
const V2_KEYS = new Set(Object.keys(TEMPLATES));

export function SubnodeScreenshot({ template, color, variant = 'done', onZoom }) {
  const Comp = TEMPLATES[template] || ListTickets;
  const palette = paletteFor(color);
  const isV2 = V2_KEYS.has(template);
  return (
    <div
      className={`subnode-shot subnode-shot--${variant}${isV2 ? ' subnode-shot--v2' : ''}${onZoom ? ' is-zoomable' : ''}`}
      data-template={template}
      data-color={color}
      onClick={onZoom ? (e) => { e.stopPropagation(); onZoom(); } : undefined}
      role={onZoom ? 'button' : undefined}
      tabIndex={onZoom ? 0 : undefined}
      aria-label={onZoom ? `Zoom ${template}` : undefined}
    >
      <Comp accent={palette.accent} light={palette.light} variant={variant} color={color} />
      {onZoom && (
        <span className="subnode-shot__zoom-hint" aria-hidden="true">⛶</span>
      )}
    </div>
  );
}
