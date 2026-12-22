import React, { useRef, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Move } from 'lucide-react';
import { SectionHeader } from '../ui/SectionHeader';

type DeliverableId = 'contour' | 'boundary' | 'level';

const TABS: { id: DeliverableId; label: string; desc: string }[] = [
  {
    id: 'contour',
    label: 'Contour Map',
    desc: 'Synthetic topographic plan showing index/intermediate contours, spot heights, grid ticks, and legend.',
  },
  {
    id: 'boundary',
    label: 'Boundary Plan',
    desc: 'Sample corner-to-corner bearings, side lengths, peg labels, north arrow, and area schedule.',
  },
  {
    id: 'level',
    label: 'Level Sheet',
    desc: 'Sample road longitudinal profile paired with a checked BS / IS / FS / HI / RL level-book excerpt.',
  },
];

const ContourSampleSVG: React.FC = () => (
  <svg viewBox="0 0 800 500" className="w-full h-full bg-[#FAF9F4]" aria-label="Sample Contour Map">
    <defs>
      <pattern id="sampleGrid" width="80" height="80" patternUnits="userSpaceOnUse">
        <path d="M 80 0 L 0 0 0 80" fill="none" stroke="#DCE4EC" strokeWidth="1" />
      </pattern>
    </defs>
    <rect x="20" y="20" width="760" height="460" fill="url(#sampleGrid)" stroke="#0B1F3A" strokeWidth="2.5" />
    {/* Outer title strip */}
    <rect x="560" y="360" width="220" height="120" fill="#FFFFFF" stroke="#0B1F3A" strokeWidth="1.5" />
    <text x="572" y="384" fontSize="13" fontWeight="700" fill="#0B1F3A" fontFamily="Space Grotesk, sans-serif">
      SR ASSOCIATES · SAMPLE
    </text>
    <text x="572" y="403" fontSize="10" fill="#4E6278" fontFamily="Inter, sans-serif">
      DWG: Topographic Contour Plan
    </text>
    <text x="572" y="420" fontSize="10" fill="#4E6278" fontFamily="Inter, sans-serif">
      Contour Interval: 0.50 m (Index 1.0 m)
    </text>
    <text x="572" y="438" fontSize="10" fill="#2E6F4E" fontFamily="Inter, sans-serif" fontWeight="600">
      Scale 1:500 · Illustrative only
    </text>
    <text x="572" y="462" fontSize="9.5" fill="#E85D04" fontFamily="Inter, sans-serif" fontWeight="700">
      NOT FOR OFFICIAL DEMARCATION
    </text>

    {/* Contour curves */}
    <g fill="none" stroke="#2E6F4E">
      <path d="M40 390 C160 280, 290 220, 420 245 S650 320, 760 190" strokeWidth="2" />
      <path d="M40 345 C165 235, 295 170, 430 195 S650 265, 760 140" strokeWidth="1.1" strokeDasharray="4 4" />
      <path d="M40 295 C175 185, 305 120, 440 145 S645 215, 760 95" strokeWidth="2" />
      <path d="M40 245 C180 140, 315 80, 450 105 S640 165, 760 55" strokeWidth="1.1" strokeDasharray="4 4" />
      <ellipse cx="290" cy="215" rx="115" ry="52" strokeWidth="2" />
      <ellipse cx="290" cy="215" rx="68" ry="30" strokeWidth="1.1" />
      <ellipse cx="290" cy="215" rx="30" ry="13" strokeWidth="1.6" />
    </g>

    {/* Contour elevation labels */}
    <g fontSize="9.5" fill="#1E5238" fontWeight="700" fontFamily="Inter, sans-serif">
      <text x="120" y="328">100.0</text>
      <text x="200" y="210">101.0</text>
      <text x="275" y="218">102.5</text>
      <text x="480" y="258">99.5</text>
      <text x="610" y="220">99.0</text>
    </g>

    {/* Plot outline */}
    <polygon
      points="95,380 145,105 565,85 620,315 350,435"
      fill="rgba(232,93,4,0.04)"
      stroke="#E85D04"
      strokeWidth="2.8"
    />

    {/* Spot heights */}
    {[
      [180, 290, '100.42'],
      [310, 155, '101.64'],
      [440, 185, '100.88'],
      [475, 305, '99.21'],
      [255, 355, '99.78'],
    ].map(([x, y, val]) => (
      <g key={val as string} transform={`translate(${x},${y})`}>
        <path d="M-4,0 L4,0 M0,-4 L0,4" stroke="#0B1F3A" strokeWidth="1.4" />
        <text x="6" y="3" fontSize="9" fill="#0B1F3A" fontFamily="Inter, sans-serif">
          {val}
        </text>
      </g>
    ))}

    {/* Diagonal SAMPLE watermark */}
    <text
      x="400"
      y="270"
      textAnchor="middle"
      transform="rotate(-24 400 270)"
      fontSize="82"
      fontWeight="700"
      fill="#0B1F3A"
      fillOpacity="0.075"
      fontFamily="Space Grotesk, sans-serif"
      letterSpacing="12"
    >
      SAMPLE
    </text>
  </svg>
);

const BoundarySampleSVG: React.FC = () => (
  <svg viewBox="0 0 800 500" className="w-full h-full bg-[#FAF9F4]" aria-label="Sample Boundary Plan">
    <rect x="20" y="20" width="760" height="460" fill="#FFFFFF" stroke="#0B1F3A" strokeWidth="2.5" />
    {/* Polygon */}
    <polygon
      points="120,380 185,95 515,85 565,335 340,425"
      fill="rgba(46,111,78,0.08)"
      stroke="#0B1F3A"
      strokeWidth="3"
    />
    {/* Peg corners */}
    {[
      [120, 380, 'P1', '1000.00, 1000.00'],
      [185, 95, 'P2', '1006.80, 1031.20'],
      [515, 85, 'P3', '1041.40, 1032.30'],
      [565, 335, 'P4', '1046.90, 1005.10'],
      [340, 425, 'P5', '1023.10, 995.20'],
    ].map(([x, y, id, coord]) => (
      <g key={id as string}>
        <circle cx={x as number} cy={y as number} r="7" fill="#E85D04" stroke="#0B1F3A" strokeWidth="1.5" />
        <text
          x={(x as number) + 11}
          y={(y as number) - 4}
          fontSize="12"
          fontWeight="700"
          fill="#0B1F3A"
          fontFamily="Space Grotesk, sans-serif"
        >
          {id}
        </text>
        <text x={(x as number) + 11} y={(y as number) + 9} fontSize="8.5" fill="#4E6278" fontFamily="Inter, sans-serif">
          ({coord})
        </text>
      </g>
    ))}

    {/* Side lengths */}
    <g fontSize="11" fontWeight="700" fill="#E85D04" fontFamily="Inter, sans-serif" textAnchor="middle">
      <text x="130" y="238" transform="rotate(-77 130 238)">31.92 m · 012°18'</text>
      <text x="350" y="76">34.62 m · 088°10'</text>
      <text x="562" y="212" transform="rotate(79 562 212)">27.75 m · 168°34'</text>
      <text x="458" y="395" transform="rotate(-22 458 395)">25.78 m · 247°24'</text>
      <text x="225" y="420" transform="rotate(11 225 420)">23.59 m · 281°44'</text>
    </g>

    {/* Area Schedule Table */}
    <rect x="575" y="330" width="190" height="135" fill="#F7F6F1" stroke="#0B1F3A" strokeWidth="1.5" />
    <rect x="575" y="330" width="190" height="26" fill="#0B1F3A" />
    <text x="586" y="347" fontSize="11" fontWeight="700" fill="#F7F6F1" fontFamily="Space Grotesk, sans-serif">
      AREA SUMMARY (SAMPLE)
    </text>
    <g fontSize="10.5" fill="#112236" fontFamily="Inter, sans-serif">
      <text x="586" y="376">Area (sq m): 1,098.40</text>
      <text x="586" y="396">Area (sq ft): 11,823.08</text>
      <text x="586" y="416">Area (guntha): 10.86</text>
      <text x="586" y="436">Perimeter: 143.66 m</text>
      <text x="586" y="454" fontSize="8.5" fill="#E85D04" fontWeight="700">
        SYNTHETIC PREVIEW ONLY
      </text>
    </g>

    <text
      x="380"
      y="270"
      textAnchor="middle"
      transform="rotate(-24 380 270)"
      fontSize="82"
      fontWeight="700"
      fill="#0B1F3A"
      fillOpacity="0.07"
      fontFamily="Space Grotesk, sans-serif"
      letterSpacing="12"
    >
      SAMPLE
    </text>
  </svg>
);

const LevelSampleSVG: React.FC = () => (
  <svg viewBox="0 0 800 500" className="w-full h-full bg-[#FAF9F4]" aria-label="Sample Level Sheet">
    <rect x="20" y="20" width="760" height="460" fill="#FFFFFF" stroke="#0B1F3A" strokeWidth="2.5" />
    <text x="45" y="54" fontSize="16" fontWeight="700" fill="#0B1F3A" fontFamily="Space Grotesk, sans-serif">
      LONGITUDINAL SECTION (L-SECTION) &amp; LEVEL BOOK — SAMPLE
    </text>
    <text x="45" y="72" fontSize="10.5" fill="#4E6278" fontFamily="Inter, sans-serif">
      Datum RL = 98.000 m · Assumed BM-01 = 100.000 m · Synthetic example
    </text>

    {/* Profile chart */}
    <rect x="45" y="95" width="710" height="175" fill="#F7F6F1" stroke="#CBD5E1" strokeWidth="1" />
    <line x1="45" y1="220" x2="755" y2="220" stroke="#94A3B8" strokeDasharray="4 4" />
    <line x1="45" y1="160" x2="755" y2="160" stroke="#94A3B8" strokeDasharray="4 4" />
    {/* Ground profile */}
    <polyline
      points="75,168 195,152 315,174 435,190 555,180 675,204"
      fill="none"
      stroke="#2E6F4E"
      strokeWidth="3"
    />
    {/* Proposed formation line */}
    <line x1="75" y1="162" x2="675" y2="196" stroke="#E85D04" strokeWidth="2" strokeDasharray="8 4" />
    {[
      [75, 168, '0+00'],
      [195, 152, '0+20'],
      [315, 174, '0+40'],
      [435, 190, '0+60'],
      [555, 180, '0+80'],
      [675, 204, '1+00'],
    ].map(([x, y, ch]) => (
      <g key={ch as string}>
        <line x1={x as number} y1={y as number} x2={x as number} y2="270" stroke="#0B1F3A" strokeOpacity="0.2" />
        <circle cx={x as number} cy={y as number} r="4.5" fill="#2E6F4E" />
        <text x={x as number} y="262" textAnchor="middle" fontSize="9.5" fill="#0B1F3A" fontFamily="Inter, sans-serif">
          CH {ch}
        </text>
      </g>
    ))}

    {/* Table */}
    <rect x="45" y="290" width="710" height="30" fill="#0B1F3A" />
    <g fontSize="10.5" fontWeight="700" fill="#F7F6F1" fontFamily="Space Grotesk, sans-serif">
      <text x="60" y="310">STATION</text>
      <text x="175" y="310">BS (m)</text>
      <text x="275" y="310">IS (m)</text>
      <text x="375" y="310">FS (m)</text>
      <text x="475" y="310">HI (m)</text>
      <text x="580" y="310">RL (m)</text>
      <text x="670" y="310">REMARK</text>
    </g>
    {[
      ['BM-01', '1.420', '—', '—', '101.420', '100.000', 'Bench Mark'],
      ['CH 0+20', '—', '1.185', '—', '101.420', '100.235', 'Centerline'],
      ['CH 0+40', '—', '1.510', '—', '101.420', '99.910', 'Centerline'],
      ['CH 0+60', '—', '1.780', '—', '101.420', '99.640', 'Drain dip'],
      ['CH 1+00', '—', '—', '2.015', '101.420', '99.405', 'End TBM'],
    ].map((row, idx) => (
      <g key={row[0]} fontSize="10.5" fill="#112236" fontFamily="Inter, sans-serif">
        <rect
          x="45"
          y={320 + idx * 28}
          width="710"
          height="28"
          fill={idx % 2 === 0 ? '#FFFFFF' : '#F7F6F1'}
          stroke="#E2E8F0"
        />
        <text x="60" y={339 + idx * 28} fontWeight="700">{row[0]}</text>
        <text x="175" y={339 + idx * 28}>{row[1]}</text>
        <text x="275" y={339 + idx * 28}>{row[2]}</text>
        <text x="375" y={339 + idx * 28}>{row[3]}</text>
        <text x="475" y={339 + idx * 28}>{row[4]}</text>
        <text x="580" y={339 + idx * 28} fontWeight="700" fill="#2E6F4E">{row[5]}</text>
        <text x="670" y={339 + idx * 28} fill="#4E6278">{row[6]}</text>
      </g>
    ))}

    <text
      x="400"
      y="270"
      textAnchor="middle"
      transform="rotate(-24 400 270)"
      fontSize="82"
      fontWeight="700"
      fill="#0B1F3A"
      fillOpacity="0.07"
      fontFamily="Space Grotesk, sans-serif"
      letterSpacing="12"
    >
      SAMPLE
    </text>
  </svg>
);

export const DeliverablesSection: React.FC = () => {
  const [active, setActive] = useState<DeliverableId>('contour');
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const activeTab = TABS.find((t) => t.id === active) || TABS[0];

  const resetView = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    setOffset({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  return (
    <section id="deliverables" className="bg-paper-pure border-t border-gridline py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow="06 // Sample Deliverables"
          title="See the kind of drawings you receive."
          subtitle="Zoom and pan each synthetic sample sheet. Final drawings are tailored to your plot size, required contour interval, and format (PDF / CAD-DXF)."
        />

        {/* Sheet selector + zoom controls */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
          <div role="tablist" aria-label="Sample drawings" className="flex flex-wrap gap-2">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active === t.id}
                onClick={() => {
                  setActive(t.id);
                  resetView();
                }}
                className={`rounded-md border px-4 py-2 text-sm font-semibold transition-colors ${
                  active === t.id
                    ? 'border-navy bg-navy text-paper'
                    : 'border-gridline bg-paper text-navy hover:border-navy'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-sm bg-peg-pale border border-peg/35 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-peg">
              Sample Preview
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.35).toFixed(2))))}
              className="inline-flex h-9 w-9 items-center justify-center rounded border border-gridline bg-paper text-navy hover:border-navy"
              aria-label="Zoom out sample drawing"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold tabular-nums text-navy w-11 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.75, Number((z + 0.35).toFixed(2))))}
              className="inline-flex h-9 w-9 items-center justify-center rounded border border-gridline bg-paper text-navy hover:border-navy"
              aria-label="Zoom in sample drawing"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={resetView}
              className="inline-flex h-9 w-9 items-center justify-center rounded border border-gridline bg-paper text-navy hover:border-navy"
              aria-label="Reset zoom and pan"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`relative overflow-hidden rounded-lg border border-gridline bg-paper-warm aspect-[16/10] shadow-sheet select-none ${
            zoom > 1 ? 'cursor-grab active:cursor-grabbing canvas-interactive' : 'canvas-scroll-safe'
          }`}
        >
          <div
            className="w-full h-full transition-transform duration-150 origin-center"
            style={{
              transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
            }}
          >
            {active === 'contour' && <ContourSampleSVG />}
            {active === 'boundary' && <BoundarySampleSVG />}
            {active === 'level' && <LevelSampleSVG />}
          </div>

          {zoom > 1 && (
            <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-sm bg-navy/85 text-paper px-2.5 py-1 text-[11px] font-medium">
              <Move className="w-3.5 h-3.5" /> Drag to pan
            </span>
          )}
        </div>

        <p className="mt-3 text-xs text-ink-subtle">{activeTab.desc}</p>
      </div>
    </section>
  );
};
