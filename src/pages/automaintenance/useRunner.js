import { useReducer, useEffect, useRef, useCallback } from 'react';
import { FLOWS, AGENTS, PLAN_LOOK_AHEAD } from './autoMaintenanceData';

/* Agent state lifecycle:
     invisible  →  ghost  →  active/gate  →  done
                       \________  skipped (terminal, alternative to ghost/active)

   - invisible: pre-planned, not yet considered by the workflow.
   - ghost:     planned (within PLAN_LOOK_AHEAD of fire time) but not yet fired.
   - active:    currently firing.
   - gate:      currently firing as an authorisation gate.
   - done:      fired and settled.
   - skipped:   considered and rejected by the workflow (skip event triggered).
*/

function buildInitialAgentState() {
  const states = {};
  const cues = {};
  const skipReasons = {};
  const startedAt = {};
  const endedAt = {};
  AGENTS.forEach(a => {
    states[a.id] = 'invisible';
    cues[a.id] = '';
    skipReasons[a.id] = '';
    startedAt[a.id] = null;
    endedAt[a.id] = null;
  });
  return { states, cues, skipReasons, startedAt, endedAt };
}

function initState(flowId) {
  const { states, cues, skipReasons, startedAt, endedAt } = buildInitialAgentState();
  return {
    currentFlowId: flowId,
    simT: 0,
    running: false,
    locked: false,
    /* Speed = real-time multiplier. 1× = true real time (1 sim sec per 1 real sec).
       Default 10× plays Flow A in ~96 sec — comfortable narration pace. */
    speed: 10,
    agentStates: states,
    agentCues: cues,
    agentSkipReasons: skipReasons,
    /* Per-agent timing in sim minutes. Reset on each fire. */
    agentStartedAt: startedAt,
    agentEndedAt: endedAt,
    firedBeats: [],
    edges: [],
    artifacts: [],
  };
}

function reducer(state, action) {
  switch (action.type) {
    case 'LOAD_FLOW': {
      const next = initState(action.flowId);
      next.locked = state.locked;
      next.speed = state.speed;
      return next;
    }
    case 'PLAY':
      return { ...state, running: true };
    case 'PAUSE':
      return { ...state, running: false };
    case 'SET_SPEED':
      return { ...state, speed: action.speed };
    case 'SET_LOCKED':
      return { ...state, locked: action.locked };
    case 'SET_SIM_T':
      return { ...state, simT: action.simT };
    case 'PLAN_AGENT': {
      /* invisible → ghost only. No-op for any other state. */
      if (state.agentStates[action.agentId] !== 'invisible') return state;
      return {
        ...state,
        agentStates: { ...state.agentStates, [action.agentId]: 'ghost' },
      };
    }
    case 'SKIP_AGENT': {
      /* Skip is terminal. Don't override active/gate/done (those are firing). */
      const cur = state.agentStates[action.agentId];
      if (cur === 'active' || cur === 'gate' || cur === 'done' || cur === 'skipped') return state;
      return {
        ...state,
        agentStates: { ...state.agentStates, [action.agentId]: 'skipped' },
        agentSkipReasons: { ...state.agentSkipReasons, [action.agentId]: action.reason },
      };
    }
    case 'FIRE_BEAT': {
      const { beatIndex } = action;
      const flow = FLOWS[state.currentFlowId];
      const beat = flow.beats[beatIndex];
      if (!beat || state.firedBeats.includes(beatIndex)) return state;

      const agentStates = { ...state.agentStates };
      const agentCues = { ...state.agentCues };
      const agentStartedAt = { ...state.agentStartedAt };
      const agentEndedAt = { ...state.agentEndedAt };
      agentStates[beat.agent] = beat.gate ? 'gate' : 'active';
      agentCues[beat.agent] = beat.cue;
      /* Restart the timer on every fire — each fire is its own work unit. */
      agentStartedAt[beat.agent] = beat.t;
      agentEndedAt[beat.agent] = null;

      const edges = beat.edge
        ? [...state.edges, { ...beat.edge, status: 'active', key: `${beatIndex}`, gate: !!beat.gate }]
        : state.edges;

      const artifacts = beat.artifact
        ? [{ name: beat.artifact.name, body: beat.artifact.body, t: beat.t }, ...state.artifacts]
        : state.artifacts;

      return {
        ...state,
        firedBeats: [...state.firedBeats, beatIndex],
        agentStates,
        agentCues,
        agentStartedAt,
        agentEndedAt,
        edges,
        artifacts,
      };
    }
    case 'SETTLE_BEAT': {
      const { beatIndex } = action;
      const flow = FLOWS[state.currentFlowId];
      const beat = flow.beats[beatIndex];
      if (!beat) return state;
      const laterSameAgent = state.firedBeats.some(
        i => i > beatIndex && flow.beats[i].agent === beat.agent
      );
      if (laterSameAgent) return state;
      const currentState = state.agentStates[beat.agent];
      if (currentState !== 'active' && currentState !== 'gate') return state;
      return {
        ...state,
        agentStates: { ...state.agentStates, [beat.agent]: 'done' },
        /* Snapshot the elapsed work in sim time on settle. */
        agentEndedAt: { ...state.agentEndedAt, [beat.agent]: state.simT },
      };
    }
    case 'SETTLE_EDGE': {
      const edges = state.edges.map(e =>
        e.key === action.key && e.status === 'active' ? { ...e, status: 'done' } : e
      );
      return { ...state, edges };
    }
    case 'JUMP_TO_END': {
      /* Fold every beat + skip of a flow into final "done" state in one pass.
         Used by the sidebar's pre-completed event row to land the demo on a
         finished trace without playing through the timeline. */
      const flow = FLOWS[action.flowId];
      const base = initState(action.flowId);
      base.locked = state.locked;
      base.speed = state.speed;

      (flow.skips || []).forEach(skip => {
        base.agentStates[skip.agent] = 'skipped';
        base.agentSkipReasons[skip.agent] = skip.reason;
      });

      const firedBeats = [];
      const edges = [];
      const artifacts = [];
      flow.beats.forEach((b, i) => {
        firedBeats.push(i);
        if (b.edge) edges.push({ ...b.edge, status: 'done', key: `${i}`, gate: !!b.gate });
        if (b.artifact) artifacts.unshift({ name: b.artifact.name, body: b.artifact.body, t: b.t });
        if (base.agentStates[b.agent] === 'skipped') return;
        base.agentStates[b.agent] = 'done';
        base.agentCues[b.agent]   = b.cue;
        if (base.agentStartedAt[b.agent] == null) base.agentStartedAt[b.agent] = b.t;
        base.agentEndedAt[b.agent] = b.t;
      });

      return {
        ...base,
        simT: flow.totalMinutes,
        running: false,
        firedBeats,
        edges,
        artifacts,
      };
    }
    default:
      return state;
  }
}

export function useRunner(initialFlowId = 'A') {
  const [state, dispatch] = useReducer(reducer, initialFlowId, initState);
  const stateRef = useRef(state);
  stateRef.current = state;

  const settleTimersRef = useRef([]);

  const scheduleSettleBeat = useCallback((beatIndex) => {
    const t = setTimeout(() => dispatch({ type: 'SETTLE_BEAT', beatIndex }), 1600);
    settleTimersRef.current.push(t);
  }, []);

  const scheduleSettleEdge = useCallback((key) => {
    const t = setTimeout(() => dispatch({ type: 'SETTLE_EDGE', key }), 1400);
    settleTimersRef.current.push(t);
  }, []);

  const clearAllTimers = useCallback(() => {
    settleTimersRef.current.forEach(t => clearTimeout(t));
    settleTimersRef.current = [];
  }, []);

  /* Apply all plan/skip/fire transitions appropriate for the new simT. */
  const advanceWorld = useCallback((newT, prevT) => {
    const s = stateRef.current;
    const flow = FLOWS[s.currentFlowId];

    /* Plan: invisible → ghost when newT >= beat.t - PLAN_LOOK_AHEAD. */
    flow.beats.forEach((b) => {
      if (s.agentStates[b.agent] === 'invisible' && newT >= (b.t - PLAN_LOOK_AHEAD)) {
        dispatch({ type: 'PLAN_AGENT', agentId: b.agent });
      }
    });

    /* Skip: → skipped when newT >= skip.t. */
    flow.skips.forEach((skip) => {
      if (s.agentStates[skip.agent] !== 'skipped' && newT >= skip.t) {
        dispatch({ type: 'SKIP_AGENT', agentId: skip.agent, reason: skip.reason });
      }
    });

    /* Fire: any unfired beats whose t has been reached. */
    flow.beats.forEach((b, i) => {
      if (!s.firedBeats.includes(i) && newT >= b.t) {
        const sameTBefore = flow.beats.filter((bb, j) => j < i && bb.t === b.t).length;
        setTimeout(() => {
          dispatch({ type: 'FIRE_BEAT', beatIndex: i });
          scheduleSettleBeat(i);
          if (b.edge) scheduleSettleEdge(`${i}`);
        }, sameTBefore * 80);
      }
    });
  }, [scheduleSettleBeat, scheduleSettleEdge]);

  /* RAF loop while running. Re-runs only on running / currentFlowId change. */
  useEffect(() => {
    if (!state.running) return;
    let rafId = null;
    let lastNow = performance.now();
    const tick = (now) => {
      const dt = now - lastNow;
      lastNow = now;
      const s = stateRef.current;
      const flow = FLOWS[s.currentFlowId];
      /* simT is in sim minutes. speed is real-time multiplier.
         At 1×: 1 real sec advances simT by 1/60 min (= 1 sim sec). */
      let nextT = s.simT + (dt / 1000 / 60) * s.speed;
      if (nextT > flow.totalMinutes) nextT = flow.totalMinutes;

      advanceWorld(nextT, s.simT);
      dispatch({ type: 'SET_SIM_T', simT: nextT });

      if (nextT >= flow.totalMinutes) {
        dispatch({ type: 'PAUSE' });
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => { if (rafId) cancelAnimationFrame(rafId); };
  }, [state.running, state.currentFlowId, advanceWorld]);

  /* Public actions */
  const play = useCallback(() => {
    const flow = FLOWS[stateRef.current.currentFlowId];
    if (stateRef.current.simT >= flow.totalMinutes) return;
    dispatch({ type: 'PLAY' });
  }, []);

  const pause = useCallback(() => dispatch({ type: 'PAUSE' }), []);

  const reset = useCallback(() => {
    clearAllTimers();
    dispatch({ type: 'LOAD_FLOW', flowId: stateRef.current.currentFlowId });
  }, [clearAllTimers]);

  const loadFlow = useCallback((flowId) => {
    if (stateRef.current.locked) return;
    clearAllTimers();
    dispatch({ type: 'LOAD_FLOW', flowId });
  }, [clearAllTimers]);

  const stepOnce = useCallback(() => {
    dispatch({ type: 'PAUSE' });
    const s = stateRef.current;
    const flow = FLOWS[s.currentFlowId];
    const nextIdx = flow.beats.findIndex((b, i) => !s.firedBeats.includes(i));
    if (nextIdx === -1) return;
    const next = flow.beats[nextIdx];
    const newT = Math.max(s.simT, next.t);

    advanceWorld(newT, s.simT);
    dispatch({ type: 'SET_SIM_T', simT: newT });
    dispatch({ type: 'FIRE_BEAT', beatIndex: nextIdx });
    scheduleSettleBeat(nextIdx);
    if (next.edge) scheduleSettleEdge(`${nextIdx}`);
  }, [advanceWorld, scheduleSettleBeat, scheduleSettleEdge]);

  const setSpeed = useCallback((speed) => dispatch({ type: 'SET_SPEED', speed }), []);
  const setLocked = useCallback((locked) => dispatch({ type: 'SET_LOCKED', locked }), []);

  const jumpToEnd = useCallback((flowId) => {
    clearAllTimers();
    dispatch({ type: 'JUMP_TO_END', flowId });
  }, [clearAllTimers]);

  return {
    state,
    actions: { play, pause, reset, loadFlow, stepOnce, setSpeed, setLocked, jumpToEnd },
  };
}
