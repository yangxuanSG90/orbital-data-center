import { VB, TXT, MONO, WHITE, TEXT, TEXT_MUTED, MUTED, MUTED_FAINT, MUTED_BG, BG, BORDER, TopBar } from './_shared';

/* ─── dag-task-graph-runtime v2 (executing DAG w/ live status badges) ── */
export function DagTaskGraphRuntime({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const PANEL_X = 580;
  const nodes = [
    { id: 'c1', label: 'Pre-start checks',  detail: 'PUMP-VFD',  x: 60,  y: 200, w: 160, h: 64, state: 'done',     finishedAt: 'T+8:05' },
    { id: 'c2', label: 'Engage standby loop', detail: 'ThermalBus', x: 260, y: 200, w: 160, h: 64, state: 'active', eta: '00:42'       },
    { id: 'c3', label: 'Rebalance loads',   detail: 'BMS',       x: 460, y: 200, w: 160, h: 64, state: 'pending',                          },
    { id: 'rb', label: '⤺ Rollback armed', detail: 'revert_loop_2', x: 260, y: 360, w: 200, h: 56, state: 'armed' },
  ];
  const edges = [{ from: 'c1', to: 'c2' }, { from: 'c2', to: 'c3' }];
  const findNode = (id) => nodes.find(n => n.id === id);
  const edgePath = (from, to) => {
    const a = findNode(from), b = findNode(to);
    const x1 = a.x + a.w, y1 = a.y + a.h / 2, x2 = b.x, y2 = b.y + b.h / 2;
    const mx = (x1 + x2) / 2;
    return `M${x1} ${y1} C${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
  };
  const stateStyle = (s) => {
    if (skip) return { fill: MUTED_BG, stroke: MUTED_FAINT, txt: MUTED, dash: '3 3' };
    if (s === 'done')    return { fill: '#d1fae5', stroke: '#10b981', txt: '#065f46' };
    if (s === 'active')  return { fill: accent,    stroke: accent,    txt: WHITE };
    if (s === 'armed')   return { fill: '#FEE2E2', stroke: '#FCA5A5', txt: '#991B1B', dash: '4 3' };
    return { fill: WHITE, stroke: MUTED_FAINT, txt: TEXT_MUTED, dash: '3 3' };
  };
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={WHITE} />
      <TopBar title="Execution · EOP-S23-COOL-RACK-01"
              subtitle={skip ? 'execution not invoked' : 'started T+11:00 · 1/3 done · rollback armed'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'EXECUTING'} />
      <rect x="0" y="64" width={PANEL_X} height="536" fill={BG} />
      <text x="20" y="100" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">LIVE TASK GRAPH</text>
      {/* Grid */}
      <g stroke={BORDER} strokeWidth="0.5" opacity="0.4">
        {[120, 180, 240, 300, 360, 420, 480].map(y => <line key={`h${y}`} x1="0" y1={y} x2={PANEL_X} y2={y} />)}
      </g>
      {/* Edges */}
      {edges.map((e, i) => {
        const a = findNode(e.from);
        const isDone = a.state === 'done';
        return <path key={i} d={edgePath(e.from, e.to)} fill="none"
                     stroke={skip ? MUTED_FAINT : (isDone ? accent : MUTED_FAINT)}
                     strokeWidth={isDone ? 3 : 2}
                     strokeDasharray={skip || !isDone ? '4 3' : 'none'} />;
      })}
      {/* Rollback dashed link */}
      {!skip && (
        <path d={`M ${260 + 80} 264 L ${260 + 80} 360`} stroke="#FCA5A5" strokeWidth="2" strokeDasharray="4 3" fill="none" />
      )}
      {/* Nodes */}
      {nodes.map(n => {
        const s = stateStyle(n.state);
        return (
          <g key={n.id}>
            <rect x={n.x} y={n.y} width={n.w} height={n.h} rx="8" fill={s.fill} stroke={s.stroke} strokeWidth="2" strokeDasharray={s.dash || 'none'} />
            {n.state === 'active' && !skip && (
              <rect x={n.x - 4} y={n.y - 4} width={n.w + 8} height={n.h + 8} rx="10" fill="none" stroke={accent} strokeWidth="2" opacity="0.35">
                <animate attributeName="opacity" values="0.35;0.65;0.35" dur="1.6s" repeatCount="indefinite" />
              </rect>
            )}
            <text x={n.x + 14} y={n.y + 26} fontFamily={TXT} fontSize="13" fontWeight="800" fill={s.txt}>{n.label}</text>
            <text x={n.x + 14} y={n.y + 44} fontFamily={TXT} fontSize="11" fontWeight="500" fill={s.txt} opacity={n.state === 'active' ? 0.9 : 0.7}>👤 {n.detail}</text>
            {n.finishedAt && (
              <text x={n.x + 14} y={n.y + 60} fontFamily={MONO} fontSize="10" fill={s.txt} opacity="0.8">✓ {n.finishedAt}</text>
            )}
            {n.eta && (
              <text x={n.x + 14} y={n.y + 60} fontFamily={MONO} fontSize="10" fill={s.txt} opacity="0.9">⏱ {n.eta}</text>
            )}
            {/* Status badge */}
            <rect x={n.x + n.w - 56} y={n.y - 10} width="50" height="18" rx="4" fill={s.stroke} />
            <text x={n.x + n.w - 31} y={n.y + 3} textAnchor="middle" fontFamily={TXT} fontSize="9.5" fontWeight="800" fill={WHITE}>{n.state.toUpperCase()}</text>
          </g>
        );
      })}

      {/* Side panel: runtime telemetry */}
      <rect x={PANEL_X} y="64" width={800 - PANEL_X} height="536" fill={WHITE} />
      <line x1={PANEL_X} y1="64" x2={PANEL_X} y2="600" stroke={BORDER} strokeWidth="1" />
      <text x={PANEL_X + 20} y="94" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">ELAPSED</text>
      <text x={PANEL_X + 20} y="130" fontFamily={MONO} fontSize="32" fontWeight="800" fill={skip ? MUTED : accent}>{skip ? '—' : '02:18'}</text>
      <text x={PANEL_X + 20} y="148" fontFamily={TXT} fontSize="10" fontWeight="500" fill={MUTED}>since start</text>
      <line x1={PANEL_X + 20} y1="170" x2="780" y2="170" stroke={BORDER} />
      <text x={PANEL_X + 20} y="196" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">PROGRESS</text>
      <rect x={PANEL_X + 20} y="208" width="180" height="10" rx="5" fill={MUTED_BG} />
      {!skip && <rect x={PANEL_X + 20} y="208" width="60" height="10" rx="5" fill={accent} />}
      <text x={PANEL_X + 20} y="234" fontFamily={MONO} fontSize="11" fontWeight="700" fill={TEXT}>{skip ? '—' : '1 / 3 done · 1 active · 1 pending'}</text>
      <line x1={PANEL_X + 20} y1="252" x2="780" y2="252" stroke={BORDER} />
      <text x={PANEL_X + 20} y="276" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">SAFETY</text>
      {['Rollback armed', 'Auth granted T+9:30', 'Timeout 20 min'].map((s, i) => (
        <g key={i}>
          <circle cx={PANEL_X + 26} cy={294 + i * 22} r="5" fill={skip ? MUTED_FAINT : '#10b981'} />
          <text x={PANEL_X + 40} y={298 + i * 22} fontFamily={TXT} fontSize="11" fontWeight="500" fill={skip ? MUTED : TEXT}>{s}</text>
        </g>
      ))}
      <line x1={PANEL_X + 20} y1="376" x2="780" y2="376" stroke={BORDER} />
      <text x={PANEL_X + 20} y="400" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">RECENT EVENTS</text>
      {!skip && (
        <>
          <text x={PANEL_X + 20} y="422" fontFamily={MONO} fontSize="10" fill={MUTED}>T+13:00</text>
          <text x={PANEL_X + 70} y="422" fontFamily={TXT} fontSize="11" fill={TEXT_MUTED}>c2 supply temp ↓</text>
          <text x={PANEL_X + 20} y="442" fontFamily={MONO} fontSize="10" fill={MUTED}>T+11:30</text>
          <text x={PANEL_X + 70} y="442" fontFamily={TXT} fontSize="11" fill={TEXT_MUTED}>c1 checks pass</text>
          <text x={PANEL_X + 20} y="462" fontFamily={MONO} fontSize="10" fill={MUTED}>T+11:00</text>
          <text x={PANEL_X + 70} y="462" fontFamily={TXT} fontSize="11" fill={TEXT_MUTED}>execution start</text>
        </>
      )}
      <text x={PANEL_X + 20} y="584" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>{skip ? '—' : 'Abort & rollback ⤺'}</text>
    </svg>
  );
}

/* ─── verify-card v2 (PASS/FAIL + sustained-time radial + evidence) ──── */
export function VerifyCard({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const verdict = 'pass';
  const reading = 24.1, threshold = 26.0, unit = '°C', sustained = 2, required = 2;
  const radialPct = sustained / required;
  const evidence = ['bms_trend.png', 'field_R13.jpg', 'op_voice.wav'];
  const verdictColor = verdict === 'pass' ? '#10b981' : '#dc2626';
  const verdictBg    = verdict === 'pass' ? '#d1fae5' : '#fee2e2';
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Status Verification · VER-0142-A"
              subtitle={skip ? 'verification skipped' : 'rack_inlet_temp · sustained check · T+10:00'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'VERIFIED'} />
      {/* Big verdict panel */}
      <rect x="24" y="88" width="752" height="180" rx="12" fill={WHITE} stroke={MUTED_FAINT} />
      <rect x="24" y="88" width="752" height="180" rx="12" fill={skip ? MUTED_BG : verdictBg} opacity={skip ? 1 : 0.35} />
      <rect x="24" y="88" width="8" height="180" fill={skip ? MUTED_FAINT : verdictColor} />
      <text x="60" y="130" fontFamily={TXT} fontSize="14" fontWeight="800" fill={MUTED} letterSpacing="0.1em">VERDICT</text>
      <text x="60" y="200" fontFamily={TXT} fontSize="78" fontWeight="800" fill={skip ? MUTED : verdictColor}>
        {skip ? '—' : verdict.toUpperCase()}
      </text>
      <text x="60" y="232" fontFamily={TXT} fontSize="14" fontWeight="600" fill={skip ? MUTED : TEXT_MUTED}>
        {skip ? 'no verification performed' : 'recovery confirmed · within SLA · ready to seal'}
      </text>
      {/* Radial */}
      {!skip && (
        <g transform="translate(580, 178)">
          <circle cx="0" cy="0" r="64" fill="none" stroke={MUTED_FAINT} strokeWidth="10" />
          <circle cx="0" cy="0" r="64" fill="none" stroke={verdictColor} strokeWidth="10"
                  strokeDasharray={`${radialPct * 402} 402`}
                  strokeDashoffset="0"
                  transform="rotate(-90)" strokeLinecap="round" />
          <text x="0" y="-6" textAnchor="middle" fontFamily={TXT} fontSize="28" fontWeight="800" fill={TEXT}>{sustained}m</text>
          <text x="0" y="14" textAnchor="middle" fontFamily={TXT} fontSize="10" fontWeight="600" fill={MUTED}>sustained</text>
          <text x="0" y="30" textAnchor="middle" fontFamily={MONO} fontSize="10" fill={MUTED}>req {required}m ✓</text>
        </g>
      )}

      {/* Reading + threshold band */}
      <rect x="24" y="284" width="490" height="200" rx="12" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="48" y="316" fontFamily={TXT} fontSize="11" fontWeight="800" fill={MUTED} letterSpacing="0.06em">METRIC READING</text>
      <text x="48" y="376" fontFamily={TXT} fontSize="56" fontWeight="800" fill={skip ? MUTED : TEXT}>{skip ? '—' : reading}</text>
      <text x="184" y="376" fontFamily={TXT} fontSize="24" fontWeight="600" fill={TEXT_MUTED}>{skip ? '' : unit}</text>
      <text x="48" y="400" fontFamily={TXT} fontSize="12" fontWeight="500" fill={MUTED}>{skip ? '' : 'rack_inlet_temp · R13 U23'}</text>
      {/* Threshold strip */}
      <rect x="48" y="420" width="440" height="14" rx="7" fill={MUTED_BG} />
      {!skip && (
        <>
          <rect x="48" y="420" width="280" height="14" rx="7" fill="#d1fae5" />
          <line x1={48 + 0.71 * 440} y1="414" x2={48 + 0.71 * 440} y2="438" stroke={verdictColor} strokeWidth="3" />
          <text x={48 + 0.71 * 440} y="456" textAnchor="middle" fontFamily={MONO} fontSize="10" fontWeight="700" fill={verdictColor}>● {reading}</text>
        </>
      )}
      <text x="48"  y="476" fontFamily={MONO} fontSize="9" fill={MUTED}>15.0</text>
      <text x="488" y="476" textAnchor="end" fontFamily={MONO} fontSize="9" fill={MUTED}>40.0</text>

      {/* Evidence */}
      <rect x="528" y="284" width="248" height="200" rx="12" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="552" y="316" fontFamily={TXT} fontSize="11" fontWeight="800" fill={MUTED} letterSpacing="0.06em">EVIDENCE ({skip ? '0' : evidence.length})</text>
      {skip ? (
        <text x="652" y="400" textAnchor="middle" fontFamily={TXT} fontSize="13" fill={MUTED} fontStyle="italic">none</text>
      ) : (
        evidence.map((e, i) => (
          <g key={e}>
            <rect x="552" y={332 + i * 48} width="200" height="40" rx="6" fill={BG} stroke={MUTED_FAINT} />
            <rect x="560" y={340 + i * 48} width="24" height="24" rx="4" fill={accent} opacity="0.85" />
            <text x="572" y={356 + i * 48} textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill={WHITE}>
              {e.endsWith('.png') ? '📊' : (e.endsWith('.jpg') ? '📷' : '🎙')}
            </text>
            <text x="592" y={358 + i * 48} fontFamily={MONO} fontSize="11" fontWeight="600" fill={TEXT}>{e}</text>
            <text x="592" y={368 + i * 48 + 2} fontFamily={TXT} fontSize="9" fill={MUTED}>captured T+10</text>
          </g>
        ))
      )}

      {/* Recovery state strip */}
      <rect x="24" y="504" width="752" height="56" rx="10" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="48" y="524" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.06em">STATE</text>
      {['recovered', 'safe', 'isolated', 'controllable'].map((st, i) => {
        const x = 48 + i * 180;
        const on = !skip && (st === 'recovered' || st === 'controllable' || st === 'safe');
        return (
          <g key={st}>
            <rect x={x} y="534" width="150" height="20" rx="10" fill={on ? '#d1fae5' : MUTED_BG} stroke={on ? '#10b981' : MUTED_FAINT} />
            <circle cx={x + 14} cy="544" r="5" fill={on ? '#10b981' : MUTED_FAINT} />
            <text x={x + 26} y="548" fontFamily={TXT} fontSize="11" fontWeight="700" fill={on ? '#065f46' : MUTED}>{st.charAt(0).toUpperCase() + st.slice(1)}</text>
          </g>
        );
      })}
    </svg>
  );
}

/* ─── state-machine-diagram v2 (orchestration FSM) ──────────────────── */
export function StateMachineDiagram({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const states = [
    { id: 'idle',       label: 'IDLE',       x: 100, y: 150, active: false },
    { id: 'sensing',    label: 'SENSING',    x: 250, y: 150, active: false, past: true },
    { id: 'diagnosing', label: 'DIAGNOSING', x: 400, y: 150, active: false, past: true },
    { id: 'planning',   label: 'PLANNING',   x: 550, y: 150, active: false, past: true },
    { id: 'authorized', label: 'AUTHORIZED', x: 250, y: 320, active: false, past: true },
    { id: 'executing',  label: 'EXECUTING',  x: 400, y: 320, active: true },
    { id: 'verifying',  label: 'VERIFYING',  x: 550, y: 320, active: false },
    { id: 'sealed',     label: 'SEALED',     x: 700, y: 320, active: false },
    { id: 'rollback',   label: 'ROLLBACK',   x: 400, y: 470, active: false, terminal: true },
  ];
  const transitions = [
    { from: 'idle', to: 'sensing', label: 'event_in' },
    { from: 'sensing', to: 'diagnosing', label: 'alarm' },
    { from: 'diagnosing', to: 'planning', label: 'verdict' },
    { from: 'planning', to: 'authorized', label: 'auth ok' },
    { from: 'authorized', to: 'executing', label: 'dispatch' },
    { from: 'executing', to: 'verifying', label: 'done' },
    { from: 'verifying', to: 'sealed', label: 'pass' },
    { from: 'verifying', to: 'planning', label: 'fail · re-plan' },
    { from: 'executing', to: 'rollback', label: 'abort' },
  ];
  const findS = (id) => states.find(s => s.id === id);
  const arrow = (from, to) => {
    const a = findS(from), b = findS(to);
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    const ux = dx / len, uy = dy / len;
    const r = 40;
    return { x1: a.x + ux * r, y1: a.y + uy * r, x2: b.x - ux * r, y2: b.y - uy * r };
  };
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Workflow Orchestration · TKT-0142"
              subtitle={skip ? 'state machine not started' : 'HighTemp FSM · 9 states · current: EXECUTING'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'RUNNING'} />
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="92" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">CURRENT</text>
      <rect x="80" y="78" width="120" height="24" rx="5" fill={accent} />
      <text x="140" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill={WHITE}>{skip ? '—' : 'EXECUTING'}</text>
      <text x="220" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>entered T+11:00 · 2 of 9 states remaining</text>
      {/* arrows defs */}
      <defs>
        <marker id="arrowHead" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto">
          <path d="M0,0 L10,5 L0,10 Z" fill={skip ? MUTED_FAINT : TEXT_MUTED} />
        </marker>
        <marker id="arrowHeadActive" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto">
          <path d="M0,0 L10,5 L0,10 Z" fill={accent} />
        </marker>
      </defs>
      {/* transitions */}
      {transitions.map((t, i) => {
        const a = arrow(t.from, t.to);
        const isCurrent = t.from === 'executing' && t.to === 'verifying';
        const isPath = ['idle→sensing','sensing→diagnosing','diagnosing→planning','planning→authorized','authorized→executing'].includes(`${t.from}→${t.to}`);
        const stroke = skip ? MUTED_FAINT : (isPath ? accent : (isCurrent ? accent : MUTED_FAINT));
        const sw = isPath || isCurrent ? 2.5 : 1.5;
        const dash = (skip || (!isPath && !isCurrent)) ? '4 3' : 'none';
        return (
          <g key={i}>
            <line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} stroke={stroke} strokeWidth={sw} strokeDasharray={dash}
                  markerEnd={(isPath || isCurrent) && !skip ? 'url(#arrowHeadActive)' : 'url(#arrowHead)'} />
            <text x={(a.x1 + a.x2) / 2} y={(a.y1 + a.y2) / 2 - 6} textAnchor="middle"
                  fontFamily={MONO} fontSize="9" fontWeight="600" fill={isPath || isCurrent ? accent : MUTED}>{t.label}</text>
          </g>
        );
      })}
      {/* states */}
      {states.map(s => {
        const fillC = skip ? MUTED_BG : (s.active ? accent : (s.past ? '#d1fae5' : (s.terminal ? '#fee2e2' : WHITE)));
        const strokeC = skip ? MUTED_FAINT : (s.active ? accent : (s.past ? '#10b981' : (s.terminal ? '#fca5a5' : MUTED_FAINT)));
        const txtC   = skip ? MUTED : (s.active ? WHITE : (s.past ? '#065f46' : (s.terminal ? '#991B1B' : TEXT_MUTED)));
        return (
          <g key={s.id}>
            {s.active && !skip && (
              <circle cx={s.x} cy={s.y} r="48" fill="none" stroke={accent} strokeWidth="2" opacity="0.35">
                <animate attributeName="r" values="40;52;40" dur="1.6s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.35;0.05;0.35" dur="1.6s" repeatCount="indefinite" />
              </circle>
            )}
            <circle cx={s.x} cy={s.y} r="40" fill={fillC} stroke={strokeC} strokeWidth="2.5" />
            <text x={s.x} y={s.y + 5} textAnchor="middle" fontFamily={TXT} fontSize="10" fontWeight="800" fill={txtC}>{s.label}</text>
            {s.past && !skip && (
              <g transform={`translate(${s.x + 26} ${s.y - 28})`}>
                <circle r="9" fill="#10b981" />
                <path d="M-3 0 l2 2 l4 -4" stroke={WHITE} strokeWidth="1.5" fill="none" strokeLinecap="round" />
              </g>
            )}
          </g>
        );
      })}
      {/* legend */}
      <rect x="24" y="540" width="752" height="44" rx="6" fill={WHITE} stroke={MUTED_FAINT} />
      {[
        { c: '#d1fae5', sc: '#10b981', label: 'visited' },
        { c: accent,    sc: accent,    label: 'current', white: true },
        { c: WHITE,     sc: MUTED_FAINT, label: 'pending', dash: true },
        { c: '#fee2e2', sc: '#fca5a5', label: 'rollback' },
      ].map((l, i) => (
        <g key={i}>
          <circle cx={56 + i * 180} cy={562} r="10" fill={l.c} stroke={l.sc} strokeWidth="2" strokeDasharray={l.dash ? '3 2' : 'none'} />
          <text x={76 + i * 180} y={566} fontFamily={TXT} fontSize="11" fontWeight="600" fill={TEXT_MUTED}>{l.label}</text>
        </g>
      ))}
    </svg>
  );
}

/* ─── surrogate-blend v2 (Hybrid model: 1D + CFD + E+ fused) ─────────── */
export function SurrogateBlend({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const inputs = [
    { name: '1D Nodal',    detail: 'fast · ms',           weight: 0.35, color: '#2563EB' },
    { name: 'CFD',         detail: 'high-fidelity · min', weight: 0.45, color: '#dc2626' },
    { name: 'Orbit Model', detail: 'cycle-scale · min',  weight: 0.20, color: '#F59E0B' },
  ];
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Hybrid Surrogate Model"
              subtitle={skip ? 'surrogate not run' : '3 inputs blended · prediction: rack_inlet_temp 5-min'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'BLENDED'} />
      {/* Input cards */}
      {inputs.map((inp, i) => {
        const y = 100 + i * 140;
        return (
          <g key={inp.name}>
            <rect x="24" y={y} width="280" height="120" rx="10" fill={WHITE} stroke={MUTED_FAINT} />
            <rect x="24" y={y} width="6" height="120" fill={skip ? MUTED_FAINT : inp.color} />
            <text x="50" y={y + 26} fontFamily={TXT} fontSize="14" fontWeight="800" fill={skip ? MUTED : TEXT}>{inp.name}</text>
            <text x="50" y={y + 44} fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{inp.detail}</text>
            {/* Mini-viz per input */}
            {inp.name === '1D Nodal' && !skip && (
              <g transform={`translate(50 ${y + 60})`}>
                {[0,1,2,3].map(j => <circle key={j} cx={j*40} cy={20} r="8" fill={inp.color} opacity={0.85 - j*0.15} />)}
                {[0,1,2].map(j => <line key={j} x1={j*40+8} y1={20} x2={(j+1)*40-8} y2={20} stroke={inp.color} strokeWidth="2" />)}
              </g>
            )}
            {inp.name === 'CFD' && !skip && (
              <g transform={`translate(50 ${y + 55})`}>
                {[0,1,2,3,4,5].map(j => (
                  <path key={j} d={`M ${j*30} ${5 + Math.sin(j)*4} Q ${j*30+15} ${15 + Math.sin(j+1)*4} ${j*30+30} ${5 + Math.sin(j+2)*4}`}
                        fill="none" stroke={inp.color} strokeWidth="1.5" opacity="0.7" />
                ))}
                {[0,1,2,3,4,5].map(j => (
                  <path key={`a${j}`} d={`M ${j*30} ${30 + Math.sin(j)*3} l 8 -2`} stroke={inp.color} strokeWidth="1.5" markerEnd="url(#cfdArrow)" />
                ))}
              </g>
            )}
            {inp.name === 'Orbit Model' && !skip && (
              <g transform={`translate(50 ${y + 60})`}>
                <path d="M0 25 L20 22 L40 18 L60 20 L80 14 L100 12 L120 16 L140 10 L160 8" fill="none" stroke={inp.color} strokeWidth="2" />
                <path d="M0 25 L160 25" stroke={MUTED_FAINT} strokeWidth="1" />
              </g>
            )}
            {/* weight dial */}
            <text x="290" y={y + 26} textAnchor="end" fontFamily={MONO} fontSize="11" fontWeight="700" fill={MUTED}>WEIGHT</text>
            <text x="290" y={y + 50} textAnchor="end" fontFamily={TXT} fontSize="22" fontWeight="800" fill={skip ? MUTED : inp.color}>
              {skip ? '—' : `${(inp.weight * 100).toFixed(0)}%`}
            </text>
            <rect x="200" y={y + 96} width="80" height="6" rx="3" fill={MUTED_BG} />
            {!skip && <rect x="200" y={y + 96} width={80 * inp.weight} height="6" rx="3" fill={inp.color} />}
          </g>
        );
      })}
      {/* Arrows converging */}
      <defs>
        <marker id="cfdArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0,0 L10,5 L0,10 Z" fill="#dc2626" />
        </marker>
        <marker id="blendArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto">
          <path d="M0,0 L10,5 L0,10 Z" fill={accent} />
        </marker>
      </defs>
      {[160, 300, 440].map((y, i) => (
        <path key={i} d={`M 304 ${y} C 380 ${y}, 440 280, 520 280`}
              fill="none" stroke={skip ? MUTED_FAINT : inputs[i].color} strokeWidth="2"
              strokeDasharray={skip ? '4 3' : 'none'}
              markerEnd={skip ? undefined : 'url(#blendArrow)'} opacity="0.6" />
      ))}
      {/* Output card */}
      <rect x="520" y="200" width="256" height="240" rx="14" fill={WHITE} stroke={skip ? MUTED_FAINT : accent} strokeWidth="2" />
      <text x="540" y="232" fontFamily={TXT} fontSize="11" fontWeight="800" fill={MUTED} letterSpacing="0.06em">FUSED PREDICTION</text>
      <text x="540" y="290" fontFamily={TXT} fontSize="44" fontWeight="800" fill={skip ? MUTED : TEXT}>{skip ? '—' : '32.8'}</text>
      <text x="640" y="290" fontFamily={TXT} fontSize="20" fontWeight="600" fill={TEXT_MUTED}>{skip ? '' : '°C'}</text>
      <text x="540" y="312" fontFamily={TXT} fontSize="12" fontWeight="500" fill={MUTED}>rack_inlet_temp · t+5 min</text>
      <rect x="540" y="330" width="216" height="6" rx="3" fill={MUTED_BG} />
      {!skip && <rect x="540" y="330" width="180" height="6" rx="3" fill={accent} />}
      <text x="540" y="356" fontFamily={MONO} fontSize="10" fontWeight="600" fill={MUTED}>{skip ? '—' : 'confidence 0.84 · σ ±0.6°C'}</text>
      <line x1="540" y1="376" x2="756" y2="376" stroke={BORDER} />
      <text x="540" y="400" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">VS GROUND TRUTH</text>
      <text x="540" y="424" fontFamily={MONO} fontSize="11" fontWeight="600" fill={skip ? MUTED : '#10b981'}>{skip ? '—' : '✓ within band · last 5 incidents'}</text>
      <text x="24" y="584" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{skip ? '—' : 'Surrogate updated on 142 prior incidents · Gradient-boosted blend'}</text>
    </svg>
  );
}

/* ─── rules-evaluation-tree v2 (which rules fired/matched/skipped) ──── */
export function RulesEvaluationTree({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const rules = [
    { id: 'R1', label: 'Is alarm threshold breach?',          fired: true,  matched: true,  detail: 'value 31.4 > threshold 27.0' },
    { id: 'R2', label: 'Do neighbor sensors corroborate?',    fired: true,  matched: false, detail: 'S-R12=22.8 · S-R14=23.1 · clean'  },
    { id: 'R3', label: 'Is there a comms gap?',               fired: true,  matched: false, detail: 'no gap in last 30 min'        },
    { id: 'R4', label: 'Does sensor have drift history?',     fired: true,  matched: false, detail: '0 events in last 90 d'         },
    { id: 'R5', label: 'Does trend match airflow signature?', fired: true,  matched: true,  detail: 'monotonic_rise_no_recovery'   },
    { id: 'R6', label: 'Verdict → real_fault',                fired: true,  matched: true,  detail: 'R1 ∧ ¬R2 ∧ ¬R3 ∧ ¬R4 ∧ R5',   terminal: true },
  ];
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={WHITE} />
      <TopBar title="Rules Engine · Fault Diagnosis"
              subtitle={skip ? 'no rules evaluated' : `6 rules evaluated · verdict: ${skip ? '—' : 'real_fault'}`}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'EVAL'} />
      <rect x="0" y="64" width="800" height="48" fill={BG} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="92" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED}>diagnosis_rules.yaml</text>
      {['matched 3', 'unmatched 3', 'skipped 0'].map((f, i) => {
        const x = 200 + i * 120;
        return (
          <g key={f}>
            <rect x={x} y="78" width="104" height="24" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
            <text x={x + 52} y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>{f}</text>
          </g>
        );
      })}

      {skip ? (
        <>
          <rect x="40" y="160" width="720" height="380" rx="10" fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="6 4" />
          <text x="400" y="360" textAnchor="middle" fontFamily={TXT} fontSize="22" fontWeight="700" fill={MUTED}>Rules not evaluated</text>
        </>
      ) : (
        rules.map((r, i) => {
          const y = 132 + i * 70;
          const dotColor = r.matched ? '#10b981' : (r.fired ? '#f59e0b' : MUTED_FAINT);
          const dotFill  = r.matched ? '✓' : (r.fired ? '·' : '–');
          return (
            <g key={r.id}>
              {/* Tree spine */}
              {i < rules.length - 1 && <line x1="60" y1={y + 24} x2="60" y2={y + 70} stroke={MUTED_FAINT} strokeWidth="1.5" strokeDasharray="2 3" />}
              <circle cx="60" cy={y + 16} r="14" fill={r.terminal ? accent : WHITE} stroke={dotColor} strokeWidth="2.5" />
              <text x="60" y={y + 21} textAnchor="middle" fontFamily={TXT} fontSize="14" fontWeight="800" fill={r.terminal ? WHITE : dotColor}>{dotFill}</text>
              <rect x="84" y={y} width="692" height="60" rx="8" fill={r.terminal ? `${accent}1A` : BG} stroke={r.terminal ? accent : MUTED_FAINT} />
              <text x="100" y={y + 22} fontFamily={MONO} fontSize="11" fontWeight="800" fill={MUTED}>{r.id}</text>
              <text x="136" y={y + 22} fontFamily={TXT} fontSize="13.5" fontWeight="700" fill={TEXT}>{r.label}</text>
              <text x="100" y={y + 44} fontFamily={MONO} fontSize="10.5" fill={TEXT_MUTED}>{r.detail}</text>
              <rect x="700" y={y + 12} width="64" height="22" rx="5" fill={r.matched ? '#d1fae5' : '#fef3c7'} />
              <text x="732" y={y + 27} textAnchor="middle" fontFamily={TXT} fontSize="10" fontWeight="800" fill={r.matched ? '#065f46' : '#92400E'}>
                {r.matched ? 'MATCH' : 'No Match'}
              </text>
            </g>
          );
        })
      )}
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{skip ? '—' : 'Verdict: real_fault @ confidence 0.86 · 5 rules contributed'}</text>
    </svg>
  );
}

/* ─── dag-task-graph v2 (800×600 — workflow viewer with canvas + side panel) ─── */
export function DagTaskGraph({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const PANEL_X = 580;

  /* Node positions on the canvas (within x=40-560, y=170-440) */
  const nodes = [
    { id: 't0', label: 'Diagnose',  detail: 'real_fault @ 86%',           x: 60,  y: 280, w: 140, h: 64, state: 'done' },
    { id: 't1', label: 'Plan',      detail: 'EOP-COOL-RACK-01',           x: 220, y: 280, w: 140, h: 64, state: 'done' },
    { id: 't2', label: 'Dispatch',  detail: 'Operator → R13',             x: 380, y: 280, w: 140, h: 64, state: 'active' },
    { id: 't3a',label: 'Louver-2',  detail: 'Close RAD-2 50%',            x: 220, y: 380, w: 140, h: 56, state: 'pending' },
    { id: 't3b',label: 'Open damper',detail: 'R13 perforated tile',        x: 380, y: 380, w: 140, h: 56, state: 'pending' },
    { id: 't4', label: 'Verify',    detail: '≤26 °C sustained 2 min',     x: 540, y: 280, w: 140, h: 64, state: 'pending' },
  ];
  /* Edges */
  const edges = [
    { from: 't0', to: 't1' },
    { from: 't1', to: 't2' },
    { from: 't2', to: 't3a', branch: true },
    { from: 't2', to: 't3b', branch: true },
    { from: 't3a', to: 't4' },
    { from: 't3b', to: 't4' },
  ];

  const nodeStyle = (state) => {
    if (skip) return { fill: MUTED_BG, stroke: MUTED_FAINT, dash: '3 3', textColor: MUTED, detailColor: MUTED };
    if (state === 'done')    return { fill: '#d1fae5', stroke: '#10b981', textColor: '#065f46', detailColor: '#065f46' };
    if (state === 'active')  return { fill: accent,    stroke: accent,    textColor: WHITE,     detailColor: WHITE     };
    return { fill: WHITE, stroke: MUTED_FAINT, dash: '3 3', textColor: TEXT_MUTED, detailColor: MUTED };
  };
  const findNode = (id) => nodes.find(n => n.id === id);
  const edgePath = (from, to) => {
    const a = findNode(from);
    const b = findNode(to);
    const x1 = a.x + a.w;
    const y1 = a.y + a.h / 2;
    const x2 = b.x;
    const y2 = b.y + b.h / 2;
    const midX = (x1 + x2) / 2;
    return `M${x1} ${y1} C${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
  };

  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={WHITE} />
      <TopBar title="EOP Task Graph · TKT-0142"
              subtitle={skip ? 'plan not invoked' : 'EOP-COOL-RACK-01 · 6 steps · 1 branch · ◉ rollback armed'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'RUNNING'} />

      {/* Sub-toolbar */}
      <rect x="0" y="64" width="800" height="48" fill={BG} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <rect x="24" y="78" width="40" height="22" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="44" y="93" textAnchor="middle" fontFamily={TXT} fontSize="12" fontWeight="700" fill={TEXT_MUTED}>▶</text>
      <rect x="68" y="78" width="40" height="22" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="88" y="93" textAnchor="middle" fontFamily={TXT} fontSize="12" fontWeight="700" fill={TEXT_MUTED}>⏸</text>
      <rect x="112" y="78" width="40" height="22" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="132" y="93" textAnchor="middle" fontFamily={TXT} fontSize="12" fontWeight="700" fill={TEXT_MUTED}>↺</text>
      <text x="172" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>·  zoom 100%  ·  6 nodes · 6 edges  ·  rollback graph available</text>
      <rect x="640" y="78" width="140" height="22" rx="5" fill={skip ? MUTED_BG : '#d1fae5'} stroke={skip ? MUTED_FAINT : '#10b981'} />
      <text x="710" y="92" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={skip ? MUTED : '#065f46'}>● validated · sealed</text>

      {/* Canvas grid */}
      <rect x="0" y="112" width={PANEL_X} height="488" fill={BG} />
      <g stroke={BORDER} strokeWidth="0.5" opacity="0.4">
        {[160, 240, 320, 400, 480, 560].map(y => <line key={`h${y}`} x1="0" y1={y} x2={PANEL_X} y2={y} />)}
        {[80, 160, 240, 320, 400, 480].map(x => <line key={`v${x}`} x1={x} y1="112" x2={x} y2="600" />)}
      </g>

      {!skip && (
        <text x="20" y="150" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">EXECUTION GRAPH</text>
      )}

      {/* Edges */}
      {edges.map((e, i) => {
        const a = findNode(e.from);
        const isDone = a.state === 'done';
        return (
          <g key={i}>
            <path d={edgePath(e.from, e.to)}
                  fill="none"
                  stroke={skip ? MUTED_FAINT : (isDone ? accent : MUTED_FAINT)}
                  strokeWidth={isDone ? 3 : 2}
                  strokeDasharray={skip || !isDone ? '4 3' : 'none'} />
          </g>
        );
      })}

      {/* Branch indicator label */}
      {!skip && (
        <>
          <rect x="370" y="328" width="62" height="20" rx="3" fill={WHITE} stroke={accent} />
          <text x="401" y="342" textAnchor="middle" fontFamily={TXT} fontSize="10" fontWeight="700" fill={accent}>parallel</text>
        </>
      )}

      {/* Nodes */}
      {nodes.map(n => {
        const s = nodeStyle(n.state);
        const isActive = n.state === 'active';
        return (
          <g key={n.id}>
            <rect x={n.x} y={n.y} width={n.w} height={n.h} rx="8"
                  fill={s.fill} stroke={s.stroke} strokeWidth="2"
                  strokeDasharray={s.dash} />
            {isActive && !skip && (
              <rect x={n.x - 4} y={n.y - 4} width={n.w + 8} height={n.h + 8} rx="10"
                    fill="none" stroke={accent} strokeWidth="2" opacity="0.35">
                <animate attributeName="opacity" values="0.35;0.6;0.35" dur="1.6s" repeatCount="indefinite" />
              </rect>
            )}
            <text x={n.x + 14} y={n.y + 26} fontFamily={TXT} fontSize="13" fontWeight="800" fill={s.textColor}>{n.label}</text>
            <text x={n.x + 14} y={n.y + 44} fontFamily={TXT} fontSize="11" fontWeight="500" fill={s.detailColor}>{n.detail}</text>
            {n.state === 'done' && (
              <g transform={`translate(${n.x + n.w - 24} ${n.y + 10})`}>
                <circle cx="6" cy="6" r="8" fill="#10b981" />
                <path d="M2 6 l3 3 l6 -6" stroke={WHITE} strokeWidth="2" fill="none" strokeLinecap="round" />
              </g>
            )}
            {n.state === 'active' && (
              <circle cx={n.x + n.w - 18} cy={n.y + 18} r="6" fill={WHITE}>
                <animate attributeName="opacity" values="1;0.4;1" dur="1.2s" repeatCount="indefinite" />
              </circle>
            )}
            {/* Step number */}
            <rect x={n.x + 6} y={n.y - 12} width="22" height="18" rx="4" fill={WHITE} stroke={s.stroke} />
            <text x={n.x + 17} y={n.y + 1} textAnchor="middle" fontFamily={MONO} fontSize="10" fontWeight="800" fill={s.stroke}>{n.id}</text>
          </g>
        );
      })}

      {/* Side panel */}
      <rect x={PANEL_X} y="112" width={800 - PANEL_X} height="488" fill={WHITE} />
      <line x1={PANEL_X} y1="112" x2={PANEL_X} y2="600" stroke={BORDER} strokeWidth="1" />
      <text x={PANEL_X + 20} y="142" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">PROGRESS</text>
      <text x={PANEL_X + 20} y="178" fontFamily={TXT} fontSize="36" fontWeight="800" fill={skip ? MUTED : accent}>
        {skip ? '—' : '3 / 6'}
      </text>
      <text x={PANEL_X + 20} y="196" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>steps completed</text>
      <rect x={PANEL_X + 20} y="212" width="180" height="8" rx="4" fill={MUTED_BG} />
      {!skip && <rect x={PANEL_X + 20} y="212" width="90" height="8" rx="4" fill={accent} />}
      <text x={PANEL_X + 20} y="234" fontFamily={TXT} fontSize="10" fontWeight="500" fill={MUTED}>{skip ? 'not started' : '50% · on track'}</text>

      <line x1={PANEL_X + 20} y1="252" x2="780" y2="252" stroke={BORDER} strokeWidth="1" />

      <text x={PANEL_X + 20} y="276" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">CURRENT STEP</text>
      <text x={PANEL_X + 20} y="300" fontFamily={TXT} fontSize="14" fontWeight="800" fill={skip ? MUTED : TEXT}>
        {skip ? '—' : 'Dispatch · t2'}
      </text>
      <text x={PANEL_X + 20} y="318" fontFamily={TXT} fontSize="11" fontWeight="500" fill={TEXT_MUTED}>
        {skip ? 'idle' : 'Operator on route'}
      </text>
      <text x={PANEL_X + 20} y="334" fontFamily={MONO} fontSize="10" fill={MUTED}>{skip ? '—' : 'ETA · 00:48'}</text>

      <line x1={PANEL_X + 20} y1="352" x2="780" y2="352" stroke={BORDER} strokeWidth="1" />

      <text x={PANEL_X + 20} y="376" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">SAFETY</text>
      {[
        { label: 'Rollback armed', ok: !skip },
        { label: 'Timeout 13 min',  ok: !skip },
        { label: 'Auth not required', ok: !skip },
      ].map((s, i) => (
        <g key={i}>
          <circle cx={PANEL_X + 26} cy={394 + i * 22} r="5" fill={s.ok ? '#10b981' : MUTED_FAINT} />
          {s.ok && <path d={`M${PANEL_X + 23} ${394 + i * 22} l3 3 l5 -5`} stroke={WHITE} strokeWidth="1.5" fill="none" strokeLinecap="round" />}
          <text x={PANEL_X + 40} y={398 + i * 22} fontFamily={TXT} fontSize="11" fontWeight="500" fill={s.ok ? TEXT : MUTED}>{s.label}</text>
        </g>
      ))}

      <line x1={PANEL_X + 20} y1="476" x2="780" y2="476" stroke={BORDER} strokeWidth="1" />

      <text x={PANEL_X + 20} y="500" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">RECENT EVENTS</text>
      {!skip ? (
        <>
          <text x={PANEL_X + 20} y="520" fontFamily={MONO} fontSize="10" fill={MUTED}>10:17</text>
          <text x={PANEL_X + 60} y="520" fontFamily={TXT} fontSize="11" fill={TEXT_MUTED}>t2 started</text>
          <text x={PANEL_X + 20} y="540" fontFamily={MONO} fontSize="10" fill={MUTED}>10:16</text>
          <text x={PANEL_X + 60} y="540" fontFamily={TXT} fontSize="11" fill={TEXT_MUTED}>t1 done</text>
          <text x={PANEL_X + 20} y="560" fontFamily={MONO} fontSize="10" fill={MUTED}>10:14</text>
          <text x={PANEL_X + 60} y="560" fontFamily={TXT} fontSize="11" fill={TEXT_MUTED}>t0 done</text>
        </>
      ) : (
        <text x={PANEL_X + 20} y="540" fontFamily={TXT} fontSize="11" fontStyle="italic" fill={MUTED}>no events</text>
      )}
      <text x={PANEL_X + 20} y="584" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>View Full Trace →</text>
    </svg>
  );
}

/* ─── confidence-meter v2 (verdict confidence scorer) ───────────────── */
export function ConfidenceMeter({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const pct = skip ? 0 : 0.86;
  const evidence = [
    { label: 'Neighbor sensors clean',         conf: 0.95 },
    { label: 'Trend consistent · airflow',     conf: 0.88 },
    { label: 'No comms gap in last 30 m',      conf: 0.92 },
    { label: 'No prior drift events · sensor', conf: 0.74 },
    { label: 'Thermal image confirms hotspot', conf: 0.81 },
  ];
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Diagnosis Confidence Scorer"
              subtitle={skip ? 'not scored' : 'verdict: real_fault · cause: perforated tile partial block'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'SCORED'} />

      {/* Sub-header */}
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="92" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">MODEL</text>
      <text x="78" y="92" fontFamily={MONO} fontSize="12" fontWeight="700" fill={TEXT}>diag-classifier v3.2 · n=142 priors · BM25 + GBM</text>
      <rect x="624" y="78" width="156" height="24" rx="5" fill="#d1fae5" />
      <text x="702" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill="#065f46">▲ +4 pts vs last 24 h</text>

      {/* Main confidence circle */}
      <circle cx="220" cy="320" r="130" fill="none" stroke={MUTED_FAINT} strokeWidth="20" />
      {!skip && (
        <circle cx="220" cy="320" r="130" fill="none" stroke={accent} strokeWidth="20" strokeLinecap="round"
                strokeDasharray={`${pct * 2 * Math.PI * 130} ${2 * Math.PI * 130}`}
                transform="rotate(-90 220 320)" />
      )}
      <text x="220" y="320" textAnchor="middle" fontFamily={MONO} fontSize="68" fontWeight="800" fill={skip ? MUTED : accent}>{skip ? '—' : '86'}</text>
      <text x="220" y="354" textAnchor="middle" fontFamily={TXT} fontSize="20" fontWeight="700" fill={MUTED}>{skip ? '' : '%'}</text>
      <text x="220" y="388" textAnchor="middle" fontFamily={TXT} fontSize="12" fontWeight="600" fill={MUTED}>{skip ? 'not scored' : 'confidence'}</text>

      {/* Threshold marker */}
      <text x="220" y="478" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">DECISION THRESHOLD</text>
      <text x="220" y="502" textAnchor="middle" fontFamily={MONO} fontSize="16" fontWeight="800" fill={skip ? MUTED : '#10b981'}>{skip ? '— / 0.60' : '0.86 / 0.60'}</text>
      <text x="220" y="520" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{skip ? '—' : '✓ above threshold by 0.26'}</text>

      {/* Evidence breakdown */}
      <rect x="380" y="140" width="396" height="416" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="400" y="170" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">EVIDENCE CONTRIBUTING TO VERDICT</text>
      {evidence.map((e, i) => {
        const y = 200 + i * 68;
        return (
          <g key={e.label}>
            <text x="400" y={y} fontFamily={TXT} fontSize="13" fontWeight="600" fill={skip ? MUTED : TEXT}>{e.label}</text>
            <text x="756" y={y} textAnchor="end" fontFamily={MONO} fontSize="14" fontWeight="800" fill={skip ? MUTED : accent}>{skip ? '—' : e.conf.toFixed(2)}</text>
            <rect x="400" y={y + 10} width="356" height="10" rx="5" fill={MUTED_BG} />
            {!skip && <rect x="400" y={y + 10} width={356 * e.conf} height="10" rx="5" fill={accent} />}
            <text x="400" y={y + 38} fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>weight · {(0.18 + i * 0.04).toFixed(2)} · feature index #{i + 11}</text>
          </g>
        );
      })}
      <rect x="0" y="568" width="800" height="32" fill={WHITE} />
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>± 4% uncertainty (95% CI) · scored in 42 ms · feeds Risk Tier evaluator</text>
      <text x="776" y="588" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>Explain features →</text>
    </svg>
  );
}

/* ─── risk-tier-badge v2 (3-tier stoplight + decision reason) ───────── */
export function RiskTierBadge({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const tiers = [
    { tier: 'LOW',    val: 0.18, bg: '#d1fae5', fg: '#065f46', stroke: '#10b981', cond: 'No customer impact · redundancy intact' },
    { tier: 'MEDIUM', val: 0.45, bg: '#fef3c7', fg: '#92400e', stroke: '#f59e0b', cond: 'Local impact · redundancy degraded' },
    { tier: 'HIGH',   val: 0.91, bg: '#fee2e2', fg: '#991b1b', stroke: '#dc2626', cond: 'Customer-visible · redundancy at risk' },
  ];
  const selectedIdx = skip ? -1 : 2;
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Risk Tier Evaluator · EOP-S23-MIGRATE-RACK-07"
              subtitle={skip ? 'not evaluated' : 'tier=HIGH · 0.91 score · authorisation chain required'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'EVALUATED'} />
      {/* Sub-toolbar */}
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="92" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">PROPOSED ACTION</text>
      <text x="160" y="92" fontFamily={MONO} fontSize="12" fontWeight="700" fill={TEXT}>engage_standby_loop() · migrate_rack_07()</text>
      <rect x="660" y="78" width="120" height="24" rx="5" fill="#fee2e2" stroke="#fca5a5" />
      <text x="720" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill="#dc2626">⚠ HIGH RISK</text>

      {/* Three tier cards */}
      {tiers.map((t, i) => {
        const x = 24 + i * 256;
        const sel = i === selectedIdx;
        return (
          <g key={t.tier}>
            <rect x={x} y="140" width="240" height="260" rx="12"
                  fill={skip ? MUTED_BG : (sel ? t.bg : WHITE)}
                  stroke={skip ? MUTED_FAINT : (sel ? t.stroke : MUTED_FAINT)}
                  strokeWidth={sel ? 3 : 1.5}
                  strokeDasharray={skip && !sel ? '4 3' : undefined} />
            {sel && (
              <rect x={x} y="140" width="240" height="6" rx="3" fill={t.stroke} />
            )}
            {/* Big stop-light circle */}
            <circle cx={x + 120} cy="220" r="36" fill={skip ? MUTED_FAINT : (sel ? t.stroke : MUTED_BG)} />
            {sel && (
              <>
                <path d={`M${x + 102} 220 l12 12 l24 -24`} stroke={WHITE} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </>
            )}
            <text x={x + 120} y="290" textAnchor="middle" fontFamily={TXT} fontSize="22" fontWeight="800" fill={skip ? MUTED : (sel ? t.fg : MUTED)}>{t.tier}</text>
            <text x={x + 120} y="310" textAnchor="middle" fontFamily={MONO} fontSize="13" fontWeight="700" fill={skip ? MUTED : t.stroke}>{skip ? '—' : `≥ ${t.val.toFixed(2)}`}</text>
            {/* Condition pills */}
            <line x1={x + 20} y1="328" x2={x + 220} y2="328" stroke={MUTED_FAINT} strokeWidth="1" />
            <text x={x + 20} y="350" fontFamily={TXT} fontSize="10.5" fontWeight="500" fill={skip ? MUTED : TEXT_MUTED}>{t.cond.split(' · ').map((c, j) => (
              <tspan key={j} x={x + 20} dy={j === 0 ? 0 : 14}>{c}</tspan>
            ))}</text>
          </g>
        );
      })}

      {/* Reason block */}
      <rect x="24" y="420" width="752" height="140" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="44" y="450" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">EVALUATION REASONING</text>
      {!skip ? (
        <>
          <text x="44" y="478" fontFamily={TXT} fontSize="14" fontWeight="700" fill={TEXT}>Redundancy impact · customer-visible action · brief load spike expected</text>
          <text x="44" y="500" fontFamily={TXT} fontSize="12" fontWeight="500" fill={TEXT_MUTED}>Requires Tenant Alpha ack + Ground Flight Director sign-off · timeout 90 s · fallback: defer</text>
          <text x="44" y="520" fontFamily={MONO} fontSize="11.5" fill={MUTED}>rules matched: high_risk_action · customer_visible · redundancy_degrades</text>
          <text x="44" y="540" fontFamily={MONO} fontSize="11.5" fill={MUTED}>policy: escalation_rules.yaml@v3.2 · validated · sealed by orchestration</text>
        </>
      ) : (
        <text x="400" y="490" textAnchor="middle" fontFamily={TXT} fontSize="14" fontStyle="italic" fill={MUTED}>not evaluated</text>
      )}
      <rect x="0" y="568" width="800" height="32" fill={WHITE} />
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>evaluated in 8 ms · 12 policy rules · 3 active conditions matched</text>
      <text x="776" y="588" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>Trigger auth chain →</text>
    </svg>
  );
}

/* ─── eta-clock v2 (countdown clock + window + escalation) ──────────── */
export function EtaClock({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const elapsed = skip ? 0 : 0.62;
  const cx = 280, cy = 320, r = 130;
  const angleStart = -Math.PI / 2;
  const angleEnd = angleStart + 2 * Math.PI * elapsed;
  const ax = cx + r * Math.cos(angleStart);
  const ay = cy + r * Math.sin(angleStart);
  const bx = cx + r * Math.cos(angleEnd);
  const by = cy + r * Math.sin(angleEnd);
  const largeArc = elapsed > 0.5 ? 1 : 0;
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Verify Window · ETA Monitor"
              subtitle={skip ? 'no timer running · idle' : 'sustained ≤ 26 °C / 5 min · running · 3:06 elapsed'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'RUNNING'} />
      {/* Status bar */}
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="92" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">TIMER FOR</text>
      <text x="120" y="92" fontFamily={MONO} fontSize="12" fontWeight="700" fill={TEXT}>verify_step · TKT-0142 · EOP-COOL-RACK-01</text>
      <rect x="660" y="78" width="120" height="24" rx="5" fill={skip ? MUTED_BG : `${accent}26`} />
      <text x="720" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={skip ? MUTED : accent}>{skip ? 'IDLE' : '● COUNTDOWN'}</text>

      {/* Countdown ring */}
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={MUTED_FAINT} strokeWidth="14" />
      {!skip && (
        <path
          d={`M ${ax.toFixed(2)} ${ay.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${bx.toFixed(2)} ${by.toFixed(2)}`}
          fill="none" stroke={accent} strokeWidth="14" strokeLinecap="round"
        />
      )}
      {/* Ticks */}
      {[0, 0.25, 0.5, 0.75].map(t => {
        const a = -Math.PI / 2 + 2 * Math.PI * t;
        const x1 = cx + (r - 22) * Math.cos(a);
        const y1 = cy + (r - 22) * Math.sin(a);
        const x2 = cx + r * Math.cos(a);
        const y2 = cy + r * Math.sin(a);
        return <line key={t} x1={x1} y1={y1} x2={x2} y2={y2} stroke={MUTED} strokeWidth="2" />;
      })}
      <text x={cx} y={cy - 4} textAnchor="middle" fontFamily={MONO} fontSize="60" fontWeight="800" fill={skip ? MUTED : accent}>{skip ? '0:00' : '1:54'}</text>
      <text x={cx} y={cy + 26} textAnchor="middle" fontFamily={TXT} fontSize="14" fontWeight="600" fill={MUTED}>{skip ? 'no eta' : 'remaining'}</text>
      <text x={cx} y={cy + 80} textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={skip ? MUTED : '#10b981'} letterSpacing="0.06em">{skip ? '' : '✓ ON TRACK'}</text>

      {/* Side panel */}
      <rect x="480" y="140" width="296" height="416" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="504" y="172" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">WINDOW DETAILS</text>
      {[
        { label: 'Started at',  v: skip ? '—' : '10:18:02' },
        { label: 'Will end at', v: skip ? '—' : '10:23:02' },
        { label: 'Window',      v: skip ? '—' : '5:00 (sustained)' },
        { label: 'Elapsed',     v: skip ? '—' : '3:06 · 62%' },
        { label: 'Remaining',   v: skip ? '—' : '1:54 · 38%' },
        { label: 'Verify target', v: skip ? '—' : '≤ 26 °C inlet' },
      ].map((row, i) => {
        const y = 200 + i * 40;
        return (
          <g key={row.label}>
            <text x="504" y={y} fontFamily={TXT} fontSize="12" fontWeight="500" fill={MUTED}>{row.label}</text>
            <text x="752" y={y} textAnchor="end" fontFamily={MONO} fontSize="13.5" fontWeight="700" fill={skip ? MUTED : (i === 4 ? accent : TEXT)}>{row.v}</text>
          </g>
        );
      })}
      <line x1="504" y1="460" x2="752" y2="460" stroke={BORDER} strokeWidth="1" />
      <text x="504" y="488" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">ESCALATION ON BREACH</text>
      <text x="504" y="510" fontFamily={TXT} fontSize="12" fontWeight="600" fill={TEXT}>{skip ? 'no rule loaded' : 'Page L2 on-call · invoke fallback EOP'}</text>
      <text x="504" y="528" fontFamily={MONO} fontSize="11" fill={MUTED}>fallback: EOP-S23-MIGRATE-RACK-07</text>

      <rect x="0" y="568" width="800" height="32" fill={WHITE} />
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>1 active timer · feeds Status Verification + Orchestration · audit-logged</text>
    </svg>
  );
}

/* ─── decision-tree v2 (branch logic editor) ────────────────────────── */
export function DecisionTree({ accent, light, variant }) {
  const skip = variant === 'skipped';
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={WHITE} />
      <TopBar title="Branch Generator · verify-fail handler"
              subtitle={skip ? 'no branches authored' : 'EOP-COOL-RACK-01 · post-verify decision · 2 outcomes'}
              accent={accent} skip={skip} />
      <rect x="0" y="64" width="800" height="48" fill={BG} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="92" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">VARIABLES IN SCOPE</text>
      <text x="180" y="92" fontFamily={MONO} fontSize="12" fontWeight="700" fill={TEXT}>verify_metric · rack_inlet_temp · sustained_min · timeout · risk_tier</text>
      <rect x="660" y="78" width="120" height="24" rx="5" fill={accent} />
      <text x="720" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={WHITE}>+ Add branch</text>

      {/* Input arrow */}
      <line x1="40" y1="220" x2="180" y2="220" stroke={skip ? MUTED_FAINT : TEXT_MUTED} strokeWidth="2" />
      <polygon points="180,220 172,214 172,226" fill={skip ? MUTED_FAINT : TEXT_MUTED} />
      <text x="48" y="208" fontFamily={MONO} fontSize="11" fill={MUTED}>verify_metric</text>
      <text x="48" y="240" fontFamily={MONO} fontSize="11" fill={MUTED}>r13_inlet_temp · 24.0 °C</text>

      {/* Decision diamond */}
      <polygon points="280,220 380,160 480,220 380,280" fill={skip ? MUTED_BG : light} stroke={skip ? MUTED_FAINT : accent} strokeWidth="2" strokeDasharray={skip ? '4 3' : undefined} />
      <text x="380" y="212" textAnchor="middle" fontFamily={TXT} fontSize="13" fontWeight="700" fill={skip ? MUTED : TEXT}>verify ≤ 26 °C</text>
      <text x="380" y="232" textAnchor="middle" fontFamily={TXT} fontSize="13" fontWeight="700" fill={skip ? MUTED : TEXT}>sustained 2 min?</text>

      {/* True branch */}
      <line x1="480" y1="220" x2="560" y2="180" stroke={skip ? MUTED_FAINT : '#10b981'} strokeWidth="2.5" />
      <polygon points="560,180 552,174 552,186" fill={skip ? MUTED_FAINT : '#10b981'} />
      <text x="500" y="186" fontFamily={TXT} fontSize="11" fontWeight="800" fill={skip ? MUTED : '#10b981'}>YES</text>
      <rect x="560" y="148" width="200" height="72" rx="8" fill={skip ? MUTED_BG : '#d1fae5'} stroke={skip ? MUTED_FAINT : '#10b981'} strokeWidth="2" strokeDasharray={skip ? '4 3' : undefined} />
      <text x="660" y="172" textAnchor="middle" fontFamily={TXT} fontSize="14" fontWeight="800" fill={skip ? MUTED : '#065f46'}>CLOSE TICKET</text>
      <text x="660" y="192" textAnchor="middle" fontFamily={TXT} fontSize="10.5" fontWeight="500" fill={skip ? MUTED : '#065f46'}>EOP done · notify recovery</text>
      <text x="660" y="208" textAnchor="middle" fontFamily={TXT} fontSize="10.5" fontWeight="500" fill={skip ? MUTED : '#065f46'}>seal audit chain</text>

      {/* False branch (two sub-paths) */}
      <line x1="380" y1="280" x2="380" y2="350" stroke={skip ? MUTED_FAINT : '#dc2626'} strokeWidth="2.5" />
      <text x="390" y="320" fontFamily={TXT} fontSize="11" fontWeight="800" fill={skip ? MUTED : '#dc2626'}>NO</text>

      {/* Sub-decision */}
      <polygon points="280,400 380,340 480,400 380,460" fill={skip ? MUTED_BG : '#fef3c7'} stroke={skip ? MUTED_FAINT : '#f59e0b'} strokeWidth="2" strokeDasharray={skip ? '4 3' : undefined} />
      <text x="380" y="392" textAnchor="middle" fontFamily={TXT} fontSize="13" fontWeight="700" fill={skip ? MUTED : '#92400e'}>risk_tier &lt; high?</text>
      <text x="380" y="412" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="500" fill={skip ? MUTED : '#92400e'}>(re-eval after fail)</text>

      {/* Sub-branches */}
      <line x1="280" y1="400" x2="200" y2="430" stroke={skip ? MUTED_FAINT : '#f59e0b'} strokeWidth="2" />
      <text x="220" y="424" fontFamily={TXT} fontSize="11" fontWeight="800" fill={skip ? MUTED : '#f59e0b'}>YES</text>
      <rect x="40" y="422" width="200" height="72" rx="8" fill={skip ? MUTED_BG : '#fef3c7'} stroke={skip ? MUTED_FAINT : '#f59e0b'} strokeWidth="2" strokeDasharray={skip ? '4 3' : undefined} />
      <text x="140" y="446" textAnchor="middle" fontFamily={TXT} fontSize="14" fontWeight="800" fill={skip ? MUTED : '#92400e'}>RETRY · STANDBY LOOP</text>
      <text x="140" y="466" textAnchor="middle" fontFamily={TXT} fontSize="10.5" fontWeight="500" fill={skip ? MUTED : '#92400e'}>requires auth approval</text>
      <text x="140" y="482" textAnchor="middle" fontFamily={TXT} fontSize="10.5" fontWeight="500" fill={skip ? MUTED : '#92400e'}>runbook handoff</text>

      <line x1="480" y1="400" x2="560" y2="430" stroke={skip ? MUTED_FAINT : '#dc2626'} strokeWidth="2" />
      <text x="540" y="424" fontFamily={TXT} fontSize="11" fontWeight="800" fill={skip ? MUTED : '#dc2626'}>NO</text>
      <rect x="560" y="422" width="200" height="72" rx="8" fill={skip ? MUTED_BG : '#fee2e2'} stroke={skip ? MUTED_FAINT : '#dc2626'} strokeWidth="2" strokeDasharray={skip ? '4 3' : undefined} />
      <text x="660" y="446" textAnchor="middle" fontFamily={TXT} fontSize="14" fontWeight="800" fill={skip ? MUTED : '#991b1b'}>ESCALATE · L2 ON-CALL</text>
      <text x="660" y="466" textAnchor="middle" fontFamily={TXT} fontSize="10.5" fontWeight="500" fill={skip ? MUTED : '#991b1b'}>page · open war room</text>
      <text x="660" y="482" textAnchor="middle" fontFamily={TXT} fontSize="10.5" fontWeight="500" fill={skip ? MUTED : '#991b1b'}>freeze workload</text>

      {/* Footer */}
      <rect x="0" y="540" width="800" height="60" fill={BG} />
      <line x1="0" y1="540" x2="800" y2="540" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="566" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">RUNTIME</text>
      <text x="24" y="586" fontFamily={TXT} fontSize="12" fontWeight="500" fill={TEXT}>{skip ? 'generator not invoked' : '1 branch authored · 2 sub-conditions · 3 leaf actions · rollback armed'}</text>
      <text x="776" y="586" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>Open as DSL →</text>
    </svg>
  );
}

/* ─── rollback-stack v2 (LIFO action stack with trigger config) ─────── */
export function RollbackStack({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const stack = [
    { id: 't1', op: 'slew_louver_rad2(50%)', rb: 'reset_louver_rad2', exec: true,  exec_at: '10:18:02', target: 'LOUVER-RAD-2' },
    { id: 't2', op: 'open_tile_damper(75)', rb: 'close_tile_damper',  exec: true,  exec_at: '10:18:09', target: 'TILE.R13' },
    { id: 't3', op: 'ramp_pump_vfd(+10%)',  rb: 'reset_pump_vfd',      exec: false, exec_at: null,       target: 'PUMP-VFD-1' },
    { id: 't4', op: 'verify(sustain 2min)', rb: '—',                  exec: false, exec_at: null,       target: 'STATUS.r13' },
  ];
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Rollback Stack · LIFO · TKT-0142"
              subtitle={skip ? 'no actions armed' : `${stack.length} actions · 2 executed · 2 pending · rollback armed`}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'ARMED'} />

      {/* Sub-toolbar */}
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <rect x="24" y="78" width="100" height="24" rx="5" fill="#fef3c7" stroke="#fcd34d" />
      <text x="74" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill="#92400e">⚠ ROLLBACK</text>
      <rect x="132" y="78" width="100" height="24" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="182" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>Force Step</text>
      <rect x="240" y="78" width="100" height="24" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="290" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>Dry-run</text>
      <text x="360" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>·  triggers · verify=fail OR timeout 13 min</text>

      {/* Column headers */}
      <rect x="0" y="112" width="800" height="36" fill={MUTED_BG} />
      <line x1="0" y1="148" x2="800" y2="148" stroke={BORDER} strokeWidth="1" />
      <text x="24"  y="134" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">ID</text>
      <text x="80"  y="134" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">FORWARD ACTION</text>
      <text x="380" y="134" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">ROLLBACK</text>
      <text x="600" y="134" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">TARGET</text>
      <text x="776" y="134" textAnchor="end" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">STATUS</text>

      {skip ? (
        <>
          <rect x="40" y="180" width="720" height="320" rx="10" fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="6 4" />
          <text x="400" y="340" textAnchor="middle" fontFamily={TXT} fontSize="22" fontWeight="700" fill={MUTED}>No actions armed</text>
        </>
      ) : (
        stack.map((s, i) => {
          const y = 148 + i * 76;
          return (
            <g key={s.id}>
              <rect x="0" y={y} width="800" height="76" fill={i % 2 === 0 ? WHITE : BG} />
              {s.exec && <rect x="0" y={y} width="3" height="76" fill="#10b981" />}
              {!s.exec && <rect x="0" y={y} width="3" height="76" fill={accent} />}

              {/* ID badge */}
              <rect x="24" y={y + 26} width="40" height="24" rx="4" fill={s.exec ? accent : MUTED_BG} stroke={s.exec ? accent : MUTED_FAINT} />
              <text x="44" y={y + 42} textAnchor="middle" fontFamily={MONO} fontSize="13" fontWeight="800" fill={s.exec ? WHITE : MUTED}>{s.id}</text>

              {/* Forward */}
              <text x="80" y={y + 30} fontFamily={MONO} fontSize="14" fontWeight="800" fill={TEXT}>{s.op}</text>
              <text x="80" y={y + 50} fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{s.exec_at ? `executed at ${s.exec_at}` : 'queued · pre-armed'}</text>

              {/* Arrow */}
              <line x1="356" y1={y + 38} x2="376" y2={y + 38} stroke={accent} strokeWidth="2" />
              <polygon points={`376,${y + 38} 368,${y + 32} 368,${y + 44}`} fill={accent} />

              {/* Rollback */}
              <text x="380" y={y + 30} fontFamily={MONO} fontSize="13" fontWeight="700" fill={accent}>{s.rb}</text>
              <text x="380" y={y + 50} fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>auto-invoke on verify=fail · timeout 13m</text>

              {/* Target */}
              <text x="600" y={y + 30} fontFamily={MONO} fontSize="12" fontWeight="700" fill={TEXT}>{s.target}</text>
              <text x="600" y={y + 50} fontFamily={TXT} fontSize="10" fill={MUTED}>SpaceWire · ack</text>

              {/* Status */}
              {s.exec ? (
                <>
                  <rect x="700" y={y + 26} width="76" height="24" rx="4" fill="#d1fae5" />
                  <text x="738" y={y + 42} textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill="#065f46">✓ EXEC</text>
                </>
              ) : (
                <>
                  <rect x="700" y={y + 26} width="76" height="24" rx="4" fill={WHITE} stroke={accent} />
                  <text x="738" y={y + 42} textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill={accent}>● ARMED</text>
                </>
              )}
            </g>
          );
        })
      )}

      {/* Trigger banner */}
      <rect x="0" y="500" width="800" height="60" fill={skip ? MUTED_BG : '#fef3c7'} />
      <line x1="0" y1="500" x2="800" y2="500" stroke={skip ? MUTED_FAINT : '#fcd34d'} strokeWidth="1" />
      <circle cx="36" cy="530" r="10" fill="#f59e0b" />
      <text x="36" y="535" textAnchor="middle" fontFamily={TXT} fontSize="14" fontWeight="800" fill={WHITE}>!</text>
      <text x="60" y="526" fontFamily={TXT} fontSize="14" fontWeight="800" fill={skip ? MUTED : '#92400e'}>{skip ? 'Not engaged' : 'Trigger conditions'}</text>
      <text x="60" y="546" fontFamily={MONO} fontSize="12" fontWeight="500" fill={skip ? MUTED : '#92400e'}>{skip ? '—' : 'verify=fail OR timeout 13 min OR risk_tier=high (re-eval) OR operator interrupt'}</text>
      <rect x="0" y="568" width="800" height="32" fill={WHITE} />
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>LIFO · last forward action rolled back first · audit-trail captures every step</text>
      <text x="776" y="588" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>Simulate rollback →</text>
    </svg>
  );
}
