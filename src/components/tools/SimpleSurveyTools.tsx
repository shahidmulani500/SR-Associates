import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Map as MapIcon,
  Mountain,
  RotateCcw,
  Ruler,
  Sparkles,
  Square,
} from 'lucide-react';

export type SimpleToolId =
  | 'land-area'
  | 'unit-converter'
  | 'boundary-length'
  | 'distance'
  | 'land-slope'
  | 'map-scale'
  | 'coordinate-converter';

type LengthUnit = 'ft' | 'm' | 'yd';
type SimpleAreaUnit = 'sqft' | 'sqm' | 'sqyd' | 'guntha' | 'acre' | 'hectare';

const LENGTH_TO_M: Record<LengthUnit, number> = {
  m: 1,
  ft: 0.3048,
  yd: 0.9144,
};

const SQM_PER_UNIT: Record<SimpleAreaUnit, number> = {
  sqm: 1,
  sqft: 0.09290304,
  sqyd: 0.83612736,
  guntha: 1089 * 0.09290304, // 101.17141056 m²
  acre: 43560 * 0.09290304, // 4046.8564224 m²
  hectare: 10000,
};

const AREA_UNIT_LABELS: Record<SimpleAreaUnit, string> = {
  sqft: 'Square Feet (sq ft)',
  sqm: 'Square Metres (sq m)',
  sqyd: 'Square Yards (sq yd)',
  guntha: 'Guntha (1,089 sq ft)',
  acre: 'Acre (40 Guntha)',
  hectare: 'Hectare (10,000 sq m)',
};

const SIMPLE_TOOLS: Array<{
  id: SimpleToolId;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'land-area', title: 'Land Area Calculator', desc: 'Calculate the total area of your land.', icon: Square },
  { id: 'unit-converter', title: 'Land Unit Converter', desc: 'Convert your land area into different units.', icon: ArrowLeftRight },
  { id: 'boundary-length', title: 'Boundary Length Calculator', desc: 'Calculate the total length around your land boundary.', icon: Ruler },
  { id: 'distance', title: 'Distance Calculator', desc: 'Calculate the distance between two points.', icon: Compass },
  { id: 'land-slope', title: 'Land Slope Calculator', desc: 'Find the slope of your land.', icon: Mountain },
  { id: 'map-scale', title: 'Map Scale Calculator', desc: 'Understand the actual ground distance represented by a map.', icon: MapIcon },
  { id: 'coordinate-converter', title: 'Coordinate Converter', desc: 'Convert geographic coordinates into supported formats.', icon: Calculator },
];

const INPUT_CLS =
  'w-full rounded-xl border border-[#D8CBB8] dark:border-[#2A3342] bg-white dark:bg-[#0B0E14] px-3.5 py-2.5 text-sm text-[#181411] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0E7490] tabular-nums';
const LABEL_CLS = 'block text-xs font-semibold text-[#181411] dark:text-[#E2E8F0] mb-1';

function fmt(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

function toDMS(deg: number, pos: string, neg: string): string {
  const dir = deg >= 0 ? pos : neg;
  const abs = Math.abs(deg);
  const d = Math.floor(abs);
  const mFull = (abs - d) * 60;
  const m = Math.floor(mFull);
  const s = (mFull - m) * 60;
  return `${d}° ${String(m).padStart(2, '0')}' ${s.toFixed(2)}" ${dir}`;
}

function toDDM(deg: number, pos: string, neg: string): string {
  const dir = deg >= 0 ? pos : neg;
  const abs = Math.abs(deg);
  const d = Math.floor(abs);
  const m = (abs - d) * 60;
  return `${d}° ${m.toFixed(4)}' ${dir}`;
}

const ActionButtons: React.FC<{
  onExample: () => void;
  onCalculate: () => void;
  onCopy: () => void;
  onReset: () => void;
  canCopy: boolean;
  copied: boolean;
}> = ({ onExample, onCalculate, onCopy, onReset, canCopy, copied }) => (
  <div className="flex flex-wrap items-center gap-2 pt-2">
    <button
      type="button"
      onClick={onCalculate}
      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C121D] hover:bg-[#1E293B] dark:bg-[#0E7490] dark:hover:bg-[#0891B2] px-5 py-2.5 text-xs font-semibold text-white transition-colors"
    >
      <Calculator className="w-3.5 h-3.5" data-keep-color="true" />
      Calculate
    </button>
    <button
      type="button"
      onClick={onExample}
      className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CBB8] dark:border-[#2A3342] bg-[#FAF6F0] dark:bg-[#111620] px-3.5 py-2.5 text-xs font-semibold text-[#181411] dark:text-white hover:border-[#C48A3A]"
    >
      <Sparkles className="w-3.5 h-3.5" />
      Example
    </button>
    <button
      type="button"
      onClick={onCopy}
      disabled={!canCopy}
      className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CBB8] dark:border-[#2A3342] bg-white dark:bg-[#0B0E14] px-3.5 py-2.5 text-xs font-semibold text-[#181411] dark:text-white disabled:opacity-45"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? 'Copied' : 'Copy Result'}
    </button>
    <button
      type="button"
      onClick={onReset}
      className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CBB8] dark:border-[#2A3342] bg-white dark:bg-[#0B0E14] px-3.5 py-2.5 text-xs font-semibold text-[#5B4B3D] dark:text-[#94A3B8]"
    >
      <RotateCcw className="w-3.5 h-3.5" />
      Reset
    </button>
  </div>
);

const LearnHowItWorks: React.FC<{ plain: string; formula: string }> = ({ plain, formula }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-t border-[#EAD8C5] dark:border-[#1E2532] pt-3">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8C6521] dark:text-[#38BDF8] hover:underline"
      >
        <span>Learn How It Works</span>
        {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>
      {open && (
        <div className="mt-2.5 rounded-xl bg-[#FAF6F0] dark:bg-[#111620] p-4 space-y-1.5 text-xs text-[#5B4B3D] dark:text-[#CBD5E1] leading-relaxed">
          <p>{plain}</p>
          <p className="font-mono text-[11px] text-[#181411] dark:text-white pt-1">{formula}</p>
        </div>
      )}
    </div>
  );
};

export const SimpleSurveyTools: React.FC = () => {
  const [active, setActive] = useState<SimpleToolId>('land-area');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = (key: string, text: string) => {
    if (!text) return;
    void navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  // A. Land Area
  const [areaLen, setAreaLen] = useState('60');
  const [areaWid, setAreaWid] = useState('40');
  const [areaLenUnit, setAreaLenUnit] = useState<LengthUnit>('ft');
  const [areaRes, setAreaRes] = useState<number | null>(null);
  const [areaErr, setAreaErr] = useState('');
  const runArea = () => {
    const l = Number(areaLen);
    const w = Number(areaWid);
    if (!Number.isFinite(l) || !Number.isFinite(w) || l <= 0 || w <= 0) {
      setAreaRes(null);
      setAreaErr('Please enter positive numbers for both length and width.');
      return;
    }
    setAreaErr('');
    setAreaRes(l * LENGTH_TO_M[areaLenUnit] * (w * LENGTH_TO_M[areaLenUnit]));
  };

  // B. Land Unit Converter
  const [ucVal, setUcVal] = useState('10');
  const [ucFrom, setUcFrom] = useState<SimpleAreaUnit>('guntha');
  const [ucTo, setUcTo] = useState<SimpleAreaUnit>('sqft');
  const [ucRes, setUcRes] = useState<number | null>(null);
  const [ucErr, setUcErr] = useState('');
  const runUnitConvert = () => {
    const v = Number(ucVal);
    if (!Number.isFinite(v) || v < 0) {
      setUcRes(null);
      setUcErr('Please enter a valid non-negative land area.');
      return;
    }
    setUcErr('');
    setUcRes((v * SQM_PER_UNIT[ucFrom]) / SQM_PER_UNIT[ucTo]);
  };

  // C. Boundary Length
  const [bSides, setBSides] = useState<string[]>(['30', '40', '30', '40']);
  const [bUnit, setBUnit] = useState<LengthUnit>('ft');
  const [bRes, setBRes] = useState<number | null>(null);
  const [bErr, setBErr] = useState('');
  const runBoundary = () => {
    const nums = bSides.map((s) => Number(s));
    if (nums.length < 2 || nums.some((n) => !Number.isFinite(n) || n <= 0)) {
      setBRes(null);
      setBErr('Enter a positive length for every boundary side.');
      return;
    }
    setBErr('');
    setBRes(nums.reduce((sum, n) => sum + n, 0));
  };

  // D. Distance Calculator
  const [dSys, setDSys] = useState<'wgs84' | 'local'>('wgs84');
  const [dA1, setDA1] = useState('18.5142');
  const [dA2, setDA2] = useState('73.8588');
  const [dB1, setDB1] = useState('18.5204');
  const [dB2, setDB2] = useState('73.8567');
  const [dRes, setDRes] = useState<number | null>(null);
  const [dErr, setDErr] = useState('');
  const runDistance = () => {
    const a1 = Number(dA1), a2 = Number(dA2), b1 = Number(dB1), b2 = Number(dB2);
    if (![a1, a2, b1, b2].every(Number.isFinite)) {
      setDRes(null);
      setDErr('Please enter valid numbers for both points.');
      return;
    }
    if (dSys === 'wgs84') {
      if (Math.abs(a1) > 90 || Math.abs(b1) > 90 || Math.abs(a2) > 180 || Math.abs(b2) > 180) {
        setDRes(null);
        setDErr('Latitude must be between -90 and 90, and Longitude between -180 and 180.');
        return;
      }
      const R = 6_371_008.8;
      const p1 = (a1 * Math.PI) / 180;
      const p2 = (b1 * Math.PI) / 180;
      const dp = ((b1 - a1) * Math.PI) / 180;
      const dl = ((b2 - a2) * Math.PI) / 180;
      const s = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
      setDErr('');
      setDRes(2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s)));
    } else {
      setDErr('');
      setDRes(Math.hypot(b1 - a1, b2 - a2));
    }
  };

  // E. Land Slope
  const [slHoriz, setSlHoriz] = useState('40');
  const [slHeight, setSlHeight] = useState('3.2');
  const [slUnit, setSlUnit] = useState<LengthUnit>('m');
  const [slRes, setSlRes] = useState<{ pct: number; ratio: string; deg: number } | null>(null);
  const [slErr, setSlErr] = useState('');
  const runSlope = () => {
    const h = Number(slHoriz);
    const v = Number(slHeight);
    if (!Number.isFinite(h) || !Number.isFinite(v) || h <= 0) {
      setSlRes(null);
      setSlErr('Horizontal distance must be greater than zero.');
      return;
    }
    const pct = (Math.abs(v) / h) * 100;
    const ratio = Math.abs(v) > 1e-9 ? `1 : ${(h / Math.abs(v)).toFixed(1)}` : 'Flat (Level)';
    const deg = (Math.atan(Math.abs(v) / h) * 180) / Math.PI;
    setSlErr('');
    setSlRes({ pct, ratio, deg });
  };

  // F. Map Scale
  const [msDist, setMsDist] = useState('5');
  const [msScale, setMsScale] = useState('1000');
  const [msRes, setMsRes] = useState<number | null>(null);
  const [msErr, setMsErr] = useState('');
  const runMapScale = () => {
    const cm = Number(msDist);
    const sc = Number(msScale);
    if (!Number.isFinite(cm) || !Number.isFinite(sc) || cm <= 0 || sc <= 0) {
      setMsRes(null);
      setMsErr('Enter positive values for map distance and scale.');
      return;
    }
    setMsErr('');
    setMsRes((cm * sc) / 100); // ground metres
  };

  // G. Coordinate Converter
  const [ccLat, setCcLat] = useState('18.514200');
  const [ccLng, setCcLng] = useState('73.858800');
  const [ccFormat, setCcFormat] = useState<'dms' | 'ddm' | 'dd'>('dms');
  const [ccRes, setCcRes] = useState<{ lat: string; lng: string } | null>(null);
  const [ccErr, setCcErr] = useState('');
  const runCoordConvert = () => {
    const lat = Number(ccLat);
    const lng = Number(ccLng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      setCcRes(null);
      setCcErr('Enter valid WGS84 Decimal Degrees (Lat -90 to 90, Lon -180 to 180).');
      return;
    }
    setCcErr('');
    if (ccFormat === 'dms') {
      setCcRes({ lat: toDMS(lat, 'N', 'S'), lng: toDMS(lng, 'E', 'W') });
    } else if (ccFormat === 'ddm') {
      setCcRes({ lat: toDDM(lat, 'N', 'S'), lng: toDDM(lng, 'E', 'W') });
    } else {
      setCcRes({ lat: `${lat.toFixed(6)}°`, lng: `${lng.toFixed(6)}°` });
    }
  };

  const activeMeta = SIMPLE_TOOLS.find((t) => t.id === active) || SIMPLE_TOOLS[0];

  return (
    <div className="space-y-6">
      {/* Simple Task Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {SIMPLE_TOOLS.map((tool) => {
          const Icon = tool.icon;
          const isSelected = active === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => setActive(tool.id)}
              className={`flex flex-col items-start text-left gap-2 rounded-2xl border p-4 transition-colors ${
                isSelected
                  ? 'border-[#0C121D] dark:border-[#0E7490] bg-[#0C121D] dark:bg-[#0E7490] text-white shadow-sm'
                  : 'border-[#EAD8C5] dark:border-[#1E2532] bg-white dark:bg-[#0B0E14] text-[#181411] dark:text-white hover:border-[#C48A3A] dark:hover:border-[#0E7490]'
              }`}
            >
              <Icon
                className={`w-5 h-5 ${isSelected ? 'text-[#38BDF8]' : 'text-[#8C6521] dark:text-[#38BDF8]'}`}
                data-keep-color={isSelected ? 'true' : undefined}
              />
              <div>
                <p className="font-display text-sm font-bold leading-snug">{tool.title}</p>
                <p className={`text-xs mt-0.5 leading-snug ${isSelected ? 'text-white/80' : 'text-[#5B4B3D] dark:text-[#94A3B8]'}`}>
                  {tool.desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Calculator Workspace */}
      <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#1E2532] bg-white dark:bg-[#0B0E14] p-5 sm:p-7 space-y-5 shadow-sm">
        <div className="border-b border-[#EAD8C5] dark:border-[#1E2532] pb-4">
          <h3 className="font-display text-xl font-bold text-[#181411] dark:text-white">
            {activeMeta.title}
          </h3>
          <p className="text-sm text-[#5B4B3D] dark:text-[#94A3B8] mt-1">{activeMeta.desc}</p>
        </div>

        {/* A. Land Area */}
        {active === 'land-area' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={LABEL_CLS}>Length</label>
                  <input value={areaLen} onChange={(e) => setAreaLen(e.target.value)} type="number" min="0" step="any" className={INPUT_CLS} />
                </div>
                <div>
                  <label className={LABEL_CLS}>Width</label>
                  <input value={areaWid} onChange={(e) => setAreaWid(e.target.value)} type="number" min="0" step="any" className={INPUT_CLS} />
                </div>
                <div>
                  <label className={LABEL_CLS}>Unit</label>
                  <select value={areaLenUnit} onChange={(e) => setAreaLenUnit(e.target.value as LengthUnit)} className={INPUT_CLS}>
                    <option value="ft">Feet (ft)</option>
                    <option value="m">Metres (m)</option>
                    <option value="yd">Yards (yd)</option>
                  </select>
                </div>
              </div>
              {areaErr && <p className="text-xs font-medium text-rose-700 dark:text-rose-400">{areaErr}</p>}
              <ActionButtons
                onCalculate={runArea}
                onExample={() => { setAreaLen('66'); setAreaWid('33'); setAreaLenUnit('ft'); setAreaRes(null); }}
                onCopy={() =>
                  areaRes !== null &&
                  copyText(
                    'area',
                    `${fmt(areaRes / SQM_PER_UNIT.sqft)} sq ft | ${fmt(areaRes)} sq m | ${fmt(areaRes / SQM_PER_UNIT.guntha, 3)} Guntha | ${fmt(areaRes / SQM_PER_UNIT.acre, 4)} Acre | ${fmt(areaRes / SQM_PER_UNIT.hectare, 4)} Hectare`
                  )
                }
                onReset={() => { setAreaLen(''); setAreaWid(''); setAreaRes(null); setAreaErr(''); }}
                canCopy={areaRes !== null}
                copied={copiedKey === 'area'}
              />
              {areaRes !== null && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                  {(['sqft', 'sqm', 'guntha', 'acre', 'hectare'] as SimpleAreaUnit[]).map((u) => (
                    <div key={u} className="rounded-xl bg-[#FAF6F0] dark:bg-[#111620] p-3">
                      <p className="text-[11px] font-medium text-[#5B4B3D] dark:text-[#94A3B8]">{AREA_UNIT_LABELS[u].split(' (')[0]}</p>
                      <p className="font-display text-lg font-bold text-[#181411] dark:text-white tabular-nums">
                        {fmt(areaRes / SQM_PER_UNIT[u], u === 'acre' || u === 'hectare' ? 4 : u === 'guntha' ? 3 : 2)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              <LearnHowItWorks
                plain="We multiply the length and width of a rectangular plot and convert the total into standard Maharashtra and international land units."
                formula="Area = Length × Width · 1 Guntha = 1,089 sq ft · 40 Guntha = 1 Acre · 1 Hectare = 10,000 sq m"
              />
            </div>
            <div className="lg:col-span-5 rounded-xl bg-[#FAF6F0] dark:bg-[#111620] p-4 flex flex-col items-center">
              <svg viewBox="0 0 260 160" className="w-full max-w-[260px]" aria-label="Simple land plot diagram">
                <rect x="45" y="30" width="170" height="96" rx="4" fill="rgba(14,116,144,0.14)" stroke="#0E7490" strokeWidth="2" />
                <text x="130" y="20" textAnchor="middle" className="fill-current text-[#181411] dark:text-white text-[11px] font-semibold">
                  Length: {areaLen || '—'} {areaLenUnit}
                </text>
                <text x="130" y="83" textAnchor="middle" className="fill-current text-[#0E7490] dark:text-[#38BDF8] text-[12px] font-bold">
                  {areaRes !== null ? `${fmt(areaRes / SQM_PER_UNIT.guntha, 2)} Guntha` : 'Your Plot'}
                </text>
                <text x="20" y="82" textAnchor="middle" transform="rotate(-90 20 82)" className="fill-current text-[#181411] dark:text-white text-[11px] font-semibold">
                  Width: {areaWid || '—'} {areaLenUnit}
                </text>
              </svg>
              <p className="text-[11px] text-[#5B4B3D] dark:text-[#94A3B8] text-center mt-1">
                Rectangular plot preview (not to scale)
              </p>
            </div>
          </div>
        )}

        {/* B. Land Unit Converter */}
        {active === 'unit-converter' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={LABEL_CLS}>Enter Land Area</label>
                <input value={ucVal} onChange={(e) => setUcVal(e.target.value)} type="number" min="0" step="any" className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Current Unit</label>
                <select value={ucFrom} onChange={(e) => setUcFrom(e.target.value as SimpleAreaUnit)} className={INPUT_CLS}>
                  {(Object.keys(AREA_UNIT_LABELS) as SimpleAreaUnit[]).map((u) => (
                    <option key={u} value={u}>{AREA_UNIT_LABELS[u]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Desired Unit</label>
                <select value={ucTo} onChange={(e) => setUcTo(e.target.value as SimpleAreaUnit)} className={INPUT_CLS}>
                  {(Object.keys(AREA_UNIT_LABELS) as SimpleAreaUnit[]).map((u) => (
                    <option key={u} value={u}>{AREA_UNIT_LABELS[u]}</option>
                  ))}
                </select>
              </div>
            </div>
            {ucErr && <p className="text-xs font-medium text-rose-700 dark:text-rose-400">{ucErr}</p>}
            <ActionButtons
              onCalculate={runUnitConvert}
              onExample={() => { setUcVal('1'); setUcFrom('acre'); setUcTo('guntha'); setUcRes(null); }}
              onCopy={() => ucRes !== null && copyText('uc', `${ucVal} ${ucFrom} = ${fmt(ucRes, 4)} ${ucTo}`)}
              onReset={() => { setUcVal(''); setUcRes(null); setUcErr(''); }}
              canCopy={ucRes !== null}
              copied={copiedKey === 'uc'}
            />
            {ucRes !== null && (
              <div className="space-y-3 pt-2">
                <div className="rounded-xl bg-[#FAF6F0] dark:bg-[#111620] p-4">
                  <p className="text-xs text-[#5B4B3D] dark:text-[#94A3B8]">Converted Result</p>
                  <p className="font-display text-2xl font-bold text-[#181411] dark:text-white tabular-nums mt-0.5">
                    {fmt(ucRes, ucTo === 'acre' || ucTo === 'hectare' ? 4 : 3)} {AREA_UNIT_LABELS[ucTo].split(' (')[0]}
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {(Object.keys(AREA_UNIT_LABELS) as SimpleAreaUnit[]).map((u) => {
                    const sqm = (Number(ucVal) || 0) * SQM_PER_UNIT[ucFrom];
                    return (
                      <div key={u} className="rounded-lg border border-[#EAD8C5] dark:border-[#1E2532] p-2.5">
                        <p className="text-[10px] text-[#5B4B3D] dark:text-[#94A3B8]">{AREA_UNIT_LABELS[u].split(' (')[0]}</p>
                        <p className="font-display text-sm font-bold text-[#181411] dark:text-white tabular-nums">
                          {fmt(sqm / SQM_PER_UNIT[u], u === 'acre' || u === 'hectare' ? 4 : 2)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            <LearnHowItWorks
              plain="Every unit is converted first to Square Metres using exact verified factors, then divided into your chosen unit."
              formula="1 sq yd = 9 sq ft · 1 Guntha = 1,089 sq ft (101.1714 sq m) · 1 Acre = 43,560 sq ft (40 Guntha) · 1 Hectare = 10,000 sq m"
            />
          </div>
        )}

        {/* C. Boundary Length */}
        {active === 'boundary-length' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <label className="text-xs font-semibold text-[#181411] dark:text-[#E2E8F0]">Unit:</label>
                <select value={bUnit} onChange={(e) => setBUnit(e.target.value as LengthUnit)} className={`${INPUT_CLS} !w-auto`}>
                  <option value="ft">Feet (ft)</option>
                  <option value="m">Metres (m)</option>
                  <option value="yd">Yards (yd)</option>
                </select>
                <button
                  type="button"
                  onClick={() => setBSides((s) => [...s, ''])}
                  className="text-xs font-semibold text-[#0E7490] dark:text-[#38BDF8] hover:underline"
                >
                  + Add Side
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {bSides.map((val, idx) => (
                  <div key={idx}>
                    <label className={LABEL_CLS}>Side {idx + 1} ({bUnit})</label>
                    <input value={val} onChange={(e) => setBSides((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))} type="number" min="0" step="any" className={INPUT_CLS} />
                  </div>
                ))}
              </div>
              {bErr && <p className="text-xs font-medium text-rose-700 dark:text-rose-400">{bErr}</p>}
              <ActionButtons
                onCalculate={runBoundary}
                onExample={() => { setBSides(['45', '60', '48', '58']); setBUnit('ft'); setBRes(null); }}
                onCopy={() => bRes !== null && copyText('bound', `Total Boundary Length = ${fmt(bRes)} ${bUnit} (${fmt(bRes * LENGTH_TO_M[bUnit])} m)`)}
                onReset={() => { setBSides(['', '', '', '']); setBRes(null); setBErr(''); }}
                canCopy={bRes !== null}
                copied={copiedKey === 'bound'}
              />
              {bRes !== null && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div className="rounded-xl bg-[#FAF6F0] dark:bg-[#111620] p-4">
                    <p className="text-xs text-[#5B4B3D] dark:text-[#94A3B8]">Total Perimeter ({bUnit})</p>
                    <p className="font-display text-2xl font-bold text-[#181411] dark:text-white tabular-nums">{fmt(bRes)} {bUnit}</p>
                  </div>
                  <div className="rounded-xl bg-[#FAF6F0] dark:bg-[#111620] p-4">
                    <p className="text-xs text-[#5B4B3D] dark:text-[#94A3B8]">Total Perimeter (Metres)</p>
                    <p className="font-display text-2xl font-bold text-[#181411] dark:text-white tabular-nums">{fmt(bRes * LENGTH_TO_M[bUnit])} m</p>
                  </div>
                </div>
              )}
              <LearnHowItWorks
                plain="Add together the length of every outer edge of your plot. Useful for planning fencing, compound walls, or boundary stones."
                formula="Total Boundary Length = Side 1 + Side 2 + Side 3 + …"
              />
            </div>
            <div className="lg:col-span-5 rounded-xl bg-[#FAF6F0] dark:bg-[#111620] p-4 flex flex-col items-center">
              <svg viewBox="0 0 240 160" className="w-full max-w-[240px]" aria-label="Boundary perimeter diagram">
                <polygon points="50,35 190,25 205,125 35,130" fill="rgba(14,116,144,0.10)" stroke="#0E7490" strokeWidth="2.5" strokeDasharray="6 3" />
                <text x="120" y="83" textAnchor="middle" className="fill-current text-[#181411] dark:text-white text-[12px] font-bold">
                  {bRes !== null ? `${fmt(bRes)} ${bUnit}` : `${bSides.length} Sides`}
                </text>
              </svg>
              <p className="text-[11px] text-[#5B4B3D] dark:text-[#94A3B8] text-center mt-1">
                Outer boundary sum (not to scale)
              </p>
            </div>
          </div>
        )}

        {/* D. Distance Calculator */}
        {active === 'distance' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => { setDSys('wgs84'); setDA1('18.5142'); setDA2('73.8588'); setDB1('18.5204'); setDB2('73.8567'); setDRes(null); }}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${dSys === 'wgs84' ? 'bg-[#0C121D] dark:bg-[#0E7490] text-white' : 'bg-[#FAF6F0] dark:bg-[#111620] text-[#181411] dark:text-white'}`}
              >
                GPS Lat / Long (WGS84 Degrees)
              </button>
              <button
                type="button"
                onClick={() => { setDSys('local'); setDA1('500000'); setDA2('2046500'); setDB1('500120'); setDB2('2046590'); setDRes(null); }}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${dSys === 'local' ? 'bg-[#0C121D] dark:bg-[#0E7490] text-white' : 'bg-[#FAF6F0] dark:bg-[#111620] text-[#181411] dark:text-white'}`}
              >
                UTM / Local Grid (Metres)
              </button>
            </div>
            <p className="text-xs text-[#5B4B3D] dark:text-[#94A3B8]">
              {dSys === 'wgs84'
                ? 'Enter decimal latitude and longitude copied from Google Maps or a GPS receiver. Both points must use WGS84.'
                : 'Enter Easting and Northing in metres from the same UTM zone or local survey grid.'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div><label className={LABEL_CLS}>{dSys === 'wgs84' ? 'Point A Latitude' : 'Point A Easting (m)'}</label><input value={dA1} onChange={(e) => setDA1(e.target.value)} type="number" step="any" className={INPUT_CLS} /></div>
              <div><label className={LABEL_CLS}>{dSys === 'wgs84' ? 'Point A Longitude' : 'Point A Northing (m)'}</label><input value={dA2} onChange={(e) => setDA2(e.target.value)} type="number" step="any" className={INPUT_CLS} /></div>
              <div><label className={LABEL_CLS}>{dSys === 'wgs84' ? 'Point B Latitude' : 'Point B Easting (m)'}</label><input value={dB1} onChange={(e) => setDB1(e.target.value)} type="number" step="any" className={INPUT_CLS} /></div>
              <div><label className={LABEL_CLS}>{dSys === 'wgs84' ? 'Point B Longitude' : 'Point B Northing (m)'}</label><input value={dB2} onChange={(e) => setDB2(e.target.value)} type="number" step="any" className={INPUT_CLS} /></div>
            </div>
            {dErr && <p className="text-xs font-medium text-rose-700 dark:text-rose-400">{dErr}</p>}
            <ActionButtons
              onCalculate={runDistance}
              onExample={() => { setDSys('wgs84'); setDA1('18.5142'); setDA2('73.8588'); setDB1('18.5204'); setDB2('73.8567'); setDRes(null); }}
              onCopy={() => dRes !== null && copyText('dist', `Distance = ${fmt(dRes)} m (${fmt(dRes * 3.28084)} ft)`)}
              onReset={() => { setDA1(''); setDA2(''); setDB1(''); setDB2(''); setDRes(null); setDErr(''); }}
              canCopy={dRes !== null}
              copied={copiedKey === 'dist'}
            />
            {dRes !== null && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="rounded-xl bg-[#FAF6F0] dark:bg-[#111620] p-4"><p className="text-xs text-[#5B4B3D] dark:text-[#94A3B8]">Metres</p><p className="font-display text-2xl font-bold text-[#181411] dark:text-white tabular-nums">{fmt(dRes)} m</p></div>
                <div className="rounded-xl bg-[#FAF6F0] dark:bg-[#111620] p-4"><p className="text-xs text-[#5B4B3D] dark:text-[#94A3B8]">Feet</p><p className="font-display text-2xl font-bold text-[#181411] dark:text-white tabular-nums">{fmt(dRes * 3.28084)} ft</p></div>
                <div className="rounded-xl bg-[#FAF6F0] dark:bg-[#111620] p-4"><p className="text-xs text-[#5B4B3D] dark:text-[#94A3B8]">Kilometres</p><p className="font-display text-2xl font-bold text-[#181411] dark:text-white tabular-nums">{fmt(dRes / 1000, 4)} km</p></div>
              </div>
            )}
            <LearnHowItWorks
              plain="Never mix GPS latitude/longitude with UTM grid metres. This tool chooses the right earth-surface or flat-grid formula for the selected system."
              formula={dSys === 'wgs84' ? 'Haversine great-circle distance (R = 6,371,008.8 m)' : 'Distance = √((E2 − E1)² + (N2 − N1)²)'}
            />
          </div>
        )}

        {/* E. Land Slope */}
        {active === 'land-slope' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div><label className={LABEL_CLS}>Horizontal Distance</label><input value={slHoriz} onChange={(e) => setSlHoriz(e.target.value)} type="number" min="0" step="any" className={INPUT_CLS} /></div>
                <div><label className={LABEL_CLS}>Height Difference</label><input value={slHeight} onChange={(e) => setSlHeight(e.target.value)} type="number" step="any" className={INPUT_CLS} /></div>
                <div>
                  <label className={LABEL_CLS}>Unit</label>
                  <select value={slUnit} onChange={(e) => setSlUnit(e.target.value as LengthUnit)} className={INPUT_CLS}>
                    <option value="m">Metres (m)</option>
                    <option value="ft">Feet (ft)</option>
                    <option value="yd">Yards (yd)</option>
                  </select>
                </div>
              </div>
              {slErr && <p className="text-xs font-medium text-rose-700 dark:text-rose-400">{slErr}</p>}
              <ActionButtons
                onCalculate={runSlope}
                onExample={() => { setSlHoriz('40'); setSlHeight('3.2'); setSlUnit('m'); setSlRes(null); }}
                onCopy={() => slRes && copyText('slope', `Slope = ${slRes.pct.toFixed(2)}% | Ratio = ${slRes.ratio} | Angle = ${slRes.deg.toFixed(2)}°`)}
                onReset={() => { setSlHoriz(''); setSlHeight(''); setSlRes(null); setSlErr(''); }}
                canCopy={slRes !== null}
                copied={copiedKey === 'slope'}
              />
              {slRes && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  <div className="rounded-xl bg-[#FAF6F0] dark:bg-[#111620] p-4"><p className="text-xs text-[#5B4B3D] dark:text-[#94A3B8]">Slope Percentage</p><p className="font-display text-2xl font-bold text-[#181411] dark:text-white tabular-nums">{slRes.pct.toFixed(2)}%</p></div>
                  <div className="rounded-xl bg-[#FAF6F0] dark:bg-[#111620] p-4"><p className="text-xs text-[#5B4B3D] dark:text-[#94A3B8]">Gradient Ratio</p><p className="font-display text-2xl font-bold text-[#181411] dark:text-white tabular-nums">{slRes.ratio}</p></div>
                  <div className="rounded-xl bg-[#FAF6F0] dark:bg-[#111620] p-4"><p className="text-xs text-[#5B4B3D] dark:text-[#94A3B8]">Angle</p><p className="font-display text-2xl font-bold text-[#181411] dark:text-white tabular-nums">{slRes.deg.toFixed(2)}°</p></div>
                </div>
              )}
              <LearnHowItWorks
                plain="Slope shows how much the ground rises or falls over a horizontal run. A 5% slope means the land drops 5 units for every 100 units across."
                formula="Slope % = (Height Difference ÷ Horizontal Distance) × 100 · Ratio = 1 : (Horizontal ÷ Height)"
              />
            </div>
            <div className="lg:col-span-5 rounded-xl bg-[#FAF6F0] dark:bg-[#111620] p-4 flex flex-col items-center">
              <svg viewBox="0 0 240 140" className="w-full max-w-[240px]" aria-label="Slope rise and run diagram">
                <polygon points="30,110 210,110 210,45" fill="rgba(14,116,144,0.14)" stroke="#0E7490" strokeWidth="2.5" />
                <text x="120" y="128" textAnchor="middle" className="fill-current text-[#181411] dark:text-white text-[11px] font-semibold">Horizontal: {slHoriz || '—'} {slUnit}</text>
                <text x="218" y="82" className="fill-current text-[#8C6521] dark:text-[#38BDF8] text-[10px] font-semibold">Rise</text>
              </svg>
              <p className="text-[11px] text-[#5B4B3D] dark:text-[#94A3B8] text-center mt-1">Rise over horizontal run</p>
            </div>
          </div>
        )}

        {/* F. Map Scale */}
        {active === 'map-scale' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className={LABEL_CLS}>Distance Measured on Map (cm)</label><input value={msDist} onChange={(e) => setMsDist(e.target.value)} type="number" min="0" step="any" className={INPUT_CLS} /></div>
              <div><label className={LABEL_CLS}>Map Scale Denominator (1 : X)</label><input value={msScale} onChange={(e) => setMsScale(e.target.value)} type="number" min="0" step="any" className={INPUT_CLS} /></div>
            </div>
            {msErr && <p className="text-xs font-medium text-rose-700 dark:text-rose-400">{msErr}</p>}
            <ActionButtons
              onCalculate={runMapScale}
              onExample={() => { setMsDist('5'); setMsScale('1000'); setMsRes(null); }}
              onCopy={() => msRes !== null && copyText('map', `Actual Ground Distance = ${fmt(msRes)} m (${fmt(msRes * 3.28084)} ft)`)}
              onReset={() => { setMsDist(''); setMsScale(''); setMsRes(null); setMsErr(''); }}
              canCopy={msRes !== null}
              copied={copiedKey === 'map'}
            />
            {msRes !== null && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="rounded-xl bg-[#FAF6F0] dark:bg-[#111620] p-4"><p className="text-xs text-[#5B4B3D] dark:text-[#94A3B8]">Ground Distance (m)</p><p className="font-display text-2xl font-bold text-[#181411] dark:text-white tabular-nums">{fmt(msRes)} m</p></div>
                <div className="rounded-xl bg-[#FAF6F0] dark:bg-[#111620] p-4"><p className="text-xs text-[#5B4B3D] dark:text-[#94A3B8]">Ground Distance (ft)</p><p className="font-display text-2xl font-bold text-[#181411] dark:text-white tabular-nums">{fmt(msRes * 3.28084)} ft</p></div>
                <div className="rounded-xl bg-[#FAF6F0] dark:bg-[#111620] p-4"><p className="text-xs text-[#5B4B3D] dark:text-[#94A3B8]">Ground Distance (km)</p><p className="font-display text-2xl font-bold text-[#181411] dark:text-white tabular-nums">{fmt(msRes / 1000, 4)} km</p></div>
              </div>
            )}
            <LearnHowItWorks
              plain="On a 1:1000 village map or layout sheet, 1 centimetre on paper equals 1,000 centimetres (10 metres) on the ground."
              formula="Ground Distance (m) = (Map Distance in cm × Scale) ÷ 100"
            />
          </div>
        )}

        {/* G. Coordinate Converter */}
        {active === 'coordinate-converter' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div><label className={LABEL_CLS}>Latitude (WGS84 Decimal °)</label><input value={ccLat} onChange={(e) => setCcLat(e.target.value)} type="number" step="any" className={INPUT_CLS} /></div>
              <div><label className={LABEL_CLS}>Longitude (WGS84 Decimal °)</label><input value={ccLng} onChange={(e) => setCcLng(e.target.value)} type="number" step="any" className={INPUT_CLS} /></div>
              <div>
                <label className={LABEL_CLS}>Target Format</label>
                <select value={ccFormat} onChange={(e) => setCcFormat(e.target.value as 'dms' | 'ddm' | 'dd')} className={INPUT_CLS}>
                  <option value="dms">Degrees Minutes Seconds (DMS)</option>
                  <option value="ddm">Degrees Decimal Minutes (DDM)</option>
                  <option value="dd">Decimal Degrees (DD)</option>
                </select>
              </div>
            </div>
            {ccErr && <p className="text-xs font-medium text-rose-700 dark:text-rose-400">{ccErr}</p>}
            <ActionButtons
              onCalculate={runCoordConvert}
              onExample={() => { setCcLat('18.514200'); setCcLng('73.858800'); setCcFormat('dms'); setCcRes(null); }}
              onCopy={() => ccRes && copyText('coord', `Lat: ${ccRes.lat}, Lon: ${ccRes.lng}`)}
              onReset={() => { setCcLat(''); setCcLng(''); setCcRes(null); setCcErr(''); }}
              canCopy={ccRes !== null}
              copied={copiedKey === 'coord'}
            />
            {ccRes && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="rounded-xl bg-[#FAF6F0] dark:bg-[#111620] p-4"><p className="text-xs text-[#5B4B3D] dark:text-[#94A3B8]">Converted Latitude (WGS84)</p><p className="font-display text-xl font-bold text-[#181411] dark:text-white tabular-nums">{ccRes.lat}</p></div>
                <div className="rounded-xl bg-[#FAF6F0] dark:bg-[#111620] p-4"><p className="text-xs text-[#5B4B3D] dark:text-[#94A3B8]">Converted Longitude (WGS84)</p><p className="font-display text-xl font-bold text-[#181411] dark:text-white tabular-nums">{ccRes.lng}</p></div>
              </div>
            )}
            <LearnHowItWorks
              plain="Both source and converted coordinates stay in the WGS84 geographic reference system used by Google Maps and modern GNSS receivers."
              formula="Minutes = (Decimal part × 60) · Seconds = (Remaining fractional minutes × 60)"
            />
          </div>
        )}
      </div>
    </div>
  );
};
