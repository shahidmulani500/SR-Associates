import React, { useState } from 'react';
import { AREA_UNITS, convertArea, formatArea, type AreaUnit } from '../../lib/units';

export const UnitConverter: React.FC = () => {
  const [valueStr, setValueStr] = useState('10');
  const [fromUnit, setFromUnit] = useState<AreaUnit>('guntha');

  const numericValue = Math.max(0, Number(valueStr) || 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
        <label className="sm:col-span-5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
          Enter Land Area
          <input
            type="number"
            min="0"
            step="any"
            value={valueStr}
            onChange={(e) => setValueStr(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-gridline bg-paper-pure px-4 py-3 font-display text-2xl font-bold text-navy tabular-nums"
          />
        </label>

        <label className="sm:col-span-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
          From Unit
          <select
            value={fromUnit}
            onChange={(e) => setFromUnit(e.target.value as AreaUnit)}
            className="mt-1.5 w-full rounded-md border border-gridline bg-paper-pure px-4 py-3.5 text-sm font-semibold text-navy"
          >
            {AREA_UNITS.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label} ({u.shortLabel})
              </option>
            ))}
          </select>
        </label>

        <div className="sm:col-span-3 flex flex-wrap gap-1.5">
          {[1, 5, 10, 40].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setValueStr(String(preset))}
              className="rounded border border-gridline bg-paper-pure px-3 py-2 text-xs font-semibold text-navy hover:border-peg hover:text-peg transition-colors tabular-nums"
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {/* Ruled conversion table */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 border border-gridline divide-y sm:divide-y-0 sm:divide-x divide-gridline bg-paper-pure">
        {AREA_UNITS.map((u) => {
          const converted = convertArea(numericValue, fromUnit, u.id);
          const isSource = u.id === fromUnit;
          return (
            <div
              key={u.id}
              className={`p-5 ${isSource ? 'bg-navy text-paper' : 'bg-paper-pure text-navy'}`}
            >
              <p
                className={`text-[11px] font-display font-semibold uppercase tracking-[0.14em] ${
                  isSource ? 'text-peg' : 'text-contour'
                }`}
              >
                {u.label}
              </p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums break-all">
                {formatArea(converted, u.id)}
              </p>
              <p className={`text-[11px] mt-1 ${isSource ? 'text-paper/65' : 'text-ink-subtle'}`}>
                {u.shortLabel} {u.note ? `· ${u.note}` : ''}
              </p>
            </div>
          );
        })}
      </div>

      <p className="text-xs text-ink-subtle leading-relaxed">
        Standard reference used: <strong>1 guntha = 1,089 sq ft (≈ 101.17 sq m)</strong> ·{' '}
        <strong>40 guntha = 1 acre = 43,560 sq ft</strong> ·{' '}
        <strong>1 hectare = 10,000 sq m ≈ 2.471 acre</strong>. Regional land conventions can be
        adjusted in <code>src/lib/units.ts</code>.
      </p>
    </div>
  );
};
