import { useLayoutEffect, useRef, useState, useEffect } from 'react';
import { LAYERS, AGENTS, AGENT_BY_ID } from './autoMaintenanceData';
import { AgentCard } from './AgentCard';

function chooseAnchors(fromId, toId) {
  const from = AGENT_BY_ID[fromId];
  const to = AGENT_BY_ID[toId];
  if (!from || !to) return null;
  const fromIdx = LAYERS.findIndex(l => l.id === from.layer);
  const toIdx = LAYERS.findIndex(l => l.id === to.layer);
  if (fromIdx === toIdx) {
    return from.col < to.col ? ['right', 'left'] : ['left', 'right'];
  }
  return fromIdx < toIdx ? ['bottom', 'top'] : ['top', 'bottom'];
}

function anchorPoint(rect, side, originX, originY) {
  const x0 = rect.left - originX;
  const y0 = rect.top - originY;
  const w = rect.width;
  const h = rect.height;
  if (side === 'right')  return { x: x0 + w,     y: y0 + h / 2 };
  if (side === 'left')   return { x: x0,         y: y0 + h / 2 };
  if (side === 'top')    return { x: x0 + w / 2, y: y0 };
  if (side === 'bottom') return { x: x0 + w / 2, y: y0 + h };
  return { x: x0 + w / 2, y: y0 + h / 2 };
}

function computeEdgePath(edge, stageInner) {
  if (!stageInner) return null;
  const anchors = chooseAnchors(edge.from, edge.to);
  if (!anchors) return null;
  const fromEl = stageInner.querySelector(`[data-agent="${edge.from}"]`);
  const toEl   = stageInner.querySelector(`[data-agent="${edge.to}"]`);
  if (!fromEl || !toEl) return null;

  const innerRect = stageInner.getBoundingClientRect();
  const fromRect = fromEl.getBoundingClientRect();
  const toRect = toEl.getBoundingClientRect();

  const a = anchorPoint(fromRect, anchors[0], innerRect.left, innerRect.top);
  const b = anchorPoint(toRect,   anchors[1], innerRect.left, innerRect.top);

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const horizontal = Math.abs(dx) > Math.abs(dy);
  let c1x, c1y, c2x, c2y;
  if (horizontal) {
    const off = Math.max(40, Math.abs(dx) * 0.4);
    c1x = a.x + (dx > 0 ? off : -off); c1y = a.y;
    c2x = b.x - (dx > 0 ? off : -off); c2y = b.y;
  } else {
    const off = Math.max(30, Math.abs(dy) * 0.5);
    c1x = a.x; c1y = a.y + (dy > 0 ? off : -off);
    c2x = b.x; c2y = b.y - (dy > 0 ? off : -off);
  }
  const d = `M ${a.x} ${a.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${b.x} ${b.y}`;
  const t = 0.5;
  const mx = (1-t)*(1-t)*(1-t)*a.x + 3*(1-t)*(1-t)*t*c1x + 3*(1-t)*t*t*c2x + t*t*t*b.x;
  const my = (1-t)*(1-t)*(1-t)*a.y + 3*(1-t)*(1-t)*t*c1y + 3*(1-t)*t*t*c2y + t*t*t*b.y;
  return { d, labelX: mx, labelY: my - 6, width: innerRect.width, height: innerRect.height };
}

export function Stage({ edges, agentStates, agentCues, agentSkipReasons, agentStartedAt, agentEndedAt, simT, onEdgeClick, onAgentClick }) {
  const stageInnerRef = useRef(null);
  const [resolvedEdges, setResolvedEdges] = useState([]);
  const [svgSize, setSvgSize] = useState({ width: 0, height: 0 });
  const [resizeTick, setResizeTick] = useState(0);

  useLayoutEffect(() => {
    if (!stageInnerRef.current) return;
    const rect = stageInnerRef.current.getBoundingClientRect();
    setSvgSize({ width: rect.width, height: rect.height });

    const resolved = edges
      .map(e => {
        const geom = computeEdgePath(e, stageInnerRef.current);
        if (!geom) return null;
        return { ...e, ...geom };
      })
      .filter(Boolean);
    setResolvedEdges(resolved);
  }, [edges, resizeTick]);

  useEffect(() => {
    const onResize = () => setResizeTick(t => t + 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <main className="stage">
      <div className="stage__inner" ref={stageInnerRef}>
        <svg
          className="edges"
          width={svgSize.width}
          height={svgSize.height}
          style={{ width: svgSize.width, height: svgSize.height }}
        >
          {resolvedEdges.map(edge => (
            <g key={edge.key}>
              <path
                d={edge.d}
                className={`edge-path is-${edge.status}${edge.gate ? ' is-gate' : ''}`}
                onClick={(ev) => { ev.stopPropagation(); onEdgeClick(edge, ev); }}
              />
              {edge.label && (
                <text
                  x={edge.labelX}
                  y={edge.labelY}
                  textAnchor="middle"
                  className="edge-label"
                >
                  {edge.label}
                </text>
              )}
            </g>
          ))}
        </svg>
        <div className="layers">
          {LAYERS.map(layer => {
            const layerAgents = AGENTS.filter(a => a.layer === layer.id);
            return (
              <div key={layer.id} className="layer" data-layer={layer.id}>
                <div className="layer__label">
                  <div className="layer__name">{layer.name}</div>
                  <div className="layer__hint">{layer.hint}</div>
                </div>
                {layerAgents.map(agent => {
                  /* +1 because column 1 is the label column. */
                  const gridColStart = agent.col + 1;
                  const gridColEnd = gridColStart + (agent.colSpan || 3);
                  return (
                    <div
                      key={agent.id}
                      className="agent-slot"
                      style={{ gridColumn: `${gridColStart} / ${gridColEnd}` }}
                    >
                      <AgentCard
                        agent={agent}
                        state={agentStates[agent.id]}
                        cue={agentCues[agent.id]}
                        skipReason={agentSkipReasons[agent.id]}
                        startedAt={agentStartedAt[agent.id]}
                        endedAt={agentEndedAt[agent.id]}
                        simT={simT}
                        onClick={onAgentClick}
                      />
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
