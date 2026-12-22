import React, { useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';

interface LevelRow {
  station: string;
  bs: number | null;
  is: number | null;
  fs: number | null;
  hi: number;
  rl: number;
  remark: string;
}

const BM_RL = 100.0;
const INITIAL_BS = 1.425; // Backsight on BM -> HI = 101.425 m
const INITIAL_HI = BM_RL + INITIAL_BS;

function groundElevationAt(chainage: number): number {
  return (
    BM_RL +
    Math.sin(chainage * 0.08) * 0.55 -
    chainage * 0.012
  );
}

/**
 * Interactive Auto Level & Live Level-Book Demonstration.
 * HI = BM + BS  |  RL = HI - IS (or FS)
 * Arithmetic check: ΣBS − ΣFS = Last RL − First RL
 */
export const AutoLevelSim: React.FC = () => {
  const [chainage, setChainage] = useState(20);
  const [rows, setRows] = useState<LevelRow[]>([
    {
      station: 'BM-01',
      bs: INITIAL_BS,
      is: null,
      fs: null,
      hi: INITIAL_HI,
      rl: BM_RL,
      remark: 'Assumed Bench Mark',
    },
    {
      station: 'CH 0+10',
      bs: null,
      is: 1.035,
      fs: null,
      hi: INITIAL_HI,
      rl: INITIAL_HI - 1.035,
      remark: 'Road edge',
    },
  ]);

  const groundRL = groundElevationAt(chainage);
  const currentReading = Number((INITIAL_HI - groundRL).toFixed(3));
  const computedRL = Number((INITIAL_HI - currentReading).toFixed(3));

  const recordShot = (type: 'IS' | 'FS') => {
    const label = type === 'FS' ? `FS-${chainage}m` : `CH 0+${String(chainage).padStart(2, '0')}`;
    const newRow: LevelRow = {
      station: label,
      bs: null,
      is: type === 'IS' ? currentReading : null,
      fs: type === 'FS' ? currentReading : null,
      hi: INITIAL_HI,
      rl: computedRL,
      remark: type === 'FS' ? 'Foresight closing shot' : 'Intermediate ground shot',
    };
    setRows((prev) => [...prev, newRow]);
  };

  const resetBook = () => {
    setChainage(20);
    setRows([
      {
        station: 'BM-01',
        bs: INITIAL_BS,
        is: null,
        fs: null,
        hi: INITIAL_HI,
        rl: BM_RL,
        remark: 'Assumed Bench Mark',
      },
    ]);
  };

  const sumBS = rows.reduce((acc, r) => acc + (r.bs ?? 0), 0);
  const sumFS = rows.reduce((acc, r) => acc + (r.fs ?? 0), 0);
  const lastFsRow = [...rows].reverse().find((r) => r.fs !== null);

  // Staff SVG position
  const staffX = 110 + (chainage / 60) * 250;
  const hiY = 66;
  const groundY = hiY + currentReading * 46;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Profile sightline diagram */}
        <div className="lg:col-span-7 space-y-3">
          <svg
            viewBox="0 0 400 200"
            className="w-full rounded-md border border-gridline-dark bg-navy-deep"
            role="img"
            aria-label="Auto Level horizontal line of sight meeting a movable levelling staff"
          >
            {/* Terrain curve */}
            <path
              d={`M0,${hiY + (INITIAL_HI - groundElevationAt(0)) * 46} ${Array.from({ length: 13 })
                .map((_, i) => {
                  const ch = i * 5;
                  const x = 110 + (ch / 60) * 250;
                  const y = hiY + (INITIAL_HI - groundElevationAt(ch)) * 46;
                  return `L${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ')} L400,190 L400,200 L0,200 Z`}
              fill="#224535"
              stroke="#4B8E6C"
              strokeWidth="2"
            />

            {/* Horizontal Line of Sight (HI) */}
            <line x1="62" y1={hiY} x2="385" y2={hiY} stroke="#E85D04" strokeWidth="1.8" strokeDasharray="6 4" />
            <text x="128" y={hiY - 8} fontSize="10" fill="#FFD166" fontFamily="Space Grotesk, sans-serif" fontWeight="700">
              Line of Sight · HI = {INITIAL_HI.toFixed(3)} m
            </text>

            {/* Auto Level on tripod */}
            <g transform={`translate(56,${hiY})`}>
              <line x1="0" y1="8" x2="-18" y2="85" stroke="#E6B422" strokeWidth="3" />
              <line x1="0" y1="8" x2="18" y2="85" stroke="#E6B422" strokeWidth="3" />
              <rect x="-12" y="-8" width="24" height="14" rx="2" fill="#F2B705" />
              <rect x="10" y="-6" width="8" height="10" fill="#181D23" />
              <text x="0" y="-14" textAnchor="middle" fontSize="9" fill="#F7F6F1" fontFamily="Space Grotesk, sans-serif" fontWeight="700">
                AUTO LEVEL
              </text>
            </g>

            {/* Movable Levelling Staff */}
            <g transform={`translate(${staffX},${groundY})`}>
              <rect x="-6" y="-110" width="12" height="110" fill="#F7F6F1" stroke="#0B1F3A" strokeWidth="1" />
              {Array.from({ length: 11 }).map((_, idx) => (
                <rect
                  key={idx}
                  x="-5"
                  y={-105 + idx * 10}
                  width="5"
                  height="5"
                  fill={idx % 2 === 0 ? '#D9381E' : '#112236'}
                />
              ))}
              {/* Crosshair intersection */}
              <circle cx="0" cy={-(groundY - hiY)} r="4" fill="#E85D04" stroke="#FFFFFF" strokeWidth="1.5" />
              <text x="0" y="14" textAnchor="middle" fontSize="9.5" fill="#F7F6F1" fontFamily="Inter, sans-serif" fontWeight="600">
                Staff ({chainage} m)
              </text>
            </g>
          </svg>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <label className="flex-1 text-xs text-paper/80">
              <span className="flex justify-between mb-1.5">
                <span>Move levelling staff position (chainage)</span>
                <span className="tabular-nums font-semibold text-paper">{chainage} m</span>
              </span>
              <input
                type="range"
                min={0}
                max={60}
                step={5}
                value={chainage}
                onChange={(e) => setChainage(Number(e.target.value))}
                className="w-full survey-slider"
              />
            </label>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={() => recordShot('IS')}
                className="inline-flex items-center gap-1.5 rounded-md bg-contour px-3.5 py-2 text-xs font-semibold text-white hover:bg-contour-light transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Log IS
              </button>
              <button
                type="button"
                onClick={() => recordShot('FS')}
                className="inline-flex items-center gap-1.5 rounded-md bg-peg px-3.5 py-2 text-xs font-semibold text-white hover:bg-peg-hover transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Log FS
              </button>
              <button
                type="button"
                onClick={resetBook}
                className="inline-flex items-center gap-1.5 rounded-md border border-gridline-dark px-3 py-2 text-xs font-semibold text-paper/80 hover:text-paper transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            </div>
          </div>
        </div>

        {/* Formula box */}
        <div className="lg:col-span-5 rounded-md bg-navy-deep border border-gridline-dark p-5 space-y-3 tabular-nums">
          <p className="font-display text-xs font-semibold uppercase tracking-[0.16em] text-[#72E1A5]">
            Live Calculation
          </p>
          <div className="text-sm text-paper/85 space-y-2">
            <p>
              <strong>HI = BM + BS</strong>
              <br />
              <span className="text-paper/65">
                = {BM_RL.toFixed(3)} + {INITIAL_BS.toFixed(3)} ={' '}
              </span>
              <strong className="text-[#FFD166]">{INITIAL_HI.toFixed(3)} m</strong>
            </p>
            <p>
              <strong>Staff Reading (IS / FS)</strong>
              <br />
              <strong className="text-peg text-lg">{currentReading.toFixed(3)} m</strong>
            </p>
            <p>
              <strong>RL = HI − FS (or IS)</strong>
              <br />
              <span className="text-paper/65">
                = {INITIAL_HI.toFixed(3)} − {currentReading.toFixed(3)} ={' '}
              </span>
              <strong className="text-[#72E1A5] text-lg">{computedRL.toFixed(3)} m</strong>
            </p>
          </div>
        </div>
      </div>

      {/* Live Level-Book Table */}
      <div className="rounded-md border border-gridline-dark bg-navy-deep overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm tabular-nums min-w-[600px]">
          <thead className="bg-navy-soft text-paper/75 font-display text-[11px] uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3">Station</th>
              <th className="px-4 py-3">BS (m)</th>
              <th className="px-4 py-3">IS (m)</th>
              <th className="px-4 py-3">FS (m)</th>
              <th className="px-4 py-3">HI (m)</th>
              <th className="px-4 py-3">RL (m)</th>
              <th className="px-4 py-3">Remark</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gridline-dark text-paper/90">
            {rows.map((r, i) => (
              <tr key={`${r.station}-${i}`} className="hover:bg-navy-soft/40">
                <td className="px-4 py-2.5 font-semibold text-paper">{r.station}</td>
                <td className="px-4 py-2.5 text-[#FFD166]">{r.bs !== null ? r.bs.toFixed(3) : '—'}</td>
                <td className="px-4 py-2.5">{r.is !== null ? r.is.toFixed(3) : '—'}</td>
                <td className="px-4 py-2.5 text-peg">{r.fs !== null ? r.fs.toFixed(3) : '—'}</td>
                <td className="px-4 py-2.5">{r.hi.toFixed(3)}</td>
                <td className="px-4 py-2.5 font-semibold text-[#72E1A5]">{r.rl.toFixed(3)}</td>
                <td className="px-4 py-2.5 text-paper/65">{r.remark}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="px-4 py-2.5 bg-navy-soft/60 border-t border-gridline-dark text-xs text-paper/75 flex flex-wrap justify-between gap-2 tabular-nums">
          <span>
            ΣBS = <strong className="text-[#FFD166]">{sumBS.toFixed(3)}</strong> · ΣFS ={' '}
            <strong className="text-peg">{sumFS.toFixed(3)}</strong>
          </span>
          <span>
            {lastFsRow
              ? `Check: ΣBS − ΣFS = ${(sumBS - sumFS).toFixed(3)} m | Last RL − First RL = ${(
                  lastFsRow.rl - BM_RL
                ).toFixed(3)} m`
              : 'Tip: Press "Log FS" to close a shot and verify the arithmetic check.'}
          </span>
        </div>
      </div>
    </div>
  );
};
