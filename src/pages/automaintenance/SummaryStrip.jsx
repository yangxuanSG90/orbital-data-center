import { exportReport } from './reportExport';

export function SummaryStrip({ summary, onExpand, onDismiss }) {
  if (!summary) return null;
  return (
    <div className={`summary-strip summary-strip--${summary.outcomeColor}`}>
      <span className={`summary-strip__badge badge--${summary.outcomeColor}`}>● {summary.outcomeBadge}</span>
      <span className="summary-strip__headline">{summary.outcomeHeadline}</span>
      <span className="summary-strip__stats">
        {summary.stats.slice(0, 3).map((s) => `${s.label} ${s.value}`).join(' · ')}
      </span>
      <button
        className="summary-strip__export"
        onClick={() => exportReport(summary)}
        type="button"
        title="Export report (Markdown)"
      ><span aria-hidden style={{ marginRight: 4 }}>⤓</span>Export</button>
      <button className="summary-strip__expand" onClick={onExpand}>View summary →</button>
      <button className="summary-strip__close" onClick={onDismiss} aria-label="Dismiss">×</button>
    </div>
  );
}
