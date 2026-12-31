import React, { useMemo, useState } from 'react';
import { Check, Copy, RotateCcw, Sparkles } from 'lucide-react';

export type SuiteToolId =
  | 'distance'
  | 'coord-distance'
  | 'bearing'
  | 'coord-format'
  | 'polygon-area'
  | 'perimeter'
  | 'map-scale'
  | 'slope'
  | 'elevation'
  | 'contour'
  | 'traverse'
  | 'hi-levelling';

const INPUT_CLASS =
  'w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#050505] px-3 py-2 text-sm text-[#181411] dark:text-white focus:border-[#D49B2A] dark:focus:border-[#168BFF] outline-none tabular-nums';

const LABEL_CLASS = 'block text-xs font-bold text-[#181411] dark:text-white mb-1';

const CardHeader: React.FC<{
  title: string;
  purpose: string;
  formula: string;
  onExample: () => void;
  onReset: () => void;
  copyText?: string;
}> = ({ title, purpose, formula, onExample, onReset, copyText }) => {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    if (!copyText) return;
    void navigator.clipboard?.writeText(copyText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EAD8C5] dark:border-[#242424] pb-4 mb-5">
      <div className="space-y-1 max-w-2xl">
        <h3 className="font-display text-lg font-bold text-[#181411] dark:text-white">{title}</h3>
        <p className="text-xs sm:text-sm text-[#4A3B2E] dark:text-[#B4B4BC]">{purpose}</p>
        <p className="text-[11px] font-mono text-[#B47B1B] dark:text-[#00C8FF] bg-[#FDF1E6]/80 dark:bg-[#111827] inline-block px-2 py-0.5 rounded-md border border-[#EAD8C5] dark:border-[#1E293B]">
          Formula: {formula}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onExample}
          className="inline-flex items-center gap-1 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-1.5 text-xs font-semibold text-[#181411] dark:text-white hover:border-[#D49B2A] dark:hover:border-[#168BFF]"
        >
          <Sparkles className="w-3.5 h-3.5" /> Example
        </button>
        <button
          type="button"
          onClick={handleCopy}
          disabled={!copyText}
          className="inline-flex items-center gap-1 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-1.5 text-xs font-semibold text-[#181411] dark:text-white hover:border-[#D49B2A] dark:hover:border-[#168BFF] disabled:opacity-45"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-1.5 text-xs font-semibold text-[#181411] dark:text-white hover:border-[#D49B2A] dark:hover:border-[#168BFF]"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset
        </button>
      </div>
    </div>
  );
};

const ResultBox: React.FC<{ label: string; value: string; sub?: string }> = ({ label, value, sub }) => (
  <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] p-3.5">
    <p className="text-[11px] font-bold uppercase tracking-wider text-[#6E5A49] dark:text-[#A1A1AA]">
      {label}
    </p>
    <p className="font-display text-lg font-bold text-[#181411] dark:text-white tabular-nums mt-0.5 break-all">
      {value}
    </p>
    {sub && <p className="text-[11px] text-[#6E5A49] dark:text-[#A1A1AA] mt-0.5">{sub}</p>}
  </div>
);

const StepsBox: React.FC<{ steps: string[] }> = ({ steps }) => (
  <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-4 space-y-1.5">
    <p className="text-[11px] font-bold uppercase tracking-wider text-[#B47B1B] dark:text-[#00C8FF]">
      Step-by-Step Calculation
    </p>
    <ol className="list-decimal list-inside space-y-1 text-xs text-[#4A3B2E] dark:text-[#C4C4CC] font-mono">
      {steps.map((s, i) => (
        <li key={i}>{s}</li>
      ))}
    </ol>
  </div>
);

const num = (v: string): number | null => {
  if (!v.trim()) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

function toDMS(deg: number): string {
  const abs = Math.abs(deg);
  const d = Math.floor(abs);
  const mFloat = (abs - d) * 60;
  const m = Math.floor(mFloat);
  const s = (mFloat - m) * 60;
  const sign = deg < 0 ? '-' : '';
  return `${sign}${d}° ${String(m).padStart(2, '0')}' ${s.toFixed(2)}"`;
}

function toDDM(deg: number): string {
  const abs = Math.abs(deg);
  const d = Math.floor(abs);
  const m = (abs - d) * 60;
  const sign = deg < 0 ? '-' : '';
  return `${sign}${d}° ${m.toFixed(5)}'`;
}

function wcbToRb(wcb: number): string {
  const norm = ((wcb % 360) + 360) % 360;
  if (norm === 0) return 'N 0° 00\' 00.00" E (Due North)';
  if (norm === 90) return 'N 90° 00\' 00.00" E (Due East)';
  if (norm === 180) return 'S 0° 00\' 00.00" E (Due South)';
  if (norm === 270) return 'S 90° 00\' 00.00" W (Due West)';
  if (norm < 90) return `N ${toDMS(norm)} E`;
  if (norm < 180) return `S ${toDMS(180 - norm)} E`;
  if (norm < 270) return `S ${toDMS(norm - 180)} W`;
  return `N ${toDMS(360 - norm)} W`;
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371008.8;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function parsePointsList(raw: string): Array<{ x: number; y: number }> | { error: string } {
  const lines = raw
    .split(/\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 3) return { error: 'Enter at least 3 vertex coordinates (one E, N pair per line).' };
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i].split(/[,\s]+/).filter(Boolean);
    if (parts.length < 2) return { error: `Line ${i + 1} must contain two numeric values: Easting, Northing.` };
    const x = Number(parts[0]);
    const y = Number(parts[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return { error: `Line ${i + 1} has invalid numbers.` };
    }
    pts.push({ x, y });
  }
  return pts;
}

const LENGTH_FACTORS_TO_M: Record<string, number> = {
  m: 1,
  ft: 0.3048,
  yd: 0.9144,
  km: 1000,
};

export const SurveyingToolsSuite: React.FC<{ toolId: SuiteToolId }> = ({ toolId }) => {
  // 1. Distance (Slope ↔ Horizontal)
  const [dSlope, setDSlope] = useState('45.5');
  const [dAngle, setDAngle] = useState('12');
  const [dUnit, setDUnit] = useState<'m' | 'ft' | 'yd'>('m');

  // 2. Coordinate Distance (UTM/Local OR WGS84 Lat/Lng)
  const [cSys, setCSys] = useState<'grid' | 'wgs84'>('grid');
  const [c1x, setC1x] = useState('500000');
  const [c1y, setC1y] = useState('2046500');
  const [c2x, setC2x] = useState('500120');
  const [c2y, setC2y] = useState('2046590');

  // 4. Bearing & Azimuth
  const [bE1, setBE1] = useState('1000');
  const [bN1, setBN1] = useState('1000');
  const [bE2, setBE2] = useState('1080');
  const [bN2, setBN2] = useState('1060');

  // 5. Coordinate Format Converter
  const [cfMode, setCfMode] = useState<'dd' | 'dms'>('dd');
  const [cfLat, setCfLat] = useState('18.514200');
  const [cfLng, setCfLng] = useState('73.858800');
  const [cfD, setCfD] = useState('18');
  const [cfM, setCfM] = useState('30');
  const [cfS, setCfS] = useState('51.12');
  const [cfHemi, setCfHemi] = useState<'N' | 'S' | 'E' | 'W'>('N');

  // 7 & 8. Polygon Area & Boundary Perimeter
  const [polyText, setPolyText] = useState('0, 0\n40, 0\n40, 25\n0, 25');
  const [polyUnit, setPolyUnit] = useState<'m' | 'ft'>('m');

  // 10. Map Scale Calculator
  const [msScale, setMsScale] = useState('1000');
  const [msMapCm, setMsMapCm] = useState('5.5');

  // 11. Slope & Gradient
  const [sRise, setSRise] = useState('3.2');
  const [sRun, setSRun] = useState('40');

  // 12. Elevation Difference
  const [elA, setElA] = useState('558.42');
  const [elB, setElB] = useState('561.18');
  const [elDist, setElDist] = useState('85');

  // 13. Contour Interval
  const [ciMax, setCiMax] = useState('592');
  const [ciMin, setCiMin] = useState('554');
  const [ciInt, setCiInt] = useState('2');

  // 14. Traverse Calculator
  const [travText, setTravText] = useState('100, 90\n80, 180\n100, 270\n80, 0');

  // 15. Levelling Height of Instrument (HI)
  const [hiBm, setHiBm] = useState('550.000');
  const [hiBs, setHiBs] = useState('1.425');
  const [hiFs, setHiFs] = useState('1.890');

  // --- Computations ---
  const distanceRes = useMemo(() => {
    const s = num(dSlope);
    const ang = num(dAngle);
    if (s === null || ang === null) return { error: 'Enter numeric slope distance and vertical angle.' };
    if (s <= 0) return { error: 'Slope distance must be greater than 0.' };
    if (Math.abs(ang) >= 90) return { error: 'Vertical angle must be strictly between -90° and 90°.' };
    const rad = (ang * Math.PI) / 180;
    const h = s * Math.cos(rad);
    const v = s * Math.sin(rad);
    const f = LENGTH_FACTORS_TO_M[dUnit];
    const hM = h * f;
    return {
      h,
      v,
      hM,
      steps: [
        `θ = ${ang}° = ${rad.toFixed(6)} rad`,
        `HD = ${s} × cos(${ang}°) = ${h.toFixed(4)} ${dUnit} (${hM.toFixed(4)} m)`,
        `VD = ${s} × sin(${ang}°) = ${v.toFixed(4)} ${dUnit} (${(v * f).toFixed(4)} m)`,
      ],
      copy: `HD=${h.toFixed(4)} ${dUnit} (${hM.toFixed(4)} m), VD=${v.toFixed(4)} ${dUnit}`,
    };
  }, [dSlope, dAngle, dUnit]);

  const coordDistRes = useMemo(() => {
    const x1 = num(c1x);
    const y1 = num(c1y);
    const x2 = num(c2x);
    const y2 = num(c2y);
    if (x1 === null || y1 === null || x2 === null || y2 === null) {
      return { error: 'Enter valid numeric coordinates for both points.' };
    }
    if (cSys === 'wgs84') {
      if (Math.abs(x1) > 90 || Math.abs(x2) > 90 || Math.abs(y1) > 180 || Math.abs(y2) > 180) {
        return { error: 'WGS84 Latitude must be -90..90 and Longitude -180..180.' };
      }
      const d = haversineMeters(x1, y1, x2, y2);
      return {
        dist: d,
        label: 'Geodesic Surface Distance (WGS84)',
        steps: [
          `CRS: WGS84 Geographic (Lat/Lon degrees) · Earth radius R = 6,371,008.8 m`,
          `P1(${x1}, ${y1}) → P2(${x2}, ${y2})`,
          `Haversine Distance = ${d.toFixed(3)} m (${(d / 1000).toFixed(5)} km)`,
        ],
        copy: `WGS84 Distance: ${d.toFixed(3)} m (${(d * 3.28084).toFixed(3)} ft)`,
      };
    }
    const dx = x2 - x1;
    const dy = y2 - y1;
    const d = Math.hypot(dx, dy);
    return {
      dist: d,
      label: 'Planar Grid Distance (m)',
      steps: [
        `CRS: Same planar grid (UTM / Local Easting-Northing in metres)`,
        `ΔE = ${x2} − ${x1} = ${dx.toFixed(3)} m, ΔN = ${y2} − ${y1} = ${dy.toFixed(3)} m`,
        `D = √(${dx.toFixed(3)}² + ${dy.toFixed(3)}²) = ${d.toFixed(4)} m`,
      ],
      copy: `Grid Distance: ${d.toFixed(4)} m (ΔE=${dx.toFixed(3)}, ΔN=${dy.toFixed(3)})`,
    };
  }, [cSys, c1x, c1y, c2x, c2y]);

  const bearingRes = useMemo(() => {
    const e1 = num(bE1), n1 = num(bN1), e2 = num(bE2), n2 = num(bN2);
    if (e1 === null || n1 === null || e2 === null || n2 === null) {
      return { error: 'Enter numeric Easting and Northing values for both stations.' };
    }
    const de = e2 - e1;
    const dn = n2 - n1;
    if (de === 0 && dn === 0) return { error: 'Points A and B cannot be identical.' };
    const wcb = ((Math.atan2(de, dn) * 180) / Math.PI + 360) % 360;
    const back = (wcb + 180) % 360;
    const dist = Math.hypot(de, dn);
    return {
      wcb,
      back,
      rb: wcbToRb(wcb),
      dist,
      steps: [
        `ΔE = ${de.toFixed(3)} m, ΔN = ${dn.toFixed(3)} m`,
        `WCB = atan2(ΔE, ΔN) mod 360° = ${wcb.toFixed(4)}° (${toDMS(wcb)})`,
        `Reduced Bearing = ${wcbToRb(wcb)} | Back Bearing = ${back.toFixed(4)}°`,
      ],
      copy: `WCB: ${wcb.toFixed(4)}° (${toDMS(wcb)}), RB: ${wcbToRb(wcb)}, Dist: ${dist.toFixed(3)} m`,
    };
  }, [bE1, bN1, bE2, bN2]);

  const coordFmtRes = useMemo(() => {
    if (cfMode === 'dd') {
      const lat = num(cfLat), lng = num(cfLng);
      if (lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
        return { error: 'Enter valid Latitude (-90..90) and Longitude (-180..180).' };
      }
      const latH = lat >= 0 ? 'N' : 'S';
      const lngH = lng >= 0 ? 'E' : 'W';
      const outLat = `${toDMS(Math.abs(lat))} ${latH}`;
      const outLng = `${toDMS(Math.abs(lng))} ${lngH}`;
      return {
        primary: `${outLat}, ${outLng}`,
        secondary: `${toDDM(Math.abs(lat))} ${latH}, ${toDDM(Math.abs(lng))} ${lngH}`,
        steps: [
          `CRS: WGS84 Geographic (Decimal Degrees → DMS & DDM)`,
          `Lat ${lat} → ${outLat}`,
          `Lng ${lng} → ${outLng}`,
        ],
        copy: `DMS: ${outLat}, ${outLng} | DDM: ${toDDM(Math.abs(lat))} ${latH}, ${toDDM(Math.abs(lng))} ${lngH}`,
      };
    }
    const d = num(cfD), m = num(cfM), s = num(cfS);
    if (d === null || m === null || s === null || d < 0 || m < 0 || m >= 60 || s < 0 || s >= 60) {
      return { error: 'Degrees ≥ 0, minutes 0–59.99, seconds 0–59.99.' };
    }
    const abs = d + m / 60 + s / 3600;
    const signed = cfHemi === 'S' || cfHemi === 'W' ? -abs : abs;
    return {
      primary: `${signed.toFixed(6)}°`,
      secondary: `${toDDM(Math.abs(signed))} ${cfHemi}`,
      steps: [
        `DD = ${d} + (${m}/60) + (${s}/3600) = ${abs.toFixed(6)}°`,
        `Hemisphere ${cfHemi} applied → ${signed.toFixed(6)}°`,
      ],
      copy: `Decimal Degrees: ${signed.toFixed(6)}° (${cfHemi})`,
    };
  }, [cfMode, cfLat, cfLng, cfD, cfM, cfS, cfHemi]);

  const polyRes = useMemo(() => {
    const parsed = parsePointsList(polyText);
    if ('error' in parsed) return parsed;
    let sum = 0;
    let perim = 0;
    for (let i = 0; i < parsed.length; i++) {
      const a = parsed[i];
      const b = parsed[(i + 1) % parsed.length];
      sum += a.x * b.y - b.x * a.y;
      perim += Math.hypot(b.x - a.x, b.y - a.y);
    }
    const areaSqUnit = Math.abs(sum) / 2;
    const toM = polyUnit === 'ft' ? 0.3048 : 1;
    const sqM = areaSqUnit * toM * toM;
    const perimM = perim * toM;
    const sqFt = sqM * 10.7639104167;
    const guntha = sqFt / 1089;
    const acre = guntha / 40;
    const hectare = sqM / 10000;
    return {
      sqM,
      sqFt,
      guntha,
      acre,
      hectare,
      perimM,
      perimFt: perimM * 3.28084,
      count: parsed.length,
      steps: [
        `Vertices: ${parsed.length} closed planar coordinates (${polyUnit})`,
        `Shoelace Area = 0.5 × |Σ(xᵢ·yᵢ₊₁ − xᵢ₊₁·yᵢ)| = ${areaSqUnit.toFixed(3)} sq ${polyUnit}`,
        `Metric Area = ${sqM.toFixed(2)} m² = ${guntha.toFixed(3)} Guntha = ${acre.toFixed(4)} Acre`,
        `Perimeter = ${perim.toFixed(3)} ${polyUnit} (${perimM.toFixed(3)} m)`,
      ],
      copy: `Area: ${sqM.toFixed(2)} m² (${sqFt.toFixed(1)} sq ft | ${guntha.toFixed(3)} Guntha | ${acre.toFixed(4)} Acre) · Perimeter: ${perimM.toFixed(3)} m`,
    };
  }, [polyText, polyUnit]);

  const mapScaleRes = useMemo(() => {
    const scale = num(msScale), cm = num(msMapCm);
    if (scale === null || cm === null || scale <= 0 || cm <= 0) {
      return { error: 'Enter positive scale denominator and map distance (cm).' };
    }
    const groundCm = cm * scale;
    const groundM = groundCm / 100;
    return {
      groundM,
      groundKm: groundM / 1000,
      groundFt: groundM * 3.28084,
      steps: [
        `Scale 1:${scale} → 1 cm on map = ${(scale / 100).toFixed(2)} m on ground`,
        `${cm} cm × ${scale} = ${groundCm.toFixed(1)} cm = ${groundM.toFixed(2)} m`,
      ],
      copy: `1:${scale} · ${cm} cm map = ${groundM.toFixed(2)} m (${(groundM / 1000).toFixed(4)} km)`,
    };
  }, [msScale, msMapCm]);

  const slopeRes = useMemo(() => {
    const rise = num(sRise), run = num(sRun);
    if (rise === null || run === null || run <= 0) {
      return { error: 'Enter numeric rise (m) and positive horizontal run (m).' };
    }
    const pct = (rise / run) * 100;
    const deg = (Math.atan2(rise, run) * 180) / Math.PI;
    const ratio = rise !== 0 ? `1 : ${Math.abs(run / rise).toFixed(2)}` : 'Flat (0%)';
    return {
      pct,
      deg,
      ratio,
      hyp: Math.hypot(rise, run),
      steps: [
        `Gradient (%) = (${rise} / ${run}) × 100 = ${pct.toFixed(3)}%`,
        `Slope Angle = atan(${rise} / ${run}) = ${deg.toFixed(3)}° (${toDMS(deg)})`,
        `Ratio = ${ratio} | Slope Length = ${Math.hypot(rise, run).toFixed(3)} m`,
      ],
      copy: `Gradient: ${pct.toFixed(3)}%, Angle: ${deg.toFixed(3)}°, Ratio: ${ratio}`,
    };
  }, [sRise, sRun]);

  const elevRes = useMemo(() => {
    const a = num(elA), b = num(elB), d = num(elDist);
    if (a === null || b === null) return { error: 'Enter valid Reduced Levels (RL) for A and B.' };
    const diff = b - a;
    const grade = d !== null && d > 0 ? (diff / d) * 100 : null;
    return {
      diff,
      ft: diff * 3.28084,
      grade,
      dir: diff > 0 ? 'Rise' : diff < 0 ? 'Fall' : 'Level',
      steps: [
        `ΔRL = RL(B) − RL(A) = ${b} − ${a} = ${diff.toFixed(3)} m (${diff >= 0 ? 'Rise' : 'Fall'})`,
        grade !== null ? `Average Grade over ${d} m = ${grade.toFixed(3)}%` : 'Enter horizontal distance to compute grade %.',
      ],
      copy: `ΔRL: ${diff.toFixed(3)} m (${(diff * 3.28084).toFixed(3)} ft)${grade !== null ? `, Grade: ${grade.toFixed(3)}%` : ''}`,
    };
  }, [elA, elB, elDist]);

  const contourRes = useMemo(() => {
    const maxE = num(ciMax), minE = num(ciMin), intv = num(ciInt);
    if (maxE === null || minE === null || intv === null || intv <= 0 || maxE <= minE) {
      return { error: 'Require Max RL > Min RL and positive Contour Interval.' };
    }
    const relief = maxE - minE;
    const count = Math.floor(relief / intv) + 1;
    return {
      relief,
      count,
      first: Math.ceil(minE / intv) * intv,
      last: Math.floor(maxE / intv) * intv,
      steps: [
        `Total Relief = ${maxE} − ${minE} = ${relief.toFixed(3)} m`,
        `Estimated Contour Lines = floor(${relief.toFixed(3)} / ${intv}) + 1 = ${count}`,
      ],
      copy: `Relief: ${relief.toFixed(3)} m, Interval: ${intv} m, Est. Contours: ${count}`,
    };
  }, [ciMax, ciMin, ciInt]);

  const travRes = useMemo(() => {
    const lines = travText
      .split(/\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) return { error: 'Enter at least 2 traverse legs (Length_m, Bearing_deg).' };
    let sumLat = 0, sumDep = 0, totalLen = 0;
    const legs: string[] = [];
    for (let i = 0; i < lines.length; i++) {
      const [lStr, bStr] = lines[i].split(/[,\s]+/).filter(Boolean);
      const len = Number(lStr), brg = Number(bStr);
      if (!Number.isFinite(len) || !Number.isFinite(brg) || len <= 0) {
        return { error: `Leg ${i + 1} must be positive length and bearing in degrees.` };
      }
      const rad = (brg * Math.PI) / 180;
      const lat = len * Math.cos(rad);
      const dep = len * Math.sin(rad);
      sumLat += lat;
      sumDep += dep;
      totalLen += len;
      legs.push(`Leg ${i + 1}: L=${len}m @ ${brg}° → Lat=${lat.toFixed(3)}m, Dep=${dep.toFixed(3)}m`);
    }
    const err = Math.hypot(sumLat, sumDep);
    const precision = err > 1e-6 ? `1 : ${Math.round(totalLen / err).toLocaleString()}` : 'Exact Closure';
    return {
      sumLat,
      sumDep,
      err,
      totalLen,
      precision,
      steps: [
        ...legs,
        `ΣLat = ${sumLat.toFixed(4)} m | ΣDep = ${sumDep.toFixed(4)} m`,
        `Closing Error = √(ΣLat² + ΣDep²) = ${err.toFixed(4)} m | Relative Precision = ${precision}`,
      ],
      copy: `Perimeter=${totalLen.toFixed(2)} m, Closing Error=${err.toFixed(4)} m, Precision=${precision}`,
    };
  }, [travText]);

  const hiRes = useMemo(() => {
    const bm = num(hiBm), bs = num(hiBs), fs = num(hiFs);
    if (bm === null || bs === null || fs === null) {
      return { error: 'Enter valid numeric Benchmark RL, Backsight (BS), and Foresight (FS).' };
    }
    const hi = bm + bs;
    const targetRl = hi - fs;
    return {
      hi,
      targetRl,
      diff: targetRl - bm,
      steps: [
        `HI = Benchmark RL + BS = ${bm.toFixed(3)} + ${bs.toFixed(3)} = ${hi.toFixed(3)} m`,
        `New Point RL = HI − FS = ${hi.toFixed(3)} − ${fs.toFixed(3)} = ${targetRl.toFixed(3)} m`,
      ],
      copy: `HI=${hi.toFixed(3)} m, New RL=${targetRl.toFixed(3)} m (Check ΔRL=${(targetRl - bm).toFixed(3)} m)`,
    };
  }, [hiBm, hiBs, hiFs]);

  // --- Render ---
  if (toolId === 'distance') {
    return (
      <div className="space-y-5">
        <CardHeader
          title="Distance Calculator (Slope → Horizontal & Vertical)"
          purpose="Convert an inclined tape or EDM measurement and vertical angle into true horizontal and vertical distance."
          formula="HD = S × cos(θ), VD = S × sin(θ)"
          onExample={() => { setDSlope('45.5'); setDAngle('12'); setDUnit('m'); }}
          onReset={() => { setDSlope(''); setDAngle(''); }}
          copyText={'copy' in distanceRes ? distanceRes.copy : ''}
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={LABEL_CLASS}>Slope Distance (S)</label>
            <input value={dSlope} onChange={(e) => setDSlope(e.target.value)} className={INPUT_CLASS} type="number" step="any" />
          </div>
          <div>
            <label className={LABEL_CLASS}>Vertical Angle (θ deg)</label>
            <input value={dAngle} onChange={(e) => setDAngle(e.target.value)} className={INPUT_CLASS} type="number" step="any" />
          </div>
          <div>
            <label className={LABEL_CLASS}>Unit</label>
            <select value={dUnit} onChange={(e) => setDUnit(e.target.value as 'm' | 'ft' | 'yd')} className={INPUT_CLASS}>
              <option value="m">Metres (m)</option>
              <option value="ft">Feet (ft)</option>
              <option value="yd">Yards (yd)</option>
            </select>
          </div>
        </div>
        {'error' in distanceRes ? (
          <p className="text-xs font-medium text-rose-700 dark:text-rose-400">{distanceRes.error}</p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <ResultBox label="Horizontal Distance" value={`${distanceRes.h.toFixed(4)} ${dUnit}`} />
              <ResultBox label="Vertical Difference" value={`${distanceRes.v.toFixed(4)} ${dUnit}`} />
              <ResultBox label="Horizontal (Metres)" value={`${distanceRes.hM.toFixed(4)} m`} />
            </div>
            <StepsBox steps={distanceRes.steps} />
          </>
        )}
      </div>
    );
  }

  if (toolId === 'coord-distance') {
    return (
      <div className="space-y-5">
        <CardHeader
          title="Coordinate Distance Calculator"
          purpose="Calculate exact distance between two points in the same CRS (never mixes UTM and WGS84 lat/lon)."
          formula={cSys === 'wgs84' ? 'Haversine Great-Circle (R = 6,371,008.8 m)' : 'D = √((E₂−E₁)² + (N₂−N₁)²)'}
          onExample={() => {
            if (cSys === 'wgs84') { setC1x('18.5142'); setC1y('73.8588'); setC2x('18.5204'); setC2y('73.8567'); }
            else { setC1x('500000'); setC1y('2046500'); setC2x('500120'); setC2y('2046590'); }
          }}
          onReset={() => { setC1x(''); setC1y(''); setC2x(''); setC2y(''); }}
          copyText={'copy' in coordDistRes ? coordDistRes.copy : ''}
        />
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { setCSys('grid'); setC1x('500000'); setC1y('2046500'); setC2x('500120'); setC2y('2046590'); }}
            className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${cSys === 'grid' ? 'bg-[#181411] dark:bg-[#168BFF] text-white border-[#181411] dark:border-[#168BFF]' : 'border-[#EAD8C5] dark:border-[#242424] text-[#181411] dark:text-white'}`}>
            UTM / Local Grid (Metres)
          </button>
          <button type="button" onClick={() => { setCSys('wgs84'); setC1x('18.5142'); setC1y('73.8588'); setC2x('18.5204'); setC2y('73.8567'); }}
            className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${cSys === 'wgs84' ? 'bg-[#181411] dark:bg-[#168BFF] text-white border-[#181411] dark:border-[#168BFF]' : 'border-[#EAD8C5] dark:border-[#242424] text-[#181411] dark:text-white'}`}>
            WGS84 Geographic (Lat / Lon °)
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div><label className={LABEL_CLASS}>{cSys === 'wgs84' ? 'Lat 1 (°)' : 'Easting 1 (m)'}</label><input value={c1x} onChange={(e) => setC1x(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
          <div><label className={LABEL_CLASS}>{cSys === 'wgs84' ? 'Lon 1 (°)' : 'Northing 1 (m)'}</label><input value={c1y} onChange={(e) => setC1y(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
          <div><label className={LABEL_CLASS}>{cSys === 'wgs84' ? 'Lat 2 (°)' : 'Easting 2 (m)'}</label><input value={c2x} onChange={(e) => setC2x(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
          <div><label className={LABEL_CLASS}>{cSys === 'wgs84' ? 'Lon 2 (°)' : 'Northing 2 (m)'}</label><input value={c2y} onChange={(e) => setC2y(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
        </div>
        {'error' in coordDistRes ? (
          <p className="text-xs font-medium text-rose-700 dark:text-rose-400">{coordDistRes.error}</p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ResultBox label={coordDistRes.label} value={`${coordDistRes.dist.toFixed(4)} m`} sub={`${(coordDistRes.dist * 3.28084).toFixed(3)} ft`} />
              <ResultBox label="Kilometres" value={`${(coordDistRes.dist / 1000).toFixed(5)} km`} />
            </div>
            <StepsBox steps={coordDistRes.steps} />
          </>
        )}
      </div>
    );
  }

  if (toolId === 'bearing') {
    return (
      <div className="space-y-5">
        <CardHeader
          title="Bearing & Azimuth Calculator"
          purpose="Compute Whole Circle Bearing (WCB), Reduced/Quadrantal Bearing, Back Bearing, and planar line distance."
          formula="WCB = atan2(ΔE, ΔN) mod 360°"
          onExample={() => { setBE1('1000'); setBN1('1000'); setBE2('1080'); setBN2('1060'); }}
          onReset={() => { setBE1(''); setBN1(''); setBE2(''); setBN2(''); }}
          copyText={'copy' in bearingRes ? bearingRes.copy : ''}
        />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div><label className={LABEL_CLASS}>Station A Easting (m)</label><input value={bE1} onChange={(e) => setBE1(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
          <div><label className={LABEL_CLASS}>Station A Northing (m)</label><input value={bN1} onChange={(e) => setBN1(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
          <div><label className={LABEL_CLASS}>Station B Easting (m)</label><input value={bE2} onChange={(e) => setBE2(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
          <div><label className={LABEL_CLASS}>Station B Northing (m)</label><input value={bN2} onChange={(e) => setBN2(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
        </div>
        {'error' in bearingRes ? (
          <p className="text-xs font-medium text-rose-700 dark:text-rose-400">{bearingRes.error}</p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <ResultBox label="Whole Circle Bearing (WCB)" value={`${bearingRes.wcb.toFixed(4)}°`} sub={toDMS(bearingRes.wcb)} />
              <ResultBox label="Reduced Bearing" value={bearingRes.rb} sub={`Back Bearing: ${bearingRes.back.toFixed(3)}°`} />
              <ResultBox label="Line Distance" value={`${bearingRes.dist.toFixed(4)} m`} />
            </div>
            <StepsBox steps={bearingRes.steps} />
          </>
        )}
      </div>
    );
  }

  if (toolId === 'coord-format') {
    return (
      <div className="space-y-5">
        <CardHeader
          title="Coordinate Format Converter (WGS84)"
          purpose="Convert latitude/longitude cleanly between Decimal Degrees (DD), Degrees Minutes Seconds (DMS), and DDM."
          formula="DD = D + M/60 + S/3600"
          onExample={() => { setCfMode('dd'); setCfLat('18.514200'); setCfLng('73.858800'); }}
          onReset={() => { setCfLat(''); setCfLng(''); setCfD(''); setCfM(''); setCfS(''); }}
          copyText={'copy' in coordFmtRes ? coordFmtRes.copy : ''}
        />
        <div className="flex gap-2">
          <button type="button" onClick={() => setCfMode('dd')} className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${cfMode === 'dd' ? 'bg-[#181411] dark:bg-[#168BFF] text-white border-[#181411] dark:border-[#168BFF]' : 'border-[#EAD8C5] dark:border-[#242424] text-[#181411] dark:text-white'}`}>
            DD → DMS / DDM
          </button>
          <button type="button" onClick={() => setCfMode('dms')} className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${cfMode === 'dms' ? 'bg-[#181411] dark:bg-[#168BFF] text-white border-[#181411] dark:border-[#168BFF]' : 'border-[#EAD8C5] dark:border-[#242424] text-[#181411] dark:text-white'}`}>
            DMS → Decimal Degrees
          </button>
        </div>
        {cfMode === 'dd' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label className={LABEL_CLASS}>Latitude (DD °)</label><input value={cfLat} onChange={(e) => setCfLat(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
            <div><label className={LABEL_CLASS}>Longitude (DD °)</label><input value={cfLng} onChange={(e) => setCfLng(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div><label className={LABEL_CLASS}>Degrees (°)</label><input value={cfD} onChange={(e) => setCfD(e.target.value)} className={INPUT_CLASS} type="number" /></div>
            <div><label className={LABEL_CLASS}>Minutes (&apos;)</label><input value={cfM} onChange={(e) => setCfM(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
            <div><label className={LABEL_CLASS}>Seconds (&quot;)</label><input value={cfS} onChange={(e) => setCfS(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
            <div><label className={LABEL_CLASS}>Hemisphere</label>
              <select value={cfHemi} onChange={(e) => setCfHemi(e.target.value as 'N' | 'S' | 'E' | 'W')} className={INPUT_CLASS}>
                <option value="N">North (+)</option><option value="S">South (−)</option>
                <option value="E">East (+)</option><option value="W">West (−)</option>
              </select>
            </div>
          </div>
        )}
        {'error' in coordFmtRes ? (
          <p className="text-xs font-medium text-rose-700 dark:text-rose-400">{coordFmtRes.error}</p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ResultBox label="Primary Output" value={coordFmtRes.primary} />
              <ResultBox label="Alternate Format (DDM)" value={coordFmtRes.secondary} />
            </div>
            <StepsBox steps={coordFmtRes.steps} />
          </>
        )}
      </div>
    );
  }

  if (toolId === 'polygon-area' || toolId === 'perimeter') {
    const isPerim = toolId === 'perimeter';
    return (
      <div className="space-y-5">
        <CardHeader
          title={isPerim ? 'Boundary Perimeter Calculator' : 'Polygon Area Calculator (Shoelace)'}
          purpose={
            isPerim
              ? 'Sum sequential boundary leg lengths around a closed plot from ordered vertex coordinates.'
              : 'Compute exact enclosed area and perimeter for any closed irregular plot using the Shoelace formula.'
          }
          formula={isPerim ? 'P = Σ √((xᵢ₊₁−xᵢ)² + (yᵢ₊₁−yᵢ)²)' : 'A = ½ |Σ (xᵢ·yᵢ₊₁ − xᵢ₊₁·yᵢ)|'}
          onExample={() => { setPolyText('0, 0\n40, 0\n45, 22\n18, 34\n-4, 18'); setPolyUnit('m'); }}
          onReset={() => setPolyText('')}
          copyText={'copy' in polyRes ? polyRes.copy : ''}
        />
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-start">
          <div className="sm:col-span-3">
            <label className={LABEL_CLASS}>Vertices (one Easting, Northing pair per line)</label>
            <textarea rows={5} value={polyText} onChange={(e) => setPolyText(e.target.value)} className={`${INPUT_CLASS} font-mono`} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Coordinate Unit</label>
            <select value={polyUnit} onChange={(e) => setPolyUnit(e.target.value as 'm' | 'ft')} className={INPUT_CLASS}>
              <option value="m">Metres (m)</option>
              <option value="ft">Feet (ft)</option>
            </select>
          </div>
        </div>
        {'error' in polyRes ? (
          <p className="text-xs font-medium text-rose-700 dark:text-rose-400">{polyRes.error}</p>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <ResultBox label="Boundary Perimeter" value={`${polyRes.perimM.toFixed(3)} m`} sub={`${polyRes.perimFt.toFixed(2)} ft`} />
              <ResultBox label="Area (Sq Metres)" value={`${polyRes.sqM.toFixed(2)} m²`} sub={`${polyRes.sqFt.toFixed(1)} sq ft`} />
              <ResultBox label="Guntha (1,089 sq ft)" value={`${polyRes.guntha.toFixed(3)}`} />
              <ResultBox label="Acre / Hectare" value={`${polyRes.acre.toFixed(4)} ac`} sub={`${polyRes.hectare.toFixed(4)} ha`} />
            </div>
            <StepsBox steps={polyRes.steps} />
          </>
        )}
      </div>
    );
  }

  if (toolId === 'map-scale') {
    return (
      <div className="space-y-5">
        <CardHeader
          title="Map Scale Calculator"
          purpose="Convert a ruler distance measured on a survey drawing or village map (e.g. 1:1000) into true ground distance."
          formula="Ground Distance (m) = (Map cm × Scale Denominator) / 100"
          onExample={() => { setMsScale('1000'); setMsMapCm('5.5'); }}
          onReset={() => { setMsScale(''); setMsMapCm(''); }}
          copyText={'copy' in mapScaleRes ? mapScaleRes.copy : ''}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label className={LABEL_CLASS}>Map Scale Denominator (1 : X)</label><input value={msScale} onChange={(e) => setMsScale(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
          <div><label className={LABEL_CLASS}>Measured Map Distance (cm)</label><input value={msMapCm} onChange={(e) => setMsMapCm(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
        </div>
        {'error' in mapScaleRes ? (
          <p className="text-xs font-medium text-rose-700 dark:text-rose-400">{mapScaleRes.error}</p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <ResultBox label="Ground Distance (m)" value={`${mapScaleRes.groundM.toFixed(2)} m`} />
              <ResultBox label="Ground Distance (ft)" value={`${mapScaleRes.groundFt.toFixed(2)} ft`} />
              <ResultBox label="Ground Distance (km)" value={`${mapScaleRes.groundKm.toFixed(4)} km`} />
            </div>
            <StepsBox steps={mapScaleRes.steps} />
          </>
        )}
      </div>
    );
  }

  if (toolId === 'slope') {
    return (
      <div className="space-y-5">
        <CardHeader
          title="Slope & Gradient Calculator"
          purpose="Calculate percentage gradient, slope angle, ratio (1:N), and inclined surface length for roads, canals, and plots."
          formula="Gradient % = (Rise / Run) × 100 · Angle = atan(Rise / Run)"
          onExample={() => { setSRise('3.2'); setSRun('40'); }}
          onReset={() => { setSRise(''); setSRun(''); }}
          copyText={'copy' in slopeRes ? slopeRes.copy : ''}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label className={LABEL_CLASS}>Vertical Rise / Fall (m)</label><input value={sRise} onChange={(e) => setSRise(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
          <div><label className={LABEL_CLASS}>Horizontal Run (m)</label><input value={sRun} onChange={(e) => setSRun(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
        </div>
        {'error' in slopeRes ? (
          <p className="text-xs font-medium text-rose-700 dark:text-rose-400">{slopeRes.error}</p>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <ResultBox label="Gradient (%)" value={`${slopeRes.pct.toFixed(3)}%`} />
              <ResultBox label="Slope Angle" value={`${slopeRes.deg.toFixed(3)}°`} />
              <ResultBox label="Slope Ratio" value={slopeRes.ratio} />
              <ResultBox label="Slope Length" value={`${slopeRes.hyp.toFixed(3)} m`} />
            </div>
            <StepsBox steps={slopeRes.steps} />
          </>
        )}
      </div>
    );
  }

  if (toolId === 'elevation') {
    return (
      <div className="space-y-5">
        <CardHeader
          title="Elevation Difference Calculator"
          purpose="Find exact Reduced Level (RL) rise or fall between two survey stations and optional average grade."
          formula="ΔRL = RL(B) − RL(A)"
          onExample={() => { setElA('558.42'); setElB('561.18'); setElDist('85'); }}
          onReset={() => { setElA(''); setElB(''); setElDist(''); }}
          copyText={'copy' in elevRes ? elevRes.copy : ''}
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div><label className={LABEL_CLASS}>Station A RL (m)</label><input value={elA} onChange={(e) => setElA(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
          <div><label className={LABEL_CLASS}>Station B RL (m)</label><input value={elB} onChange={(e) => setElB(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
          <div><label className={LABEL_CLASS}>Distance (m, optional)</label><input value={elDist} onChange={(e) => setElDist(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
        </div>
        {'error' in elevRes ? (
          <p className="text-xs font-medium text-rose-700 dark:text-rose-400">{elevRes.error}</p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <ResultBox label={`Elevation Δ (${elevRes.dir})`} value={`${elevRes.diff.toFixed(3)} m`} />
              <ResultBox label="Difference (Feet)" value={`${elevRes.ft.toFixed(3)} ft`} />
              <ResultBox label="Average Grade" value={elevRes.grade !== null ? `${elevRes.grade.toFixed(3)}%` : '—'} />
            </div>
            <StepsBox steps={elevRes.steps} />
          </>
        )}
      </div>
    );
  }

  if (toolId === 'contour') {
    return (
      <div className="space-y-5">
        <CardHeader
          title="Contour Interval Calculator"
          purpose="Estimate total site relief and number of contour lines required across a topographical survey."
          formula="Lines ≈ floor((Max RL − Min RL) / Interval) + 1"
          onExample={() => { setCiMax('592'); setCiMin('554'); setCiInt('2'); }}
          onReset={() => { setCiMax(''); setCiMin(''); setCiInt(''); }}
          copyText={'copy' in contourRes ? contourRes.copy : ''}
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div><label className={LABEL_CLASS}>Highest Spot RL (m)</label><input value={ciMax} onChange={(e) => setCiMax(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
          <div><label className={LABEL_CLASS}>Lowest Spot RL (m)</label><input value={ciMin} onChange={(e) => setCiMin(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
          <div><label className={LABEL_CLASS}>Contour Interval (m)</label><input value={ciInt} onChange={(e) => setCiInt(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
        </div>
        {'error' in contourRes ? (
          <p className="text-xs font-medium text-rose-700 dark:text-rose-400">{contourRes.error}</p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <ResultBox label="Total Relief" value={`${contourRes.relief.toFixed(3)} m`} />
              <ResultBox label="Estimated Contour Lines" value={`${contourRes.count}`} />
              <ResultBox label="Range" value={`${contourRes.first} – ${contourRes.last} m`} />
            </div>
            <StepsBox steps={contourRes.steps} />
          </>
        )}
      </div>
    );
  }

  if (toolId === 'traverse') {
    return (
      <div className="space-y-5">
        <CardHeader
          title="Closed Traverse Calculator"
          purpose="Compute latitude, departure, linear closing error, and relative closure precision for a closed loop traverse."
          formula="Lat = L·cos(θ), Dep = L·sin(θ), Error = √(ΣLat² + ΣDep²)"
          onExample={() => setTravText('100, 90\n80, 180\n100, 270\n80, 0')}
          onReset={() => setTravText('')}
          copyText={'copy' in travRes ? travRes.copy : ''}
        />
        <div>
          <label className={LABEL_CLASS}>Traverse Legs (one Length_m, WCB_degrees per line)</label>
          <textarea rows={4} value={travText} onChange={(e) => setTravText(e.target.value)} className={`${INPUT_CLASS} font-mono`} />
        </div>
        {'error' in travRes ? (
          <p className="text-xs font-medium text-rose-700 dark:text-rose-400">{travRes.error}</p>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <ResultBox label="Total Perimeter" value={`${travRes.totalLen.toFixed(2)} m`} />
              <ResultBox label="ΣLatitude / ΣDeparture" value={`${travRes.sumLat.toFixed(3)} / ${travRes.sumDep.toFixed(3)}`} />
              <ResultBox label="Linear Misclosure" value={`${travRes.err.toFixed(4)} m`} />
              <ResultBox label="Relative Precision" value={travRes.precision} />
            </div>
            <StepsBox steps={travRes.steps} />
          </>
        )}
      </div>
    );
  }

  // 15. Levelling Height of Instrument (HI)
  return (
    <div className="space-y-5">
      <CardHeader
        title="Levelling Height of Instrument (HI) Calculator"
        purpose="Compute Auto Level Height of Instrument (collimation) and the Reduced Level (RL) of a target staff station."
        formula="HI = Benchmark RL + BS · Target RL = HI − FS"
        onExample={() => { setHiBm('550.000'); setHiBs('1.425'); setHiFs('1.890'); }}
        onReset={() => { setHiBm(''); setHiBs(''); setHiFs(''); }}
        copyText={'copy' in hiRes ? hiRes.copy : ''}
      />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><label className={LABEL_CLASS}>Benchmark RL (m)</label><input value={hiBm} onChange={(e) => setHiBm(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
        <div><label className={LABEL_CLASS}>Backsight Reading BS (m)</label><input value={hiBs} onChange={(e) => setHiBs(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
        <div><label className={LABEL_CLASS}>Foresight / IS Reading FS (m)</label><input value={hiFs} onChange={(e) => setHiFs(e.target.value)} className={INPUT_CLASS} type="number" step="any" /></div>
      </div>
      {'error' in hiRes ? (
        <p className="text-xs font-medium text-rose-700 dark:text-rose-400">{hiRes.error}</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <ResultBox label="Height of Instrument (HI)" value={`${hiRes.hi.toFixed(3)} m`} />
            <ResultBox label="Target Station RL" value={`${hiRes.targetRl.toFixed(3)} m`} />
            <ResultBox label="Net Rise / Fall" value={`${hiRes.diff.toFixed(3)} m`} />
          </div>
          <StepsBox steps={hiRes.steps} />
        </>
      )}
    </div>
  );
};
