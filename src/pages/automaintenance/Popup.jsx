import { useEffect, useRef } from 'react';

export function Popup({ data, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!data) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onClick);
    };
  }, [data, onClose]);

  if (!data) return null;
  const { title, body, meta, x, y } = data;
  return (
    <div className="popup" style={{ left: x, top: y, display: 'block' }} ref={ref}>
      <div className="popup__head">
        <span className="popup__title">{title}</span>
        <button className="popup__close" onClick={onClose} aria-label="Close">×</button>
      </div>
      <pre className="popup__body">{body}</pre>
      <div className="popup__meta">{meta}</div>
    </div>
  );
}
