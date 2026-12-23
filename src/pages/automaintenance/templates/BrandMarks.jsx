/* Generic channel and console icon marks used inside SVG preview templates.
   Each component takes { x, y, size = 14 } and renders into the parent SVG. */

const SQ = (size) => size * 0.22; /* corner radius */

/* ─── Ops Chat — generic operations messaging channel ────────────────── */
export function OpsChatMark({ x, y, size = 14 }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={size} height={size} rx={SQ(size)} fill="#0ea5e9" />
      <rect x={size * 0.18} y={size * 0.24} width={size * 0.64} height={size * 0.44} rx={size * 0.12} fill="#fff" />
      <polygon
        points={`${size * 0.34},${size * 0.66} ${size * 0.26},${size * 0.82} ${size * 0.48},${size * 0.66}`}
        fill="#fff"
      />
      <circle cx={size * 0.36} cy={size * 0.46} r={size * 0.045} fill="#0ea5e9" />
      <circle cx={size * 0.50} cy={size * 0.46} r={size * 0.045} fill="#0ea5e9" />
      <circle cx={size * 0.64} cy={size * 0.46} r={size * 0.045} fill="#0ea5e9" />
    </g>
  );
}

/* ─── Pager — on-call mission escalation channel ─────────────────────── */
export function PagerMark({ x, y, size = 14 }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={size} height={size} rx={SQ(size)} fill="#2563eb" />
      <path
        d={`M${size * 0.5} ${size * 0.2}
            C${size * 0.35} ${size * 0.2} ${size * 0.26} ${size * 0.32} ${size * 0.26} ${size * 0.46}
            L${size * 0.26} ${size * 0.64}
            L${size * 0.18} ${size * 0.72}
            L${size * 0.82} ${size * 0.72}
            L${size * 0.74} ${size * 0.64}
            L${size * 0.74} ${size * 0.46}
            C${size * 0.74} ${size * 0.32} ${size * 0.65} ${size * 0.2} ${size * 0.5} ${size * 0.2} Z`}
        fill="#fff"
      />
      <circle cx={size * 0.5} cy={size * 0.8} r={size * 0.06} fill="#fff" />
    </g>
  );
}

/* ─── Tenant Feed — outbound status update channel ───────────────────── */
export function PortalMark({ x, y, size = 14 }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={size} height={size} rx={SQ(size)} fill="#14b8a6" />
      <circle cx={size * 0.5} cy={size * 0.5} r={size * 0.3} fill="none" stroke="#fff" strokeWidth={size * 0.08} />
      <ellipse cx={size * 0.5} cy={size * 0.5} rx={size * 0.14} ry={size * 0.3} fill="none" stroke="#fff" strokeWidth={size * 0.06} />
      <line x1={size * 0.2} y1={size * 0.5} x2={size * 0.8} y2={size * 0.5} stroke="#fff" strokeWidth={size * 0.06} />
    </g>
  );
}

/* ─── SMS Relay — text alert fallback ────────────────────────────────── */
export function SmsMark({ x, y, size = 14 }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={size} height={size} rx={SQ(size)} fill="#10b981" />
      <path
        d={`M${size * 0.5} ${size * 0.2}
            C${size * 0.72} ${size * 0.2} ${size * 0.84} ${size * 0.34} ${size * 0.84} ${size * 0.5}
            C${size * 0.84} ${size * 0.66} ${size * 0.72} ${size * 0.78} ${size * 0.5} ${size * 0.78}
            L${size * 0.36} ${size * 0.78}
            L${size * 0.22} ${size * 0.9}
            L${size * 0.26} ${size * 0.74}
            C${size * 0.18} ${size * 0.66} ${size * 0.16} ${size * 0.58} ${size * 0.16} ${size * 0.5}
            C${size * 0.16} ${size * 0.34} ${size * 0.28} ${size * 0.2} ${size * 0.5} ${size * 0.2}
            Z`}
        fill="#fff"
      />
    </g>
  );
}

/* ─── Voice Uplink — generic handset icon ────────────────────────────── */
export function PhoneMark({ x, y, size = 14 }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={size} height={size} rx={SQ(size)} fill="#10b981" />
      <g transform={`translate(${size * 0.5} ${size * 0.5}) rotate(-30)`}>
        <path
          d={`M ${-size * 0.28} ${-size * 0.28}
              q 0 ${size * 0.04} ${size * 0.04} ${size * 0.08}
              l ${size * 0.08} ${size * 0.08}
              q ${size * 0.04} ${size * 0.04} ${size * 0.08} 0
              l ${size * 0.05} ${-size * 0.05}
              q ${size * 0.04} ${-size * 0.04} ${size * 0.08} 0
              l ${size * 0.16} ${size * 0.16}
              q ${size * 0.04} ${size * 0.04} 0 ${size * 0.08}
              l ${-size * 0.05} ${size * 0.05}
              q ${-size * 0.04} ${size * 0.04} 0 ${size * 0.08}
              l ${size * 0.08} ${size * 0.08}
              q ${size * 0.04} ${size * 0.04} ${size * 0.08} ${size * 0.04}
              q ${size * 0.18} 0 ${size * 0.18} ${-size * 0.18}
              q 0 ${-size * 0.36} ${-size * 0.36} ${-size * 0.54}
              q ${-size * 0.18} 0 ${-size * 0.18} ${size * 0.18}
              Z`}
          fill="#fff"
        />
      </g>
    </g>
  );
}

/* ─── Orbital Data Center mark — used by Tenant Console preview ──────── */
export function OrbitalMark({ x, y, size = 14 }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={size} height={size} rx={SQ(size)} fill="#0f172a" stroke="#334155" strokeWidth={size * 0.04} />
      <ellipse
        cx={size * 0.5}
        cy={size * 0.5}
        rx={size * 0.34}
        ry={size * 0.15}
        transform={`rotate(-28 ${size * 0.5} ${size * 0.5})`}
        fill="none"
        stroke="#38bdf8"
        strokeWidth={size * 0.07}
      />
      <circle cx={size * 0.5} cy={size * 0.5} r={size * 0.14} fill="#1e293b" stroke="#cbd5e1" strokeWidth={size * 0.05} />
      <circle cx={size * 0.74} cy={size * 0.33} r={size * 0.06} fill="#38bdf8" />
    </g>
  );
}

const BY_CHANNEL = {
  ops:     OpsChatMark,
  pager:   PagerMark,
  portal:  PortalMark,
  sms:     SmsMark,
  phone:   PhoneMark,
  orbital: OrbitalMark,
};

export function ChannelMark({ channel, ...props }) {
  const Comp = BY_CHANNEL[channel];
  if (!Comp) return null;
  return <Comp {...props} />;
}
