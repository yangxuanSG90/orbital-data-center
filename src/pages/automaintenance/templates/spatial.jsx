import { VB, TXT, MONO, WHITE, TEXT, TEXT_MUTED, MUTED, MUTED_FAINT, MUTED_BG, BG, BORDER, TopBar } from './_shared';

/* ─── cfd-airflow-field v2 (CFD: streamlines + vector field over hall plan) */
export function CfdAirflowField({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const W = 720, H = 360;
  const X0 = 40, Y0 = 124;
  /* Color-mapped temperature field — discretize to a coarse grid then color cells. */
  const cols = 24, rows = 12;
  const cellW = W / cols, cellH = H / rows;
  const tempAt = (cx, cy) => {
    /* hot spot near R13 around col=14, row=6 */
    const dx = cx - 14, dy = cy - 6;
    const d = Math.sqrt(dx * dx + dy * dy);
    return Math.max(20, 35 - d * 1.8);
  };
  const tempColor = (t) => {
    if (t > 30) return '#dc2626';
    if (t > 27) return '#F59E0B';
    if (t > 24) return '#FDE68A';
    if (t > 22) return '#A7F3D0';
    return '#BFDBFE';
  };
  /* Streamlines — a few curved paths flowing left→right with deflection around hot spot */
  const streamlines = [];
  for (let i = 0; i < 6; i++) {
    const startY = Y0 + (i + 0.5) * (H / 6);
    const midY = startY + (i < 3 ? -20 : 20);
    streamlines.push(`M ${X0} ${startY} Q ${X0 + W * 0.4} ${midY} ${X0 + W * 0.55} ${startY} T ${X0 + W} ${startY}`);
  }
  /* Vector arrows on a coarser grid */
  const vectors = [];
  for (let cx = 1; cx < cols; cx += 3) {
    for (let cy = 1; cy < rows; cy += 3) {
      const px = X0 + cx * cellW;
      const py = Y0 + cy * cellH;
      const dx = cx - 14, dy = cy - 6;
      const d = Math.sqrt(dx * dx + dy * dy) + 0.1;
      const ux = (1 - dy / d * 0.4);
      const uy = (- dx / d * 0.4);
      vectors.push({ px, py, ux, uy });
    }
  }
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={WHITE} />
      <TopBar title="Thermal Field Sim · SAT-23 BAY-A"
              subtitle={skip ? 'CFD not run' : 'k-ε turbulence · 2.4M cells · steady-state · t=converged'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'CONVERGED'} />
      <rect x="0" y="64" width="800" height="48" fill={BG} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} />
      <text x="24" y="92" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">VIEW</text>
      {['Streamlines', 'Vectors', 'Temp field', 'Iso-surf'].map((v, i) => {
        const x = 76 + i * 116;
        const active = i < 3;
        return (
          <g key={v}>
            <rect x={x} y="78" width="108" height="24" rx="5" fill={active ? accent : WHITE} stroke={active ? accent : MUTED_FAINT} />
            <text x={x + 54} y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={active ? WHITE : TEXT_MUTED}>{v}</text>
          </g>
        );
      })}
      <rect x="624" y="78" width="156" height="24" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="702" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>residual 4.2e-5 ✓</text>

      {/* Hall plan border */}
      <rect x={X0} y={Y0} width={W} height={H} fill="#0f172a" />

      {!skip ? (
        <>
          {/* Temperature field cells */}
          {Array.from({ length: rows }, (_, cy) =>
            Array.from({ length: cols }, (_, cx) => (
              <rect key={`${cx}-${cy}`}
                    x={X0 + cx * cellW} y={Y0 + cy * cellH}
                    width={cellW} height={cellH}
                    fill={tempColor(tempAt(cx, cy))}
                    opacity="0.55" />
            ))
          )}
          {/* Rack columns (vertical dividers) */}
          {[4, 8, 12, 16, 20].map(c => (
            <line key={c} x1={X0 + c * cellW} y1={Y0} x2={X0 + c * cellW} y2={Y0 + H} stroke={WHITE} strokeWidth="0.5" opacity="0.4" />
          ))}
          {/* Streamlines */}
          <defs>
            <marker id="streamArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,0 L10,5 L0,10 Z" fill="#1e293b" />
            </marker>
            <marker id="vecArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto">
              <path d="M0,0 L10,5 L0,10 Z" fill={WHITE} />
            </marker>
          </defs>
          {streamlines.map((d, i) => (
            <path key={i} d={d} fill="none" stroke="#1e293b" strokeWidth="2.5" opacity="0.7" markerEnd="url(#streamArrow)" />
          ))}
          {/* Vectors */}
          {vectors.map((v, i) => (
            <line key={i} x1={v.px} y1={v.py} x2={v.px + v.ux * 16} y2={v.py + v.uy * 16}
                  stroke={WHITE} strokeWidth="1.2" opacity="0.75" markerEnd="url(#vecArrow)" />
          ))}
          {/* Hot spot marker */}
          <circle cx={X0 + 14 * cellW} cy={Y0 + 6 * cellH} r="22" fill="none" stroke={WHITE} strokeWidth="2" />
          <circle cx={X0 + 14 * cellW} cy={Y0 + 6 * cellH} r="22" fill="none" stroke="#dc2626" strokeWidth="2" strokeDasharray="3 3" />
          <rect x={X0 + 14 * cellW + 28} y={Y0 + 6 * cellH - 14} width="80" height="22" rx="4" fill={WHITE} />
          <text x={X0 + 14 * cellW + 68} y={Y0 + 6 * cellH + 1} textAnchor="middle" fontFamily={MONO} fontSize="10" fontWeight="800" fill="#dc2626">R13 · 33.8°C</text>
        </>
      ) : (
        <>
          <rect x={X0} y={Y0} width={W} height={H} fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="6 4" />
          <text x={X0 + W/2} y={Y0 + H/2} textAnchor="middle" fontFamily={TXT} fontSize="22" fontWeight="700" fill={MUTED}>CFD not run</text>
        </>
      )}

      {/* Colorbar */}
      <text x="40" y="510" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.06em">TEMPERATURE °C</text>
      {[20, 22, 24, 27, 30, 35].map((t, i) => (
        <g key={t}>
          <rect x={40 + i * 90} y={520} width="80" height="18" rx="3" fill={tempColor(t)} />
          <text x={40 + i * 90 + 40} y={533} textAnchor="middle" fontFamily={MONO} fontSize="10" fontWeight="700" fill={t > 27 ? WHITE : TEXT}>{t}</text>
        </g>
      ))}
      <line x1="0" y1="560" x2="800" y2="560" stroke={BORDER} />
      <text x="24" y="582" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{skip ? '—' : 'mesh 2.4M cells · 3D nodal thermal solver · runtime 4m 22s · hot spot RACK-07 · advisory: open valve-R07'}</text>
    </svg>
  );
}

/* ─── thermal-image v2 (800×600 — synthetic IR radiator/rack strip viewer) ─ */
export function ThermalImage({ accent, light, variant }) {
  const skip = variant === 'skipped';

  /* Synthetic infrared capture viewport (480×360, 4:3). */
  const IMG_X = 52, IMG_Y = 140, IMG_W = 480, IMG_H = 360;
  /* ROI crosshair sits at the dead centre of the PNG. */
  const HOT_X = IMG_X + IMG_W / 2;   // 292
  const HOT_Y = IMG_Y + IMG_H / 2;   // 320

  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={WHITE} />
      <TopBar title="IR Strip · SAT-23 RAD-2 / RACK-07"
              subtitle={skip ? 'sensor offline · no thermal feed' : 'streaming · 12 fps · 320×240 raw · 14-bit'}
              accent={accent} skip={skip}
              badge={skip ? 'OFFLINE' : 'LIVE'} />

      {/* Sub-toolbar */}
      <rect x="0" y="64" width="800" height="48" fill={BG} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      {['IR', 'Visible', 'Blend'].map((m, i) => {
        const x = 24 + i * 88;
        const active = i === 0;
        return (
          <g key={m}>
            <rect x={x} y="78" width="80" height="22" rx="5"
                  fill={active ? accent : WHITE}
                  stroke={active ? accent : MUTED_FAINT} />
            <text x={x + 40} y="93" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700"
                  fill={active ? WHITE : TEXT_MUTED}>{m}</text>
          </g>
        );
      })}
      <text x="296" y="92" fontFamily={TXT} fontSize="12" fontWeight="500" fill={MUTED}>·  palette: Iron  ·  range 20.0–45.0 °C</text>
      <rect x="600" y="78" width="56" height="22" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="628" y="93" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>− zoom</text>
      <rect x="660" y="78" width="56" height="22" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="688" y="93" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>+ zoom</text>
      <rect x="720" y="78" width="56" height="22" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="748" y="93" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>Save</text>

      {/* Main image area: procedural IR thermal gradient (or skipped placeholder) */}
      <defs>
        <radialGradient id="irHotspotGrad" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="22%" stopColor="#f97316" />
          <stop offset="52%" stopColor="#dc2626" />
          <stop offset="78%" stopColor="#3b0764" />
          <stop offset="100%" stopColor="#0f172a" />
        </radialGradient>
      </defs>
      <rect x={IMG_X} y={IMG_Y} width={IMG_W} height={IMG_H} rx="4" fill={skip ? MUTED_BG : 'url(#irHotspotGrad)'} />
      {!skip && (
        <g opacity="0.22">
          {[1,2,3,4,5,6,7].map((c) => (
            <line key={`v${c}`} x1={IMG_X + c * 60} y1={IMG_Y} x2={IMG_X + c * 60} y2={IMG_Y + IMG_H} stroke="#94a3b8" strokeWidth="0.7" />
          ))}
          {[1,2,3,4,5].map((r) => (
            <line key={`h${r}`} x1={IMG_X} y1={IMG_Y + r * 60} x2={IMG_X + IMG_W} y2={IMG_Y + r * 60} stroke="#94a3b8" strokeWidth="0.7" />
          ))}
        </g>
      )}

      {skip ? (
        <>
          <text x={IMG_X + IMG_W / 2} y={IMG_Y + IMG_H / 2 - 8} textAnchor="middle" fontFamily={TXT} fontSize="22" fontWeight="700" fill={MUTED}>Sensor offline</text>
          <text x={IMG_X + IMG_W / 2} y={IMG_Y + IMG_H / 2 + 18} textAnchor="middle" fontFamily={TXT} fontSize="13" fontWeight="500" fill={MUTED}>IR telemetry strip reports no signal</text>
        </>
      ) : (
        <>
          {/* Agent ROI: crosshair + concentric rings on the brightest hot spot */}
          <circle cx={HOT_X} cy={HOT_Y} r="36" fill="none" stroke={WHITE} strokeWidth="2.5" opacity="0.95" />
          <circle cx={HOT_X} cy={HOT_Y} r="52" fill="none" stroke={WHITE} strokeWidth="1.5" opacity="0.55" />
          <line x1={HOT_X} y1={HOT_Y - 50} x2={HOT_X} y2={HOT_Y + 50} stroke={WHITE} strokeWidth="1.2" opacity="0.85" />
          <line x1={HOT_X - 50} y1={HOT_Y} x2={HOT_X + 50} y2={HOT_Y} stroke={WHITE} strokeWidth="1.2" opacity="0.85" />
          {/* ROI label badge (top-left of image) */}
          <rect x={IMG_X + 12} y={IMG_Y + 18} width="158" height="32" rx="5" fill={WHITE} opacity="0.95" />
          <circle cx={IMG_X + 28} cy={IMG_Y + 34} r="5" fill={accent} />
          <text x={IMG_X + 40} y={IMG_Y + 38} fontFamily={TXT} fontSize="12" fontWeight="700" fill={accent}>ROI · CPU 0 (hot)</text>
          {/* Frame counter (bottom-left of image) */}
          <rect x={IMG_X + 12} y={IMG_Y + IMG_H - 32} width="120" height="22" rx="4" fill={WHITE} opacity="0.92" />
          <text x={IMG_X + 72} y={IMG_Y + IMG_H - 17} textAnchor="middle" fontFamily={MONO} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>frame 0040 / 0552</text>
        </>
      )}

      {/* Caption row (replaces external colour scale — PNG carries its own scale) */}
      <text x={IMG_X} y="525" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>Synthetic IR strip capture · agent-overlaid ROI</text>
      <text x={IMG_X + IMG_W} y="525" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>iron palette 20–45 °C · ±0.5 °C</text>

      {/* Right side panel */}
      <line x1="584" y1="112" x2="584" y2="600" stroke={BORDER} strokeWidth="1" />
      <text x="604" y="142" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">PEAK TEMP</text>
      <text x="604" y="180" fontFamily={MONO} fontSize="34" fontWeight="800" fill={skip ? MUTED : accent}>
        {skip ? '—' : '41.7'}
      </text>
      <text x="604" y="200" fontFamily={TXT} fontSize="12" fontWeight="500" fill={MUTED}>°C · ROI CPU 0</text>

      <line x1="604" y1="218" x2="780" y2="218" stroke={BORDER} strokeWidth="1" />

      <text x="604" y="242" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">ROI READINGS</text>
      {[
        { label: 'CPU 0',     temp: '41.7', alert: true },
        { label: 'CPU 1',     temp: '37.2', alert: false },
        { label: 'DIMM bank', temp: '34.8', alert: false },
        { label: 'PSU',       temp: '32.1', alert: false },
      ].map((r, i) => (
        <g key={r.label}>
          <rect x="604" y={258 + i * 30} width="172" height="24" rx="4" fill={r.alert ? '#fee2e2' : BG} stroke={r.alert ? '#fca5a5' : BORDER} />
          <text x="612" y={274 + i * 30} fontFamily={TXT} fontSize="11" fontWeight="700" fill={r.alert ? '#dc2626' : TEXT}>{r.label}</text>
          <text x="768" y={274 + i * 30} textAnchor="end" fontFamily={MONO} fontSize="11.5" fontWeight="800" fill={skip ? MUTED : (r.alert ? '#dc2626' : TEXT)}>{skip ? '—' : `${r.temp}°`}</text>
        </g>
      ))}

      <line x1="604" y1="394" x2="780" y2="394" stroke={BORDER} strokeWidth="1" />

      <text x="604" y="418" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">CAPTURE INFO</text>
      <text x="604" y="440" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>Resolution</text>
      <text x="780" y="440" textAnchor="end" fontFamily={MONO} fontSize="11" fontWeight="700" fill={TEXT}>320×240</text>
      <text x="604" y="458" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>Frame rate</text>
      <text x="780" y="458" textAnchor="end" fontFamily={MONO} fontSize="11" fontWeight="700" fill={TEXT}>{skip ? '—' : '12 fps'}</text>
      <text x="604" y="476" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>Lens</text>
      <text x="780" y="476" textAnchor="end" fontFamily={MONO} fontSize="11" fontWeight="700" fill={TEXT}>13 mm · 45°</text>
      <text x="604" y="494" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>Calibrated</text>
      <text x="780" y="494" textAnchor="end" fontFamily={MONO} fontSize="11" fontWeight="700" fill={TEXT}>2026-05-12</text>

      <line x1="604" y1="514" x2="780" y2="514" stroke={BORDER} strokeWidth="1" />
      <rect x="604" y="528" width="172" height="36" rx="6" fill={skip ? MUTED_BG : accent} />
      <text x="690" y="552" textAnchor="middle" fontFamily={TXT} fontSize="13" fontWeight="700" fill={skip ? MUTED : WHITE}>Send to Diagnosis</text>
      <text x="604" y="580" fontFamily={TXT} fontSize="10" fontWeight="500" fill={MUTED}>auto-attach to TKT-S23-0142</text>
      <text x="780" y="580" textAnchor="end" fontFamily={TXT} fontSize="10" fontWeight="600" fill={accent}>Open Full →</text>
    </svg>
  );
}

/* ─── node-graph v2 (rack neighbor topology viewer) ─────────────────── */
export function NodeGraph({ accent, light, variant }) {
  const skip = variant === 'skipped';
  /* Graph canvas spans x=40→580 (width 540) and y=140→540 (height 400).
     All node centres + circle radii (r=26 side, r=40 + glow up to 62 centre)
     must stay within those bounds. */
  const center = { x: 310, y: 340, label: 'R13', val: '31.4°', state: 'crit' };
  const neighbors = [
    { x: 180, y: 220, label: 'R12',   val: '22.8°', edge: 'active'  },
    { x: 440, y: 220, label: 'R14',   val: '23.1°', edge: 'active'  },
    { x: 180, y: 460, label: 'PDU-A', val: 'ok',    edge: 'context' },
    { x: 440, y: 460, label: 'PDU-B', val: 'ok',    edge: 'context' },
    { x: 80,  y: 340, label: 'R11',   val: '23.4°', edge: 'context' },
    { x: 540, y: 340, label: 'R15',   val: '22.6°', edge: 'context' },
  ];
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Rack Topology · SAT-23 · BAY-A"
              subtitle={skip ? 'topology not queried' : 'N+1 redundancy · 4 active neighbors queried · 1 anomaly (R13)'}
              accent={accent} skip={skip} />
      {/* Sub-toolbar */}
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="92" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">LAYOUT</text>
      {['Force', 'Tree', 'Grid'].map((l, i) => {
        const x = 78 + i * 60;
        const active = i === 0;
        return (
          <g key={l}>
            <rect x={x} y="78" width="52" height="24" rx="5" fill={active ? accent : WHITE} stroke={active ? accent : MUTED_FAINT} />
            <text x={x + 26} y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={active ? WHITE : TEXT_MUTED}>{l}</text>
          </g>
        );
      })}
      <text x="280" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>·  radius 2 hops  ·  showing 6 of 12 nodes</text>
      <rect x="660" y="78" width="120" height="24" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="720" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>Export DOT</text>

      {/* Graph canvas */}
      <rect x="40" y="140" width="540" height="400" rx="10" fill={WHITE} stroke={BORDER} />
      <g stroke={BORDER} strokeWidth="0.5" opacity="0.5">
        {[180, 260, 340, 420, 500].map(y => <line key={`h${y}`} x1="60" y1={y} x2="560" y2={y} />)}
        {[120, 220, 320, 420, 520].map(x => <line key={`v${x}`} x1={x} y1="160" x2={x} y2="520" />)}
      </g>

      {/* Edges */}
      {neighbors.map((n, i) => (
        <line key={i}
              x1={center.x} y1={center.y} x2={n.x} y2={n.y}
              stroke={skip ? MUTED_FAINT : (n.edge === 'active' ? accent : MUTED)}
              strokeWidth={n.edge === 'active' ? 3 : 1.5}
              strokeDasharray={n.edge === 'context' || skip ? '4 3' : 'none'} />
      ))}

      {/* Edge labels on active edges */}
      {!skip && neighbors.filter(n => n.edge === 'active').map((n, i) => {
        const mx = (center.x + n.x) / 2;
        const my = (center.y + n.y) / 2 - 8;
        return (
          <g key={i}>
            <rect x={mx - 28} y={my - 12} width="56" height="22" rx="4" fill={WHITE} stroke={accent} />
            <text x={mx} y={my + 4} textAnchor="middle" fontFamily={MONO} fontSize="11" fontWeight="700" fill={accent}>{n.val}</text>
          </g>
        );
      })}

      {/* Center node (anomaly) */}
      <circle cx={center.x} cy={center.y} r="40" fill={skip ? MUTED : '#dc2626'} />
      <circle cx={center.x} cy={center.y} r="52" fill={skip ? MUTED : '#dc2626'} opacity="0.2">
        {!skip && <animate attributeName="r" values="52;62;52" dur="2s" repeatCount="indefinite" />}
        {!skip && <animate attributeName="opacity" values="0.2;0.05;0.2" dur="2s" repeatCount="indefinite" />}
      </circle>
      <text x={center.x} y={center.y - 4} textAnchor="middle" fontFamily={TXT} fontSize="20" fontWeight="800" fill={WHITE}>{center.label}</text>
      <text x={center.x} y={center.y + 14} textAnchor="middle" fontFamily={MONO} fontSize="11" fontWeight="700" fill={WHITE} opacity="0.95">{skip ? '—' : center.val}</text>
      <rect x={center.x - 32} y={center.y + 24} width="64" height="14" rx="3" fill={WHITE} opacity="0.95" />
      <text x={center.x} y={center.y + 34} textAnchor="middle" fontFamily={TXT} fontSize="9" fontWeight="800" fill="#dc2626">⚠ ANOMALY</text>

      {/* Side nodes */}
      {neighbors.map((n, i) => (
        <g key={n.label}>
          <circle cx={n.x} cy={n.y} r="26" fill={WHITE}
                  stroke={skip ? MUTED_FAINT : (n.edge === 'active' ? accent : MUTED_FAINT)}
                  strokeWidth={n.edge === 'active' ? 3 : 2} />
          <text x={n.x} y={n.y + 2} textAnchor="middle" fontFamily={TXT} fontSize="13" fontWeight="800" fill={skip ? MUTED : (n.edge === 'active' ? accent : TEXT)}>{n.label}</text>
          <text x={n.x} y={n.y + 16} textAnchor="middle" fontFamily={MONO} fontSize="9.5" fontWeight="500" fill={MUTED}>{n.val}</text>
        </g>
      ))}

      {/* Side panel */}
      <rect x="600" y="140" width="176" height="400" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="620" y="170" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">QUERY RESULT</text>
      <text x="620" y="200" fontFamily={TXT} fontSize="24" fontWeight="800" fill={skip ? MUTED : accent}>{skip ? '0 / 0' : '2 / 4'}</text>
      <text x="620" y="218" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>active neighbors</text>
      <line x1="620" y1="234" x2="756" y2="234" stroke={BORDER} strokeWidth="1" />
      <text x="620" y="256" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">ANOMALIES</text>
      <text x="620" y="280" fontFamily={MONO} fontSize="14" fontWeight="800" fill={skip ? MUTED : '#dc2626'}>{skip ? '—' : '1 · R13'}</text>
      <text x="620" y="298" fontFamily={TXT} fontSize="10.5" fill={MUTED}>{skip ? '' : '+4.4 °C deviation'}</text>
      <line x1="620" y1="316" x2="756" y2="316" stroke={BORDER} strokeWidth="1" />
      <text x="620" y="338" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">QUERY</text>
      <text x="620" y="358" fontFamily={MONO} fontSize="10" fill={TEXT_MUTED}>get_neighbors(R13,</text>
      <text x="620" y="372" fontFamily={MONO} fontSize="10" fill={TEXT_MUTED}>  radius=2,</text>
      <text x="620" y="386" fontFamily={MONO} fontSize="10" fill={TEXT_MUTED}>  kind=[rack,pdu])</text>
      <line x1="620" y1="406" x2="756" y2="406" stroke={BORDER} strokeWidth="1" />
      <text x="620" y="428" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">VERDICT INPUT</text>
      <text x="620" y="450" fontFamily={TXT} fontSize="11" fontWeight="500" fill={TEXT_MUTED}>{skip ? '—' : 'Neighbors clean → confirms'}</text>
      <text x="620" y="466" fontFamily={TXT} fontSize="11" fontWeight="500" fill={TEXT_MUTED}>{skip ? '' : 'local fault @ R13 only'}</text>
      <rect x="620" y="494" width="136" height="28" rx="5" fill={accent} />
      <text x="688" y="513" textAnchor="middle" fontFamily={TXT} fontSize="12" fontWeight="700" fill={WHITE}>Send to Diagnosis</text>

      <rect x="0" y="568" width="800" height="32" fill={WHITE} />
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>topology v2.1 · 142 nodes total · 320 edges · 14 ms query</text>
    </svg>
  );
}

/* ─── dependency-tree v2 (top-down customer dependency tree) ───────── */
export function DependencyTree({ accent, light, variant }) {
  const skip = variant === 'skipped';
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={WHITE} />
      <TopBar title="Dependency Walker · Rack R13"
              subtitle={skip ? 'not walked' : '4 customers · 12 servers · 23 services · 0 SLA breach (yet)'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'WALKED'} />
      <rect x="0" y="64" width="800" height="48" fill={BG} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="92" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">SCOPE</text>
      <text x="78" y="92" fontFamily={MONO} fontSize="12" fontWeight="700" fill={TEXT}>downstream · all customers · all services · 23 hops</text>
      <rect x="600" y="78" width="180" height="24" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="690" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>Expand all  ·  Collapse</text>

      {/* Root */}
      <rect x="320" y="140" width="160" height="56" rx="10" fill={skip ? MUTED_BG : accent} stroke={skip ? MUTED_FAINT : accent} strokeWidth="2" />
      <text x="400" y="166" textAnchor="middle" fontFamily={TXT} fontSize="16" fontWeight="800" fill={skip ? MUTED : WHITE}>Rack R13</text>
      <text x="400" y="184" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="500" fill={skip ? MUTED : WHITE} opacity={skip ? 1 : 0.9}>U23 · 12 servers</text>
      <rect x="424" y="148" width="48" height="20" rx="4" fill={skip ? MUTED_FAINT : WHITE} opacity={skip ? 1 : 0.95} />
      <text x="448" y="162" textAnchor="middle" fontFamily={TXT} fontSize="10" fontWeight="800" fill={skip ? MUTED : '#dc2626'}>HOT</text>

      {/* Tier 1: customers */}
      {[
        { x: 40,  label: 'Tenant Alpha · BAY-A',    servers: '8 srv',  sla: '4N', slaColor: '#dc2626' },
        { x: 220, label: 'Customer B · Cust-B',     servers: '3 srv',  sla: '3',  slaColor: '#f59e0b' },
        { x: 400, label: 'Customer C · Cust-C',     servers: '4 srv',  sla: '3',  slaColor: '#f59e0b' },
        { x: 580, label: 'Customer D · Cust-D',     servers: '1 srv',  sla: '1',  slaColor: '#10b981' },
      ].map((c) => (
        <g key={c.label}>
          <line x1="400" y1="196" x2={c.x + 90} y2="248" stroke={skip ? MUTED_FAINT : accent} strokeWidth="2" />
          <rect x={c.x} y="248" width="180" height="56" rx="8" fill={skip ? MUTED_BG : light} stroke={skip ? MUTED_FAINT : accent} strokeWidth="1.5" strokeDasharray={skip ? '4 3' : undefined} />
          <text x={c.x + 16} y="274" fontFamily={TXT} fontSize="13" fontWeight="800" fill={skip ? MUTED : TEXT}>{c.label.split(' · ')[0]}</text>
          <text x={c.x + 16} y="290" fontFamily={TXT} fontSize="10.5" fontWeight="500" fill={MUTED}>{c.label.split(' · ')[1]} · {c.servers}</text>
          {!skip && (
            <>
              <rect x={c.x + 140} y="254" width="32" height="20" rx="4" fill={c.slaColor} />
              <text x={c.x + 156} y="268" textAnchor="middle" fontFamily={TXT} fontSize="10" fontWeight="800" fill={WHITE}>SLA {c.sla}</text>
            </>
          )}
        </g>
      ))}

      {/* Tier 2: services */}
      {[
        { x: 40, label: 'web-fe',  serv: 'srv-01', state: 'ok' },
        { x: 140, label: 'api-bk',  serv: 'srv-02', state: 'ok' },
        { x: 240, label: 'db-pri',  serv: 'srv-03', state: 'ok' },
        { x: 340, label: 'queue',   serv: 'srv-04', state: 'ok' },
        { x: 440, label: 'cache',   serv: 'srv-05', state: 'ok' },
        { x: 540, label: 'search',  serv: 'srv-06', state: 'ok' },
        { x: 640, label: 'analytics', serv: 'srv-07', state: 'ok' },
        { x: 740, label: '+ 16',    serv: '',       state: 'more' },
      ].map((s) => (
        <g key={s.label}>
          {s.state !== 'more' && <line x1={s.x + 38} y1="304" x2={s.x + 38} y2="370" stroke={MUTED_FAINT} strokeWidth="0.5" />}
          <rect x={s.x} y="370" width={s.state === 'more' ? 52 : 76} height="52" rx="6" fill={skip ? MUTED_BG : BG} stroke={MUTED_FAINT} strokeDasharray={skip ? '4 3' : undefined} />
          <text x={s.x + (s.state === 'more' ? 26 : 38)} y="394" textAnchor="middle" fontFamily={MONO} fontSize="11" fontWeight="800" fill={skip ? MUTED : TEXT}>{s.label}</text>
          {s.state !== 'more' && <text x={s.x + 38} y="410" textAnchor="middle" fontFamily={MONO} fontSize="9" fill={MUTED}>{s.serv}</text>}
          {s.state === 'ok' && <circle cx={s.x + 68} cy="380" r="3" fill="#10b981" />}
        </g>
      ))}

      {/* Impact summary */}
      <rect x="40" y="442" width="720" height="98" rx="10" fill={BG} stroke={BORDER} />
      <text x="60" y="466" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">IMPACT SUMMARY · IF RACK FAILS</text>
      <text x="60" y="496" fontFamily={TXT} fontSize="13" fontWeight="700" fill={TEXT}>{skip ? '—' : '4 customers affected · 23 services · est. SLA risk 0.32 · MTTR projection 18 min'}</text>
      <text x="60" y="514" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{skip ? 'walker not invoked' : 'failover available · cross-zone DR · est. downtime 6 min if used'}</text>
      <rect x="60" y="522" width="380" height="6" rx="3" fill={MUTED_BG} />
      {!skip && <rect x="60" y="522" width="120" height="6" rx="3" fill="#f59e0b" />}
      <text x="446" y="528" fontFamily={TXT} fontSize="10.5" fontWeight="500" fill={MUTED}>{skip ? '—' : '32% capacity at risk'}</text>
      <text x="760" y="528" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>Drill In →</text>

      <rect x="0" y="568" width="800" height="32" fill={BG} />
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>walked 23 services in 18 ms · feeds Impact Assessment + Tenant Console</text>
    </svg>
  );
}

/* ─── evidence-tile-grid v2 (evidence locker with thumbnails) ──────── */
export function EvidenceTileGrid({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const tiles = [
    { kind: 'field',  label: 'R13 inlet · field photo', size: '2.1 MB · JPG', ts: '10:18:02', hash: '0x8a3f…' },
    { kind: 'ir',     label: 'RAD-2 thermal · IR strip', size: '480 KB · raw', ts: '10:14:22', hash: '0xb12c…' },
    { kind: 'trend',  label: 'BMS trend · 8 min',        size: '84 KB · PNG',  ts: '10:14→22', hash: '0x4e7d…' },
    { kind: 'pdu',    label: 'PDU-A draw chart',         size: '92 KB · PNG',  ts: '10:18:30', hash: '0x9a02…' },
    { kind: 'door',   label: 'Louver-2 · position',      size: '128 B · JSON', ts: '10:18:05', hash: '0xc551…' },
    { kind: 'note',   label: 'Operator field note',      size: '4 KB · MD',    ts: '10:21:11', hash: '0xe71c…' },
    { kind: 'audio',  label: 'Voice call · WL ack',      size: '1.8 MB · MP3', ts: '10:14:48', hash: '0x33ab…' },
    { kind: 'verify', label: 'Verify trace · sealed',    size: '24 KB · JSONL', ts: '10:20:00', hash: '0x7d44…' },
  ];
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Evidence Store · TKT-0142"
              subtitle={skip ? 'no evidence captured' : `${tiles.length} items · 4.7 MB · WORM sealed · chain verified`}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'SEALED'} />
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      {['All 8', 'Images 3', 'Logs 3', 'Audio 1', 'Notes 1'].map((f, i) => {
        const x = 24 + i * 88;
        const active = i === 0;
        return (
          <g key={f}>
            <rect x={x} y="78" width="80" height="24" rx="5" fill={active ? accent : WHITE} stroke={active ? accent : MUTED_FAINT} />
            <text x={x + 40} y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={active ? WHITE : TEXT_MUTED}>{f}</text>
          </g>
        );
      })}
      <text x="490" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>sorted by capture time</text>
      <rect x="660" y="78" width="120" height="24" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="720" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>Bundle export</text>

      {skip ? (
        <>
          <rect x="40" y="140" width="720" height="420" rx="10" fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="6 4" />
          <text x="400" y="350" textAnchor="middle" fontFamily={TXT} fontSize="22" fontWeight="700" fill={MUTED}>No evidence captured</text>
        </>
      ) : (
        tiles.map((t, i) => {
          const x = 24 + (i % 4) * 194;
          const y = 140 + Math.floor(i / 4) * 200;
          return (
            <g key={i}>
              <rect x={x} y={y} width="178" height="180" rx="10" fill={WHITE} stroke={BORDER} />
              {/* Thumbnail */}
              <rect x={x + 12} y={y + 12} width="154" height="100" rx="6" fill={MUTED_BG} />
              {t.kind === 'field' && (
                <>
                  <rect x={x + 12} y={y + 12} width="154" height="100" rx="6" fill="#cbd5e1" />
                  <circle cx={x + 50} cy={y + 50} r="14" fill="#fbbf24" />
                  <rect x={x + 76} y={y + 48} width="60" height="6" rx="2" fill="#94a3b8" />
                  <rect x={x + 76} y={y + 60} width="44" height="6" rx="2" fill="#94a3b8" />
                  <polygon points={`${x + 12},${y + 112} ${x + 70},${y + 80} ${x + 110},${y + 100} ${x + 166},${y + 70} ${x + 166},${y + 112}`} fill="#94a3b8" />
                </>
              )}
              {t.kind === 'ir' && (
                <>
                  <rect x={x + 12} y={y + 12} width="154" height="100" rx="6" fill={accent} opacity="0.2" />
                  <circle cx={x + 89} cy={y + 62} r="14" fill="#dc2626" opacity="0.85" />
                  <circle cx={x + 89} cy={y + 62} r="24" fill="#dc2626" opacity="0.35" />
                </>
              )}
              {t.kind === 'trend' && (
                <>
                  <polyline fill="none" stroke={accent} strokeWidth="2.5"
                    points={`${x + 20},${y + 100} ${x + 44},${y + 92} ${x + 68},${y + 80} ${x + 92},${y + 64} ${x + 116},${y + 50} ${x + 140},${y + 38} ${x + 160},${y + 24}`} />
                </>
              )}
              {t.kind === 'pdu' && (
                [0, 1, 2, 3, 4].map(b => (
                  <rect key={b}
                        x={x + 22 + b * 30}
                        y={y + 112 - (b + 1) * 14}
                        width="20"
                        height={(b + 1) * 14}
                        fill={accent}
                        opacity="0.85" />
                ))
              )}
              {t.kind === 'door' && (
                <>
                  <rect x={x + 56} y={y + 26} width="66" height="74" rx="2" fill="#cbd5e1" stroke={MUTED} />
                  <circle cx={x + 116} cy={y + 64} r="2.5" fill={accent} />
                </>
              )}
              {t.kind === 'note' && (
                <>
                  <rect x={x + 12} y={y + 12} width="154" height="100" rx="6" fill="#fef3c7" stroke="#fcd34d" />
                  {[0, 1, 2, 3, 4, 5].map(ln => <rect key={ln} x={x + 24} y={y + 24 + ln * 12} width={130 - ln * 14} height="3" rx="1" fill="#92400e" opacity="0.7" />)}
                </>
              )}
              {t.kind === 'audio' && (
                <>
                  {Array.from({ length: 24 }, (_, k) => {
                    const h = 4 + Math.abs(Math.sin(k * 0.7)) * 40;
                    return <rect key={k} x={x + 16 + k * 6} y={y + 62 - h / 2} width="3" height={h} rx="1.5" fill={accent} opacity="0.75" />;
                  })}
                </>
              )}
              {t.kind === 'verify' && (
                <>
                  <rect x={x + 12} y={y + 12} width="154" height="100" rx="6" fill="#d1fae5" />
                  <circle cx={x + 89} cy={y + 62} r="22" fill="#10b981" />
                  <path d={`M${x + 76} ${y + 62} l8 8 l16 -16`} stroke={WHITE} strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </>
              )}
              {/* Caption */}
              <text x={x + 12} y={y + 134} fontFamily={TXT} fontSize="12" fontWeight="700" fill={TEXT}>{t.label}</text>
              <text x={x + 12} y={y + 150} fontFamily={MONO} fontSize="9.5" fill={MUTED}>{t.size}</text>
              <text x={x + 12} y={y + 164} fontFamily={MONO} fontSize="9" fill={MUTED}>{t.ts} · {t.hash}</text>
              {/* WORM badge */}
              <rect x={x + 132} y={y + 156} width="36" height="14" rx="3" fill={accent} opacity="0.18" />
              <text x={x + 150} y={y + 166} textAnchor="middle" fontFamily={TXT} fontSize="8.5" fontWeight="800" fill={accent}>WORM</text>
            </g>
          );
        })
      )}

      <rect x="0" y="568" width="800" height="32" fill={WHITE} />
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{skip ? 'evidence locker idle' : 'WORM sealed · SHA-256 chain · 8 of 8 verified · last write 10:23:11'}</text>
      <text x="776" y="588" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>Chain root 0x8a3f…</text>
    </svg>
  );
}

/* ─── map-pin v2 (floor plan + pin) ─────────────────────────────────── */
export function MapPin({ accent, light, variant }) {
  const skip = variant === 'skipped';
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={WHITE} />
      <TopBar title="SAT-23 Module Layout · Live Locator"
              subtitle={skip ? 'location not resolved' : 'Row 04 · Rack R13 · Unit U23 · operator ETA 3 min'}
              accent={accent} skip={skip} />
      <rect x="0" y="64" width="800" height="48" fill={BG} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      {['BAY-A', 'BAY-B', 'RADIATORS'].map((s, i) => {
        const x = 24 + i * 92;
        const active = i === 0;
        return (
          <g key={s}>
            <rect x={x} y="78" width="84" height="24" rx="5" fill={active ? accent : WHITE} stroke={active ? accent : MUTED_FAINT} />
            <text x={x + 42} y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={active ? WHITE : TEXT_MUTED}>{s}</text>
          </g>
        );
      })}
      <text x="316" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>·  zoom 1:200  ·  scale 1 m / 24 px</text>
      <rect x="660" y="78" width="120" height="24" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="720" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>Route operator</text>

      {/* Floor plan canvas */}
      <rect x="24" y="140" width="560" height="416" rx="10" fill={skip ? MUTED_BG : '#f0fdf4'} stroke={BORDER} />
      <g stroke={MUTED_FAINT} strokeWidth="0.5" opacity="0.5">
        {[180, 220, 260, 300, 340, 380, 420, 460, 500].map(y => <line key={`h${y}`} x1="40" y1={y} x2="568" y2={y} />)}
        {[80, 130, 180, 230, 280, 330, 380, 430, 480, 530].map(x => <line key={`v${x}`} x1={x} y1="160" x2={x} y2="540" />)}
      </g>

      {/* Rows of racks */}
      {!skip && [
        { y: 180, row: 'Row 01', racks: ['R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R08'] },
        { y: 240, row: 'Row 02', racks: ['R09', 'R10', 'R11', 'R12', 'R13', 'R14', 'R15', 'R16'] },
        { y: 320, row: 'Row 03', racks: ['R17', 'R18', 'R19', 'R20', 'R21', 'R22', 'R23', 'R24'] },
        { y: 400, row: 'Row 04', racks: ['R25', 'R26', 'R27', 'R28', 'R29', 'R30', 'R31', 'R32'] },
      ].map((row, ri) => (
        <g key={ri}>
          <text x="44" y={row.y + 24} fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED}>{row.row}</text>
          {row.racks.map((r, i) => {
            const x = 100 + i * 52;
            const hot = ri === 1 && i === 4;
            return (
              <g key={r}>
                <rect x={x} y={row.y} width="44" height="40" rx="3"
                      fill={hot ? '#fee2e2' : WHITE}
                      stroke={hot ? '#dc2626' : MUTED_FAINT}
                      strokeWidth={hot ? 2 : 1} />
                <text x={x + 22} y={row.y + 24} textAnchor="middle" fontFamily={MONO} fontSize="10.5" fontWeight="800" fill={hot ? '#dc2626' : TEXT}>{r}</text>
                {hot && <circle cx={x + 38} cy={row.y + 8} r="3.5" fill="#dc2626"><animate attributeName="opacity" values="1;0.4;1" dur="1.4s" repeatCount="indefinite" /></circle>}
              </g>
            );
          })}
        </g>
      ))}

      {/* Cooling loop units along edges */}
      {!skip && [
        { x: 540, y: 180, label: 'RAD-1' },
        { x: 540, y: 280, label: 'RAD-2' },
        { x: 540, y: 380, label: 'PUMP-1' },
      ].map((c, i) => (
        <g key={i}>
          <rect x={c.x} y={c.y} width="44" height="48" rx="3" fill={`${accent}26`} stroke={accent} />
          <text x={c.x + 22} y={c.y + 22} textAnchor="middle" fontFamily={TXT} fontSize="9.5" fontWeight="800" fill={accent}>LOOP</text>
          <text x={c.x + 22} y={c.y + 36} textAnchor="middle" fontFamily={MONO} fontSize="10" fontWeight="800" fill={accent}>{c.label.slice(-1)}</text>
        </g>
      ))}

      {/* Route line */}
      {!skip && (
        <>
          <path d="M 60 540 L 200 480 L 330 420 L 408 400" stroke={accent} strokeWidth="3" fill="none" strokeLinecap="round" strokeDasharray="8 6" />
          {/* Pin on R13 */}
          <path d="M308 380 C 308 364, 332 364, 332 380 C 332 392, 320 408, 320 432 C 320 408, 308 392, 308 380 Z" fill={accent} stroke={WHITE} strokeWidth="2" />
          <circle cx="320" cy="380" r="5" fill={WHITE} />
          {/* Pin callout */}
          <rect x="334" y="350" width="120" height="30" rx="5" fill={WHITE} stroke={accent} strokeWidth="2" />
          <text x="344" y="368" fontFamily={TXT} fontSize="11" fontWeight="800" fill={accent}>R13 · U23</text>
          <text x="344" y="378" fontFamily={TXT} fontSize="9" fill={MUTED}>+4.4 °C deviation</text>
          {/* Start marker */}
          <circle cx="60" cy="540" r="8" fill="#10b981" />
          <text x="60" y="552" textAnchor="middle" fontFamily={TXT} fontSize="9" fontWeight="800" fill="#10b981">START</text>
        </>
      )}

      {/* Compass */}
      <g transform="translate(540 510)">
        <circle cx="0" cy="0" r="20" fill={WHITE} stroke={skip ? MUTED_FAINT : accent} strokeWidth="2" />
        <line x1="0" y1="-16" x2="0" y2="16" stroke={skip ? MUTED : accent} strokeWidth="2" />
        <text x="0" y="-22" textAnchor="middle" fontFamily={TXT} fontSize="12" fontWeight="800" fill={skip ? MUTED : accent}>N</text>
      </g>

      {/* Side panel */}
      <rect x="600" y="140" width="176" height="416" rx="10" fill={BG} stroke={BORDER} />
      <text x="620" y="170" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">RESOLVED LOCATION</text>
      <text x="620" y="200" fontFamily={TXT} fontSize="22" fontWeight="800" fill={skip ? MUTED : accent}>R13 · U23</text>
      <text x="620" y="220" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{skip ? 'not resolved' : 'BAY-A · SAT-23'}</text>

      <line x1="620" y1="240" x2="756" y2="240" stroke={BORDER} strokeWidth="1" />

      <text x="620" y="262" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">EFFECTOR BUS</text>
      <text x="620" y="282" fontFamily={TXT} fontSize="13" fontWeight="700" fill={skip ? MUTED : TEXT}>{skip ? '—' : 'VLV-R07 / LOUVER-2'}</text>
      <text x="620" y="298" fontFamily={MONO} fontSize="10.5" fill={MUTED}>{skip ? '' : 'bus node 0x07 · armed'}</text>

      <line x1="620" y1="316" x2="756" y2="316" stroke={BORDER} strokeWidth="1" />

      <text x="620" y="338" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">ACTUATION</text>
      <text x="620" y="360" fontFamily={TXT} fontSize="11" fontWeight="500" fill={TEXT_MUTED}>{skip ? '—' : 'SpaceWire command path'}</text>
      <text x="620" y="378" fontFamily={MONO} fontSize="10.5" fontWeight="700" fill={skip ? MUTED : accent}>{skip ? '—' : 'ETA · 12 sec'}</text>

      <line x1="620" y1="396" x2="756" y2="396" stroke={BORDER} strokeWidth="1" />

      <text x="620" y="418" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">ENVIRONMENT</text>
      <text x="620" y="438" fontFamily={TXT} fontSize="11" fontWeight="500" fill={TEXT_MUTED}>SAT-23 · 12 racks</text>
      <text x="620" y="454" fontFamily={TXT} fontSize="11" fontWeight="500" fill={TEXT_MUTED}>2 radiator wings · N+1</text>
      <text x="620" y="470" fontFamily={TXT} fontSize="11" fontWeight="500" fill={TEXT_MUTED}>2 PDU banks</text>
      <text x="620" y="486" fontFamily={TXT} fontSize="11" fontWeight="500" fill={TEXT_MUTED}>coolant loop pressure ok</text>

      <rect x="620" y="510" width="136" height="32" rx="5" fill={skip ? MUTED_BG : accent} />
      <text x="688" y="530" textAnchor="middle" fontFamily={TXT} fontSize="12" fontWeight="700" fill={skip ? MUTED : WHITE}>Dispatch effectors</text>

      <rect x="0" y="568" width="800" height="32" fill={WHITE} />
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>resolved via sensor_id → topology lookup · 18 ms · feeds Dispatch</text>
    </svg>
  );
}
