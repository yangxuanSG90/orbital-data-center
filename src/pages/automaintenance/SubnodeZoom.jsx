import { useEffect } from 'react';
import { SubnodeScreenshot } from './SubnodeScreenshot';

/* Full-size zoom popup for subnode screenshots. Lets the user actually read
   the screenshot at its native (or near-native) resolution. */
export function SubnodeZoom({ subnode, variant, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!subnode) return null;

  return (
    <div className="subnode-zoom-backdrop" onClick={onClose}>
      <div className="subnode-zoom" onClick={(e) => e.stopPropagation()}>
        <div className="subnode-zoom__head">
          <div className="subnode-zoom__title">
            <span className="subnode-zoom__icon">{subnode.icon}</span>
            <div>
              <div className="subnode-zoom__label">{subnode.label}</div>
              <div className="subnode-zoom__sub">
                {subnode.type === 'tool' ? 'External tool' : 'Internal sub-agent'} · {subnode.desc}
              </div>
            </div>
          </div>
          <button className="subnode-zoom__close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="subnode-zoom__body">
          <SubnodeScreenshot
            template={subnode.screenshot.template}
            color={subnode.screenshot.color}
            variant={variant}
            /* No onZoom — already zoomed. */
          />
        </div>
      </div>
    </div>
  );
}
