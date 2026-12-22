import React, { useState } from 'react';
import { Undo2, Trash2, Plus } from 'lucide-react';
import {
  distance2D,
  polygonArea,
  polygonPerimeter,
  bearingDeg,
  formatDMS,
  type Point2D,
} from '../../lib/geometry';
import { convertArea, formatArea } from '../../lib/units';

const DEFAULT_PLOT: Point2D[] = [
  { x: 10, y: 12 },
  { x: 42, y: 10 },
  { x: 48, y: 38 },
  { x: 16, y: 42 },
];

export const AreaCalculator: React.FC = () => {
  const [points, setPoints] = useState<Point2D[]>(DEFAULT_PLOT);
  const [inputX, setInputX] = useState('');
  const [inputY, setInputY] = useState('');

  const areaSqm = polygonArea(points);
  const perimeterM = polygonPerimeter(points);

  const svgWidth = 420;
  const svgHeight = 290;
  const scale = 6.2; // 1 metre -> 6.2 px (max ~67m × 46m)
  const padX = 28;
  const padY = 20;

  const toSvg = (p: Point2D) => ({
    x: padX + p.x * scale,
    y: svgHeight - padY - p.y * scale,
  });

  const handleCanvasClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * svgWidth;
    const sy = ((e.clientY - rect.top) / rect.height) * svgHeight;
    const xm = Math.max(0, Math.min(60, Math.round(((sx - padX) / scale) * 10) / 10));
    const ym = Math.max(0, Math.min(40, Math.round(((svgHeight - padY - sy) / scale) * 10) / 10));
    setPoints((prev) => [...prev, { x: xm, y: ym }]);
  };

  const addTypedPoint = (e: React.FormEvent) => {
    e.preventDefault();
    const x = Number(inputX);
    const y = Number(inputY);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    setPoints((prev) => [...prev, { x, y }]);
    setInputX('');
    setInputY('');
  };

  const polyStr = points
    .map((p) => {
      const sp = toSvg(p);
      return `${sp.x.toFixed(1)},${sp.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span>Click on the coordinate sheet to add boundary corners (in metres)</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPoints((p) => p.slice(0, -1))}
              disabled={points.length === 0}
              className="inline-flex items-center gap-1 rounded border border-gridline bg-paper-pure px-2.5 py-1 text-xs font-semibold text-navy hover:border-navy disabled:opacity-40"
            >
              <Undo2 className="w-3.5 h-3.5" /> Undo
            </button>
            <button
              type="button"
              onClick={() => setPoints([])}
              disabled={points.length === 0}
              className="inline-flex items-center gap-1 rounded border border-gridline bg-paper-pure px-2.5 py-1 text-xs font-semibold text-peg hover:border-peg disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear
            </button>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          onClick={handleCanvasClick}
          className="w-full rounded-md border border-gridline bg-paper-pure cursor-crosshair select-none"
          role="application"
          aria-label="Interactive area calculator grid — click to plot polygon corners in metres"
        >
          <defs>
            <pattern id="areaCalcGrid" width={scale * 5} height={scale * 5} patternUnits="userSpaceOnUse">
              <path
                d={`M ${scale * 5} 0 L 0 0 0 ${scale * 5}`}
                fill="none"
                stroke="#E4EBF1"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width={svgWidth} height={svgHeight} fill="url(#areaCalcGrid)" />

          {/* Filled polygon */}
          {points.length >= 3 && (
            <polygon
              points={polyStr}
              fill="rgba(46,111,78,0.18)"
              stroke="#E85D04"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          )}
          {points.length === 2 && (
            <polyline points={polyStr} fill="none" stroke="#E85D04" strokeWidth="2.5" />
          )}

          {/* Side lengths */}
          {points.length >= 2 &&
            points.map((a, i) => {
              if (points.length === 2 && i === 1) return null;
              const b = points[(i + 1) % points.length];
              const sa = toSvg(a);
              const sb = toSvg(b);
              const len = distance2D(a, b);
              return (
                <text
                  key={`len-${i}`}
                  x={(sa.x + sb.x) / 2}
                  y={(sa.y + sb.y) / 2 - 5}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fill="#0B1F3A"
                  fontFamily="Inter, sans-serif"
                >
                  {len.toFixed(1)}m
                </text>
              );
            })}

          {/* Corner pins */}
          {points.map((p, i) => {
            const sp = toSvg(p);
            return (
              <g key={`pt-${i}`}>
                <circle cx={sp.x} cy={sp.y} r="6" fill="#E85D04" stroke="#FFFFFF" strokeWidth="2" />
                <text
                  x={sp.x + 8}
                  y={sp.y - 6}
                  fontSize="10"
                  fontWeight="700"
                  fill="#0B1F3A"
                  fontFamily="Space Grotesk, sans-serif"
                >
                  P{i + 1}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Manual coordinate entry */}
        <form onSubmit={addTypedPoint} className="flex flex-wrap items-end gap-2">
          <label className="text-xs text-ink-muted flex-1 min-w-[100px]">
            East X (m)
            <input
              type="number"
              step="0.1"
              value={inputX}
              onChange={(e) => setInputX(e.target.value)}
              placeholder="e.g. 25"
              className="mt-1 w-full rounded-md border border-gridline bg-paper-pure px-3 py-2 text-sm text-navy tabular-nums"
            />
          </label>
          <label className="text-xs text-ink-muted flex-1 min-w-[100px]">
            North Y (m)
            <input
              type="number"
              step="0.1"
              value={inputY}
              onChange={(e) => setInputY(e.target.value)}
              placeholder="e.g. 30"
              className="mt-1 w-full rounded-md border border-gridline bg-paper-pure px-3 py-2 text-sm text-navy tabular-nums"
            />
          </label>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-md bg-navy px-4 py-2 text-sm font-semibold text-paper hover:bg-navy-soft transition-colors"
          >
            <Plus className="w-4 h-4" /> Add Point
          </button>
        </form>
      </div>

      {/* Results & point table */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-md bg-navy text-paper p-5 space-y-3 tabular-nums">
          <p className="font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-[#72E1A5]">
            Computed Plot Area (Shoelace Method)
          </p>
          <p className="font-display text-3xl font-bold text-paper">
            {formatArea(areaSqm, 'sqm')} <span className="text-base font-medium text-paper/70">sq m</span>
          </p>
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-paper/15 text-xs">
            <div>
              <span className="text-paper/60 block">Square Feet</span>
              <strong className="text-sm text-paper">{formatArea(convertArea(areaSqm, 'sqm', 'sqft'), 'sqft')}</strong>
            </div>
            <div>
              <span className="text-paper/60 block">Guntha (1,089 sq ft)</span>
              <strong className="text-sm text-peg">{formatArea(convertArea(areaSqm, 'sqm', 'guntha'), 'guntha')}</strong>
            </div>
            <div>
              <span className="text-paper/60 block">Acre</span>
              <strong className="text-sm text-paper">{formatArea(convertArea(areaSqm, 'sqm', 'acre'), 'acre')}</strong>
            </div>
            <div>
              <span className="text-paper/60 block">Perimeter</span>
              <strong className="text-sm text-paper">{perimeterM.toFixed(2)} m</strong>
            </div>
          </div>
        </div>

        {/* Corner table */}
        <div className="rounded-md border border-gridline bg-paper-pure overflow-x-auto max-h-56">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-paper-warm text-ink-muted font-display uppercase tracking-wider sticky top-0">
              <tr>
                <th className="px-3 py-2">Pt</th>
                <th className="px-3 py-2">E (m)</th>
                <th className="px-3 py-2">N (m)</th>
                <th className="px-3 py-2">Next Bearing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gridline text-ink">
              {points.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-4 text-center text-ink-subtle">
                    Click the grid or enter coordinates to start.
                  </td>
                </tr>
              ) : (
                points.map((p, i) => {
                  const next = points[(i + 1) % points.length];
                  return (
                    <tr key={i}>
                      <td className="px-3 py-1.5 font-bold text-navy">P{i + 1}</td>
                      <td className="px-3 py-1.5">{p.x.toFixed(1)}</td>
                      <td className="px-3 py-1.5">{p.y.toFixed(1)}</td>
                      <td className="px-3 py-1.5 text-ink-muted">
                        {points.length >= 2 ? formatDMS(bearingDeg(p, next)) : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
