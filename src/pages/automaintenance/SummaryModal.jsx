import { useEffect, useState } from 'react';
import { exportReport } from './reportExport';

/* The summary modal can only be MINIMIZED (→ strip), never closed.
   Escape and backdrop-click both minimize so the user can always get out of
   the way, but the summary itself stays available via the strip. */
export function SummaryModal({ summary, onMinimize }) {
  /* Per-step expansion. All collapsed by default. */
  const [expandedSet, setExpandedSet] = useState(() => new Set());
  const toggleStep = (i) => {
    setExpandedSet(prev => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i); else next.add(i);
      return next;
    });
  };
  const allOpen = summary ? expandedSet.size === summary.chain.length : false;
  const toggleAll = () => {
    if (!summary) return;
    setExpandedSet(allOpen ? new Set() : new Set(summary.chain.map((_, i) => i)));
  };

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onMinimize(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onMinimize]);

  if (!summary) return null;

  return (
    <div className="summary-backdrop" onClick={onMinimize}>
      <div
        className={`summary-modal summary-modal--${summary.outcomeColor}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-labelledby="summary-headline"
      >
        <header className="summary-modal__head">
          <span className={`summary-modal__badge badge--${summary.outcomeColor}`}>
            ● {summary.outcomeBadge}
          </span>
        </header>

        <div className="summary-modal__body">
          <h2 id="summary-headline" className="summary-modal__headline">{summary.outcomeHeadline}</h2>
          <p className="summary-modal__narrative">{summary.narrative}</p>

          {/* Stats grid */}
          <div className="summary-stats">
            {summary.stats.map((s, i) => (
              <div className="summary-stat" key={i}>
                <div className="summary-stat__label">{s.label}</div>
                <div className="summary-stat__value">{s.value}</div>
                <div className="summary-stat__sub">{s.sub}</div>
              </div>
            ))}
          </div>

          {/* Decision chain — each step is an accordion. Click row to expand. */}
          <div className="summary-chain">
            <div className="summary-section-title">
              Decision chain
              <button
                className="summary-chain__expand-all"
                onClick={toggleAll}
                type="button"
              >{allOpen ? 'Collapse all' : 'Expand all'}</button>
            </div>
            <ol className="summary-chain__list">
              {summary.chain.map((step, i) => {
                const isOpen = expandedSet.has(i);
                const hasDetail = step.expanded && step.expanded.length > 0;
                const stepId = `chain-step-${i}`;
                return (
                  <li className={`summary-chain__step${isOpen ? ' is-open' : ''}`} key={i}>
                    <div className="summary-chain__connector">
                      <div className="summary-chain__dot" />
                      {i < summary.chain.length - 1 && <div className="summary-chain__line" />}
                    </div>
                    <div className="summary-chain__content">
                      <button
                        type="button"
                        className="summary-chain__row"
                        onClick={() => hasDetail && toggleStep(i)}
                        aria-expanded={isOpen}
                        aria-controls={stepId}
                        disabled={!hasDetail}
                      >
                        <div className="summary-chain__row-main">
                          <div className="summary-chain__label">{step.label}</div>
                          <div className="summary-chain__detail">{step.detail}</div>
                          {step.meta && <div className="summary-chain__meta">{step.meta}</div>}
                        </div>
                        {hasDetail && (
                          <span className="summary-chain__caret" aria-hidden>{isOpen ? '▾' : '▸'}</span>
                        )}
                      </button>
                      {hasDetail && isOpen && (
                        <dl id={stepId} className="summary-chain__expanded">
                          {step.expanded.map((row, ri) => (
                            <div className="summary-chain__expanded-row" key={ri}>
                              <dt>{row.label}</dt>
                              <dd>{row.value}</dd>
                            </div>
                          ))}
                        </dl>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Audit ref */}
          <div className="summary-audit">
            <span className="summary-audit__label">AUDIT</span>
            <span className="summary-audit__value">
              Ticket <strong>{summary.audit.ticketId}</strong>
              {' · '}Archive <strong>{summary.audit.archiveId}</strong>
              {' · '}
              {summary.audit.sealed ? <span className="summary-audit__sealed">WORM sealed ✓</span> : 'pending'}
            </span>
          </div>
        </div>

        <footer className="summary-modal__foot">
          <button
            className="summary-btn summary-btn--ghost"
            onClick={() => exportReport(summary)}
            type="button"
          >
            <span aria-hidden style={{ marginRight: 6 }}>⤓</span>Export report
          </button>
          <button
            className="summary-btn summary-btn--primary"
            onClick={onMinimize}
            type="button"
          >Minimize</button>
        </footer>
      </div>
    </div>
  );
}
