import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  HelpCircle,
  Info,
  RotateCcw,
  Sparkles,
  Triangle,
} from 'lucide-react';

interface CalcInputs {
  e1: string;
  n1: string;
  rl1: string;
  e2: string;
  n2: string;
  rl2: string;
  prismConstMm: string;
}

const DEFAULT_EXAMPLE: CalcInputs = {
  e1: '1000.000',
  n1: '2000.000',
  rl1: '560.250',
  e2: '1042.600',
  n2: '2031.950',
  rl2: '562.100',
  prismConstMm: '0',
};

function toDegMinSec(deg: number): string {
  const norm = ((deg % 360) + 360) % 360;
  const d = Math.floor(norm);
  const minFull = (norm - d) * 60;
  const m = Math.floor(minFull);
  const s = (minFull - m) * 60;
  return `${d}° ${String(m).padStart(2, '0')}' ${s.toFixed(1)}"`;
}

/**
 * Plain-language Prism Distance & Coordinate Calculator with formula breakdown,
 * step-by-step math, and right-triangle SVG geometry diagram.
 */
export const PrismCoordinateCalculator: React.FC = () => {
  const [inputs, setInputs] = useState<CalcInputs>(DEFAULT_EXAMPLE);
  const [copied, setCopied] = useState(false);

  const setField = (k: keyof CalcInputs, v: string) => {
    setInputs((prev) => ({ ...prev, [k]: v }));
  };

  const result = useMemo(() => {
    const e1 = Number(inputs.e1);
    const n1 = Number(inputs.n1);
    const rl1 = Number(inputs.rl1);
    const e2 = Number(inputs.e2);
    const n2 = Number(inputs.n2);
    const rl2 = Number(inputs.rl2);
    const prismMm = Number(inputs.prismConstMm || 0);

    if (
      ![e1, n1, rl1, e2, n2, rl2, prismMm].every((n) => Number.isFinite(n))
    ) {
      return { valid: false as const, error: 'Please enter valid numbers for all coordinates and elevations.' };
    }

    const dE = e2 - e1;
    const dN = n2 - n1;
    const dRL = rl2 - rl1;
    const horizontalDist = Math.hypot(dE, dN);
    const rawSlopeDist = Math.hypot(horizontalDist, dRL);
    const prismM = prismMm / 1000;
    const adjustedSlopeDist = Math.max(0, rawSlopeDist + prismM);

    const azimuthRad = Math.atan2(dE, dN);
    const azimuthDeg = ((azimuthRad * 180) / Math.PI + 360) % 360;
    const slopePct = horizontalDist > 0 ? (dRL / horizontalDist) * 100 : 0;
    const verticalAngleDeg =
      horizontalDist > 0 ? (Math.atan2(dRL, horizontalDist) * 180) / Math.PI : 0;

    return {
      valid: true as const,
      dE,
      dN,
      dRL,
      horizontalDist,
      rawSlopeDist,
      adjustedSlopeDist,
      prismM,
      azimuthDeg,
      dms: toDegMinSec(azimuthDeg),
      slopePct,
      verticalAngleDeg,
    };
  }, [inputs]);

  const handleCopy = async () => {
    if (!result.valid) return;
    const summary = [
      'S.R. Associates — Prism Distance & Coordinate Calculation',
      `Station (E1, N1, RL1): ${inputs.e1}, ${inputs.n1}, ${inputs.rl1} m`,
      `Prism Target (E2, N2, RL2): ${inputs.e2}, ${inputs.n2}, ${inputs.rl2} m`,
      `Delta E = ${result.dE.toFixed(3)} m | Delta N = ${result.dN.toFixed(3)} m | Delta RL = ${result.dRL.toFixed(3)} m`,
      `Horizontal Distance = ${result.horizontalDist.toFixed(3)} m`,
      `Slope Distance = ${result.adjustedSlopeDist.toFixed(3)} m (Prism constant: ${inputs.prismConstMm || 0} mm)`,
      `Whole Circle Bearing = ${result.dms} (${result.azimuthDeg.toFixed(4)}°)`,
      `Slope / Grade = ${result.slopePct.toFixed(2)}%`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div className="space-y-6">
      {/* Purpose Statement */}
      <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FDF1E6]/70 dark:bg-[#0A0A0A] p-4 flex items-start gap-3">
        <Info className="w-5 h-5 text-[#B47B1B] dark:text-[#00C8FF] shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs sm:text-sm text-[#5A4839] dark:text-[#A1A1AA]">
          <p className="font-display font-bold text-[#181411] dark:text-white">
            What this tool does &amp; when to use it
          </p>
          <p>
            Calculate the exact <strong className="text-[#181411] dark:text-white">horizontal distance</strong>,{' '}
            <strong className="text-[#181411] dark:text-white">slope distance</strong>,{' '}
            <strong className="text-[#181411] dark:text-white">elevation difference</strong>, and{' '}
            <strong className="text-[#181411] dark:text-white">bearing (angle from North)</strong> between your Total Station setup point and a prism point using local or UTM metric coordinates (meters).
          </p>
          <p className="text-[11px] text-[#8E7763] dark:text-[#71717A]">
            The pre-filled values below are an illustrative example only — not actual client survey measurements.
          </p>
        </div>
      </div>

      {/* Inputs + Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6 space-y-4">
          <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-4 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">
              Point 1 — Instrument Station (meters)
            </h3>
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">Easting (E₁)</span>
                <input
                  type="number"
                  step="any"
                  value={inputs.e1}
                  onChange={(e) => setField('e1', e.target.value)}
                  className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-2.5 py-2 text-[#181411] dark:text-white tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">Northing (N₁)</span>
                <input
                  type="number"
                  step="any"
                  value={inputs.n1}
                  onChange={(e) => setField('n1', e.target.value)}
                  className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-2.5 py-2 text-[#181411] dark:text-white tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">Elevation (RL₁)</span>
                <input
                  type="number"
                  step="any"
                  value={inputs.rl1}
                  onChange={(e) => setField('rl1', e.target.value)}
                  className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-2.5 py-2 text-[#181411] dark:text-white tabular-nums"
                />
              </label>
            </div>
          </div>

          <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-4 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">
              Point 2 — Prism / Target Point (meters)
            </h3>
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">Easting (E₂)</span>
                <input
                  type="number"
                  step="any"
                  value={inputs.e2}
                  onChange={(e) => setField('e2', e.target.value)}
                  className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-2.5 py-2 text-[#181411] dark:text-white tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">Northing (N₂)</span>
                <input
                  type="number"
                  step="any"
                  value={inputs.n2}
                  onChange={(e) => setField('n2', e.target.value)}
                  className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-2.5 py-2 text-[#181411] dark:text-white tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">Elevation (RL₂)</span>
                <input
                  type="number"
                  step="any"
                  value={inputs.rl2}
                  onChange={(e) => setField('rl2', e.target.value)}
                  className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-2.5 py-2 text-[#181411] dark:text-white tabular-nums"
                />
              </label>
            </div>
            <label className="block text-xs space-y-1 pt-1">
              <span className="font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">
                Optional Prism Constant Offset (mm — e.g. 0, -30, +34.4)
              </span>
              <input
                type="number"
                step="any"
                value={inputs.prismConstMm}
                onChange={(e) => setField('prismConstMm', e.target.value)}
                className="w-40 rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-2.5 py-2 text-[#181411] dark:text-white tabular-nums"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setInputs(DEFAULT_EXAMPLE)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#111111] px-3.5 py-2 text-xs font-semibold text-[#181411] dark:text-white hover:border-[#D49B2A]"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
              Load Example
            </button>
            <button
              type="button"
              onClick={() =>
                setInputs({ e1: '', n1: '', rl1: '', e2: '', n2: '', rl2: '', prismConstMm: '0' })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#111111] px-3.5 py-2 text-xs font-semibold text-[#6E5A49] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              disabled={!result.valid}
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#D49B2A] dark:text-white" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Results'}
            </button>
          </div>
        </div>

        {/* Results + Geometry Diagram */}
        <div className="lg:col-span-6 space-y-4">
          {!result.valid ? (
            <div className="rounded-xl border border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs font-medium text-amber-900 dark:text-amber-200">
              {result.error}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-3.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#8E7763] dark:text-[#71717A]">
                    Horizontal Distance (HD)
                  </span>
                  <p className="font-display text-2xl font-bold text-[#181411] dark:text-white tabular-nums mt-0.5">
                    {result.horizontalDist.toFixed(3)} m
                  </p>
                </div>
                <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-3.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#8E7763] dark:text-[#71717A]">
                    Slope Distance (SD)
                  </span>
                  <p className="font-display text-2xl font-bold text-[#B47B1B] dark:text-[#00C8FF] tabular-nums mt-0.5">
                    {result.adjustedSlopeDist.toFixed(3)} m
                  </p>
                </div>
                <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-3.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#8E7763] dark:text-[#71717A]">
                    Elevation Diff (ΔRL)
                  </span>
                  <p className="font-display text-lg font-bold text-[#181411] dark:text-white tabular-nums mt-0.5">
                    {result.dRL >= 0 ? '+' : ''}
                    {result.dRL.toFixed(3)} m
                  </p>
                  <span className="text-[11px] text-[#6E5A49] dark:text-[#A1A1AA]">
                    Grade: {result.slopePct.toFixed(2)}% ({result.verticalAngleDeg.toFixed(2)}°)
                  </span>
                </div>
                <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-3.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#8E7763] dark:text-[#71717A]">
                    Bearing / Azimuth
                  </span>
                  <p className="font-display text-lg font-bold text-[#181411] dark:text-white tabular-nums mt-0.5">
                    {result.dms}
                  </p>
                  <span className="text-[11px] text-[#6E5A49] dark:text-[#A1A1AA]">
                    {result.azimuthDeg.toFixed(4)}° CW from North
                  </span>
                </div>
              </div>

              {/* Simple Right-Triangle SVG Diagram */}
              <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-4 space-y-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#181411] dark:text-white">
                  <Triangle className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
                  Geometry Diagram (Not to Scale)
                </span>
                <svg viewBox="0 0 360 150" className="w-full h-36" role="img" aria-label="Right triangle showing horizontal distance, slope distance, and elevation difference">
                  <line x1="40" y1="120" x2="290" y2="120" stroke="#8C5828" strokeWidth="2.5" />
                  <line x1="290" y1="120" x2="290" y2="34" stroke="#2563EB" strokeWidth="2.5" strokeDasharray="5 4" />
                  <line x1="40" y1="120" x2="290" y2="34" stroke="#D49B2A" strokeWidth="3" />
                  <rect x="276" y="106" width="14" height="14" fill="none" stroke="#6E5A49" strokeWidth="1.5" />
                  <circle cx="40" cy="120" r="5" fill="#181411" />
                  <circle cx="290" cy="34" r="5" fill="#E3121E" />
                  <text x="16" y="138" fontSize="11" fill="currentColor" fontWeight="bold">Station (P1)</text>
                  <text x="255" y="24" fontSize="11" fill="currentColor" fontWeight="bold">Prism (P2)</text>
                  <text x="125" y="138" fontSize="11" fill="#8C5828" fontWeight="bold">
                    HD = {result.horizontalDist.toFixed(2)} m
                  </text>
                  <text x="296" y="82" fontSize="10.5" fill="#2563EB" fontWeight="bold">
                    ΔRL {result.dRL.toFixed(2)} m
                  </text>
                  <text x="115" y="64" fontSize="11" fill="#B47B1B" fontWeight="bold">
                    SD = {result.adjustedSlopeDist.toFixed(2)} m
                  </text>
                </svg>
              </div>

              {/* Step-by-Step Breakdown */}
              <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-4 space-y-1.5 text-xs text-[#5A4839] dark:text-[#A1A1AA]">
                <p className="font-display font-bold text-[#181411] dark:text-white inline-flex items-center gap-1.5 mb-1">
                  <HelpCircle className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
                  Step-by-Step Formula Breakdown
                </p>
                <p className="tabular-nums">
                  1. Coordinate Differences: ΔE = {result.dE.toFixed(3)} m, ΔN = {result.dN.toFixed(3)} m, ΔRL = {result.dRL.toFixed(3)} m
                </p>
                <p className="tabular-nums">
                  2. Horizontal Distance: HD = √(ΔE² + ΔN²) = {result.horizontalDist.toFixed(3)} m
                </p>
                <p className="tabular-nums">
                  3. Slope Distance: SD = √(HD² + ΔRL²) = {result.rawSlopeDist.toFixed(3)} m
                  {result.prismM !== 0 ? ` + (${result.prismM.toFixed(3)} m prism offset) = ${result.adjustedSlopeDist.toFixed(3)} m` : ''}
                </p>
                <p className="tabular-nums">
                  4. Bearing: atan2(ΔE, ΔN) = {result.azimuthDeg.toFixed(4)}° ({result.dms})
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
