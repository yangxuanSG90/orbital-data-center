/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0f172a',
        surface: '#1e293b',
        border: '#334155',
        line: '#cbd5e1',
        muted: '#64748b',
        accent: '#38bdf8',
        crit: '#ef4444',
        warn: '#f59e0b',
        foil: '#a78b5d',
      },
      fontFamily: {
        sans: ['Sora', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        kpi: ['2.25rem', { lineHeight: '1', fontWeight: '600' }],
      },
    },
  },
  plugins: [],
}
