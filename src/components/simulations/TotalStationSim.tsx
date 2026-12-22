import React, { useState } from 'react';
import { formatDMS } from '../../lib/geometry';

const STATION_E = 1000.0;
const STATION_N = 1000.0;
const STATION_RL = 100.0;
const INSTRUMENT_HEIGHT = 1.5;
const PRISM_HEIGHT = 1.5;

/**
 * Interactive Total Station Demonstration.
 * Lets the user click on the plot grid or drag sliders to place a prism and see
 * live Hz angle, zenith angle (Z), slope distance (SD), HD = SD * sin(Z),
 * VD = SD * cos(Z), and local coordinates (E, N, RL).
 */
export const TotalStationSim: React.FC = () => {
  const [eastOffset, setEastOffset] = useState(18.0); // metres relative to station
  const [northOffset, setNorthOffset] = useState(14.0);
  const [groundDelta, setGroundDelta] = useState(1.8); // ground height diff (m)

  const hd = Math.hypot(eastOffset, northOffset);
  const vd = groundDelta; // HI === HR cancels cleanly for illustration
  const sd = Math.hypot(hd, vd);

  // Zenith angle measured downward from straight up (0° up, 90° horizontal, >90° downhill)
  const zenithRad = Math.atan2(hd, vd);
  const zenithDeg = (zenithRad * 180) / Math.PI;
  const hdCheck = sd * Math.sin(zenithRad);

  // Whole-circle horizontal bearing clockwise from North
  let hzDeg = (Math.atan2(eastOffset, northOffset) * 180) / Math.PI;
  if (hzDeg < 0) hzDeg += 360;

  const targetE = STATION_E + eastOffset;
  const targetN = STATION_N + northOffset;
  const targetRL = STATION_RL + groundDelta;

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 320;
    const py = ((e.clientY - rect.top) / rect.height) * 260;
    const de = ((px - 160) / 130) * 30;
    const dn = ((130 - py) / 110) * 30;
    setEastOffset(Math.max(-30, Math.min(30, Math.round(de * 10) / 10)));
    setNorthOffset(Math.max(-30, Math.min(30, Math.round(dn * 10) / 10)));
  };

  const prismX = 160 + (eastOffset / 30) * 130;
  const prismY = 130 - (northOffset / 30) * 110;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Interactive Top-down Plot */}
      <div className="lg:col-span-6 space-y-3">
        <div className="flex items-center justify-between text-xs text-paper/70">
          <span>Click anywhere on the grid to place the prism</span>
          <span className="tabular-nums text-peg font-semibold">Scale ±30 m</span>
        </div>
        <svg
          viewBox="0 0 320 260"
          onClick={handleSvgClick}
          className="w-full rounded-md border border-gridline-dark bg-navy-deep cursor-crosshair select-none"
          role="application"
          aria-label="Interactive Total Station plot grid — click to move the prism target"
        >
          <defs>
            <pattern id="tsSimGrid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(247,246,241,0.08)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="320" height="260" fill="url(#tsSimGrid)" />

          {/* Axes */}
          <line x1="160" y1="10" x2="160" y2="250" stroke="rgba(75,142,108,0.45)" strokeDasharray="4 4" />
          <line x1="10" y1="130" x2="310" y2="130" stroke="rgba(247,246,241,0.18)" strokeDasharray="4 4" />
          <text x="165" y="22" fontSize="10" fill="#72E1A5" fontFamily="Space Grotesk, sans-serif" fontWeight="700">
            N (000°)
          </text>
          <text x="278" y="124" fontSize="10" fill="rgba(247,246,241,0.65)" fontFamily="Space Grotesk, sans-serif">
            E (090°)
          </text>

          {/* Angle arc */}
          <circle cx="160" cy="130" r="28" fill="none" stroke="rgba(232,93,4,0.38)" strokeWidth="1.2" />

          {/* EDM laser line */}
          <line
            x1="160"
            y1="130"
            x2={prismX}
            y2={prismY}
            stroke="#E85D04"
            strokeWidth="2.4"
            strokeDasharray="6 4"
          />

          {/* Station */}
          <polygon points="160,120 170,138 150,138" fill="#F2B705" stroke="#071426" strokeWidth="1.5" />
          <text x="115" y="152" fontSize="9.5" fill="#F7F6F1" fontFamily="Inter, sans-serif" fontWeight="600">
            STN-01 (1000, 1000)
          </text>

          {/* Prism */}
          <circle cx={prismX} cy={prismY} r="9" fill="rgba(232,93,4,0.28)" />
          <circle cx={prismX} cy={prismY} r="5.5" fill="#E85D04" stroke="#F7F6F1" strokeWidth="2" />
          <text
            x={Math.min(255, prismX + 11)}
            y={Math.max(20, prismY + 4)}
            fontSize="10"
            fill="#F7F6F1"
            fontFamily="Space Grotesk, sans-serif"
            fontWeight="700"
          >
            Prism
          </text>
        </svg>

        {/* Fine sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
          <label className="block text-xs text-paper/80">
            <span className="flex justify-between mb-1.5">
              <span>East offset (dE)</span>
              <span className="tabular-nums text-paper font-semibold">{eastOffset.toFixed(1)} m</span>
            </span>
            <input
              type="range"
              min={-30}
              max={30}
              step={0.5}
              value={eastOffset}
              onChange={(e) => setEastOffset(Number(e.target.value))}
              className="w-full survey-slider"
            />
          </label>
          <label className="block text-xs text-paper/80">
            <span className="flex justify-between mb-1.5">
              <span>North offset (dN)</span>
              <span className="tabular-nums text-paper font-semibold">{northOffset.toFixed(1)} m</span>
            </span>
            <input
              type="range"
              min={-30}
              max={30}
              step={0.5}
              value={northOffset}
              onChange={(e) => setNorthOffset(Number(e.target.value))}
              className="w-full survey-slider"
            />
          </label>
          <label className="block text-xs text-paper/80">
            <span className="flex justify-between mb-1.5">
              <span>Ground ΔZ</span>
              <span className="tabular-nums text-paper font-semibold">
                {groundDelta >= 0 ? '+' : ''}
                {groundDelta.toFixed(1)} m
              </span>
            </span>
            <input
              type="range"
              min={-6}
              max={6}
              step={0.2}
              value={groundDelta}
              onChange={(e) => setGroundDelta(Number(e.target.value))}
              className="w-full survey-slider"
            />
          </label>
        </div>
      </div>

      {/* Live Formula & Coordinate Readout */}
      <div className="lg:col-span-6 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-md bg-navy-deep border border-gridline-dark p-3.5">
            <p className="text-[10px] uppercase tracking-wider text-paper/55">Hz Angle</p>
            <p className="mt-1 font-display text-base font-bold text-paper tabular-nums">
              {formatDMS(hzDeg)}
            </p>
          </div>
          <div className="rounded-md bg-navy-deep border border-gridline-dark p-3.5">
            <p className="text-[10px] uppercase tracking-wider text-paper/55">Zenith (Z)</p>
            <p className="mt-1 font-display text-base font-bold text-paper tabular-nums">
              {formatDMS(zenithDeg)}
            </p>
          </div>
          <div className="rounded-md bg-navy-deep border border-gridline-dark p-3.5">
            <p className="text-[10px] uppercase tracking-wider text-paper/55">Slope (SD)</p>
            <p className="mt-1 font-display text-base font-bold text-[#FFD166] tabular-nums">
              {sd.toFixed(3)} m
            </p>
          </div>
          <div className="rounded-md bg-navy-deep border border-peg/60 p-3.5">
            <p className="text-[10px] uppercase tracking-wider text-peg">Horizontal (HD)</p>
            <p className="mt-1 font-display text-base font-bold text-paper tabular-nums">
              {hdCheck.toFixed(3)} m
            </p>
          </div>
        </div>

        {/* Formula panel */}
        <div className="rounded-md bg-navy-soft/80 border border-gridline-dark p-4 space-y-2 text-xs sm:text-sm tabular-nums">
          <p className="font-display text-[11px] uppercase tracking-[0.16em] text-[#72E1A5]">
            Live Reduction Formula (HI = {INSTRUMENT_HEIGHT.toFixed(2)} m, HR = {PRISM_HEIGHT.toFixed(2)} m)
          </p>
          <p className="text-paper/90">
            <strong>HD = SD × sin(Z)</strong> = {sd.toFixed(3)} × sin({zenithDeg.toFixed(2)}°) ={' '}
            <strong className="text-peg">{hdCheck.toFixed(3)} m</strong>
          </p>
          <p className="text-paper/80">
            <strong>VD = SD × cos(Z)</strong> = {sd.toFixed(3)} × cos({zenithDeg.toFixed(2)}°) ={' '}
            <strong>{vd >= 0 ? '+' : ''}{vd.toFixed(3)} m</strong>
          </p>
        </div>

        {/* Coordinates Output */}
        <div className="rounded-md bg-navy-deep border border-gridline-dark overflow-hidden">
          <div className="px-4 py-2 border-b border-gridline-dark flex items-center justify-between text-[11px] font-display uppercase tracking-wider text-paper/60">
            <span>Computed Prism Coordinates</span>
            <span>Local Datum</span>
          </div>
          <div className="grid grid-cols-3 divide-x divide-gridline-dark text-center py-4 tabular-nums">
            <div>
              <p className="text-[10px] text-paper/55 uppercase">Easting (E)</p>
              <p className="font-display text-lg font-bold text-paper mt-1">{targetE.toFixed(3)}</p>
            </div>
            <div>
              <p className="text-[10px] text-paper/55 uppercase">Northing (N)</p>
              <p className="font-display text-lg font-bold text-paper mt-1">{targetN.toFixed(3)}</p>
            </div>
            <div>
              <p className="text-[10px] text-paper/55 uppercase">Elevation (RL)</p>
              <p className="font-display text-lg font-bold text-[#72E1A5] mt-1">
                {targetRL.toFixed(3)}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
