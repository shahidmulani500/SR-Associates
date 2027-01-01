import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Compass,
  Film,
  FolderKanban,
  Images,
  Loader2,
  MapPin,
  X,
} from 'lucide-react';
import { AdaptiveImage } from '../components/ui/AdaptiveImage';
import { useAutoTranslate } from '../lib/autoTranslate';
import { useT } from '../lib/i18n';
import {
  DEFAULT_PROJECT_CATEGORIES,
  fetchProjectCategories,
} from '../lib/projectCategories';

export interface PublicSurveyProjectImage {
  url: string;
  caption?: string;
  storagePath?: string;
}

export interface PublicSurveyProject {
  id: number;
  title: string;
  projectType: string;
  location: string;
  description: string;
  siteImages: PublicSurveyProjectImage[];
  videos?: PublicSurveyProjectImage[];
  projectDate?: string;
  status?: 'Completed' | 'Ongoing' | 'Planned';
  technicalDetails?: string;
  published: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

const PAGE_SIZE = 10;

export const SurveyProjectsPage: React.FC = () => {
  const t = useT();
  const [projects, setProjects] = useState<PublicSurveyProject[]>([]);
  const [categories, setCategories] = useState<string[]>(DEFAULT_PROJECT_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [activeProject, setActiveProject] = useState<PublicSurveyProject | null>(null);
  const [lightbox, setLightbox] = useState<{
    projectTitle: string;
    images: PublicSurveyProjectImage[];
    index: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [projRes, cats] = await Promise.all([
          fetch('/api/public/survey-projects'),
          fetchProjectCategories(),
        ]);
        if (active && cats.length > 0) setCategories(cats);
        if (projRes.ok) {
          const data = (await projRes.json()) as { projects?: PublicSurveyProject[] };
          if (active) setProjects(Array.isArray(data.projects) ? data.projects : []);
        }
      } catch {
        if (active) setProjects([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    const onRealtime = () => void load();
    window.addEventListener('sr:realtime', onRealtime);
    return () => {
      active = false;
      window.removeEventListener('sr:realtime', onRealtime);
    };
  }, []);

  // Merge configured categories with any category used on existing projects
  const filterCategories = useMemo(() => {
    const counts = new Map<string, number>();
    projects.forEach((p) => {
      const k = p.projectType?.trim() || 'Other Survey Operations';
      counts.set(k, (counts.get(k) || 0) + 1);
    });
    const list: Array<{ name: string; count: number }> = [];
    const seen = new Set<string>();
    for (const c of categories) {
      const clean = c.trim();
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      list.push({ name: clean, count: counts.get(clean) || 0 });
    }
    counts.forEach((count, name) => {
      if (!seen.has(name)) list.push({ name, count });
    });
    return list;
  }, [categories, projects]);

  const filtered = useMemo(() => {
    if (selectedType === 'ALL') return projects;
    return projects.filter(
      (p) => (p.projectType?.trim() || 'Other Survey Operations') === selectedType
    );
  }, [projects, selectedType]);

  const shown = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount]);

  // Automatic translation across all project fields & category labels
  const textsToTranslate = useMemo(() => {
    const arr: string[] = [
      'Completed',
      'Ongoing',
      'Planned',
      'View Project Details',
      'Survey Portfolio',
      ...filterCategories.map((c) => c.name),
    ];
    projects.forEach((p) => {
      arr.push(p.title, p.projectType);
      if (p.location) arr.push(p.location);
      if (p.description) arr.push(p.description);
      if (p.technicalDetails) arr.push(p.technicalDetails);
      p.siteImages.forEach((img) => {
        if (img.caption) arr.push(img.caption);
      });
      (p.videos || []).forEach((v) => {
        if (v.caption) arr.push(v.caption);
      });
    });
    return arr;
  }, [filterCategories, projects]);
  const tr = useAutoTranslate(textsToTranslate);

  const openLightbox = useCallback(
    (projectTitle: string, images: PublicSurveyProjectImage[], index: number) => {
      setLightbox({ projectTitle, images, index });
    },
    []
  );

  useEffect(() => {
    if (!lightbox && !activeProject) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightbox) setLightbox(null);
        else setActiveProject(null);
      }
      if (lightbox && e.key === 'ArrowRight') {
        setLightbox((prev) =>
          prev ? { ...prev, index: (prev.index + 1) % prev.images.length } : null
        );
      }
      if (lightbox && e.key === 'ArrowLeft') {
        setLightbox((prev) =>
          prev
            ? { ...prev, index: (prev.index - 1 + prev.images.length) % prev.images.length }
            : null
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeProject, lightbox]);

  const renderProjectSpread = (proj: PublicSurveyProject, idx: number) => {
    const photos = proj.siteImages || [];
    const videos = proj.videos || [];
    const isHeroFeature = idx === 0;
    const isMosaic = !isHeroFeature && photos.length >= 3 && idx % 3 === 2;
    const isReversed = !isHeroFeature && !isMosaic && idx % 2 === 1;

    const metaLine = (
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9A6E24] dark:text-[#38BDF8]">
        <span>{tr(proj.projectType)}</span>
        {proj.status && (
          <>
            <span aria-hidden="true" className="opacity-45">·</span>
            <span className="text-[#5C4938] dark:text-[#CBD5E1]">{tr(proj.status)}</span>
          </>
        )}
        {proj.projectDate && (
          <>
            <span aria-hidden="true" className="opacity-45">·</span>
            <span className="font-mono text-[#7C6753] dark:text-[#94A3B8] normal-case tracking-normal inline-flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {proj.projectDate}
            </span>
          </>
        )}
      </div>
    );

    const mediaCounts = (
      <div className="flex items-center gap-4 text-[11px] font-medium text-[#7C6753] dark:text-[#94A3B8]">
        {photos.length > 0 && (
          <span className="inline-flex items-center gap-1">
            <Images className="w-3.5 h-3.5" /> {photos.length}
          </span>
        )}
        {videos.length > 0 && (
          <span className="inline-flex items-center gap-1">
            <Film className="w-3.5 h-3.5" /> {videos.length}
          </span>
        )}
      </div>
    );

    // Layout A: First Project — Editorial Split Hero Spread
    if (isHeroFeature) {
      return (
        <article
          key={proj.id}
          className="grid grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-3xl border border-[#DFD1BC] dark:border-[#1E2532] bg-white dark:bg-[#0B0F17] shadow-[0_18px_50px_-24px_rgba(24,20,17,0.22)]"
        >
          {photos.length > 0 && (
            <div className="lg:col-span-7 bg-[#F3ECE2] dark:bg-[#070A10] flex flex-col justify-center p-3 gap-2.5">
              <button
                type="button"
                onClick={() => openLightbox(tr(proj.title), photos, 0)}
                className="block w-full overflow-hidden rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#B47B1B]"
              >
                <AdaptiveImage
                  src={photos[0].url}
                  alt={tr(photos[0].caption || proj.title)}
                  initialAspect="16 / 10"
                  minRatio={0.8}
                  maxRatio={2.0}
                  maxHeightPx={460}
                  loading="eager"
                />
              </button>
              {photos.length > 1 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {photos.slice(1, 5).map((img, i) => (
                    <button
                      key={`${proj.id}-hero-th-${i}`}
                      type="button"
                      onClick={() => openLightbox(tr(proj.title), photos, i + 1)}
                      className="overflow-hidden rounded-xl border border-[#E4D8C6] dark:border-[#1E2532] bg-white dark:bg-[#0B0F17]"
                    >
                      <AdaptiveImage
                        src={img.url}
                        alt={tr(img.caption || `${proj.title} ${i + 2}`)}
                        initialAspect="4 / 3"
                        maxHeightPx={96}
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div
            className={`${
              photos.length > 0 ? 'lg:col-span-5' : 'lg:col-span-12'
            } p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6`}
          >
            <div className="space-y-4">
              {metaLine}
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#181411] dark:text-white leading-tight">
                {tr(proj.title)}
              </h2>
              {proj.location && (
                <p className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5C4938] dark:text-[#CBD5E1]">
                  <MapPin className="w-4 h-4 shrink-0 text-[#B47B1B] dark:text-[#38BDF8]" />
                  <span>{tr(proj.location)}</span>
                </p>
              )}
              {proj.description && (
                <p className="text-sm text-[#4B3B2D] dark:text-[#94A3B8] leading-relaxed whitespace-pre-line line-clamp-5">
                  {tr(proj.description)}
                </p>
              )}
              {proj.technicalDetails && (
                <div className="border-t border-[#EAE0D2] dark:border-[#1E2532] pt-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8E7763] mb-1">
                    {t('projects.technicalDetails')}
                  </p>
                  <p className="text-xs text-[#4B3B2D] dark:text-[#CBD5E1] leading-relaxed line-clamp-3">
                    {tr(proj.technicalDetails)}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EAE0D2] dark:border-[#1E2532]">
              {mediaCounts}
              <button
                type="button"
                onClick={() => setActiveProject(proj)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] dark:bg-[#0EA5E9] px-5 py-2.5 text-xs font-bold text-white hover:opacity-90 transition-opacity"
              >
                {tr('View Project Details')}
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </article>
      );
    }

    // Layout B: Multi-Photo Editorial Mosaic Spread
    if (isMosaic) {
      return (
        <article
          key={proj.id}
          className="rounded-3xl border border-[#DFD1BC] dark:border-[#1E2532] bg-white dark:bg-[#0B0F17] overflow-hidden shadow-sm hover:border-[#B88435] dark:hover:border-[#38BDF8] transition-colors"
        >
          <div className="p-3 bg-[#F3ECE2] dark:bg-[#070A10] grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {photos.slice(0, 3).map((img, i) => (
              <button
                key={`${proj.id}-mosaic-${i}`}
                type="button"
                onClick={() => openLightbox(tr(proj.title), photos, i)}
                className="overflow-hidden rounded-2xl border border-[#E4D8C6] dark:border-[#1E2532] bg-white dark:bg-[#0B0F17]"
              >
                <AdaptiveImage
                  src={img.url}
                  alt={tr(img.caption || `${proj.title} ${i + 1}`)}
                  initialAspect="4 / 3"
                  naturalFlow
                  maxHeightPx={320}
                />
              </button>
            ))}
          </div>
          <div className="p-6 sm:p-7 flex flex-col md:flex-row md:items-end justify-between gap-5">
            <div className="space-y-2 max-w-3xl">
              {metaLine}
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#181411] dark:text-white leading-snug">
                {tr(proj.title)}
              </h2>
              {proj.location && (
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E5A49] dark:text-[#94A3B8]">
                  <MapPin className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#38BDF8]" />
                  <span>{tr(proj.location)}</span>
                </p>
              )}
              {proj.description && (
                <p className="text-sm text-[#4B3B2D] dark:text-[#CBD5E1] leading-relaxed line-clamp-3">
                  {tr(proj.description)}
                </p>
              )}
            </div>
            <div className="flex flex-col items-start md:items-end gap-3 shrink-0">
              {mediaCounts}
              <button
                type="button"
                onClick={() => setActiveProject(proj)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#181411] dark:border-[#38BDF8] px-4 py-2 text-xs font-bold text-[#181411] dark:text-[#38BDF8] hover:bg-[#181411] hover:text-white dark:hover:bg-[#38BDF8] dark:hover:text-[#05070C] transition-colors"
              >
                {tr('View Project Details')}
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </article>
      );
    }

    // Layout C: Alternating Split Editorial Spread
    return (
      <article
        key={proj.id}
        className="grid grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-3xl border border-[#DFD1BC] dark:border-[#1E2532] bg-white dark:bg-[#0B0F17] shadow-sm hover:border-[#B88435] dark:hover:border-[#38BDF8] transition-colors"
      >
        {photos.length > 0 && (
          <div
            className={`lg:col-span-6 bg-[#F3ECE2] dark:bg-[#070A10] p-3 flex flex-col justify-center gap-2 ${
              isReversed ? 'lg:order-2' : ''
            }`}
          >
            <button
              type="button"
              onClick={() => openLightbox(tr(proj.title), photos, 0)}
              className="block w-full overflow-hidden rounded-2xl"
            >
              <AdaptiveImage
                src={photos[0].url}
                alt={tr(photos[0].caption || proj.title)}
                initialAspect="4 / 3"
                maxHeightPx={340}
              />
            </button>
            {photos.length > 1 && (
              <div className="grid grid-cols-4 gap-1.5">
                {photos.slice(1, 5).map((img, i) => (
                  <button
                    key={`${proj.id}-sp-th-${i}`}
                    type="button"
                    onClick={() => openLightbox(tr(proj.title), photos, i + 1)}
                    className="overflow-hidden rounded-xl border border-[#E4D8C6] dark:border-[#1E2532] bg-white dark:bg-[#0B0F17]"
                  >
                    <AdaptiveImage
                      src={img.url}
                      alt={tr(img.caption || `${proj.title} ${i + 2}`)}
                      initialAspect="4 / 3"
                      maxHeightPx={74}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div
          className={`${photos.length > 0 ? 'lg:col-span-6' : 'lg:col-span-12'} p-6 sm:p-8 flex flex-col justify-between gap-5 ${
            isReversed ? 'lg:order-1' : ''
          }`}
        >
          <div className="space-y-3">
            {metaLine}
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#181411] dark:text-white leading-snug">
              {tr(proj.title)}
            </h2>
            {proj.location && (
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E5A49] dark:text-[#94A3B8]">
                <MapPin className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#38BDF8]" />
                <span>{tr(proj.location)}</span>
              </p>
            )}
            {proj.description && (
              <p className="text-sm text-[#4B3B2D] dark:text-[#CBD5E1] leading-relaxed whitespace-pre-line line-clamp-4">
                {tr(proj.description)}
              </p>
            )}
            {proj.technicalDetails && (
              <p className="text-xs text-[#6E5A49] dark:text-[#94A3B8] border-l-2 border-[#B88435] dark:border-[#38BDF8] pl-3 line-clamp-2">
                {tr(proj.technicalDetails)}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EAE0D2] dark:border-[#1E2532]">
            {mediaCounts}
            <button
              type="button"
              onClick={() => setActiveProject(proj)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] dark:bg-[#0EA5E9] px-4 py-2 text-xs font-bold text-white hover:opacity-90"
            >
              {tr('View Project Details')}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-[#F9F6F0] dark:bg-[#05070C] text-[#181411] dark:text-white transition-colors duration-200">
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
        <header className="space-y-2 border-b border-[#DFD1BC] dark:border-[#1E2532] pb-6">
          <p className="font-display text-[11px] font-bold uppercase tracking-[0.2em] text-[#9A6E24] dark:text-[#38BDF8] inline-flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            {tr('Survey Portfolio')}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#181411] dark:text-white">
            {t('projects.title')}
          </h1>
          <p className="text-sm sm:text-base text-[#5C4938] dark:text-[#94A3B8] max-w-2xl">
            {t('projects.subtitle')}
          </p>
        </header>

        {/* All 8 Default + Custom Admin Categories Filter Strip */}
        <div
          className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
          role="tablist"
          aria-label="Filter survey projects by category"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedType === 'ALL'}
            onClick={() => {
              setSelectedType('ALL');
              setVisibleCount(PAGE_SIZE);
            }}
            className={`shrink-0 rounded-xl px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap border ${
              selectedType === 'ALL'
                ? 'border-[#181411] dark:border-[#0EA5E9] bg-[#181411] dark:bg-[#0EA5E9] text-white'
                : 'bg-white dark:bg-[#0B0F17] border-[#DFD1BC] dark:border-[#1E2532] text-[#5C4938] dark:text-[#CBD5E1] hover:border-[#B88435]'
            }`}
          >
            {t('projects.allCategories')}{' '}
            <span className="opacity-70 tabular-nums ml-1">{projects.length}</span>
          </button>
          {filterCategories.map((cat) => {
            const active = selectedType === cat.name;
            return (
              <button
                key={cat.name}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedType(cat.name);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap border ${
                  active
                    ? 'border-[#181411] dark:border-[#0EA5E9] bg-[#181411] dark:bg-[#0EA5E9] text-white'
                    : 'bg-white dark:bg-[#0B0F17] border-[#DFD1BC] dark:border-[#1E2532] text-[#5C4938] dark:text-[#CBD5E1] hover:border-[#B88435]'
                }`}
              >
                {tr(cat.name)}
                {cat.count > 0 && (
                  <span className="opacity-70 tabular-nums ml-1">{cat.count}</span>
                )}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 gap-2 text-sm text-[#6E5A49] dark:text-[#94A3B8]">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>{t('common.loading')}</span>
          </div>
        ) : shown.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#DFD1BC] dark:border-[#1E2532] bg-white/80 dark:bg-[#0B0F17] p-12 text-center space-y-3">
            <FolderKanban className="w-9 h-9 mx-auto text-[#B47B1B] dark:text-[#38BDF8]" />
            <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">
              {projects.length === 0 ? t('projects.emptyTitle') : t('projects.noProjects')}
            </h2>
            <p className="text-sm text-[#6E5A49] dark:text-[#94A3B8] max-w-md mx-auto">
              {projects.length === 0
                ? t('projects.emptyDesc')
                : tr('Select another category or view all projects.')}
            </p>
            {selectedType !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedType('ALL')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] dark:bg-[#0EA5E9] px-4 py-2 text-xs font-bold text-white"
              >
                {t('projects.allCategories')}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-8">
            {shown.map((proj, idx) => renderProjectSpread(proj, idx))}

            {filtered.length > visibleCount && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="rounded-xl bg-[#181411] dark:bg-[#0EA5E9] px-6 py-2.5 text-xs font-bold text-white hover:opacity-90"
                >
                  {t('common.loadMore')}
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Rich Project Details Modal */}
      {activeProject &&
        createPortal(
          <div
            className="fixed inset-0 z-[10070] flex items-center justify-center bg-black/75 p-3 sm:p-6 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            onClick={() => setActiveProject(null)}
          >
            <div
              className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl border border-[#DFD1BC] dark:border-[#1E2532] bg-[#FAF7F2] dark:bg-[#090D14] shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 border-b border-[#E4D8C6] dark:border-[#1E2532] bg-white dark:bg-[#0B0F17] px-5 sm:px-7 py-4">
                <div className="space-y-1 min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9A6E24] dark:text-[#38BDF8]">
                    {tr(activeProject.projectType)}
                    {activeProject.status ? ` · ${tr(activeProject.status)}` : ''}
                    {activeProject.projectDate ? ` · ${activeProject.projectDate}` : ''}
                  </p>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#181411] dark:text-white leading-snug">
                    {tr(activeProject.title)}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveProject(null)}
                  aria-label={t('common.close')}
                  className="shrink-0 h-9 w-9 rounded-xl border border-[#E4D8C6] dark:border-[#1E2532] flex items-center justify-center hover:bg-[#F3EDE3] dark:hover:bg-[#141A26]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6">
                {activeProject.location && (
                  <p className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5C4938] dark:text-[#CBD5E1]">
                    <MapPin className="w-4 h-4 text-[#B47B1B] dark:text-[#38BDF8]" />
                    <span>{tr(activeProject.location)}</span>
                  </p>
                )}

                {activeProject.description && (
                  <p className="text-sm text-[#3E3227] dark:text-[#CBD5E1] leading-relaxed whitespace-pre-line">
                    {tr(activeProject.description)}
                  </p>
                )}

                {activeProject.technicalDetails && (
                  <div className="rounded-2xl border border-[#E4D8C6] dark:border-[#1E2532] bg-white dark:bg-[#0B0F17] p-4 space-y-1.5">
                    <h3 className="font-display text-xs font-bold uppercase tracking-[0.16em] text-[#9A6E24] dark:text-[#38BDF8]">
                      {t('projects.technicalDetails')}
                    </h3>
                    <p className="text-sm text-[#3E3227] dark:text-[#CBD5E1] leading-relaxed whitespace-pre-line">
                      {tr(activeProject.technicalDetails)}
                    </p>
                  </div>
                )}

                {activeProject.siteImages.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="font-display text-xs font-bold uppercase tracking-[0.16em] text-[#5C4938] dark:text-[#94A3B8]">
                      {t('projects.photos')} ({activeProject.siteImages.length})
                    </h3>
                    <div className="columns-1 sm:columns-2 gap-4">
                      {activeProject.siteImages.map((img, i) => (
                        <figure
                          key={`${activeProject.id}-m-img-${i}`}
                          className="break-inside-avoid mb-4 overflow-hidden rounded-2xl border border-[#E4D8C6] dark:border-[#1E2532] bg-white dark:bg-[#0B0F17] cursor-pointer"
                          onClick={() =>
                            openLightbox(tr(activeProject.title), activeProject.siteImages, i)
                          }
                        >
                          <AdaptiveImage
                            src={img.url}
                            alt={tr(img.caption || `${activeProject.title} ${i + 1}`)}
                            initialAspect="4 / 3"
                            maxHeightPx={380}
                          />
                          {img.caption && (
                            <figcaption className="px-3.5 py-2.5 text-xs text-[#5C4938] dark:text-[#94A3B8] border-t border-[#EEE4D5] dark:border-[#1A202D]">
                              {tr(img.caption)}
                            </figcaption>
                          )}
                        </figure>
                      ))}
                    </div>
                  </div>
                )}

                {(activeProject.videos || []).length > 0 && (
                  <div className="space-y-3">
                    <h3 className="font-display text-xs font-bold uppercase tracking-[0.16em] text-[#5C4938] dark:text-[#94A3B8]">
                      {t('projects.videos')} ({(activeProject.videos || []).length})
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {(activeProject.videos || []).map((vid, i) => (
                        <div
                          key={`${activeProject.id}-m-vid-${i}`}
                          className="rounded-2xl overflow-hidden bg-black border border-[#1E2532]"
                        >
                          <video
                            src={vid.url}
                            controls
                            preload="metadata"
                            playsInline
                            className="w-full aspect-video object-contain"
                          />
                          {vid.caption && (
                            <p className="px-3 py-2 text-xs text-white/80">{tr(vid.caption)}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Full-Resolution Zero-Crop Lightbox */}
      {lightbox &&
        createPortal(
          <div
            className="fixed inset-0 z-[10080] flex flex-col bg-black/95 p-4 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label={lightbox.projectTitle}
          >
            <div className="flex items-center justify-between text-white pb-3">
              <div>
                <h3 className="font-display text-base font-bold">{lightbox.projectTitle}</h3>
                <p className="text-xs text-white/70">
                  {lightbox.index + 1} / {lightbox.images.length}
                  {lightbox.images[lightbox.index]?.caption
                    ? ` — ${tr(lightbox.images[lightbox.index].caption)}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Close lightbox"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="relative flex-1 flex items-center justify-center min-h-0">
              {lightbox.images.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightbox((prev) =>
                      prev
                        ? {
                            ...prev,
                            index: (prev.index - 1 + prev.images.length) % prev.images.length,
                          }
                        : null
                    )
                  }
                  aria-label="Previous photo"
                  className="absolute left-2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}
              <img
                src={lightbox.images[lightbox.index].url}
                alt={tr(lightbox.images[lightbox.index].caption || lightbox.projectTitle)}
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full object-contain rounded-lg"
              />
              {lightbox.images.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightbox((prev) =>
                      prev ? { ...prev, index: (prev.index + 1) % prev.images.length } : null
                    )
                  }
                  aria-label="Next photo"
                  className="absolute right-2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default SurveyProjectsPage;
