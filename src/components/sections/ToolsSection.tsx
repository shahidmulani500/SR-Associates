import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Calculator,
  Compass,
  Grid,
  MapPin,
  Mountain,
  Ruler,
  Triangle,
} from 'lucide-react';
import { SectionHeader } from '../ui/SectionHeader';
import { SimpleSurveyTools } from '../tools/SimpleSurveyTools';
import { AreaCalculator } from '../tools/AreaCalculator';
import { UnitConverter } from '../tools/UnitConverter';
import { PrismCoordinateCalculator } from '../tools/PrismCoordinateCalculator';
import { SurveyingToolsSuite, type SuiteToolId } from '../tools/SurveyingToolsSuite';

type ToolCategory = 'distance' | 'land' | 'levelling';
type ToolId = 'area' | 'convert' | 'prism' | SuiteToolId;

const CATEGORIES: Array<{
  id: ToolCategory;
  label: string;
  icon: React.ElementType;
  tools: Array<{ id: ToolId; label: string }>;
}> = [
  {
    id: 'distance',
    label: 'Distance & Coordinate',
    icon: Compass,
    tools: [
      { id: 'distance', label: '1. Distance Calculator' },
      { id: 'coord-distance', label: '2. Coordinate Distance' },
      { id: 'prism', label: '3. Prism Distance' },
      { id: 'bearing', label: '4. Bearing & Azimuth' },
      { id: 'coord-format', label: '5. Coordinate Format' },
    ],
  },
  {
    id: 'land',
    label: 'Land Measurement',
    icon: Grid,
    tools: [
      { id: 'area', label: '6. Land Area' },
      { id: 'polygon-area', label: '7. Polygon Area' },
      { id: 'perimeter', label: '8. Boundary Perimeter' },
      { id: 'convert', label: '9. Unit Converter' },
      { id: 'map-scale', label: '10. Map Scale' },
    ],
  },
  {
    id: 'levelling',
    label: 'Surveying & Levelling',
    icon: Mountain,
    tools: [
      { id: 'slope', label: '11. Slope & Gradient' },
      { id: 'elevation', label: '12. Elevation Difference' },
      { id: 'contour', label: '13. Contour Interval' },
      { id: 'traverse', label: '14. Traverse Calculator' },
      { id: 'hi-levelling', label: '15. Height of Instrument' },
    ],
  },
];

export const ToolsSection: React.FC = () => {
  const [mode, setMode] = useState<'simple' | 'advanced'>('simple');
  const [category, setCategory] = useState<ToolCategory>('distance');
  const [activeTool, setActiveTool] = useState<ToolId>('prism');

  const currentCategory = CATEGORIES.find((c) => c.id === category) || CATEGORIES[0];

  const handleCategoryChange = (cat: ToolCategory) => {
    setCategory(cat);
    const first = CATEGORIES.find((c) => c.id === cat)?.tools[0];
    if (first) setActiveTool(first.id);
  };

  return (
    <section
      id="tools"
      className="bg-[#FDF1E6]/55 dark:bg-[#050505] py-16 lg:py-20 border-b border-[#EAD8C5] dark:border-[#1E2532] transition-colors duration-200"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <SectionHeader
            eyebrow={mode === 'simple' ? 'Simple Landowner Tools' : 'Advanced Field Suite'}
            title={mode === 'simple' ? 'Simple Survey Tools' : 'Full 15-Tool Surveying Suite'}
            subtitle={
              mode === 'simple'
                ? 'Practical calculators explained in everyday language. Measure plot area, convert Guntha/Acre/Sq Ft, check boundary length, slope, map scale, and coordinates.'
                : 'Technical calculators for engineers and field surveyors (1 Guntha = 1,089 sq ft, 40 Guntha = 1 Acre, 1 Hectare = 10,000 m²).'
            }
          />

          <div
            role="tablist"
            aria-label="Calculator complexity mode"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#0B0E14] border border-[#EAD8C5] dark:border-[#1E2532] shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'simple'}
              onClick={() => setMode('simple')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                mode === 'simple'
                  ? 'bg-[#0C121D] dark:bg-[#0E7490] text-white'
                  : 'text-[#5B4B3D] dark:text-[#94A3B8] hover:text-[#181411] dark:hover:text-white'
              }`}
            >
              Simple Tools (7)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'advanced'}
              onClick={() => setMode('advanced')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                mode === 'advanced'
                  ? 'bg-[#0C121D] dark:bg-[#0E7490] text-white'
                  : 'text-[#5B4B3D] dark:text-[#94A3B8] hover:text-[#181411] dark:hover:text-white'
              }`}
            >
              Advanced Suite (15)
            </button>
          </div>
        </div>

        {mode === 'simple' ? (
          <SimpleSurveyTools />
        ) : (
          <div className="space-y-6">
            <div role="tablist" aria-label="Tool categories" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const active = cat.id === category;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleCategoryChange(cat.id)}
                    className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors ${
                      active
                        ? 'border-[#0C121D] dark:border-[#0E7490] bg-[#0C121D] dark:bg-[#0E7490] text-white'
                        : 'border-[#EAD8C5] dark:border-[#1E2532] bg-white dark:bg-[#0B0E14] text-[#181411] dark:text-white hover:border-[#C48A3A]'
                    }`}
                  >
                    <Icon
                      className={`w-5 h-5 shrink-0 ${active ? 'text-[#38BDF8]' : 'text-[#8C6521] dark:text-[#38BDF8]'}`}
                      data-keep-color={active ? 'true' : undefined}
                    />
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold truncate">{cat.label}</p>
                      <p className={`text-[11px] ${active ? 'text-white/75' : 'text-[#5B4B3D] dark:text-[#94A3B8]'}`}>
                        {cat.tools.length} Tools
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2">
              {currentCategory.tools.map((t) => {
                const isSelected = activeTool === t.id;
                const Icon =
                  t.id === 'area'
                    ? Calculator
                    : t.id === 'convert'
                    ? ArrowLeftRight
                    : t.id === 'prism'
                    ? Triangle
                    : t.id === 'coord-distance'
                    ? MapPin
                    : Ruler;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTool(t.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'border-[#0E7490] bg-[#FAF6F0] dark:bg-[#0E7490]/20 text-[#181411] dark:text-white'
                        : 'border-[#EAD8C5] dark:border-[#1E2532] bg-white dark:bg-[#0B0E14] text-[#5B4B3D] dark:text-[#CBD5E1]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0 text-[#8C6521] dark:text-[#38BDF8]" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#1E2532] bg-white dark:bg-[#0B0E14] p-5 sm:p-7 shadow-sm">
              {activeTool === 'area' && <AreaCalculator />}
              {activeTool === 'convert' && <UnitConverter />}
              {activeTool === 'prism' && <PrismCoordinateCalculator />}
              {activeTool !== 'area' && activeTool !== 'convert' && activeTool !== 'prism' && (
                <SurveyingToolsSuite toolId={activeTool} />
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
