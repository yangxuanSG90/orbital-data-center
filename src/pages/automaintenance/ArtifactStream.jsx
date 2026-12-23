import { useState } from 'react';
import { formatT } from './autoMaintenanceData';
import { ArtifactRenderer } from './ArtifactRenderer';

/* Map artifact name → 5-char tag + colour class. Tags are short so the log
   reads at a glance. Colour classes are styled in styles.css. */
function tagFor(name) {
  if (name.startsWith('AlarmEvent'))    return { tag: 'ALERT',  cls: 'red'    };
  if (name.startsWith('Ticket'))         return { tag: 'TICKET', cls: 'snow'   };
  if (name.startsWith('Diagnosis'))      return { tag: 'DIAG',   cls: 'indigo' };
  if (name.startsWith('Impact'))         return { tag: 'IMPACT', cls: 'teal'   };
  if (name.startsWith('EOPPlan'))        return { tag: 'PLAN',   cls: 'blue'   };
  if (name.startsWith('AuthRequest'))    return { tag: 'AUTH',   cls: 'amber'  };
  if (name.startsWith('AuthGrant'))      return { tag: 'GRANT',  cls: 'green'  };
  if (name.startsWith('Notification'))   return { tag: 'NOTIF',  cls: 'green'  };
  if (name.startsWith('Archive'))        return { tag: 'ARCH',   cls: 'slate'  };
  return { tag: 'INFO', cls: 'slate' };
}

/* Pick the 1-2 most useful fields from each artifact body for a single-line
   summary. Falls back to a generic key-list if the shape is unknown. */
function summarize(name, body) {
  if (!body || typeof body !== 'object') return '';
  if (name.startsWith('AlarmEvent')) {
    const loc = body.location;
    const locStr = loc ? `${loc.rack || ''} ${loc.unit || ''}`.trim() : '';
    return `${body.value}${body.unit || ''} · thr ${body.threshold}${body.unit || ''} · ${locStr}`;
  }
  if (name.startsWith('Ticket'))      return `${body.ticketId} · ${body.status}`;
  if (name.startsWith('Diagnosis'))   return `${body.verdict} · ${Math.round((body.confidence || 0) * 100)}% conf`;
  if (name.startsWith('Impact'))      return `customer ${body.customerImpact} · sla ${body.slaRisk?.level || '—'}`;
  if (name.startsWith('EOPPlan'))     return `${body.planId} · risk=${body.riskTier}`;
  if (name.startsWith('AuthRequest')) return `${body.forPlan} · ${(body.requires || []).join(' + ')}`;
  if (name.startsWith('AuthGrant'))   return `${(body.chain || []).map(c => c.role).join(' + ') || 'no chain'}`;
  if (name.startsWith('Notification')) {
    const audience = body.audience || '';
    const channel = body.channel || '';
    return `${audience}${audience && channel ? ' · ' : ''}${channel}`;
  }
  if (name.startsWith('Archive')) {
    return body.falsePositive ? 'false positive · sealed' : `${body.archiveId} · sealed`;
  }
  const keys = Object.keys(body).slice(0, 3).join(', ');
  return keys;
}

function LogRow({ artifact, expanded, onToggle }) {
  const { tag, cls } = tagFor(artifact.name);
  const summary = summarize(artifact.name, artifact.body);
  return (
    <div className={`art-log-row${expanded ? ' is-expanded' : ''}`}>
      <button
        type="button"
        className="art-log-row__head"
        onClick={onToggle}
        aria-expanded={expanded}
      >
        <span className="art-log-row__caret">{expanded ? '▼' : '▶'}</span>
        <span className="art-log-row__time">{formatT(artifact.t)}</span>
        <span className={`art-log-row__tag art-log-row__tag--${cls}`}>{tag}</span>
        <span className="art-log-row__name">{artifact.name}</span>
        <span className="art-log-row__summary">{summary}</span>
      </button>
      {expanded && (
        <div className="art-log-row__detail">
          <ArtifactRenderer body={artifact.body} />
        </div>
      )}
    </div>
  );
}

export function ArtifactStream({ artifacts, locked }) {
  const [expandedKey, setExpandedKey] = useState(null);
  return (
    <div className="artifacts">
      <div className="artifacts__head">
        <span className="artifacts__title">Artifact log</span>
        <span className="artifacts__count">{artifacts.length} emitted</span>
      </div>
      <div className={`artifacts__body${locked ? ' is-locked' : ''}`}>
        {artifacts.length === 0 ? (
          <div className="artifacts__empty">Log entries will appear here as agents fire.</div>
        ) : (
          artifacts.map((a, i) => {
            const key = `${a.name}-${a.t}-${i}`;
            return (
              <LogRow
                key={key}
                artifact={a}
                expanded={expandedKey === key}
                onToggle={() => setExpandedKey(k => (k === key ? null : key))}
              />
            );
          })
        )}
      </div>
    </div>
  );
}
