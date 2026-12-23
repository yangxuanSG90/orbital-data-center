import { VB, TXT, MONO, WHITE, MUTED, DARK_BG, DARK_CHROME } from './_shared';

const COMMENT = '#64748b';
const SLATE_500 = '#94a3b8';
const SLATE_400 = '#a3b1c2';
const SLATE_300 = '#cbd5e1';
const GUTTER = '#475569';

/* Common code-editor chrome — VSCode-ish layout with tabs + side activity bar + status bar. */
function EditorChrome({ accent, skip, tabName, filename, langBadge, children }) {
  return (
    <>
      <rect x="0" y="0" width="800" height="600" fill={DARK_BG} />
      {/* Activity bar */}
      <rect x="0" y="0" width="40" height="600" fill="#0a0f1e" />
      {['📂', '🔍', '⎇', '🧪', '⚙'].map((g, i) => (
        <g key={i}>
          {i === 0 && <rect x="0" y={48 + i * 48} width="3" height="32" fill={accent} />}
          <text x="20" y={70 + i * 48} textAnchor="middle" fontFamily={TXT} fontSize="16" fill={i === 0 ? WHITE : SLATE_500}>{g}</text>
        </g>
      ))}
      {/* Sidebar (file tree) */}
      <rect x="40" y="0" width="200" height="600" fill="#0f172a" />
      <text x="56" y="32" fontFamily={TXT} fontSize="11" fontWeight="800" fill="#94a3b8" letterSpacing="0.08em">EXPLORER</text>
      <text x="56" y="60" fontFamily={TXT} fontSize="11" fontWeight="700" fill={WHITE}>▾ MAINTENANCE-BRAIN</text>
      {['agents/', 'eop/', 'patterns/', 'tests/', filename].map((p, i) => (
        <text key={i} x="72" y={86 + i * 22} fontFamily={MONO} fontSize="11" fill={i === 4 ? WHITE : SLATE_400}>{i === 4 ? `▸ ${p}` : `▸ ${p}`}</text>
      ))}
      {/* Top tab bar */}
      <rect x="240" y="0" width="560" height="36" fill={DARK_CHROME} />
      <rect x="240" y="0" width="200" height="36" fill={DARK_BG} />
      <text x="252" y="22" fontFamily={MONO} fontSize="11" fill={WHITE}>{tabName}</text>
      <text x="420" y="22" fontFamily={MONO} fontSize="14" fill={SLATE_500}>×</text>
      <text x="448" y="22" fontFamily={MONO} fontSize="11" fill={SLATE_500}>events.py</text>
      <text x="528" y="22" fontFamily={MONO} fontSize="11" fill={SLATE_500}>config.yaml</text>
      <rect x="700" y="6" width="92" height="24" rx="4" fill={accent} opacity="0.18" />
      <text x="746" y="22" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={accent}>{langBadge}</text>
      {/* Breadcrumb */}
      <rect x="240" y="36" width="560" height="24" fill={DARK_BG} opacity="0.5" />
      <text x="252" y="52" fontFamily={MONO} fontSize="11" fill={SLATE_500}>maintenance-brain &nbsp;›&nbsp; agents &nbsp;›&nbsp; {filename}</text>
      {/* Editor area */}
      {children}
      {/* Status bar */}
      <rect x="0" y="568" width="800" height="32" fill={accent} />
      <circle cx="18" cy="584" r="4" fill={WHITE} />
      <text x="28" y="588" fontFamily={MONO} fontSize="11" fill={WHITE} opacity="0.95">main</text>
      <text x="80" y="588" fontFamily={MONO} fontSize="11" fill={WHITE} opacity="0.85">↓ 0  ↑ 2</text>
      <text x="160" y="588" fontFamily={MONO} fontSize="11" fill={WHITE} opacity="0.85">⚠ 0  ✕ 0</text>
      <text x="500" y="588" textAnchor="end" fontFamily={MONO} fontSize="11" fill={WHITE} opacity="0.85">{skip ? 'idle' : 'live'}</text>
      <text x="620" y="588" textAnchor="end" fontFamily={MONO} fontSize="11" fill={WHITE} opacity="0.85">UTF-8</text>
      <text x="720" y="588" textAnchor="end" fontFamily={MONO} fontSize="11" fill={WHITE} opacity="0.85">LF</text>
      <text x="788" y="588" textAnchor="end" fontFamily={MONO} fontSize="11" fill={WHITE} opacity="0.85">Ln 14 · Col 18</text>
    </>
  );
}

/* ─── python-editor v2 ───────────────────────────────────────────────── */
export function PythonEditor({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const KW = skip ? GUTTER : '#c084fc';
  const STR = skip ? GUTTER : '#fbbf24';
  const FN = skip ? GUTTER : '#34d399';
  const NUM = skip ? GUTTER : '#22d3ee';
  const DEF = skip ? GUTTER : SLATE_300;
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <EditorChrome accent={accent} skip={skip} tabName="dedup_engine.py" filename="dedup_engine.py" langBadge="Python 3.11">
        <rect x="240" y="60" width="560" height="508" fill={DARK_BG} />
        {/* Line numbers */}
        {Array.from({ length: 22 }, (_, i) => (
          <text key={i} x="278" y={88 + i * 22} textAnchor="end" fontFamily={MONO} fontSize="11" fill={GUTTER}>{i + 1}</text>
        ))}
        <line x1="290" y1="60" x2="290" y2="568" stroke="#1e293b" strokeWidth="1" />

        {skip ? (
          /* All commented out */
          ['# from collections import defaultdict', '# from .events import Event, EventCluster',
           '# from .config import DEDUP_WINDOW_SECONDS', '#', '# def dedup(events, window="30s"):',
           '#     """Collapse duplicate alarms within the sliding window."""', '#     buckets = defaultdict(list)',
           '#     for e in events:', '#         key = (e.kind, e.location, bucket_t(e.t, window))',
           '#         buckets[key].append(e)', '#     return [EventCluster(k, evs) for k, evs in buckets.items()]', '#',
           '# # not invoked in this flow'].map((s, i) => (
            <text key={i} x="304" y={88 + i * 22} fontFamily={MONO} fontSize="12.5" fill={COMMENT} fontStyle="italic">{s}</text>
          ))
        ) : (
          <>
            <text x="304" y="88" fontFamily={MONO} fontSize="12.5"><tspan fill={KW}>from</tspan><tspan fill={DEF}> collections </tspan><tspan fill={KW}>import</tspan><tspan fill={DEF}> defaultdict</tspan></text>
            <text x="304" y="110" fontFamily={MONO} fontSize="12.5"><tspan fill={KW}>from</tspan><tspan fill={DEF}> .events </tspan><tspan fill={KW}>import</tspan><tspan fill={DEF}> Event, EventCluster</tspan></text>
            <text x="304" y="132" fontFamily={MONO} fontSize="12.5"><tspan fill={KW}>from</tspan><tspan fill={DEF}> .config </tspan><tspan fill={KW}>import</tspan><tspan fill={DEF}> DEDUP_WINDOW_SECONDS</tspan></text>
            <text x="304" y="176" fontFamily={MONO} fontSize="12.5"><tspan fill={KW}>def</tspan><tspan fill={FN}> dedup</tspan><tspan fill={DEF}>(events: </tspan><tspan fill={NUM}>list</tspan><tspan fill={DEF}>[Event], window: </tspan><tspan fill={NUM}>str</tspan><tspan fill={DEF}> = </tspan><tspan fill={STR}>"30s"</tspan><tspan fill={DEF}>) -&gt; </tspan><tspan fill={NUM}>list</tspan><tspan fill={DEF}>[EventCluster]:</tspan></text>
            <text x="320" y="198" fontFamily={MONO} fontSize="12.5"><tspan fill={STR}>"""Collapse duplicate alarms within the sliding window."""</tspan></text>
            <text x="320" y="220" fontFamily={MONO} fontSize="12.5"><tspan fill={DEF}>buckets = </tspan><tspan fill={FN}>defaultdict</tspan><tspan fill={DEF}>(</tspan><tspan fill={NUM}>list</tspan><tspan fill={DEF}>)</tspan></text>
            <text x="320" y="242" fontFamily={MONO} fontSize="12.5"><tspan fill={KW}>for</tspan><tspan fill={DEF}> e </tspan><tspan fill={KW}>in</tspan><tspan fill={DEF}> events:</tspan></text>
            <text x="336" y="264" fontFamily={MONO} fontSize="12.5"><tspan fill={DEF}>key = (e.kind, e.location, </tspan><tspan fill={FN}>bucket_t</tspan><tspan fill={DEF}>(e.t, window))</tspan></text>
            <text x="336" y="286" fontFamily={MONO} fontSize="12.5"><tspan fill={DEF}>buckets[key].</tspan><tspan fill={FN}>append</tspan><tspan fill={DEF}>(e)</tspan></text>
            <text x="320" y="308" fontFamily={MONO} fontSize="12.5"><tspan fill={KW}>return</tspan><tspan fill={DEF}> [EventCluster(k, evs) </tspan><tspan fill={KW}>for</tspan><tspan fill={DEF}> k, evs </tspan><tspan fill={KW}>in</tspan><tspan fill={DEF}> buckets.items()]</tspan></text>
            <text x="304" y="352" fontFamily={MONO} fontSize="12.5" fill={COMMENT}># collapsed 3 → 1 in last run · 12 ms · sliding window 30 s</text>
            {/* Cursor */}
            <rect x="354" y="298" width="2" height="14" fill={WHITE}>
              <animate attributeName="opacity" values="1;0;1" dur="1s" repeatCount="indefinite" />
            </rect>
            {/* Inline hint */}
            <rect x="304" y="380" width="360" height="32" rx="5" fill={accent} opacity="0.12" />
            <text x="316" y="400" fontFamily={MONO} fontSize="11.5" fill={accent}>► run test ·  └─ test_dedup_engine.py passed · 0.08 s</text>
          </>
        )}
      </EditorChrome>
    </svg>
  );
}

/* ─── rules-yaml v2 ──────────────────────────────────────────────────── */
export function RulesYaml({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const KEY = skip ? GUTTER : '#a855f7';
  const STR = skip ? GUTTER : '#fbbf24';
  const VAL = skip ? GUTTER : '#34d399';
  const NUM = skip ? GUTTER : '#22d3ee';
  const DEF = skip ? GUTTER : SLATE_300;
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <EditorChrome accent={accent} skip={skip} tabName="escalation_rules.yaml" filename="escalation_rules.yaml" langBadge="YAML">
        <rect x="240" y="60" width="560" height="508" fill={DARK_BG} />
        {Array.from({ length: 22 }, (_, i) => (
          <text key={i} x="278" y={88 + i * 22} textAnchor="end" fontFamily={MONO} fontSize="11" fill={GUTTER}>{i + 1}</text>
        ))}
        <line x1="290" y1="60" x2="290" y2="568" stroke="#1e293b" strokeWidth="1" />

        {skip ? (
          ['# version: 3.2', '# rules:', '#   - name: high_risk_action', '#     when: risk_tier == high',
           '#     require:', '#       - customer_ack', '#       - manager_signoff',
           '#     timeout: 90s', '#     fallback: defer', '#', '# # not loaded'].map((s, i) => (
            <text key={i} x="304" y={88 + i * 22} fontFamily={MONO} fontSize="12.5" fill={COMMENT} fontStyle="italic">{s}</text>
          ))
        ) : (
          <>
            <text x="304" y="88" fontFamily={MONO} fontSize="12.5"><tspan fill={COMMENT}># Orbital Data Center · AutoOps · escalation rules v3.2</tspan></text>
            <text x="304" y="110" fontFamily={MONO} fontSize="12.5"><tspan fill={KEY}>version</tspan><tspan fill={DEF}>: </tspan><tspan fill={NUM}>3.2</tspan></text>
            <text x="304" y="132" fontFamily={MONO} fontSize="12.5"><tspan fill={KEY}>rules</tspan><tspan fill={DEF}>:</tspan></text>
            <text x="304" y="154" fontFamily={MONO} fontSize="12.5"><tspan fill="#c084fc">  - </tspan><tspan fill={KEY}>name</tspan><tspan fill={DEF}>: </tspan><tspan fill={STR}>high_risk_action</tspan></text>
            <text x="304" y="176" fontFamily={MONO} fontSize="12.5"><tspan fill={KEY}>    when</tspan><tspan fill={DEF}>: </tspan><tspan fill={STR}>risk_tier == high</tspan></text>
            <text x="304" y="198" fontFamily={MONO} fontSize="12.5"><tspan fill={KEY}>    require</tspan><tspan fill={DEF}>:</tspan></text>
            <text x="304" y="220" fontFamily={MONO} fontSize="12.5"><tspan fill="#c084fc">      - </tspan><tspan fill={VAL}>customer_ack</tspan></text>
            <text x="304" y="242" fontFamily={MONO} fontSize="12.5"><tspan fill="#c084fc">      - </tspan><tspan fill={VAL}>manager_signoff</tspan></text>
            <text x="304" y="264" fontFamily={MONO} fontSize="12.5"><tspan fill={KEY}>    timeout</tspan><tspan fill={DEF}>: </tspan><tspan fill={NUM}>90</tspan><tspan fill={STR}>s</tspan></text>
            <text x="304" y="286" fontFamily={MONO} fontSize="12.5"><tspan fill={KEY}>    fallback</tspan><tspan fill={DEF}>: </tspan><tspan fill={STR}>defer</tspan></text>
            <text x="304" y="308" fontFamily={MONO} fontSize="12.5"><tspan fill="#c084fc">  - </tspan><tspan fill={KEY}>name</tspan><tspan fill={DEF}>: </tspan><tspan fill={STR}>auto_skip_low_risk</tspan></text>
            <text x="304" y="330" fontFamily={MONO} fontSize="12.5"><tspan fill={KEY}>    when</tspan><tspan fill={DEF}>: </tspan><tspan fill={STR}>risk_tier == low</tspan></text>
            <text x="304" y="352" fontFamily={MONO} fontSize="12.5"><tspan fill={KEY}>    require</tspan><tspan fill={DEF}>: []</tspan></text>
            <text x="304" y="374" fontFamily={MONO} fontSize="12.5"><tspan fill={KEY}>    log_as</tspan><tspan fill={DEF}>: </tspan><tspan fill={STR}>auth_skipped</tspan></text>
            <text x="304" y="418" fontFamily={MONO} fontSize="12.5"><tspan fill={COMMENT}># 12 rules · validated 10:14 · schema v3.2 · sealed by orchestration</tspan></text>
            {/* Schema check */}
            <rect x="304" y="436" width="380" height="32" rx="5" fill={accent} opacity="0.12" />
            <text x="316" y="456" fontFamily={MONO} fontSize="11.5" fill={accent}>✓ schema valid · 12 rules · 0 warnings · 0 errors · 14 ms</text>
          </>
        )}
      </EditorChrome>
    </svg>
  );
}

/* ─── sql-query v2 ───────────────────────────────────────────────────── */
export function SqlQuery({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const KW = skip ? GUTTER : '#c084fc';
  const STR = skip ? GUTTER : '#fbbf24';
  const FN = skip ? GUTTER : '#34d399';
  const NUM = skip ? GUTTER : '#22d3ee';
  const DEF = skip ? GUTTER : SLATE_300;
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <EditorChrome accent={accent} skip={skip} tabName="drift_history.sql" filename="drift_history.sql" langBadge="PostgreSQL">
        {/* Query area */}
        <rect x="240" y="60" width="560" height="220" fill={DARK_BG} />
        {Array.from({ length: 9 }, (_, i) => (
          <text key={i} x="278" y={88 + i * 22} textAnchor="end" fontFamily={MONO} fontSize="11" fill={GUTTER}>{i + 1}</text>
        ))}
        <line x1="290" y1="60" x2="290" y2="280" stroke="#1e293b" strokeWidth="1" />

        {skip ? (
          ['-- SELECT sensor_id, event_t,', '--        deviation_c, root_cause',
           '-- FROM drift_history', '-- WHERE sensor_id = ' + "'S-R13'",
           "-- AND event_t > NOW() - 90 days", '-- ORDER BY event_t DESC LIMIT 10;',
           '-- not invoked'].map((s, i) => (
            <text key={i} x="304" y={88 + i * 22} fontFamily={MONO} fontSize="12.5" fill={COMMENT} fontStyle="italic">{s}</text>
          ))
        ) : (
          <>
            <text x="304" y="88" fontFamily={MONO} fontSize="12.5"><tspan fill={COMMENT}>-- Diagnosis sub-agent · drift history lookup</tspan></text>
            <text x="304" y="110" fontFamily={MONO} fontSize="12.5"><tspan fill={KW}>SELECT </tspan><tspan fill={DEF}>sensor_id, event_t, deviation_c, root_cause, confidence</tspan></text>
            <text x="304" y="132" fontFamily={MONO} fontSize="12.5"><tspan fill={KW}>FROM </tspan><tspan fill={DEF}>drift_history</tspan></text>
            <text x="304" y="154" fontFamily={MONO} fontSize="12.5"><tspan fill={KW}>WHERE </tspan><tspan fill={DEF}>sensor_id = </tspan><tspan fill={STR}>'S-R13'</tspan></text>
            <text x="304" y="176" fontFamily={MONO} fontSize="12.5"><tspan fill={DEF}>  </tspan><tspan fill={KW}>AND </tspan><tspan fill={DEF}>event_t &gt; </tspan><tspan fill={FN}>NOW</tspan><tspan fill={DEF}>() - </tspan><tspan fill={NUM}>INTERVAL '90 days'</tspan></text>
            <text x="304" y="198" fontFamily={MONO} fontSize="12.5"><tspan fill={DEF}>  </tspan><tspan fill={KW}>AND </tspan><tspan fill={DEF}>deviation_c &gt; </tspan><tspan fill={NUM}>2.0</tspan></text>
            <text x="304" y="220" fontFamily={MONO} fontSize="12.5"><tspan fill={KW}>ORDER BY </tspan><tspan fill={DEF}>event_t </tspan><tspan fill={KW}>DESC </tspan><tspan fill={KW}>LIMIT </tspan><tspan fill={NUM}>10</tspan><tspan fill={DEF}>;</tspan></text>
            <text x="304" y="252" fontFamily={MONO} fontSize="12.5"><tspan fill={COMMENT}>-- index used: drift_sensor_t_brin · cost 142 ms · 3 rows</tspan></text>
          </>
        )}

        {/* Results panel */}
        <rect x="240" y="280" width="560" height="288" fill="#0a0f1e" />
        <line x1="240" y1="280" x2="800" y2="280" stroke={accent} strokeWidth="2" />
        <rect x="248" y="290" width="100" height="22" rx="4" fill={accent} opacity="0.18" />
        <text x="298" y="306" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={accent}>RESULTS · 3</text>
        <text x="360" y="306" fontFamily={MONO} fontSize="11" fill={SLATE_400}>142 ms · 3 of 3 rows</text>
        <rect x="700" y="290" width="92" height="22" rx="4" fill={DARK_CHROME} stroke="#334155" />
        <text x="746" y="306" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={SLATE_400}>Export CSV</text>

        {/* Result table header */}
        <rect x="240" y="322" width="560" height="28" fill="#1e293b" />
        <text x="252" y="340" fontFamily={MONO} fontSize="10.5" fontWeight="700" fill={SLATE_400}>SENSOR_ID</text>
        <text x="370" y="340" fontFamily={MONO} fontSize="10.5" fontWeight="700" fill={SLATE_400}>EVENT_T</text>
        <text x="510" y="340" fontFamily={MONO} fontSize="10.5" fontWeight="700" fill={SLATE_400}>DEV_C</text>
        <text x="580" y="340" fontFamily={MONO} fontSize="10.5" fontWeight="700" fill={SLATE_400}>ROOT_CAUSE</text>
        <text x="788" y="340" textAnchor="end" fontFamily={MONO} fontSize="10.5" fontWeight="700" fill={SLATE_400}>CONF</text>

        {skip ? (
          <text x="500" y="440" textAnchor="middle" fontFamily={MONO} fontSize="14" fill={SLATE_500}>no rows returned</text>
        ) : (
          [
            { id: 'S-R13', t: '2026-04-12 03:14', dev: '+3.2', cause: 'sensor_drift', conf: '0.88' },
            { id: 'S-R13', t: '2026-02-08 14:09', dev: '+2.8', cause: 'sensor_drift', conf: '0.81' },
            { id: 'S-R13', t: '2025-11-22 09:42', dev: '+2.3', cause: 'cal_offset',   conf: '0.74' },
          ].map((r, i) => {
            const y = 366 + i * 32;
            return (
              <g key={i}>
                <rect x="240" y={y - 14} width="560" height="30" fill={i === 0 ? `${accent}1a` : 'transparent'} />
                <text x="252" y={y + 4} fontFamily={MONO} fontSize="11.5" fill={WHITE}>{r.id}</text>
                <text x="370" y={y + 4} fontFamily={MONO} fontSize="11.5" fill={SLATE_300}>{r.t}</text>
                <text x="510" y={y + 4} fontFamily={MONO} fontSize="11.5" fill="#fbbf24">{r.dev}</text>
                <text x="580" y={y + 4} fontFamily={MONO} fontSize="11.5" fill={SLATE_300}>{r.cause}</text>
                <text x="788" y={y + 4} textAnchor="end" fontFamily={MONO} fontSize="11.5" fill={accent}>{r.conf}</text>
              </g>
            );
          })
        )}

        {/* Result chart preview */}
        <text x="252" y="492" fontFamily={MONO} fontSize="10.5" fontWeight="700" fill={SLATE_400}>DRIFT TREND</text>
        <rect x="252" y="500" width="540" height="56" rx="3" fill="#0a0f1e" stroke="#1e293b" />
        {skip ? null : <polyline fill="none" stroke={accent} strokeWidth="2" points="262,540 360,520 460,514 560,498 660,486 760,478" />}
      </EditorChrome>
    </svg>
  );
}
