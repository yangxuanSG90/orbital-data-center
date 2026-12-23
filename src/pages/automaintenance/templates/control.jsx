import { VB, TXT, MONO, WHITE, TEXT, TEXT_MUTED, MUTED, MUTED_FAINT, MUTED_BG, BG, BORDER, TopBar } from './_shared';

/* ─── precision-ac-panel v2 (coolant loop & pump VFD HMI) ───────────── */
export function PrecisionAcPanel({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const fanPct = skip ? 0 : 0.65;
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="PUMP-VFD-1 · Coolant Loop Controller"
              subtitle={skip ? 'standby · panel offline' : 'PID auto · setpoint 24 °C · chilled water 7.2 °C · COP 3.4'}
              accent={accent} skip={skip}
              badge={skip ? 'STANDBY' : 'RUNNING'} />

      {/* Status light strip */}
      <rect x="0" y="64" width="800" height="56" fill={WHITE} />
      <line x1="0" y1="120" x2="800" y2="120" stroke={BORDER} strokeWidth="1" />
      {[
        { label: 'POWER',  on: !skip, color: accent },
        { label: 'FAN',    on: !skip, color: accent },
        { label: 'COMPRESSOR', on: !skip, color: accent },
        { label: 'CHILLER',  on: !skip, color: accent },
        { label: 'HUMIDIFIER', on: false, color: '#94a3b8' },
        { label: 'ALARM',  on: false, color: '#dc2626' },
      ].map((s, i) => (
        <g key={s.label}>
          <circle cx={64 + i * 124} cy="92" r="10" fill={s.on ? s.color : MUTED_FAINT}>
            {s.on && <animate attributeName="opacity" values="1;0.55;1" dur="1.6s" repeatCount="indefinite" />}
          </circle>
          <text x={84 + i * 124} y="96" fontFamily={TXT} fontSize="12" fontWeight="700" fill={skip ? MUTED : TEXT}>{s.label}</text>
        </g>
      ))}

      {/* Setpoint + fan slider row */}
      <rect x="24" y="140" width="380" height="200" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="44" y="170" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">TEMPERATURE SETPOINT</text>
      <text x="44" y="244" fontFamily={MONO} fontSize="72" fontWeight="800" fill={skip ? MUTED : accent}>{skip ? '—' : '24.0'}</text>
      <text x="200" y="244" fontFamily={TXT} fontSize="24" fontWeight="600" fill={MUTED}>°C</text>
      <rect x="244" y="186" width="56" height="40" rx="6" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="272" y="212" textAnchor="middle" fontFamily={TXT} fontSize="20" fontWeight="700" fill={TEXT_MUTED}>−</text>
      <rect x="308" y="186" width="56" height="40" rx="6" fill={accent} />
      <text x="336" y="212" textAnchor="middle" fontFamily={TXT} fontSize="20" fontWeight="700" fill={WHITE}>+</text>
      <text x="244" y="262" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>step 0.5 °C</text>
      <line x1="44" y1="278" x2="384" y2="278" stroke={BORDER} strokeWidth="1" />
      <text x="44" y="298" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>Min 18 · Max 28</text>
      <text x="44" y="316" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>Sched: 24.0 · 14:00 → 23.5</text>

      {/* Fan slider */}
      <rect x="420" y="140" width="356" height="200" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="440" y="170" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">FAN SPEED</text>
      <text x="440" y="218" fontFamily={MONO} fontSize="52" fontWeight="800" fill={skip ? MUTED : accent}>{skip ? '—' : '65'}</text>
      <text x="540" y="218" fontFamily={TXT} fontSize="20" fontWeight="600" fill={MUTED}>%</text>
      <rect x="440" y="246" width="316" height="16" rx="8" fill={MUTED_BG} stroke={MUTED_FAINT} />
      {!skip && <rect x="440" y="246" width={316 * fanPct} height="16" rx="8" fill={accent} />}
      {!skip && <circle cx={440 + 316 * fanPct} cy="254" r="11" fill={WHITE} stroke={accent} strokeWidth="2.5" />}
      {[0, 0.25, 0.5, 0.75, 1].map(t => (
        <line key={t} x1={440 + 316 * t} y1="266" x2={440 + 316 * t} y2="270" stroke={MUTED_FAINT} strokeWidth="1" />
      ))}
      <text x="440" y="284" fontFamily={TXT} fontSize="10" fill={MUTED}>0%</text>
      <text x="598" y="284" textAnchor="middle" fontFamily={TXT} fontSize="10" fill={MUTED}>50%</text>
      <text x="756" y="284" textAnchor="end" fontFamily={TXT} fontSize="10" fill={MUTED}>100%</text>
      <text x="440" y="316" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>Auto · driven by inlet temp PID · target +10% pending</text>

      {/* Mode + supply/return temps */}
      <rect x="24" y="356" width="380" height="200" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="44" y="386" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">MODE</text>
      {['COOL', 'HEAT', 'DEHUM', 'OFF'].map((m, i) => {
        const x = 44 + i * 80;
        const active = i === 0 && !skip;
        return (
          <g key={m}>
            <rect x={x} y="396" width="72" height="42" rx="6" fill={active ? accent : WHITE} stroke={active ? accent : MUTED_FAINT} strokeWidth="1.5" />
            <text x={x + 36} y="422" textAnchor="middle" fontFamily={TXT} fontSize="12" fontWeight="700" fill={active ? WHITE : MUTED}>{m}</text>
          </g>
        );
      })}
      <line x1="44" y1="458" x2="384" y2="458" stroke={BORDER} strokeWidth="1" />
      <text x="44" y="480" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">HUMIDITY (RH%)</text>
      <text x="44" y="520" fontFamily={MONO} fontSize="32" fontWeight="800" fill={skip ? MUTED : TEXT}>{skip ? '—' : '47'}</text>
      <text x="100" y="520" fontFamily={TXT} fontSize="14" fill={MUTED}>%</text>
      <rect x="160" y="500" width="200" height="14" rx="7" fill={MUTED_BG} />
      {!skip && <rect x="160" y="500" width="80" height="14" rx="7" fill={accent} />}
      <text x="44" y="540" fontFamily={TXT} fontSize="10" fontWeight="500" fill={MUTED}>Target 40–60% · within band</text>

      {/* Supply/return T */}
      <rect x="420" y="356" width="356" height="200" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="440" y="386" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">SUPPLY TEMP</text>
      <text x="440" y="430" fontFamily={MONO} fontSize="40" fontWeight="800" fill={skip ? MUTED : accent}>{skip ? '—' : '18.2'}</text>
      <text x="556" y="430" fontFamily={TXT} fontSize="14" fill={MUTED}>°C</text>
      <text x="440" y="448" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>chilled water in: 7.2 °C · out: 12.4 °C</text>

      <line x1="440" y1="468" x2="756" y2="468" stroke={BORDER} strokeWidth="1" />

      <text x="440" y="488" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">RETURN TEMP</text>
      <text x="440" y="528" fontFamily={MONO} fontSize="32" fontWeight="800" fill={skip ? MUTED : TEXT}>{skip ? '—' : '26.4'}</text>
      <text x="540" y="528" fontFamily={TXT} fontSize="14" fill={MUTED}>°C · ΔT 8.2 K</text>
      <text x="440" y="546" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>COP 3.4 · IT load coupling 91%</text>

      {/* Footer status */}
      <rect x="0" y="568" width="800" height="32" fill={WHITE} />
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} strokeWidth="1" />
      <circle cx="32" cy="584" r="6" fill={skip ? MUTED : '#10b981'} />
      <text x="46" y="588" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT}>{skip ? 'Panel offline' : 'BMS link · 1.2 ms · PID stable'}</text>
      <text x="240" y="588" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>uptime 14 d 6 h · 0 faults · last service 2026-05-10</text>
      <text x="776" y="588" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>Open Trend Graph →</text>
    </svg>
  );
}

/* ─── damper-percent-strip v2 (visual damper control) ───────────────── */
export function DamperPercentStrip({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const pct = skip ? 0 : 0.72;
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="Perforated Tile R13 · Damper Controller"
              subtitle={skip ? 'damper closed · idle' : '72% open · airflow 480 CFM · target 75%'}
              accent={accent} skip={skip}
              badge={skip ? 'CLOSED' : 'OPEN'} />

      {/* Sub-toolbar */}
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="92" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">PHYSICAL LOCATION</text>
      <text x="170" y="92" fontFamily={MONO} fontSize="12" fontWeight="700" fill={TEXT}>SAT-23 · BAY-A · RACK-07 · Valve VLV-R07</text>
      <rect x="660" y="78" width="120" height="24" rx="5" fill={accent} />
      <text x="720" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={WHITE}>Commit setpoint</text>

      {/* Big % readout */}
      <rect x="24" y="140" width="320" height="240" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="44" y="172" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">OPENING</text>
      <text x="44" y="288" fontFamily={MONO} fontSize="120" fontWeight="800" fill={skip ? MUTED : accent}>{skip ? '0' : '72'}</text>
      <text x="248" y="288" fontFamily={TXT} fontSize="32" fontWeight="700" fill={MUTED}>%</text>
      <text x="44" y="324" fontFamily={TXT} fontSize="14" fontWeight="600" fill={skip ? MUTED : TEXT}>{skip ? 'fully closed' : 'opening · 3 of 4 louvers active'}</text>
      <text x="44" y="346" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>actuator response · 280 ms · target reached in 1.4 s</text>

      {/* Airflow viz */}
      <rect x="360" y="140" width="416" height="240" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="380" y="172" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">AIRFLOW VISUALIZATION</text>
      {/* Damper body */}
      <rect x="396" y="200" width="356" height="140" rx="6" fill={skip ? MUTED_BG : light} stroke={MUTED_FAINT} />
      {/* Louvers */}
      {[0, 1, 2, 3, 4].map(i => {
        const cx = 444 + i * 60;
        const angle = skip ? 0 : 65;
        return (
          <line key={i}
            x1={cx - 24} y1={270 - 22 * Math.sin(angle * Math.PI / 180)}
            x2={cx + 24} y2={270 + 22 * Math.sin(angle * Math.PI / 180)}
            stroke={skip ? MUTED : accent} strokeWidth="6" strokeLinecap="round" />
        );
      })}
      {/* Airflow arrows */}
      {!skip && [0, 1, 2, 3, 4].map(i => (
        <g key={i}>
          <line x1={380} y1={222 + i * 24} x2={770} y2={222 + i * 24} stroke={accent} strokeWidth="2" opacity={0.7 - i * 0.1} strokeDasharray="6 4" />
          <polygon points={`770,${222 + i * 24} 762,${218 + i * 24} 762,${226 + i * 24}`} fill={accent} opacity={0.7 - i * 0.1} />
        </g>
      ))}

      {/* Slider control */}
      <rect x="24" y="400" width="752" height="120" rx="10" fill={WHITE} stroke={BORDER} />
      <text x="44" y="430" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED} letterSpacing="0.06em">OPENING CONTROL</text>
      <rect x="44" y="450" width="712" height="20" rx="10" fill={MUTED_BG} stroke={MUTED_FAINT} />
      {!skip && <rect x="44" y="450" width={712 * pct} height="20" rx="10" fill={accent} />}
      {[0, 0.25, 0.5, 0.75, 1].map(t => (
        <g key={t}>
          <line x1={44 + 712 * t} y1="470" x2={44 + 712 * t} y2="476" stroke={MUTED_FAINT} strokeWidth="1.5" />
          <text x={44 + 712 * t} y="492" textAnchor="middle" fontFamily={MONO} fontSize="11" fill={MUTED}>{Math.round(t * 100)}%</text>
        </g>
      ))}
      {!skip && (
        <>
          <circle cx={44 + 712 * pct} cy="460" r="13" fill={WHITE} stroke={accent} strokeWidth="3" />
          {/* Target indicator */}
          <line x1={44 + 712 * 0.75} y1="442" x2={44 + 712 * 0.75} y2="478" stroke="#10b981" strokeWidth="2" />
          <text x={44 + 712 * 0.75} y="438" textAnchor="middle" fontFamily={TXT} fontSize="10" fontWeight="800" fill="#10b981">TARGET 75%</text>
        </>
      )}
      <text x="44" y="510" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>{skip ? 'no command issued' : 'commanded by EOP-COOL-RACK-01 · expires after verify'}</text>

      {/* Status footer with metrics */}
      <rect x="0" y="568" width="800" height="32" fill={WHITE} />
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED}>AIRFLOW</text>
      <text x="92" y="588" fontFamily={MONO} fontSize="12" fontWeight="700" fill={skip ? MUTED : TEXT}>{skip ? '— CFM' : '480 CFM'}</text>
      <text x="200" y="588" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED}>ΔP</text>
      <text x="230" y="588" fontFamily={MONO} fontSize="12" fontWeight="700" fill={skip ? MUTED : TEXT}>{skip ? '—' : '15 Pa'}</text>
      <text x="320" y="588" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED}>STROKE TIME</text>
      <text x="416" y="588" fontFamily={MONO} fontSize="12" fontWeight="700" fill={skip ? MUTED : TEXT}>{skip ? '—' : '1.4 s'}</text>
      <text x="776" y="588" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>View 24h Trend →</text>
    </svg>
  );
}

/* ─── bms-control-grid v2 (multi-point write queue) ─────────────────── */
export function BmsControlGrid({ accent, light, variant }) {
  const skip = variant === 'skipped';
  const points = [
    { id: 'AHU.01.fan_pct',     unit: '%',  cur: '55',   target: '65',  cmd: '+10 → 65',  write: true,  status: 'pending' },
    { id: 'LOOP.01.setpoint_c', unit: '°C', cur: '24.0', target: '24.0', cmd: 'hold',     write: true,  status: 'acked' },
    { id: 'TILE.R13.damper_pct',unit: '%',  cur: '0',   target: '75',  cmd: 'open 75',   write: true,  status: 'pending' },
    { id: 'PUMP.01.vfd_pct',    unit: '%',  cur: '62',   target: '72',  cmd: 'ramp',     write: true,  status: 'acked' },
    { id: 'AHU.02.damper_pct',  unit: '%',  cur: '30',   target: '30',  cmd: 'hold',     write: false, status: 'read' },
    { id: 'PDU.A.utilization',  unit: '',   cur: '0.62', target: '—',   cmd: 'monitor',  write: false, status: 'read' },
    { id: 'LOUVER.RAD2.pos',    unit: '%',  cur: '100',  target: '50',     cmd: 'slew',  write: true,  status: 'pending' },
  ];
  return (
    <svg viewBox={VB} xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="800" height="600" fill={BG} />
      <TopBar title="BMS Control · Write Queue"
              subtitle={skip ? 'no writes queued · queue idle' : '4 writes pending · 2 reads · acks via SpaceWire'}
              accent={accent} skip={skip}
              badge={skip ? 'IDLE' : 'WRITING'} />
      {/* Sub-toolbar */}
      <rect x="0" y="64" width="800" height="48" fill={WHITE} />
      <line x1="0" y1="112" x2="800" y2="112" stroke={BORDER} strokeWidth="1" />
      <rect x="24" y="78" width="100" height="24" rx="5" fill={accent} />
      <text x="74" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={WHITE}>▶ Execute all</text>
      <rect x="132" y="78" width="100" height="24" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="182" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>↺ Rollback</text>
      <rect x="240" y="78" width="80" height="24" rx="5" fill={WHITE} stroke={MUTED_FAINT} />
      <text x="280" y="94" textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="700" fill={TEXT_MUTED}>Sim run</text>
      <text x="340" y="92" fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>·  auto-ack on · 7 points · validated</text>
      <circle cx="650" cy="90" r="5" fill={skip ? MUTED : '#10b981'} />
      <text x="660" y="94" fontFamily={TXT} fontSize="11" fontWeight="600" fill={skip ? MUTED : '#10b981'}>SpaceWire · 1.2 ms</text>

      {/* Column headers */}
      <rect x="0" y="112" width="800" height="36" fill={MUTED_BG} />
      <line x1="0" y1="148" x2="800" y2="148" stroke={BORDER} strokeWidth="1" />
      <text x="24"  y="134" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">POINT ID</text>
      <text x="320" y="134" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">CURRENT</text>
      <text x="420" y="134" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">TARGET</text>
      <text x="520" y="134" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">COMMAND</text>
      <text x="660" y="134" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">RW</text>
      <text x="776" y="134" textAnchor="end" fontFamily={TXT} fontSize="10" fontWeight="800" fill={MUTED} letterSpacing="0.08em">STATUS</text>

      {skip ? (
        <>
          <rect x="40" y="180" width="720" height="360" rx="10" fill={MUTED_BG} stroke={MUTED_FAINT} strokeDasharray="6 4" />
          <text x="400" y="360" textAnchor="middle" fontFamily={TXT} fontSize="22" fontWeight="700" fill={MUTED}>Queue empty</text>
        </>
      ) : (
        points.map((p, i) => {
          const y = 148 + i * 54;
          const statBg = p.status === 'acked' ? '#d1fae5' : (p.status === 'pending' ? '#fef3c7' : MUTED_BG);
          const statColor = p.status === 'acked' ? '#065f46' : (p.status === 'pending' ? '#92400e' : MUTED);
          return (
            <g key={p.id}>
              <rect x="0" y={y} width="800" height="54" fill={i % 2 === 0 ? WHITE : BG} />
              <text x="24" y={y + 24} fontFamily={MONO} fontSize="12.5" fontWeight="700" fill={TEXT}>{p.id}</text>
              <text x="24" y={y + 42} fontFamily={TXT} fontSize="11" fontWeight="500" fill={MUTED}>SpaceWire · CMD {1000 + i}</text>
              <text x="320" y={y + 30} fontFamily={MONO} fontSize="16" fontWeight="800" fill={TEXT_MUTED}>{p.cur}</text>
              <text x="320" y={y + 44} fontFamily={TXT} fontSize="10" fill={MUTED}>{p.unit}</text>
              <text x="420" y={y + 30} fontFamily={MONO} fontSize="16" fontWeight="800" fill={p.write ? accent : MUTED}>{p.target}</text>
              <text x="520" y={y + 24} fontFamily={MONO} fontSize="12" fontWeight="700" fill={p.write ? TEXT : MUTED}>{p.cmd}</text>
              <text x="520" y={y + 40} fontFamily={TXT} fontSize="10" fill={MUTED}>via PID auto · t+2s</text>
              {p.write ? (
                <>
                  <rect x="652" y={y + 16} width="20" height="22" rx="3" fill={accent} />
                  <text x="662" y={y + 32} textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill={WHITE}>W</text>
                </>
              ) : (
                <>
                  <rect x="652" y={y + 16} width="20" height="22" rx="3" fill={MUTED_BG} stroke={MUTED_FAINT} />
                  <text x="662" y={y + 32} textAnchor="middle" fontFamily={TXT} fontSize="11" fontWeight="800" fill={MUTED}>R</text>
                </>
              )}
              <rect x="704" y={y + 16} width="84" height="22" rx="4" fill={statBg} />
              <text x="746" y={y + 31} textAnchor="middle" fontFamily={TXT} fontSize="10" fontWeight="800" fill={statColor}>
                {p.status === 'acked' ? '✓ ACKED' : p.status === 'pending' ? '● PENDING' : 'READ-ONLY'}
              </text>
            </g>
          );
        })
      )}
      <rect x="0" y="568" width="800" height="32" fill={WHITE} />
      <line x1="0" y1="568" x2="800" y2="568" stroke={BORDER} strokeWidth="1" />
      <text x="24" y="588" fontFamily={TXT} fontSize="11" fontWeight="700" fill={MUTED}>QUEUE</text>
      <text x="76" y="588" fontFamily={MONO} fontSize="12" fontWeight="700" fill={TEXT}>4 pending · 2 acked · 0 failed</text>
      <text x="776" y="588" textAnchor="end" fontFamily={TXT} fontSize="11" fontWeight="600" fill={accent}>Open Audit Chain →</text>
    </svg>
  );
}
