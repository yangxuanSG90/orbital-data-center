import { VB, TXT, MONO, WHITE, TEXT, TEXT_MUTED, MUTED, MUTED_FAINT, MUTED_BG, BG, BORDER, TopBar } from './_shared';
import { ChannelMark, SmsMark, PhoneMark } from './BrandMarks';

function channelFor(color) {
  if (color === 'pager')  return 'pager';
  if (color === 'portal') return 'portal';
  return 'ops';
}
function appNameFor(ch) {
  if (ch === 'pager')  return { name: 'On-Call Pager',  short: 'Pager' };
  if (ch === 'portal') return { name: 'Tenant Feed',    short: 'Portal' };
  return { name: 'Ground NOC Chat', short: 'NOC' };
}

/* ─── chat-im v2 (800×600 — full IM app with sidebar + chat pane) ────── */
export function ChatIM({ accent, light, variant, color }) {
  const skip = variant === 'skipped';
  const channel = channelFor(color);
  const app = appNameFor(channel);
  const SIDE_W = 240;

  const contacts = [
    { name: 'Ground NOC · SAT-23', last: skip ? 'no recent messages' : 'Acknowledged. Effectors armed.', t: '10:14', unread: skip ? 0 : 2, active: true },
    { name: 'Flight Dir · Shift A', last: 'On console until 18:00 UTC',                                   t: '10:08', unread: 0, active: false },
    { name: 'Thermal Ops Team',    last: 'RAD-1 louver trim completed',                                    t: '09:42', unread: 0, active: false },
    { name: 'Tenant Alpha · Ops',  last: 'Will SLA hold?',                                                 t: 'yesterday', unread: 1, active: false },
    { name: 'Telemetry Alerts',    last: 'Hi-temp RACK-07 inlet',                                          t: 'yesterday', unread: 0, active: false },
  ];

  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      {/* App title bar */}
      <rect x="0" y="0" width="800" height="48" fill={skip ? MUTED_FAINT : accent} />
      <ChannelMark channel={channel} x={16} y={10} size={28} />
      <text x="56" y="30" fontFamily={TXT} fontSize="14" fontWeight="800" fill={WHITE}>{app.name}</text>
      <text x="56" y="44" fontFamily={TXT} fontSize="10" fontWeight="500" fill={WHITE} opacity="0.85">
        {skip ? 'offline · no live channels' : 'connected · 3 channels'}
      </text>
      {/* Window controls */}
      <circle cx="730" cy="24" r="6" fill={WHITE} opacity="0.6" />
      <circle cx="754" cy="24" r="6" fill={WHITE} opacity="0.6" />
      <circle cx="778" cy="24" r="6" fill={WHITE} opacity="0.6" />

      {/* Sidebar */}
      <rect x="0" y="48" width={SIDE_W} height="552" fill={WHITE} />
      <line x1={SIDE_W} y1="48" x2={SIDE_W} y2="600" stroke={BORDER} strokeWidth="1" />
      {/* Search */}
      <rect x="16" y="64" width={SIDE_W - 32} height="32" rx="6" fill={BG} stroke={MUTED_FAINT} />
      <circle cx="30" cy="80" r="5" fill="none" stroke={MUTED} strokeWidth="1.5" />
      <line x1="34" y1="84" x2="38" y2="88" stroke={MUTED} strokeWidth="1.5" />
      <text x="46" y="84" fontFamily={TXT} fontSize="12" fill={MUTED}>Search conversations…</text>
      {/* Contacts list */}
      {contacts.map((c, i) => {
        const y = 108 + i * 72;
        const initials = c.name.split(' ').slice(0, 2).map(w => w[0]).join('');
        return (
          <g key={c.name}>
            {c.active && <rect x="0" y={y - 6} width={SIDE_W} height="68" fill={accent} opacity="0.08" />}
            {c.active && <rect x="0" y={y - 6} width="4" height="68" fill={accent} />}
            <circle cx="36" cy={y + 24} r="20" fill={accent} opacity="0.85" />
            <text x="36" y={y + 30} textAnchor="middle" fontFamily={TXT} fontSize="14" fontWeight="800" fill={WHITE}>{initials}</text>
            <text x="72" y={y + 16} fontFamily={TXT} fontSize="13" fontWeight={c.active ? '800' : '700'} fill={TEXT}>{c.name}</text>
            <text x="72" y={y + 36} fontFamily={TXT} fontSize="11" fontWeight="500" fill={c.unread > 0 ? TEXT_MUTED : MUTED}>{c.last}</text>
            <text x={SIDE_W - 16} y={y + 16} textAnchor="end" fontFamily={TXT} fontSize="10" fontWeight="500" fill={MUTED}>{c.t}</text>
            {c.unread > 0 && (
              <>
                <circle cx={SIDE_W - 22} cy={y + 32} r="9" fill={accent} />
                <text x={SIDE_W - 22} y={y + 36} textAnchor="middle" fontFamily={TXT} fontSize="10" fontWeight="800" fill={WHITE}>{c.unread}</text>
              </>
            )}
            <line x1="72" y1={y + 58} x2={SIDE_W - 16} y2={y + 58} stroke={BORDER} strokeWidth="0.5" />
          </g>
        );
      })}

      {/* Main chat pane header */}
      <rect x={SIDE_W} y="48" width={800 - SIDE_W} height="64" fill={WHITE} />
      <line x1={SIDE_W} y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <circle cx={SIDE_W + 32} cy="80" r="18" fill={accent} opacity="0.85" />
      <text x={SIDE_W + 32} y="86" textAnchor="middle" fontFamily={TXT} fontSize="13" fontWeight="800" fill={WHITE}>GN</text>
      <text x={SIDE_W + 62} y="76" fontFamily={TXT} fontSize="15" fontWeight="700" fill={TEXT}>Ground NOC · SAT-23</text>
      <text x={SIDE_W + 62} y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{skip ? 'offline' : '3 online · live'}</text>
      <circle cx="752" cy="80" r="5" fill={skip ? MUTED_FAINT : '#22c55e'} />

      {/* Chat area */}
      <rect x={SIDE_W} y="112" width={800 - SIDE_W} height="416" fill={BG} />

      {/* Watermark of brand mark in the empty area */}
      <g opacity={skip ? 0.18 : 0.06}>
        <ChannelMark channel={channel} x={680} y={420} size={80} />
      </g>

      {skip ? (
        <>
          <rect x={SIDE_W + 32} y="160" width={800 - SIDE_W - 64} height="320" rx="12"
                fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="6 4" />
          <text x="520" y="310" textAnchor="middle" fontFamily={TXT} fontSize="22" fontWeight="700" fill={MUTED}>No messages sent</text>
          <text x="520" y="338" textAnchor="middle" fontFamily={TXT} fontSize="13" fontWeight="500" fill={MUTED}>workflow did not invoke this channel</text>
        </>
      ) : (
        <>
          {/* Date divider */}
          <line x1={SIDE_W + 80} y1="138" x2="440" y2="138" stroke={MUTED_FAINT} strokeWidth="1" />
          <text x="500" y="142" textAnchor="middle" fontFamily={TXT} fontSize="10" fontWeight="500" fill={MUTED}>TODAY · 10:14</text>
          <line x1="560" y1="138" x2="760" y2="138" stroke={MUTED_FAINT} strokeWidth="1" />

          {/* Incoming bubble */}
          <circle cx={SIDE_W + 28} cy="178" r="16" fill="#fbbf24" />
          <text x={SIDE_W + 28} y="183" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill={WHITE}>SS</text>
          <text x={SIDE_W + 50} y="168" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT}>Telemetry Bus</text>
          <text x={SIDE_W + 130} y="168" fontFamily={TXT} fontSize="10" fontWeight="500" fill={MUTED}>10:14:22</text>
          <rect x={SIDE_W + 50} y="174" width="320" height="68" rx="10" fill={WHITE} stroke={MUTED_FAINT} />
          <text x={SIDE_W + 64} y="194" fontFamily={TXT} fontSize="12" fontWeight="700" fill={TEXT}>⚠ Thermal Alert · SAT-23 RACK-07</text>
          <text x={SIDE_W + 64} y="212" fontFamily={TXT} fontSize="12" fill={TEXT_MUTED}>Rack inlet temperature 28.4 °C</text>
          <text x={SIDE_W + 64} y="228" fontFamily={TXT} fontSize="12" fill={TEXT_MUTED}>Threshold 24.0 °C · deviation +4.4 °C</text>

          {/* Outgoing bubble (Autonomous Ops) */}
          <circle cx="752" cy="276" r="16" fill={accent} />
          <text x="752" y="281" textAnchor="middle" fontFamily={TXT} fontSize="10" fontWeight="800" fill={WHITE}>AO</text>
          <text x="730" y="266" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT}>Orbital AutoOps</text>
          <rect x="430" y="272" width="296" height="84" rx="10" fill={accent} />
          <text x="444" y="294" fontFamily={TXT} fontSize="12" fontWeight="700" fill={WHITE}>Acknowledged. Dispatching effectors.</text>
          <text x="444" y="312" fontFamily={TXT} fontSize="12" fill={WHITE} opacity="0.95">EOP-S23-COOL-RACK-01 · risk=low</text>
          <text x="444" y="328" fontFamily={TXT} fontSize="12" fill={WHITE} opacity="0.95">Louver-2 / Valve-R07 / Pump VFD queued</text>
          <text x="444" y="346" fontFamily={TXT} fontSize="11" fill={WHITE} opacity="0.85">Tenant Alpha notified · no SLA breach expected</text>
          {/* Double tick */}
          <path d="M698 350 l4 4 l10 -10" fill="none" stroke={WHITE} strokeWidth="2" strokeLinecap="round" />
          <path d="M706 350 l4 4 l10 -10" fill="none" stroke={WHITE} strokeWidth="2" strokeLinecap="round" />
          <text x="722" y="362" textAnchor="end" fontFamily={TXT} fontSize="10" fill={MUTED}>read · 10:14</text>

          {/* Acknowledge bubble (Flight Director) */}
          <circle cx={SIDE_W + 28} cy="408" r="16" fill={accent} />
          <text x={SIDE_W + 28} y="413" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill={WHITE}>FD</text>
          <text x={SIDE_W + 50} y="398" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT}>Flight Director · Shift A</text>
          <text x={SIDE_W + 198} y="398" fontFamily={TXT} fontSize="10" fontWeight="500" fill={MUTED}>10:14:48</text>
          <rect x={SIDE_W + 50} y="404" width="280" height="40" rx="10" fill={WHITE} stroke={MUTED_FAINT} />
          <text x={SIDE_W + 64} y="424" fontFamily={TXT} fontSize="12" fontWeight="700" fill={TEXT}>Got it. Standby for verify.</text>
          <text x={SIDE_W + 64} y="438" fontFamily={TXT} fontSize="11" fill={TEXT_MUTED}>👍</text>

          {/* Typing indicator (subtle) */}
          <rect x={SIDE_W + 50} y="464" width="58" height="22" rx="11" fill={WHITE} stroke={MUTED_FAINT} />
          <circle cx={SIDE_W + 62} cy="475" r="2" fill={MUTED}>
            <animate attributeName="opacity" values="1;0.3;1" dur="1.2s" repeatCount="indefinite" begin="0s" />
          </circle>
          <circle cx={SIDE_W + 70} cy="475" r="2" fill={MUTED}>
            <animate attributeName="opacity" values="1;0.3;1" dur="1.2s" repeatCount="indefinite" begin="0.3s" />
          </circle>
          <circle cx={SIDE_W + 78} cy="475" r="2" fill={MUTED}>
            <animate attributeName="opacity" values="1;0.3;1" dur="1.2s" repeatCount="indefinite" begin="0.6s" />
          </circle>
          <text x={SIDE_W + 115} y="479" fontFamily={TXT} fontSize="10" fontWeight="500" fill={MUTED}>Tenant Alpha Ops is typing…</text>
        </>
      )}

      {/* Compose area */}
      <rect x={SIDE_W} y="528" width={800 - SIDE_W} height="72" fill={WHITE} />
      <line x1={SIDE_W} y1="528" x2="800" y2="528" stroke={BORDER} strokeWidth="1" />
      <rect x={SIDE_W + 24} y="544" width={800 - SIDE_W - 120} height="40" rx="6" fill={BG} stroke={MUTED_FAINT} />
      <text x={SIDE_W + 38} y="568" fontFamily={TXT} fontSize="12" fontWeight="500" fill={MUTED}>
        {skip ? 'Channel offline' : 'Type a reply… (markdown supported)'}
      </text>
      {/* Send button */}
      <rect x="704" y="544" width="76" height="40" rx="6" fill={skip ? MUTED_BG : accent} />
      <text x="742" y="568" textAnchor="middle" fontFamily={TXT} fontSize="12" fontWeight="700" fill={skip ? MUTED : WHITE}>Send ↵</text>
    </svg>
  );
}

/* ─── chat-sms v2 (SMS relay console) ──────────────────────────────── */
export function ChatSMS({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const messages = [
    { dir: 'in',  body: 'Orbital AutoOps · Hi-temp alert at SAT-23 RACK-07. Investigation in progress.', t: '10:14:22', status: 'delivered' },
    { dir: 'in',  body: 'Update: cause identified · RAD-2 micrometeoroid pit · EOP-S23-COOL-RACK-01.',     t: '10:16:08', status: 'delivered' },
    { dir: 'out', body: 'Acknowledged. Standing by for verify.',                                            t: '10:16:40', status: 'sent' },
    { dir: 'in',  body: 'Recovery: RACK-07 inlet 23.7 °C sustained 2 min. Contained. No SLA breach.', t: '10:22:12', status: 'delivered' },
  ];
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="SMS Relay · Ground NOC · Uplink"
              subtitle={skip ? 'gateway idle · no messages' : `outbound channel · ${messages.length} delivered · 0 failed`}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'LIVE'} />
      {/* Toolbar */}
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <SmsMark x={24} y={76} size={24} />
      <text x="56" y="94" fontFamily={TXT} fontSize="13" fontWeight="700" fill={TEXT}>SMS Relay · fallback alert</text>
      <text x="220" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>· 4 delivered · 0 queued</text>
      <rect x="660" y="78" width="120" height="24" rx="5" fill={accent} />
      <text x="720" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={WHITE}>+ New Thread</text>

      {/* Left rail: list of threads */}
      <rect x="0" y="112" width="240" height="488" fill={WHITE} />
      <line x1="240" y1="112" x2="240" y2="600" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="140" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">THREADS</text>
      {[
        { name: 'Tenant Alpha',     last: 'Will SLA hold?',           unread: 1, t: '10:22', active: false },
        { name: 'NOC-ONCALL-01',    last: 'Recovery confirmed',       unread: 0, t: '10:22', active: true },
        { name: 'Flight Dir A',     last: 'Standing by for verify',   unread: 0, t: '10:14', active: false },
        { name: 'Thermal Ops',      last: 'RAD-1 louver trim done',   unread: 0, t: 'yest',  active: false },
        { name: 'Pass Scheduler',   last: 'Downlink T+42 booked',     unread: 0, t: 'yest',  active: false },
      ].map((th, i) => {
        const y = 156 + i * 76;
        return (
          <g key={th.name}>
            {th.active && <rect x="0" y={y - 12} width="240" height="68" fill={`${accent}14`} />}
            {th.active && <rect x="0" y={y - 12} width="3" height="68" fill={accent} />}
            <circle cx="32" cy={y + 20} r="18" fill={accent} opacity="0.85" />
            <text x="32" y={y + 25} textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill={WHITE}>{th.name.split(' ').map(w => w[0]).slice(0, 2).join('')}</text>
            <text x="58" y={y + 10} fontFamily={TXT} fontSize="12.5" fontWeight={th.active ? '800' : '700'} fill={TEXT}>{th.name}</text>
            <text x="218" y={y + 10} textAnchor="end" fontFamily={TXT} fontSize="10" fontWeight="500" fill={MUTED}>{th.t}</text>
            <text x="58" y={y + 28} fontFamily={TXT} fontSize="11" fontWeight="500" fill={th.unread ? TEXT_MUTED : MUTED}>{th.last}</text>
            {th.unread > 0 && (
              <>
                <circle cx="216" cy={y + 26} r="8" fill={accent} />
                <text x="216" y={y + 29} textAnchor="middle" fontFamily={TXT} fontSize="9" fontWeight="800" fill={WHITE}>{th.unread}</text>
              </>
            )}
          </g>
        );
      })}

      {/* Main thread pane */}
      <rect x="240" y="112" width="560" height="416" fill={BG} />
      {/* Thread header */}
      <rect x="240" y="112" width="560" height="56" fill={WHITE} />
      <line x1="240" y1="168" x2="800" y2="168" stroke={BORDER} strokeWidth="1" />
      <circle cx="276" cy="140" r="18" fill={accent} opacity="0.85" />
      <text x="276" y="145" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill={WHITE}>N1</text>
      <text x="306" y="138" fontFamily={TXT} fontSize="14" fontWeight="700" fill={TEXT}>NOC-ONCALL-01 · Primary</text>
      <text x="306" y="154" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>SMS · {skip ? 'offline' : 'delivered ✓ ✓'}</text>
      <text x="780" y="146" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>Open Details →</text>

      {skip ? (
        <>
          <rect x="276" y="200" width="490" height="320" rx="10" fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="6 4" />
          <text x="520" y="350" textAnchor="middle" fontFamily={TXT} fontSize="20" fontWeight="700" fill={MUTED}>No SMS sent in this incident</text>
        </>
      ) : (
        messages.map((m, i) => {
          const y = 196 + i * 78;
          const isOut = m.dir === 'out';
          const bx = isOut ? 500 : 276;
          const bw = isOut ? 250 : 380;
          return (
            <g key={i}>
              {!isOut && <text x={bx} y={y - 4} fontFamily={MONO} fontSize="9.5" fill={MUTED}>{m.t}</text>}
              {isOut && <text x={bx + bw} y={y - 4} textAnchor="end" fontFamily={MONO} fontSize="9.5" fill={MUTED}>{m.t}</text>}
              <rect x={bx} y={y} width={bw} height="56" rx="14"
                    fill={isOut ? accent : WHITE}
                    stroke={isOut ? 'none' : MUTED_FAINT} />
              <text x={bx + 14} y={y + 22} fontFamily={TXT} fontSize="12" fontWeight="500" fill={isOut ? WHITE : TEXT}>{m.body.slice(0, 60)}</text>
              <text x={bx + 14} y={y + 38} fontFamily={TXT} fontSize="12" fontWeight="500" fill={isOut ? WHITE : TEXT} opacity={isOut ? 0.92 : 1}>{m.body.slice(60)}</text>
              {isOut && (
                <>
                  <path d={`M${bx + bw - 26} ${y + 48} l3 3 l8 -8`} fill="none" stroke={WHITE} strokeWidth="1.6" strokeLinecap="round" />
                  <path d={`M${bx + bw - 21} ${y + 48} l3 3 l8 -8`} fill="none" stroke={WHITE} strokeWidth="1.6" strokeLinecap="round" />
                </>
              )}
            </g>
          );
        })
      )}

      {/* Compose area */}
      <rect x="240" y="528" width="560" height="72" fill={WHITE} />
      <line x1="240" y1="528" x2="800" y2="528" stroke={BORDER} strokeWidth="1" />
      <rect x="264" y="544" width="448" height="40" rx="20" fill={BG} stroke={MUTED_FAINT} />
      <text x="282" y="568" fontFamily={TXT} fontSize="12" fontWeight="500" fill={MUTED}>{skip ? 'gateway offline' : 'SMS body · 160 char limit · auto-split'}</text>
      <circle cx="740" cy="564" r="20" fill={skip ? MUTED_BG : accent} />
      <path d={skip ? '' : 'M732 564 l8 -8 m-8 8 l8 8 m-8 -8 l16 0'} stroke={WHITE} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ─── chat-voice v2 (active call dialer + waveform + transcript) ───── */
export function ChatVoice({ accent, light, variant }) {
  const skip = variant === 'skipped';
  /* Waveform */
  const bars = [];
  for (let i = 0; i < 88; i++) {
    const h = skip ? 4 : 8 + Math.abs(Math.sin(i * 0.7)) * 40 + (i % 7 === 0 ? 12 : 0);
    bars.push(
      <rect key={i}
            x={44 + i * 8.4}
            y={356 - h / 2}
            width="4"
            height={h}
            rx="2"
            fill={skip ? MUTED_FAINT : accent}
            opacity={skip ? 0.5 : 0.85} />
    );
  }
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Voice Gateway · Critical Escalation"
              subtitle={skip ? 'no calls placed · idle' : 'active bridge · STT live · Ground NOC Voice Uplink'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'CONNECTED'} />

      {/* Call summary card */}
      <rect x="24" y="140" width="752" height="120" rx="12" fill={WHITE} stroke={accent} strokeWidth="2" />
      <PhoneMark x={48} y={172} size={56} />
      <text x="128" y="180" fontFamily={TXT} fontSize="22" fontWeight="800" fill={TEXT}>Flight Director · Shift A</text>
      <text x="128" y="204" fontFamily={TXT} fontSize="13" fontWeight="500" fill={MUTED}>NOC-VOICE-01  ·  Ground Flight Director · on-call rotation</text>
      <text x="128" y="222" fontFamily={TXT} fontSize="13" fontWeight="700" fill={skip ? MUTED : accent}>
        {skip ? 'not called' : '● Connected · 00:48 · audio quality ok'}
      </text>
      {/* Live timer */}
      <text x="752" y="180" textAnchor="end" fontFamily={MONO} fontSize="32" fontWeight="800" fill={skip ? MUTED : accent}>
        {skip ? '00:00' : '00:48'}
      </text>
      <text x="752" y="200" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{skip ? 'idle' : 'recording · STT live'}</text>
      <rect x="652" y="220" width="100" height="22" rx="4" fill={skip ? MUTED_BG : '#fee2e2'} stroke={skip ? MUTED_FAINT : '#fca5a5'} />
      <text x="702" y="236" textAnchor="middle" fontFamily={TXT} fontSize="10.5" fontWeight="800" fill={skip ? MUTED : '#dc2626'}>{skip ? 'IDLE' : '● P1 CRITICAL'}</text>

      {/* Waveform area */}
      <rect x="24" y="280" width="752" height="160" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="44" y="306" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">Audio Waveform · Live</text>
      {bars}
      <line x1="44" y1="356" x2="780" y2="356" stroke={MUTED_FAINT} strokeWidth="0.5" />
      {/* Timecode */}
      <text x="44" y="424" fontFamily={MONO} fontSize="10" fill={MUTED}>00:00</text>
      <text x="408" y="424" textAnchor="middle" fontFamily={MONO} fontSize="10" fill={MUTED}>00:24</text>
      <text x="780" y="424" textAnchor="end" fontFamily={MONO} fontSize="10" fill={MUTED}>{skip ? '—' : '00:48'}</text>

      {/* Live transcript */}
      <rect x="24" y="460" width="500" height="108" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="44" y="486" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">Live Transcript · STT</text>
      {skip ? (
        <text x="274" y="528" textAnchor="middle" fontFamily={TXT} fontSize="13" fontWeight="500" fill={MUTED}>no audio</text>
      ) : (
        <>
          <text x="44" y="510" fontFamily={MONO} fontSize="10.5" fill={MUTED}>00:12</text>
          <text x="86" y="510" fontFamily={TXT} fontSize="12" fontWeight="500" fill={TEXT}>FD: Hi-temp at RACK-07 ack. Approve standby loop?</text>
          <text x="44" y="530" fontFamily={MONO} fontSize="10.5" fill={MUTED}>00:24</text>
          <text x="86" y="530" fontFamily={TXT} fontSize="12" fontWeight="500" fill={TEXT}>AO: EOP-S23-COOL-RACK-01 in progress. Standby pending verify.</text>
          <text x="44" y="550" fontFamily={MONO} fontSize="10.5" fill={MUTED}>00:42</text>
          <text x="86" y="550" fontFamily={TXT} fontSize="12" fontWeight="500" fill={TEXT}>FD: Copy, keep voice bridge open until verify.</text>
        </>
      )}

      {/* Call control buttons */}
      <rect x="540" y="460" width="236" height="108" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="560" y="486" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">Call Controls</text>
      {[
        { label: 'mute',     icon: '🎤', x: 0,  active: false },
        { label: 'hold',     icon: '⏸',  x: 56, active: false },
        { label: 'keypad',   icon: '⊞',  x: 112, active: false },
        { label: 'end',      icon: '☎',  x: 168, active: true, danger: true },
      ].map((b, i) => (
        <g key={b.label}>
          <circle cx={580 + b.x} cy="528" r="22" fill={b.danger ? '#dc2626' : (b.active ? accent : MUTED_BG)} stroke={MUTED_FAINT} />
          <text x={580 + b.x} y="534" textAnchor="middle" fontFamily={TXT} fontSize="14" fontWeight="700" fill={(b.danger || b.active) ? WHITE : TEXT_MUTED}>{b.icon}</text>
          <text x={580 + b.x} y="562" textAnchor="middle" fontFamily={TXT} fontSize="9.5" fontWeight="700" fill={MUTED}>{b.label}</text>
        </g>
      ))}
    </svg>
  );
}
