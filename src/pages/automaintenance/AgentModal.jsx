import { useEffect } from 'react';
import { AGENT_BY_ID, LAYERS, formatT } from './autoMaintenanceData';
import { ArtifactRenderer } from './ArtifactRenderer';
import { SubnodeGrid } from './SubnodeGrid';

function stateLabel(state) {
  switch (state) {
    case 'invisible': return 'Pre-planned';
    case 'ghost':     return 'Planned';
    case 'active':    return 'Active';
    case 'gate':      return 'Gating (Authorisation)';
    case 'done':      return 'Done';
    case 'skipped':   return 'Skipped';
    default:          return state;
  }
}

export function AgentModal({
  agentId, state, cue, skipReason, lastArtifact, lastArtifactT,
  prevAgentId, nextAgentId, onPrev, onNext, onClose,
}) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft' && prevAgentId) onPrev();
      else if (e.key === 'ArrowRight' && nextAgentId) onNext();
    };
    if (agentId) document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [agentId, onClose, onPrev, onNext, prevAgentId, nextAgentId]);

  if (!agentId) return null;
  const agent = AGENT_BY_ID[agentId];
  if (!agent) return null;
  const layer = LAYERS.find(l => l.id === agent.layer);

  const prevAgent = prevAgentId ? AGENT_BY_ID[prevAgentId] : null;
  const nextAgent = nextAgentId ? AGENT_BY_ID[nextAgentId] : null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <button
        className="modal-nav modal-nav--prev"
        onClick={(e) => { e.stopPropagation(); onPrev(); }}
        disabled={!prevAgent}
        aria-label={prevAgent ? `Previous: ${prevAgent.label}` : 'No previous agent'}
        title={prevAgent ? `← ${prevAgent.label}` : ''}
      >
        <span className="modal-nav__arrow" aria-hidden="true">‹</span>
        {prevAgent && (
          <span className="modal-nav__label">
            <span className="modal-nav__hint">PREVIOUS</span>
            <span className="modal-nav__name">
              <span className="modal-nav__icon">{prevAgent.icon}</span>
              {prevAgent.label}
            </span>
          </span>
        )}
      </button>

      <div
        className={`modal modal--${state}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-labelledby="agent-modal-title"
      >
        <div className="modal__head">
          <div className="modal__head-left">
            <span className="modal__icon">{agent.icon}</span>
            <div>
              <div className="modal__layer">{layer?.name} layer</div>
              <h2 id="agent-modal-title" className="modal__title">{agent.label}</h2>
            </div>
          </div>
          <div className="modal__head-right">
            <span className={`modal__state-pill state-${state}`}>{stateLabel(state)}</span>
            <button className="modal__close" onClick={onClose} aria-label="Close">×</button>
          </div>
        </div>

        <div className="modal__body">
          <section className="modal__section">
            <div className="modal__section-title">Role</div>
            <p className="modal__role">{agent.role}</p>
          </section>

          <SubnodeGrid agentId={agentId} agentState={state} />

          {state === 'skipped' ? (
            <section className="modal__section">
              <div className="modal__section-title">Why skipped</div>
              <p className="modal__cue">{skipReason || '(not specified)'}</p>
            </section>
          ) : (state === 'invisible' || state === 'ghost') ? (
            <section className="modal__section">
              <div className="modal__section-title">Status</div>
              <p className="modal__cue modal__cue--ghost">
                {state === 'invisible'
                  ? 'Not yet considered by the workflow.'
                  : 'Planned. Awaiting execution.'}
              </p>
            </section>
          ) : (
            <section className="modal__section">
              <div className="modal__section-title">Current activity</div>
              <p className="modal__cue">{cue || '(no cue)'}</p>
            </section>
          )}

          {lastArtifact && (
            <section className="modal__section">
              <div className="modal__section-title">
                Most recent artifact
                <span className="modal__section-meta">
                  {lastArtifact.name} · {formatT(lastArtifactT)}
                </span>
              </div>
              <div className="modal__artifact">
                <ArtifactRenderer body={lastArtifact.body} />
              </div>
            </section>
          )}
        </div>
      </div>

      <button
        className="modal-nav modal-nav--next"
        onClick={(e) => { e.stopPropagation(); onNext(); }}
        disabled={!nextAgent}
        aria-label={nextAgent ? `Next: ${nextAgent.label}` : 'No next agent'}
        title={nextAgent ? `${nextAgent.label} →` : ''}
      >
        {nextAgent && (
          <span className="modal-nav__label">
            <span className="modal-nav__hint">NEXT</span>
            <span className="modal-nav__name">
              <span className="modal-nav__icon">{nextAgent.icon}</span>
              {nextAgent.label}
            </span>
          </span>
        )}
        <span className="modal-nav__arrow" aria-hidden="true">›</span>
      </button>
    </div>
  );
}
