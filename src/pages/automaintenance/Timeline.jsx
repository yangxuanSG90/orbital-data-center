import { FLOWS, formatT } from './autoMaintenanceData';

export function Timeline({ currentFlowId, simT, firedBeats }) {
  const flow = FLOWS[currentFlowId];
  const pct = Math.min(100, (simT / flow.totalMinutes) * 100);

  return (
    <div className="timeline">
      <div className="timeline__head">
        <span className="timeline__title">Timeline</span>
        <span className="timeline__t">{formatT(simT)}</span>
      </div>
      <div className="timeline__track">
        <div className="timeline__fill" style={{ width: `${pct}%` }} />
        {flow.beats.map((b, i) => {
          let cls = '';
          if (b.agent === 'notification') cls = 'is-notify';
          if (b.gate) cls = 'is-gate';
          if (!cls) return null;
          const fired = firedBeats.includes(i);
          return (
            <div
              key={i}
              className={`timeline__marker ${cls}${fired ? ' is-fired' : ''}`}
              style={{ left: `${Math.min(100, (b.t / flow.totalMinutes) * 100)}%` }}
            />
          );
        })}
        <div className="timeline__cursor" style={{ left: `${pct}%` }} />
      </div>
      <div className="timeline__scale">
        {[0, 0.25, 0.5, 0.75, 1].map(p => (
          <span key={p}>T+{Math.round(flow.totalMinutes * p)}</span>
        ))}
      </div>
      <div className="timeline__legend">
        <span><span className="timeline__legend-dot" style={{ background: 'var(--accent)' }} />Notify</span>
        <span><span className="timeline__legend-dot" style={{ background: 'var(--warn)' }} />Auth gate</span>
      </div>
    </div>
  );
}
