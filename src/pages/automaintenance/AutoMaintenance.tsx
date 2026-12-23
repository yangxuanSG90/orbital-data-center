/* eslint-disable @typescript-eslint/ban-ts-comment, react-hooks/cascading-renders */
// @ts-nocheck
// Autonomous maintenance workflow view (bridges untyped .jsx/.js sub-modules).
import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FLOWS, formatT } from './autoMaintenanceData';
import { useRunner } from './useRunner';
import { Stage } from './Stage';
import { ArtifactStream } from './ArtifactStream';
import { Timeline } from './Timeline';
import { Popup } from './Popup';
import { AgentModal } from './AgentModal';
import { SummaryModal } from './SummaryModal';
import { SummaryStrip } from './SummaryStrip';
import { summarizeFlow, isFlowComplete } from './summarizeFlow';
import { ErrorBoundary } from './ErrorBoundary';
import { IncidentSidebar } from './IncidentSidebar';
import { LIVE_INCIDENT_BY_FLOW } from './incidentHistory';
import './automaintenance.css';

const BOTTOMBAR_STORAGE_KEY = 'orbitaldc.automaintenance.bottombar.collapsed.v1';
const SIDEBAR_STORAGE_KEY   = 'orbitaldc.automaintenance.sidebar.collapsed.v1';
const SUMMARY_HIDDEN = 'hidden';
const SUMMARY_MODAL  = 'modal';
const SUMMARY_STRIP  = 'strip';
const REVEAL_DELAY_MS = 1800;

export function AutoMaintenance() {
  const { state, actions } = useRunner('A');
  const navigate = useNavigate();
  const { id } = useParams();

  /* Autoplay on mount. Depend on actions.play (stable via useCallback inside
     useRunner), NOT on actions itself — the runner returns a fresh `actions`
     object literal every render, which would re-fire this effect every render
     and infinite-loop. */
  useEffect(() => {
    actions.play();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actions.play]);

  const [popup, setPopup] = useState(null);
  const [modalAgentId, setModalAgentId] = useState(null);
  /* Default first-time view: both panels collapsed so the agent stage gets
     full canvas width. Once the user toggles a panel its choice persists
     via localStorage; only the no-storage fallback defaults to collapsed. */
  const [bottomCollapsed, setBottomCollapsed] = useState(() => {
    try {
      const v = localStorage.getItem(BOTTOMBAR_STORAGE_KEY);
      return v === null ? true : v === '1';
    }
    catch { return true; }
  });
  useEffect(() => {
    try { localStorage.setItem(BOTTOMBAR_STORAGE_KEY, bottomCollapsed ? '1' : '0'); }
    catch { /* ignore */ }
  }, [bottomCollapsed]);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      const v = localStorage.getItem(SIDEBAR_STORAGE_KEY);
      return v === null ? true : v === '1';
    }
    catch { return true; }
  });
  useEffect(() => {
    try { localStorage.setItem(SIDEBAR_STORAGE_KEY, sidebarCollapsed ? '1' : '0'); }
    catch { /* ignore */ }
  }, [sidebarCollapsed]);

  const onEdgeClick = useCallback((edge, ev) => {
    const flow = FLOWS[state.currentFlowId];
    let beat = null;
    for (let i = state.firedBeats.length - 1; i >= 0; i--) {
      const b = flow.beats[state.firedBeats[i]];
      if (b.agent === edge.to && b.edge && b.edge.from === edge.from && b.edge.to === edge.to) {
        beat = b; break;
      }
    }
    if (!beat) {
      for (let i = state.firedBeats.length - 1; i >= 0; i--) {
        const b = flow.beats[state.firedBeats[i]];
        if (b.agent === edge.to) { beat = b; break; }
      }
    }
    const rect = ev.target.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const data = {
      title: edge.label || 'Edge',
      body: beat && beat.artifact
        ? JSON.stringify(beat.artifact.body, null, 2)
        : '(no artifact payload — control signal only)',
      meta: `${edge.from} → ${edge.to}${beat && beat.artifact ? '  ·  ' + beat.artifact.name : ''}`,
      x: 0, y: 0,
    };
    requestAnimationFrame(() => {
      const pw = 360, ph = 320;
      const x = Math.min(window.innerWidth - pw - 12, Math.max(12, cx - pw / 2));
      const y = Math.min(window.innerHeight - ph - 12, Math.max(12, cy - ph - 8));
      setPopup({ ...data, x, y });
    });
  }, [state.currentFlowId, state.firedBeats]);

  const onAgentClick = useCallback((agentId) => {
    actions.pause();
    setModalAgentId(agentId);
  }, [actions]);

  const lastArtifactForAgent = (() => {
    if (!modalAgentId) return null;
    const flow = FLOWS[state.currentFlowId];
    for (let i = state.firedBeats.length - 1; i >= 0; i--) {
      const beatIdx = state.firedBeats[i];
      const b = flow.beats[beatIdx];
      if (b.agent === modalAgentId && b.artifact) {
        return { artifact: b.artifact, t: b.t };
      }
    }
    return null;
  })();

  const { prevAgentId, nextAgentId } = (() => {
    if (!modalAgentId) return { prevAgentId: null, nextAgentId: null };
    const flow = FLOWS[state.currentFlowId];
    const fired = state.firedBeats;
    let anchor = -1;
    for (let i = fired.length - 1; i >= 0; i--) {
      if (flow.beats[fired[i]].agent === modalAgentId) { anchor = i; break; }
    }
    if (anchor === -1) return { prevAgentId: null, nextAgentId: null };
    let prev = null;
    for (let i = anchor - 1; i >= 0; i--) {
      const ag = flow.beats[fired[i]].agent;
      if (ag !== modalAgentId) { prev = ag; break; }
    }
    let next = null;
    for (let i = anchor + 1; i < fired.length; i++) {
      const ag = flow.beats[fired[i]].agent;
      if (ag !== modalAgentId) { next = ag; break; }
    }
    return { prevAgentId: prev, nextAgentId: next };
  })();

  const onPrevAgent = useCallback(() => {
    if (prevAgentId) setModalAgentId(prevAgentId);
  }, [prevAgentId]);
  const onNextAgent = useCallback(() => {
    if (nextAgentId) setModalAgentId(nextAgentId);
  }, [nextAgentId]);

  /* Summary state machine. */
  const [summaryView, setSummaryView] = useState(SUMMARY_HIDDEN);
  const revealTimerRef = useRef(null);
  const isComplete = isFlowComplete(state);
  const summary = useMemo(() => (isComplete ? summarizeFlow(state) : null), [isComplete, state]);

  useEffect(() => {
    if (isComplete && summaryView === SUMMARY_HIDDEN) {
      revealTimerRef.current = setTimeout(
        () => setSummaryView(SUMMARY_MODAL),
        REVEAL_DELAY_MS,
      );
    }
    return () => {
      if (revealTimerRef.current) {
        clearTimeout(revealTimerRef.current);
        revealTimerRef.current = null;
      }
    };
  }, [isComplete, summaryView]);

  useEffect(() => {
    if (state.firedBeats.length === 0) setSummaryView(SUMMARY_HIDDEN);
  }, [state.currentFlowId, state.firedBeats.length]);

  const showSummaryModal = () => setSummaryView(SUMMARY_MODAL);
  const minimizeSummary  = () => setSummaryView(SUMMARY_STRIP);
  const closeSummary     = () => setSummaryView(SUMMARY_HIDDEN);

  const liveEntry = useMemo(() => {
    const seed = LIVE_INCIDENT_BY_FLOW[state.currentFlowId] || LIVE_INCIDENT_BY_FLOW.A;
    let outcome = 'active';
    if (isComplete && summary) {
      if      (summary.outcomeColor === 'green') outcome = 'contained';
      else if (summary.outcomeColor === 'amber') outcome = 'false alarm';
      else if (summary.outcomeColor === 'red')   outcome = 'contained';
      else                                       outcome = 'resolved';
    }
    return { ...seed, id: 'live', date: 'today', outcome };
  }, [state.currentFlowId, isComplete, summary]);

  const [selectedIncidentId, setSelectedIncidentId] = useState(null);
  const onIncidentClick = useCallback((entry) => {
    setSelectedIncidentId(entry.id);
    if (entry.loadsFlow) {
      actions.jumpToEnd(entry.loadsFlow);
      setSummaryView(SUMMARY_MODAL);
      return;
    }
    const lines = [
      `${entry.ticketId}  ${entry.time}${entry.dateLabel ? '  (' + entry.dateLabel + ')' : ''}`,
      `${entry.headline}`,
      `${entry.asset}`,
      '',
      `Outcome:   ${entry.outcome}`,
      `MTTR:      ${entry.mttrMin} min`,
      `Agents:    ${entry.agents} engaged`,
      `Severity:  ${entry.severity.toUpperCase()}`,
      `Class:     ${entry.kind}`,
    ];
    const pw = 360, ph = 280;
    const x = Math.max(12, Math.min(window.innerWidth - pw - 12, 320));
    const y = Math.max(12, Math.min(window.innerHeight - ph - 12, 140));
    setPopup({
      title: entry.ticketId + ' · ' + entry.kind,
      body:  lines.join('\n'),
      meta:  `${entry.headline} · ${entry.outcome}`,
      x, y,
    });
  }, [actions]);

  /* Esc precedence: close popup → modal → summary modal/strip → route back. */
  useEffect(() => {
    function onKey(e) {
      if (e.key !== 'Escape') return;
      if (popup)                 { setPopup(null); return; }
      if (modalAgentId)          { setModalAgentId(null); return; }
      if (summaryView === SUMMARY_MODAL) { setSummaryView(SUMMARY_STRIP); return; }
      if (summaryView === SUMMARY_STRIP) { setSummaryView(SUMMARY_HIDDEN); return; }
      navigate(`/sat/${id ?? '23'}`);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [popup, modalAgentId, summaryView, navigate, id]);

  return (
    <>
      <div className={`app-shell${sidebarCollapsed ? ' has-collapsed-sidebar' : ''}`}>
        <ErrorBoundary label="IncidentSidebar">
          <IncidentSidebar
            collapsed={sidebarCollapsed}
            onToggle={() => setSidebarCollapsed(c => !c)}
            liveEntry={liveEntry}
            selectedId={selectedIncidentId}
            onIncidentClick={onIncidentClick}
          />
        </ErrorBoundary>
        <main className="app-main">
          {summaryView === SUMMARY_STRIP && (
            <SummaryStrip summary={summary} onExpand={showSummaryModal} onDismiss={closeSummary} />
          )}
          <div className="am-stage-toolbar">
            <button
              className="am-toolbar-btn"
              onClick={() => navigate(`/sat/${id ?? '23'}`)}
              title="Back to satellite view"
            >
              ← Back to SAT-{id ?? '23'}
            </button>
            <div className="am-toolbar-spacer" />
            <div className="am-toolbar-status">
              <span className="am-toolbar-label">SIM T</span>
              <span className="am-toolbar-clock">{formatT(state.simT)}</span>
            </div>
            <button
              className="am-toolbar-btn"
              onClick={state.running ? actions.pause : actions.play}
              title={state.running ? 'Pause' : 'Play'}
            >
              {state.running ? '⏸ Pause' : '▶ Play'}
            </button>
            <button
              className="am-toolbar-btn"
              onClick={() => {
                /* Cycle through speed presets. Default is 10×; bump to 25×,
                   50×, then loop. */
                const presets = [10, 25, 50]
                const cur = state.speed
                const i = presets.indexOf(cur)
                const next = presets[(i + 1) % presets.length]
                actions.setSpeed(next)
                if (!state.running) actions.play()
              }}
              title={`Fast-forward (current ${state.speed}× — click to cycle)`}
            >
              ⏩ {state.speed}×
            </button>
            <button
              className="am-toolbar-btn"
              onClick={() => {
                actions.jumpToEnd(state.currentFlowId)
                setSummaryView(SUMMARY_MODAL)
              }}
              title="Skip to end of flow"
            >
              ⏭ Skip to end
            </button>
            <button
              className="am-toolbar-btn"
              onClick={() => actions.reset()}
              title="Replay from start"
            >
              ↻ Replay
            </button>
            {isComplete && summaryView !== SUMMARY_MODAL && (
              <button
                className="am-toolbar-btn am-toolbar-btn--accent"
                onClick={showSummaryModal}
              >
                Show summary
              </button>
            )}
          </div>
          <ErrorBoundary label="Stage">
            <Stage
              edges={state.edges}
              agentStates={state.agentStates}
              agentCues={state.agentCues}
              agentSkipReasons={state.agentSkipReasons}
              agentStartedAt={state.agentStartedAt}
              agentEndedAt={state.agentEndedAt}
              simT={state.simT}
              onEdgeClick={onEdgeClick}
              onAgentClick={onAgentClick}
            />
          </ErrorBoundary>
          <section className={`bottombar${bottomCollapsed ? ' is-collapsed' : ''}`}>
            <button
              className="bottombar__toggle"
              onClick={() => setBottomCollapsed(c => !c)}
              aria-label={bottomCollapsed ? 'Show details' : 'Hide details'}
              aria-expanded={!bottomCollapsed}
            >
              <span className="bottombar__toggle-arrow">{bottomCollapsed ? '▲' : '▼'}</span>
              <span className="bottombar__toggle-label">
                {bottomCollapsed
                  ? `Show details · ${state.artifacts.length} artifact${state.artifacts.length === 1 ? '' : 's'} · ${formatT(state.simT)}`
                  : 'Hide details'}
              </span>
            </button>
            <div className="bottombar__content">
              <ArtifactStream artifacts={state.artifacts} locked={state.locked} />
              <Timeline
                currentFlowId={state.currentFlowId}
                simT={state.simT}
                firedBeats={state.firedBeats}
              />
            </div>
          </section>
        </main>
      </div>
      <Popup data={popup} onClose={() => setPopup(null)} />
      <ErrorBoundary label="Agent modal">
        <AgentModal
          agentId={modalAgentId}
          state={modalAgentId ? state.agentStates[modalAgentId] : null}
          cue={modalAgentId ? state.agentCues[modalAgentId] : ''}
          skipReason={modalAgentId ? state.agentSkipReasons[modalAgentId] : ''}
          lastArtifact={lastArtifactForAgent?.artifact}
          lastArtifactT={lastArtifactForAgent?.t}
          prevAgentId={prevAgentId}
          nextAgentId={nextAgentId}
          onPrev={onPrevAgent}
          onNext={onNextAgent}
          onClose={() => setModalAgentId(null)}
        />
      </ErrorBoundary>
      <ErrorBoundary label="Summary modal">
        {summaryView === SUMMARY_MODAL && (
          <SummaryModal summary={summary} onMinimize={minimizeSummary} />
        )}
      </ErrorBoundary>
    </>
  );
}
