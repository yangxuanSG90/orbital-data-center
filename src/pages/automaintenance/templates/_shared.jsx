/* Shared constants + helpers for v2 SVG screenshot templates.
   v2 viewBox: 800×600 (4:3). Designed at real-app scale so the screenshot
   looks like a captured screen, then displayed scaled-down in the modal grid.
   Click-to-zoom shows the screenshot at native size for readable detail. */

export const COLORS = {
  ops:      { accent: '#0EA5E9', light: '#E0F2FE' },
  pager:    { accent: '#2563EB', light: '#DBEAFE' },
  portal:   { accent: '#14B8A6', light: '#CCFBF1' },
  ticket:   { accent: '#0284C7', light: '#E0F2FE' },
  red:      { accent: '#DC2626', light: '#FEE2E2' },
  amber:    { accent: '#F59E0B', light: '#FEF3C7' },
  blue:     { accent: '#2563EB', light: '#DBEAFE' },
  green:    { accent: '#10B981', light: '#D1FAE5' },
  teal:     { accent: '#14B8A6', light: '#CCFBF1' },
  indigo:   { accent: '#6366F1', light: '#E0E7FF' },
  slate:    { accent: '#64748B', light: '#F1F5F9' },
};
export const FALLBACK_PALETTE = COLORS.slate;
export const paletteFor = (c) => COLORS[c] || FALLBACK_PALETTE;

export const WHITE       = '#ffffff';
export const TEXT        = '#0f172a';   /* Slate 900 — heading */
export const TEXT_MUTED  = '#475569';   /* Slate 600 — body */
export const MUTED       = '#94a3b8';   /* Slate 400 — secondary */
export const MUTED_FAINT = '#cbd5e1';   /* Slate 300 — borders */
export const MUTED_BG    = '#f1f5f9';   /* Slate 100 */
export const BG          = '#f8fafc';   /* Slate 50 — surface */
export const BORDER      = '#e2e8f0';   /* Slate 200 */
export const DARK_BG     = '#0f172a';
export const DARK_CHROME = '#1e293b';

export const VB = '0 0 800 600';
export const TXT  = 'Sora, system-ui, -apple-system, sans-serif';
export const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

/* App-style top bar with title + subtitle + optional badge.
   Sized for a real app: 64px tall header strip. */
export function TopBar({ title, subtitle, accent, skip, badge, badgeStyle = 'pill' }) {
  const titleFill = skip ? MUTED : TEXT;
  const accentFill = skip ? MUTED : accent;
  return (
    <g>
      <rect x="0" y="0" width="800" height="64" fill={WHITE} />
      <line x1="0" y1="64" x2="800" y2="64" stroke={BORDER} strokeWidth="1" />
      <rect x="0" y="0" width="6" height="64" fill={accentFill} />
      <text x="32" y="32" fontFamily={TXT} fontSize="22" fontWeight="700" fill={titleFill}>{title}</text>
      {subtitle && (
        <text x="32" y="50" fontFamily={TXT} fontSize="13" fontWeight="500" fill={MUTED}>{subtitle}</text>
      )}
      {badge && badgeStyle === 'pill' && (
        <>
          <rect x="700" y="20" width="76" height="24" rx="6"
                fill={skip ? MUTED_BG : accent} opacity={skip ? 1 : 0.15}
                stroke={skip ? MUTED_FAINT : 'none'} />
          <text x="738" y="36" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill={accentFill}>{badge}</text>
        </>
      )}
      {badge && badgeStyle === 'dot' && (
        <circle cx="760" cy="32" r="6" fill={skip ? MUTED_FAINT : '#22c55e'} />
      )}
    </g>
  );
}
