import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import type { ProcessStepItem } from '../../types/platform';

const DEFAULT_STEPS: ProcessStepItem[] = [
  {
    id: 1,
    stepNumber: 1,
    title: 'Initial Consultation',
    subtitle: 'Scope, 7/12 Extract & Project Briefing',
    caption: 'Review parcel documents, purpose, and site access requirements.',
    detail: 'Share village/taluka details and 7/12 extract or layout plan so S.R. Associates prepares the field plan.',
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
    caption: 'Inspect boundary witnesses, line-of-sight corridors, and GNSS base stations.',
    detail: 'Select optimal Trimble GPS R12i RTK or Leica Total Station 16 control stations.',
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
    caption: 'Capture boundary corners, structures, utilities, and elevation spot levels.',
    detail: 'Coordinated point logging with strict optical backsight checks and benchmark tying.',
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
    caption: 'Check angular/linear closure and generate CAD & GIS surface contours.',
    detail: 'Download field coordinates, adjust traverses, and cross-check plot area statements.',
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
    caption: 'Release signed PDF sheets, AutoCAD DXF/DWG files, and GIS spatial layers.',
    detail: 'Senior surveyor review followed by Client Portal upload and printed drawing delivery.',
    imageUrl: '/images/step-5-final-drawing.jpg',
    isDemo: true,
    visible: true,
    sortOrder: 5,
  },
];

export const SurveyingProcessSection: React.FC = () => {
  const { cmsConfig } = useApp();
  const [steps, setSteps] = useState<ProcessStepItem[]>(DEFAULT_STEPS);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    let active = true;
    const loadSteps = () => {
      fetch('/api/process/public')
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { steps?: ProcessStepItem[] } | null) => {
          if (active && Array.isArray(d?.steps) && d.steps.length > 0) {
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
  const current = steps[safeIdx] || DEFAULT_STEPS[0];
  const progressPct = steps.length > 1 ? Math.round((safeIdx / (steps.length - 1)) * 100) : 100;

  return (
    <section
      id="surveying-process"
      className="relative bg-slate-50 dark:bg-[#050505] border-b border-slate-200 dark:border-[#242424] py-14 lg:py-20 transition-colors duration-200"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2.5">
            <p className="font-display text-[11px] font-bold uppercase tracking-[0.22em] text-sky-600 dark:text-[#00C8FF]">
              Five-Stage Engineering Methodology
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              {cmsConfig.processTitle || 'How Our Surveying Process Works'}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-[#A1A1AA] leading-relaxed">
              {cmsConfig.processSubtitle ||
                'Every survey follows a disciplined five-step engineering sequence from document verification to signed CAD/GIS delivery.'}
            </p>
          </div>
          <Link
            to="/how-we-survey"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-[#00C8FF] hover:text-[#168BFF] dark:hover:text-white transition-colors shrink-0"
          >
            Full Interactive Walkthrough <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Connected Progress Track + 5 Numbered Step Cards */}
        <div className="relative">
          <div
            className="hidden lg:block absolute top-6 left-10 right-10 h-0.5 bg-slate-200 dark:bg-[#242424]"
            aria-hidden="true"
          >
            <div
              className="h-full bg-gradient-to-r from-[#168BFF] to-[#00C8FF] transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 relative z-10">
            {steps.map((step, idx) => {
              const isActive = idx === safeIdx;
              const isPast = idx < safeIdx;
              const num = String(step.stepNumber).padStart(2, '0');
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  onMouseEnter={() => setActiveIdx(idx)}
                  className={`text-left rounded-2xl border p-4 transition-all duration-200 flex flex-col justify-between gap-3 ${
                    isActive
                      ? 'border-[#168BFF] bg-white dark:bg-[#111111] shadow-md dark:shadow-glow'
                      : 'border-slate-200 dark:border-[#242424] bg-white/80 dark:bg-[#0A0A0A] hover:border-[#168BFF]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg font-display text-xs font-bold tabular-nums transition-colors ${
                        isActive
                          ? 'bg-gradient-to-br from-[#168BFF] to-[#00C8FF] text-white'
                          : isPast
                          ? 'bg-[#168BFF]/15 text-sky-600 dark:text-[#00C8FF]'
                          : 'bg-slate-100 dark:bg-[#050505] border border-slate-200 dark:border-[#242424] text-slate-600 dark:text-[#A1A1AA]'
                      }`}
                    >
                      {num}
                    </span>
                    {isActive && (
                      <CheckCircle2 className="w-4 h-4 text-[#168BFF] dark:text-[#00C8FF] shrink-0" />
                    )}
                  </div>

                  <div className="aspect-[16/10] w-full overflow-hidden rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-100 dark:bg-[#000000]">
                    <img
                      src={step.imageUrl}
                      alt={step.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                    />
                  </div>

                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {step.title}
                    </h3>
                    <p className="text-[11px] text-slate-600 dark:text-[#A1A1AA] line-clamp-2 mt-1">
                      {step.caption}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Stage Highlight Strip */}
        <div className="rounded-2xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center shadow-sm dark:shadow-none">
          <div className="lg:col-span-5">
            <div className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-[#242424] bg-slate-100 dark:bg-[#000000] relative">
              <img
                src={current.imageUrl}
                alt={current.title}
                className="h-full w-full object-cover"
              />
              {current.isDemo && (
                <span className="absolute bottom-2.5 left-2.5 rounded bg-black/80 border border-[#242424] px-2.5 py-1 text-[10px] text-[#E4E4E7]">
                  Sample Workflow Illustration
                </span>
              )}
            </div>
          </div>
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-[#00C8FF]">
              <span>Stage {String(current.stepNumber).padStart(2, '0')}</span>
              <span className="text-slate-300 dark:text-[#242424]">•</span>
              <span className="text-slate-600 dark:text-[#A1A1AA]">{current.subtitle}</span>
            </div>
            <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{current.title}</h3>
            <p className="text-sm text-slate-700 dark:text-white/90 leading-relaxed">{current.caption}</p>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-[#A1A1AA] leading-relaxed">{current.detail}</p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                to="/contact"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#168BFF] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0E74E0] transition-colors"
              >
                Book This Survey Workflow <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/portal"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#050505] px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-white hover:border-[#168BFF] transition-colors"
              >
                Track Live Milestones in Portal
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
