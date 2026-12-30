import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { SectionHeader } from '../ui/SectionHeader';
import type { ProcessStepItem } from '../../types/platform';

const FALLBACK_STEPS: ProcessStepItem[] = [
  {
    id: 1,
    stepNumber: 1,
    title: 'Initial Consultation',
    subtitle: 'Scope, 7/12 Extract & Project Briefing',
    caption: 'Review parcel documents, purpose (boundary, contour, layout, or stakeout), and site access.',
    detail:
      'Clients share village/taluka details, existing 7/12 Satbara or property cards, and required deliverables. S.R. Associates confirms the appropriate survey method and schedule.',
    imageUrl: '/images/step-1-site-visit.jpg',
    isDemo: true,
    visible: true,
    sortOrder: 1,
  },
  {
    id: 2,
    stepNumber: 2,
    title: 'Site Inspection & Planning',
    subtitle: 'Reconnaissance & Control Network Setup',
    caption: 'Identify stable control benchmarks, sky visibility for GNSS/RTK, and prism sightlines.',
    detail:
      'Field surveyors inspect site terrain, boundary witnesses, and vegetation density to select between Trimble GPS R12i GNSS/RTK base-rover control and Leica Total Station 16 traversing.',
    imageUrl: '/images/step-2-setup.jpg',
    isDemo: true,
    visible: true,
    sortOrder: 2,
  },
  {
    id: 3,
    stepNumber: 3,
    title: 'Field Survey & Data Collection',
    subtitle: 'High-Precision Total Station & GNSS/RTK Observations',
    caption: 'Record boundary corners, spot elevations, road alignments, and existing structures.',
    detail:
      'Surveyors capture coordinated N/E/Z points using calibrated optical EDM prisms and tilt-compensated RTK receivers with strict station backsight checks.',
    imageUrl: '/images/step-3-measurement.jpg',
    isDemo: true,
    visible: true,
    sortOrder: 3,
  },
  {
    id: 4,
    stepNumber: 4,
    title: 'Data Processing & Analysis',
    subtitle: 'Traverse Adjustment, Contour Generation & Area Verification',
    caption: 'Clean raw field observations, verify closure accuracy, and draft CAD/GIS layers.',
    detail:
      'Observed coordinates are downloaded, checked for closure tolerance, surfaced into 0.25m–1.0m contour intervals where applicable, and verified against reference extracts.',
    imageUrl: '/images/step-4-processing.jpg',
    isDemo: true,
    visible: true,
    sortOrder: 4,
  },
  {
    id: 5,
    stepNumber: 5,
    title: 'Final Report & Delivery',
    subtitle: 'Verified Drawings, Area Statements & Client Walkthrough',
    caption: 'Deliver signed PDF plans, AutoCAD DXF/DWG, GeoJSON/KML layers, and portal archive.',
    detail:
      'All completed drawings, coordinate tables, and summary reports undergo senior surveyor review before release via the Client Portal, email, and printed sheets.',
    imageUrl: '/images/step-5-final-drawing.jpg',
    isDemo: true,
    visible: true,
    sortOrder: 5,
  },
];

export const HowWeSurveyPage: React.FC = () => {
  const [steps, setSteps] = useState<ProcessStepItem[]>(FALLBACK_STEPS);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    let active = true;
    const loadSteps = () => {
      fetch('/api/process/public')
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { steps?: ProcessStepItem[] } | null) => {
          if (active && d?.steps && d.steps.length > 0) {
            setSteps(d.steps);
          }
        })
        .catch(() => undefined);
    };
    loadSteps();
    window.addEventListener('sr:realtime', loadSteps);
    return () => {
      active = false;
      window.removeEventListener('sr:realtime', loadSteps);
    };
  }, []);

  const safeIdx = Math.min(activeIdx, Math.max(0, steps.length - 1));
  const current = steps[safeIdx] || FALLBACK_STEPS[0];

  return (
    <section className="bg-slate-50 dark:bg-[#000000] py-14 lg:py-20 min-h-[75vh] transition-colors duration-200">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow="Field to Drawing"
          title="Five clear steps from raw land to final plan."
          subtitle="Select any stage below to see how our field team turns physical ground into coordinates, contours, and a usable drawing."
        />

        <div className="flex flex-wrap gap-2 mb-8" role="tablist" aria-label="Survey steps">
          {steps.map((s, idx) => {
            const active = idx === safeIdx;
            const num = String(s.stepNumber).padStart(2, '0');
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveIdx(idx)}
                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors ${
                  active
                    ? 'border-[#168BFF] bg-[#168BFF]/15 text-slate-900 dark:text-white'
                    : 'border-slate-200 dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-slate-600 dark:text-[#A1A1AA] hover:border-[#168BFF]/50 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className={`tabular-nums ${active ? 'text-sky-600 dark:text-[#00C8FF]' : 'text-[#168BFF]'}`}>
                  {num}
                </span>
                <span>{s.title}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#0A0A0A] rounded-2xl p-6 sm:p-8 shadow-sm dark:shadow-sheet">
          <div className="lg:col-span-6">
            <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-[#242424] bg-slate-100 dark:bg-[#050505] relative">
              <img
                src={current.imageUrl}
                alt={current.title}
                className="w-full h-full object-cover"
                loading="lazy"
              />
              {current.isDemo && (
                <span className="absolute top-3 left-3 rounded bg-black/75 border border-[#242424] px-2.5 py-1 text-[10px] font-semibold text-[#E4E4E7] backdrop-blur-sm">
                  Sample Workflow Visual
                </span>
              )}
            </div>
            <p className="mt-2 text-[11px] text-slate-600 dark:text-[#A1A1AA]">
              {current.subtitle || `Stage ${String(current.stepNumber).padStart(2, '0')} · ${current.title}`}
            </p>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <span className="inline-block font-display text-xs font-bold uppercase tracking-[0.18em] text-sky-600 dark:text-[#00C8FF] tabular-nums">
              Step {String(current.stepNumber).padStart(2, '0')} / {String(steps.length).padStart(2, '0')}
            </span>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              {current.title}
            </h3>
            <p className="text-base font-medium text-slate-700 dark:text-white/90 leading-relaxed">{current.caption}</p>
            <p className="text-sm text-slate-600 dark:text-[#A1A1AA] leading-relaxed">{current.detail}</p>

            <div className="pt-4 flex flex-wrap gap-3">
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#168BFF] to-[#00C8FF] px-5 py-3 text-sm font-semibold text-white hover:opacity-95 transition-opacity"
              >
                Get a free quote <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/instrument-lab"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#050505] px-5 py-3 text-sm font-semibold text-slate-800 dark:text-white hover:border-[#168BFF] transition-colors"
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
