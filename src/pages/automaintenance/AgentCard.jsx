function pillText(state) {
  switch (state) {
    case 'active':  return 'Active';
    case 'gate':    return 'Gating';
    case 'done':    return 'Done';
    case 'ghost':   return 'Planned';
    case 'skipped': return 'Skipped';
    default:        return '';
  }
}

/* Format a sim-minutes duration as "Xs" under 1 min, "M:SS" over. */
function formatDuration(simMinutes) {
  if (simMinutes == null || simMinutes < 0) return null;
  const totalSecs = Math.max(0, Math.round(simMinutes * 60));
  if (totalSecs < 60) return `${totalSecs}s`;
  const mm = Math.floor(totalSecs / 60);
  const ss = (totalSecs % 60).toString().padStart(2, '0');
  return `${mm}:${ss}`;
}

/* Format an absolute sim time as T+M:SS. */
function formatTimestamp(simMinutes) {
  if (simMinutes == null || simMinutes < 0) return null;
  const totalSecs = Math.max(0, Math.round(simMinutes * 60));
  const mm = Math.floor(totalSecs / 60);
  const ss = (totalSecs % 60).toString().padStart(2, '0');
  return `T+${mm}:${ss}`;
}

export function AgentCard({ agent, state, cue, skipReason, startedAt, endedAt, simT, onClick }) {
  const safeState = state || 'invisible';
  const clickable = safeState !== 'invisible';
  const bodyText = safeState === 'skipped' ? skipReason : cue;

  /* Timer block: shown for active / gate (live) and done (frozen).
     Excluded for invisible, ghost, skipped. */
  const showTimer = startedAt != null && (safeState === 'active' || safeState === 'gate' || safeState === 'done');
  const live = showTimer && (safeState === 'active' || safeState === 'gate');
  const startStamp = showTimer ? formatTimestamp(startedAt) : null;
  const endStamp = showTimer && safeState === 'done' && endedAt != null ? formatTimestamp(endedAt) : null;
  const duration = !showTimer ? null : (live
    ? formatDuration(Math.max(0, simT - startedAt))
    : formatDuration(endedAt - startedAt));

  return (
    <div
      className={`agent state-${safeState}${clickable ? ' is-clickable' : ''}`}
      data-agent={agent.id}
      onClick={clickable ? (ev) => { ev.stopPropagation(); onClick(agent.id); } : undefined}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : -1}
    >
      <div className="agent__head">
        <div className="agent__name">
          <span className="agent__icon">{agent.icon}</span>
          {agent.label}
        </div>
        {pillText(safeState) && <span className="agent__pill">{pillText(safeState)}</span>}
      </div>
      <div className="agent__cue">{bodyText}</div>
      {showTimer && (
        <div className={`agent__timer${live ? ' agent__timer--live' : ''}`}>
          <span className="agent__timer-dot" />
          <span className="agent__timer-stamps">
            <span className="agent__timer-stamp">{startStamp}</span>
            <span className="agent__timer-arrow">→</span>
            <span className="agent__timer-stamp">{endStamp || (live ? '·' : '—')}</span>
          </span>
          <span className="agent__timer-duration">{duration}</span>
        </div>
      )}
    </div>
  );
}
