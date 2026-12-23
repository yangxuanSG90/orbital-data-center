import { useState } from 'react';
import { SUBNODES_BY_AGENT } from './subnodes';
import { SubnodeScreenshot } from './SubnodeScreenshot';
import { SubnodeZoom } from './SubnodeZoom';

function typeLabel(type) {
  return type === 'tool' ? 'Tool' : 'Sub-agent';
}

function variantFor(agentState) {
  return agentState === 'skipped' ? 'skipped' : 'done';
}
function isPrefire(agentState) {
  return agentState === 'ghost' || agentState === 'invisible';
}

export function SubnodeGrid({ agentId, agentState }) {
  const subnodes = SUBNODES_BY_AGENT[agentId] || [];
  const [zoomed, setZoomed] = useState(null);

  if (subnodes.length === 0) return null;

  const tools = subnodes.filter(s => s.type === 'tool').length;
  const subs = subnodes.filter(s => s.type === 'sub-agent').length;
  const variant = variantFor(agentState);
  const prefire = isPrefire(agentState);

  return (
    <section className="modal__section">
      <div className="modal__section-title">
        Tools &amp; sub-agents
        <span className="modal__section-meta">
          {tools} tool{tools !== 1 ? 's' : ''} · {subs} sub-agent{subs !== 1 ? 's' : ''}
          {variant === 'skipped' && ' · not engaged'}
        </span>
      </div>
      <div className="subnode-grid">
        {subnodes.map(sn => (
          <div
            key={sn.id}
            className={`subnode subnode--${sn.type} subnode--${variant}${prefire ? ' subnode--prefire' : ''}`}
          >
            {sn.screenshot && (
              <SubnodeScreenshot
                template={sn.screenshot.template}
                color={sn.screenshot.color}
                variant={variant}
                onZoom={() => setZoomed(sn)}
              />
            )}
            <div className="subnode__body">
              <div className="subnode__head">
                <span className="subnode__icon">{sn.icon}</span>
                <span className="subnode__label">{sn.label}</span>
                <span className={`subnode__type subnode__type--${sn.type}`}>
                  {typeLabel(sn.type)}
                </span>
              </div>
              <div className="subnode__desc">{sn.desc}</div>
            </div>
          </div>
        ))}
      </div>
      {zoomed && (
        <SubnodeZoom
          subnode={zoomed}
          variant={variant}
          onClose={() => setZoomed(null)}
        />
      )}
    </section>
  );
}
