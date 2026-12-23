import { useMemo } from 'react';
import { INCIDENT_HISTORY, groupIncidents } from './incidentHistory';

/* Compact row used both for the live entry and historical entries. */
function IncidentRow({ entry, live = false, selected = false, onClick }) {
  const handleClick = () => { if (onClick) onClick(entry); };
  return (
    <div
      className={`incident-row${live ? ' incident-row--live' : ''}${selected ? ' is-selected' : ''} sev--${entry.severity}`}
      aria-pressed={onClick ? (selected ? 'true' : 'false') : undefined}
      onClick={handleClick}
      role={onClick || live ? 'button' : undefined}
      tabIndex={onClick || live ? 0 : undefined}
      onKeyDown={(e) => {
        if (!onClick) return;
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(entry); }
      }}
    >
      <span className="incident-row__dot" aria-hidden />
      <span className="incident-row__time">{entry.time}</span>
      <span className={`incident-row__kind kind--${entry.kind}`}>{entry.kind}</span>
      <span className="incident-row__body">
        <span className="incident-row__headline">{entry.headline}</span>
        <span className="incident-row__asset">{entry.dateLabel ? `${entry.dateLabel} · ${entry.asset}` : entry.asset}</span>
      </span>
      <span className={`incident-row__chip chip--${liveOrOutcomeClass(live, entry.outcome)}`}>
        {live ? '● LIVE' : entry.outcome}
      </span>
    </div>
  );
}

function liveOrOutcomeClass(live, outcome) {
  if (live) return 'live';
  switch (outcome) {
    case 'contained':     return 'good';
    case 'auto-resolved': return 'neutral';
    case 'escalated':     return 'crit';
    case 'standby':       return 'warn';
    case 'false alarm':   return 'warn';
    default:              return 'neutral';
  }
}

export function IncidentSidebar({ collapsed, onToggle, liveEntry, onIncidentClick, selectedId }) {
  const groups = useMemo(() => groupIncidents(INCIDENT_HISTORY), []);

  return (
    <aside className={`incident-sidebar${collapsed ? ' is-collapsed' : ''}`}>
      <header className="incident-sidebar__head">
        {!collapsed && (
          <div className="incident-sidebar__title">
            <span className="incident-sidebar__title-main">Operations log</span>
            <span className="incident-sidebar__title-sub">{INCIDENT_HISTORY.length + 1} incidents · last 5 days</span>
          </div>
        )}
        <button
          className="incident-sidebar__toggle"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand operations log' : 'Collapse operations log'}
          title={collapsed ? 'Expand operations log' : 'Collapse operations log'}
        >
          {collapsed ? '»' : '«'}
        </button>
      </header>

      {collapsed ? (
        /* Collapsed rail — just a vertical "OPS LOG" label and a column of
           severity dots so the user still gets a sense of activity density. */
        <div className="incident-sidebar__collapsed-body">
          <div className="incident-sidebar__collapsed-label">OPS&nbsp;LOG</div>
          <div className="incident-sidebar__collapsed-dots">
            {liveEntry && <span className={`incident-dot incident-dot--live sev--${liveEntry.severity}`} />}
            {INCIDENT_HISTORY.slice(0, 14).map(e => (
              <span key={e.id} className={`incident-dot sev--${e.severity}`} title={`${e.ticketId} · ${e.headline}`} />
            ))}
          </div>
        </div>
      ) : (
        <div className="incident-sidebar__scroll">
          {liveEntry && (
            <div className="incident-sidebar__live">
              <div className="incident-sidebar__group-label">Now</div>
              <IncidentRow entry={liveEntry} live selected={selectedId === liveEntry.id} />
            </div>
          )}
          {groups.map((g, gi) => (
            <section key={gi} className="incident-sidebar__group">
              <h4 className="incident-sidebar__group-label">{g.label}</h4>
              {g.rows.map(row => (
                <IncidentRow key={row.id} entry={row} onClick={onIncidentClick} selected={selectedId === row.id} />
              ))}
            </section>
          ))}
          <div className="incident-sidebar__footer">
            <span>Older incidents archived to WORM</span>
          </div>
        </div>
      )}
    </aside>
  );
}
