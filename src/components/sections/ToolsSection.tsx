import React, { useState } from 'react';
import { Calculator, ArrowLeftRight } from 'lucide-react';
import { SectionHeader } from '../ui/SectionHeader';
import { AreaCalculator } from '../tools/AreaCalculator';
import { UnitConverter } from '../tools/UnitConverter';

type ToolTab = 'area' | 'convert';

export const ToolsSection: React.FC = () => {
  const [tab, setTab] = useState<ToolTab>('area');

  return (
    <section id="tools" className="bg-paper-warm py-14 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow="Landowner & Engineer Tools"
          title="Measure & convert land area."
          subtitle="All calculations run directly in your browser. Unit conversions use 1 guntha = 1,089 sq ft (40 guntha = 1 acre)."
        />

        <div role="tablist" aria-label="Survey tools" className="flex flex-wrap gap-2 mb-6">
          {[
            { id: 'area' as ToolTab, label: 'Area Calculator', icon: Calculator },
            { id: 'convert' as ToolTab, label: 'Unit Converter', icon: ArrowLeftRight },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-md border px-4 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? 'border-navy bg-navy text-paper'
                    : 'border-gridline bg-paper-pure text-navy hover:border-navy'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-peg' : 'text-contour'}`} />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="border border-gridline bg-paper rounded-lg p-5 sm:p-7 shadow-sheet">
          {tab === 'area' && <AreaCalculator />}
          {tab === 'convert' && <UnitConverter />}
        </div>
      </div>
    </section>
  );
};
