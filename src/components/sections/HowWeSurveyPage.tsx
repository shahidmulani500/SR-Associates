import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { SectionHeader } from '../ui/SectionHeader';

interface ProcessStep {
  number: string;
  title: string;
  caption: string;
  detail: string;
  image: string;
  imageAlt: string;
  sourceNote: string;
}

const STEPS: ProcessStep[] = [
  {
    number: '01',
    title: 'Site Visit',
    caption: 'We walk the plot first to spot corners, slopes, trees, walls, and obstacles.',
    detail:
      'Before setting any tripod, the team checks access, existing fencing, neighbouring boundaries, and clear lines of sight to plan the safest setup.',
    image: '/images/step-1-site-visit.jpg',
    imageAlt: 'Two land surveyors inspecting an open plot and marking corner pegs during site visit',
    sourceNote: 'Illustration: Site visit & walk-through',
  },
  {
    number: '02',
    title: 'Setup',
    caption: 'The tripod is centered tightly over a control peg and levelled to within seconds of arc.',
    detail:
      'Using the optical plummet, circular bubble, and three foot screws, the Total Station or Auto Level sits dead plumb over the station before the first shot.',
    image: '/images/step-2-setup.jpg',
    imageAlt: 'Total Station mounted on tripod and levelled over an orange ground survey peg',
    sourceNote: 'Illustration: Instrument setup & levelling',
  },
  {
    number: '03',
    title: 'Measurement',
    caption: 'Sightlines hit the prism or staff to record angles, slope distance, and elevation.',
    detail:
      'Boundary bends, trees, road edges, walls, and spot heights are captured systematically so nothing critical is left guessed between corners.',
    image: '/images/step-3-measurement.jpg',
    imageAlt: 'Surveyor aiming Total Station toward field assistant holding red-and-white prism pole',
    sourceNote: 'Illustration: Angle, distance & elevation shots',
  },
  {
    number: '04',
    title: 'Processing',
    caption: 'Field coordinates are reduced, checked for closure, and turned into contours.',
    detail:
      'Raw shots move from the data collector into survey software where bearings, distances, level-book totals, and triangulation (TIN) surfaces are verified.',
    image: '/images/step-4-processing.jpg',
    imageAlt: 'Engineer desk with laptop displaying CAD contour map and boundary coordinates',
    sourceNote: 'Illustration: Coordinate reduction & CAD processing',
  },
  {
    number: '05',
    title: 'Final Drawing',
    caption: 'Clean contours, boundary dimensions, area tables, and spot levels — ready to use.',
    detail:
      'You receive a clear drawing sheet with north arrow, scale, peg schedule, and area summary in PDF (and CAD/DXF when required).',
    image: '/images/step-5-final-drawing.jpg',
    imageAlt: 'Printed topographic contour and boundary survey drawing unrolled on drafting table',
    sourceNote: 'Illustration: Final CAD drawing handover',
  },
];

export const HowWeSurveyPage: React.FC = () => {
  const [activeIdx, setActiveIdx] = useState(0);
  const current = STEPS[activeIdx];

  return (
    <section className="bg-paper-pure py-14 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow="Field to Drawing"
          title="Five clear steps from raw land to final plan."
          subtitle="Select any stage below to see how our field team turns physical ground into coordinates, contours, and a usable drawing."
        />

        <div className="flex flex-wrap gap-2 mb-8" role="tablist" aria-label="Survey steps">
          {STEPS.map((s, idx) => {
            const active = idx === activeIdx;
            return (
              <button
                key={s.number}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveIdx(idx)}
                className={`inline-flex items-center gap-2 rounded-md border px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors ${
                  active
                    ? 'border-navy bg-navy text-paper'
                    : 'border-gridline bg-paper text-ink-muted hover:border-navy hover:text-navy'
                }`}
              >
                <span className={`tabular-nums ${active ? 'text-peg' : 'text-contour'}`}>
                  {s.number}
                </span>
                <span>{s.title}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center border border-gridline bg-paper rounded-lg p-6 sm:p-8 shadow-sheet">
          <div className="lg:col-span-6">
            <div className="aspect-[4/3] w-full overflow-hidden rounded-md border border-gridline bg-paper-warm">
              <img
                src={current.image}
                alt={current.imageAlt}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
            <p className="mt-2 text-[11px] text-ink-subtle">{current.sourceNote}</p>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <span className="inline-block font-display text-xs font-bold uppercase tracking-[0.18em] text-peg tabular-nums">
              Step {current.number} / 05
            </span>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-navy">
              {current.title}
            </h3>
            <p className="text-base font-medium text-ink leading-relaxed">{current.caption}</p>
            <p className="text-sm text-ink-muted leading-relaxed">{current.detail}</p>

            <div className="pt-4 flex flex-wrap gap-3">
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-md bg-peg px-5 py-3 text-sm font-semibold text-white hover:bg-peg-hover transition-colors"
              >
                Get a free quote <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/instrument-lab"
                className="inline-flex items-center gap-2 rounded-md border border-navy px-5 py-3 text-sm font-semibold text-navy hover:bg-navy hover:text-paper transition-colors"
              >
                Try Instrument Lab
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
