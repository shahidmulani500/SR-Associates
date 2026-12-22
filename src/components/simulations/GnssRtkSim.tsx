import React, { useState } from 'react';
import { Radio, Trees, Sun } from 'lucide-react';

type SkyCondition = 'open' | 'partial' | 'dense';

const SAT_COORDS = [
  { x: 48, y: 38, id: 'G04' },
  { x: 108, y: 22, id: 'G12' },
  { x: 172, y: 32, id: 'E07' },
  { x: 235, y: 20, id: 'R18' },
  { x: 294, y: 40, id: 'G21' },
  { x: 350, y: 28, id: 'C09' },
];

/**
 * Interactive GNSS / RTK Demonstration.
 * Shows orbiting/overhead satellites, Base station, Rover, UHF correction link,
 * and how sky obstruction or radio dropout changes the fix state.
 */
export const GnssRtkSim: React.FC = () => {
  const [sky, setSky] = useState<SkyCondition>('open');
  const [radioOn, setRadioOn] = useState(true);

  const visibleSats = sky === 'open' ? 6 : sky === 'partial' ? 4 : 2;
  const totalTracked = sky === 'open' ? 18 : sky === 'partial' ? 11 : 6;
  const hdop = sky === 'open' ? '0.7' : sky === 'partial' ? '1.6' : '3.8';

  let status: 'FIXED' | 'FLOAT' | 'SINGLE' | 'NO FIX' = 'FIXED';
  let statusColor = '#3AD97E';
  let estAcc = '± 1–2 cm (illustrative)';
  let explanation =
    'Clear sky and active base correction link lock carrier phase ambiguities for centimetre-level RTK Fixed readings.';

  if (visibleSats < 3) {
    status = 'NO FIX';
    statusColor = '#EF476F';
    estAcc = 'Blocked / unreliable';
    explanation =
      'Dense canopy or tall buildings block too many satellites. Move to a clearer spot or switch to a Total Station.';
  } else if (!radioOn) {
    status = 'SINGLE';
    statusColor = '#FFD166';
    estAcc = '± 1.5–4 m (illustrative)';
    explanation =
      'Without Base-to-Rover corrections, the receiver works like a standalone GPS (too coarse for plot boundaries).';
  } else if (sky === 'partial') {
    status = 'FLOAT';
    statusColor = '#FF9F1C';
    estAcc = '± 15–50 cm (illustrative)';
    explanation =
      'Corrections are arriving, but partial obstruction degrades signal lock — wait for clear view or re-occupy.';
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-3">
        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSky('open')}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
              sky === 'open'
                ? 'bg-contour border-contour text-white'
                : 'border-gridline-dark bg-navy-deep text-paper/75 hover:text-paper'
            }`}
          >
            <Sun className="w-3.5 h-3.5" /> Open Sky
          </button>
          <button
            type="button"
            onClick={() => setSky('partial')}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
              sky === 'partial'
                ? 'bg-[#C47C12] border-[#C47C12] text-white'
                : 'border-gridline-dark bg-navy-deep text-paper/75 hover:text-paper'
            }`}
          >
            <Trees className="w-3.5 h-3.5" /> Partial Trees
          </button>
          <button
            type="button"
            onClick={() => setSky('dense')}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
              sky === 'dense'
                ? 'bg-[#C03A58] border-[#C03A58] text-white'
                : 'border-gridline-dark bg-navy-deep text-paper/75 hover:text-paper'
            }`}
          >
            <Trees className="w-3.5 h-3.5" /> Heavy Canopy
          </button>

          <button
            type="button"
            onClick={() => setRadioOn((v) => !v)}
            className={`ml-auto inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
              radioOn
                ? 'border-[#3AD97E]/60 bg-[#3AD97E]/15 text-[#72E1A5]'
                : 'border-peg/60 bg-peg/15 text-peg'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            Base Link: {radioOn ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* SVG Signal Diagram */}
        <svg
          viewBox="0 0 400 240"
          className="w-full rounded-md border border-gridline-dark bg-navy-deep"
          role="img"
          aria-label={`GNSS RTK demonstration showing ${status} status with ${totalTracked} satellites tracked`}
        >
          {/* Sky arc */}
          <path d="M20 185 Q200 10 380 185" fill="none" stroke="rgba(247,246,241,0.1)" strokeDasharray="4 4" />

          {/* Satellites & downlinks */}
          {SAT_COORDS.map((sat, idx) => {
            const active = idx < visibleSats;
            return (
              <g key={sat.id}>
                {/* Link to base */}
                <line
                  x1={sat.x}
                  y1={sat.y + 8}
                  x2={86}
                  y2={148}
                  stroke={active ? '#72E1A5' : '#4E6278'}
                  strokeOpacity={active ? 0.35 : 0.14}
                  strokeDasharray="3 4"
                />
                {/* Link to rover */}
                <line
                  x1={sat.x}
                  y1={sat.y + 8}
                  x2={310}
                  y2={148}
                  stroke={active ? statusColor : '#4E6278'}
                  strokeOpacity={active ? 0.52 : 0.12}
                  strokeDasharray="3 4"
                />
                {/* Satellite body */}
                <rect
                  x={sat.x - 10}
                  y={sat.y - 4}
                  width="20"
                  height="8"
                  rx="2"
                  fill={active ? '#F2B705' : '#3C4856'}
                />
                <text
                  x={sat.x}
                  y={sat.y - 9}
                  textAnchor="middle"
                  fontSize="8.5"
                  fill={active ? '#F7F6F1' : '#6B7E93'}
                  fontFamily="Inter, sans-serif"
                  fontWeight="600"
                >
                  {sat.id}
                </text>
              </g>
            );
          })}

          {/* Canopy silhouette when obstructed */}
          {sky !== 'open' && (
            <g opacity={sky === 'dense' ? 0.85 : 0.45}>
              <circle cx="290" cy="108" r="24" fill="#1F5138" />
              <circle cx="322" cy="102" r={sky === 'dense' ? 30 : 20} fill="#2E6F4E" />
              <circle cx="352" cy="112" r="20" fill="#1F5138" />
            </g>
          )}

          {/* Ground */}
          <rect x="0" y="198" width="400" height="42" fill="#163256" />
          <line x1="0" y1="198" x2="400" y2="198" stroke="#4B8E6C" strokeWidth="2" />

          {/* Radio correction waves */}
          {radioOn && (
            <g stroke="#3FA9F5" strokeWidth="1.6" strokeDasharray="6 4" fill="none">
              <path d="M108 148 Q200 112 292 148" />
              <text x="200" y="122" textAnchor="middle" fontSize="9.5" fill="#7AC5FF" fontFamily="Space Grotesk, sans-serif" fontWeight="700">
                UHF / RTCM Corrections
              </text>
            </g>
          )}

          {/* Base Station */}
          <g transform="translate(86,148)">
            <line x1="0" y1="0" x2="-18" y2="50" stroke="#E6B422" strokeWidth="3" />
            <line x1="0" y1="0" x2="18" y2="50" stroke="#E6B422" strokeWidth="3" />
            <rect x="-12" y="-12" width="24" height="12" rx="3" fill="#F2B705" />
            <ellipse cx="0" cy="-12" rx="14" ry="5" fill="#CFD6DC" />
            <text x="0" y="68" textAnchor="middle" fontSize="10" fontWeight="700" fill="#F7F6F1" fontFamily="Space Grotesk, sans-serif">
              BASE (Known BM)
            </text>
          </g>

          {/* Rover */}
          <g transform="translate(310,148)">
            <line x1="0" y1="0" x2="0" y2="50" stroke="#CFD6DC" strokeWidth="3" />
            <rect x="-11" y="-12" width="22" height="12" rx="3" fill="#F2B705" />
            <ellipse cx="0" cy="-12" rx="13" ry="5" fill="#CFD6DC" />
            <circle cx="0" cy="-6" r="3" fill={statusColor} />
            <text x="0" y="68" textAnchor="middle" fontSize="10" fontWeight="700" fill="#F7F6F1" fontFamily="Space Grotesk, sans-serif">
              ROVER (Moving)
            </text>
          </g>
        </svg>
      </div>

      {/* Status readout */}
      <div className="lg:col-span-5 space-y-4">
        <div
          className="rounded-md border p-5 bg-navy-deep"
          style={{ borderColor: statusColor }}
        >
          <p className="text-[11px] uppercase tracking-[0.18em] text-paper/60 font-display">
            Receiver Fix Status
          </p>
          <div className="mt-2 flex items-center gap-3">
            <span
              className="h-3.5 w-3.5 rounded-full shrink-0"
              style={{ backgroundColor: statusColor, boxShadow: `0 0 12px ${statusColor}` }}
            />
            <span className="font-display text-3xl font-bold tracking-tight" style={{ color: statusColor }}>
              {status}
            </span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-paper/80">{explanation}</p>
        </div>

        <div className="grid grid-cols-3 gap-3 tabular-nums">
          <div className="rounded-md bg-navy-deep border border-gridline-dark p-3.5">
            <p className="text-[10px] uppercase tracking-wider text-paper/55">Satellites</p>
            <p className="mt-1 font-display text-xl font-bold text-paper">{totalTracked}</p>
          </div>
          <div className="rounded-md bg-navy-deep border border-gridline-dark p-3.5">
            <p className="text-[10px] uppercase tracking-wider text-paper/55">HDOP</p>
            <p className="mt-1 font-display text-xl font-bold text-paper">{hdop}</p>
          </div>
          <div className="rounded-md bg-navy-deep border border-gridline-dark p-3.5">
            <p className="text-[10px] uppercase tracking-wider text-paper/55">Precision</p>
            <p className="mt-1 font-display text-xs font-bold text-paper leading-snug">{estAcc}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
