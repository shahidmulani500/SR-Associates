import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Phone,
  MessageCircle,
  FileWarning,
  MessageSquareDashed,
  Building2,
  Target,
  Eye,
  Compass,
  Users,
  CheckCircle2,
  MapPin,
  Clock,
  ShieldCheck,
  ArrowRight,
  Layers,
  Ruler,
  Award,
  Briefcase,
} from 'lucide-react';
import { SectionHeader } from '../ui/SectionHeader';
import { CopyButton } from '../ui/CopyButton';
import { AssignedSectionGallery } from '../gallery/AssignedSectionGallery';
import {
  TeamMemberProfileModal,
  type PublicTeamMemberProfile,
} from '../team/TeamMemberProfileModal';
import { BUSINESS_CONFIG, buildWhatsAppLink } from '../../config/business';
import { trackEvent } from '../../lib/analytics';
import { apiFetch } from '../../lib/api';
import { useApp } from '../../contexts/AppContext';
import { AdaptiveImage } from '../ui/AdaptiveImage';
import { useAutoTranslate } from '../../lib/autoTranslate';
import { useT } from '../../lib/i18n';
import {
  DEFAULT_HERO_INTRO_CMS,
  fetchControlModule,
  getModuleSync,
  subscribeControlUpdates,
} from '../../lib/websiteControlCentre';
import type { HeroIntroCmsConfig } from '../../types/cmsControl';
import type { LocaleBundle } from '../../content';
import type { WebsiteSectionPlacement } from '../../types/platform';

interface PeopleSectionProps {
  content: LocaleBundle;
  gallerySection?: WebsiteSectionPlacement | WebsiteSectionPlacement[];
  fullPage?: boolean;
}

const JUMP_LINKS = [
  { id: 'meet-our-team', label: 'Meet Our Team' },
  { id: 'about-sr', label: 'About S.R. Associates' },
  { id: 'our-company', label: 'Our Company' },
  { id: 'mission-vision', label: 'Mission & Vision' },
  { id: 'our-expertise', label: 'Our Expertise' },
  { id: 'professional-approach', label: 'Professional Approach' },
];

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'SR';
}

export const PeopleSection: React.FC<PeopleSectionProps> = ({
  content,
  gallerySection = ['about', 'team'],
  fullPage = false,
}) => {
  const { businessSettings, cmsSections, isAdmin, cmsPreviewMode } = useApp();
  const t = useT();
  const mode = isAdmin && cmsPreviewMode === 'draft' ? 'draft' : 'published';
  const { memberId } = useParams<{ memberId?: string }>();
  const navigate = useNavigate();

  const [dbTeam, setDbTeam] = useState<PublicTeamMemberProfile[]>([]);
  const [selectedMember, setSelectedMember] = useState<PublicTeamMemberProfile | null>(null);
  const [heroIntro, setHeroIntro] = useState<HeroIntroCmsConfig>(
    () => getModuleSync('hero_intro', mode) || DEFAULT_HERO_INTRO_CMS
  );

  useEffect(() => {
    void fetchControlModule('hero_intro', { mode }).then((cfg) => {
      if (cfg) setHeroIntro(cfg);
    });
    return subscribeControlUpdates((k) => {
      if (k === 'hero_intro' || k === 'all') {
        void fetchControlModule('hero_intro', { mode, force: true }).then((cfg) => {
          if (cfg) setHeroIntro(cfg);
        });
      }
    });
  }, [mode]);

  useEffect(() => {
    let active = true;
    apiFetch<{ team: PublicTeamMemberProfile[] }>('/api/public/team')
      .then((res) => {
        if (active && Array.isArray(res.team)) {
          setDbTeam(
            [...res.team].sort((a, b) => ((a as { sortOrder?: number }).sortOrder ?? 999) - ((b as { sortOrder?: number }).sortOrder ?? 999))
          );
        }
      })
      .catch(() => undefined);

    const onRealtime = () => {
      apiFetch<{ team: PublicTeamMemberProfile[] }>('/api/public/team')
        .then((res) => {
          if (active && Array.isArray(res.team)) {
            setDbTeam(
              [...res.team].sort((a, b) => ((a as { sortOrder?: number }).sortOrder ?? 999) - ((b as { sortOrder?: number }).sortOrder ?? 999))
            );
          }
        })
        .catch(() => undefined);
    };
    window.addEventListener('sr:realtime', onRealtime);
    return () => {
      active = false;
      window.removeEventListener('sr:realtime', onRealtime);
    };
  }, []);

  // Live DB team profiles take priority; fallback cleanly to configured directory if DB has no entries yet.
  const displayTeam = useMemo<PublicTeamMemberProfile[]>(() => {
    if (dbTeam.length > 0) return dbTeam;
    return content.people.team.map((m) => ({
      id: m.id,
      name: m.name,
      roleTitle: m.role,
      phone: m.phoneDisplay,
      shortBio: m.isOwner
        ? 'Founder and principal lead overseeing field quality, accuracy checks, and client handover at S.R. Associates.'
        : 'Experienced field surveying specialist supporting boundary demarcation, GNSS/RTK, and site layout operations.',
      expertise: m.isOwner
        ? 'Boundary Demarcation, Total Station, GNSS/RTK, CAD Quality Review'
        : 'Field Traverse, Total Station, Leveling, Plot Marking',
      isOwner: m.isOwner,
    }));
  }, [dbTeam, content.people.team]);

  const teamTexts = useMemo(() => {
    const arr: string[] = [
      'Tap any team member card to view their full profile, qualifications, experience, and areas of expertise.',
      'Meet Our Team',
      'At a Glance',
      'Head Office',
      'Working Hours',
      'Direct Phone',
      'Organization',
      'Request a Survey',
      'Our Company',
      'Our Mission and Vision',
      'Our Expertise',
      'Our Professional Approach',
    ];
    displayTeam.forEach((m) => {
      if (m.roleTitle) arr.push(m.roleTitle);
      if (m.shortBio) arr.push(m.shortBio);
      if (m.specialization) arr.push(m.specialization);
      if (m.qualification) arr.push(m.qualification);
      if (m.experience) arr.push(m.experience);
    });
    return arr;
  }, [displayTeam]);
  const tr = useAutoTranslate(teamTexts);

  // Deep-link sync for /team/:memberId
  useEffect(() => {
    if (!memberId) {
      setSelectedMember(null);
      return;
    }
    const found = displayTeam.find((m) => String(m.id) === String(memberId));
    if (found) setSelectedMember(found);
  }, [memberId, displayTeam]);

  const openProfile = (member: PublicTeamMemberProfile) => {
    setSelectedMember(member);
    if (fullPage) {
      navigate(`/team/${encodeURIComponent(String(member.id))}`, { replace: false });
    }
  };

  const closeProfile = () => {
    setSelectedMember(null);
    if (fullPage && memberId) {
      navigate('/team', { replace: true });
    }
  };

  const findCms = (slugs: string[]) =>
    cmsSections.find((s) => s.visible && slugs.includes(s.slug.toLowerCase()));

  const aboutOverride = findCms(['about', 'about-sr-associates', 'about-us']);
  const companyOverride = findCms(['our-company', 'company']);
  const missionOverride = findCms(['mission-vision', 'mission', 'our-mission-and-vision']);
  const expertiseOverride = findCms(['our-expertise', 'expertise']);
  const teamOverride = findCms(['team', 'meet-our-team']);
  const approachOverride = findCms(['professional-approach', 'approach', 'our-professional-approach']);

  const companyIntro = heroIntro.companyIntro || DEFAULT_HERO_INTRO_CMS.companyIntro;
  const companyName = businessSettings.companyName || BUSINESS_CONFIG.brandName;
  const companyTagline = businessSettings.tagline || BUSINESS_CONFIG.tagline;
  const companyAddress = businessSettings.address || BUSINESS_CONFIG.officeAddress;
  const companyHours = businessSettings.workingHours || BUSINESS_CONFIG.workingHours;
  const companyPhone = businessSettings.phone || BUSINESS_CONFIG.owner.phoneDisplay;

  const expertiseItems = [
    {
      icon: Compass,
      title: 'Total Station & Boundary Demarcation',
      desc: 'Accurate parcel corner recovery, boundary staking, traverse closure, and angular verification with Leica TS10 instrumentation.',
    },
    {
      icon: MapPin,
      title: 'GNSS / DGPS & RTK Positioning',
      desc: 'Multi-constellation Trimble GPS R12i tilt-compensated surveys delivering rapid geodetic control points across open and obstructed sites.',
    },
    {
      icon: Layers,
      title: 'Topographic & Contour Mapping',
      desc: 'Detailed ground relief capture, spot elevations, drainage paths, trees, utilities, and CAD contour plans for architects and engineers.',
    },
    {
      icon: Ruler,
      title: 'Construction Layout & Levelling',
      desc: 'Subdivision plot marking, road and canal L-section/cross-section levelling, column centerlines, and plinth level checks.',
    },
  ];

  const approachSteps = [
    {
      num: '01',
      title: 'Document Review & Site Planning',
      desc: 'We inspect 7/12 extracts, gut maps, previous plans, and site access notes before deploying field equipment.',
    },
    {
      num: '02',
      title: 'Calibrated Field Execution',
      desc: 'Trained surveyors operate verified Total Station, GNSS/RTK, and Auto Level hardware with benchmark cross-checks.',
    },
    {
      num: '03',
      title: 'Technical Quality Control',
      desc: 'Every coordinate, closing error, and elevation series is checked against field sketches and engineering tolerances.',
    },
    {
      num: '04',
      title: 'Clear Drawing & Direct Handover',
      desc: 'Clients receive readable AutoCAD/PDF/GIS outputs paired with plain-language explanation and direct phone support.',
    },
  ];

  return (
    <div id="people" className="bg-[#FFF9F2] dark:bg-[#000000] text-[#1C1612] dark:text-white border-t border-[#EAD8C5] dark:border-[#242424] transition-colors duration-200">
      {/* 1. Meet Our Team — Shown Immediately at the Top */}
      <section id="meet-our-team" className="scroll-mt-24 py-12 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-[#B47B1B] dark:text-[#00C8FF] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                {teamOverride?.eyebrow || content.people.eyebrow}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#181411] dark:text-white mt-1">
                {teamOverride?.title ? tr(teamOverride.title) : fullPage ? t('team.heading') : content.people.teamHeading}
              </h1>
              <p className="mt-2 text-sm text-[#6E5A49] dark:text-[#A1A1AA] max-w-2xl">
                {tr(teamOverride?.subtitle || 'Tap any team member card to view their full profile, qualifications, experience, and areas of expertise.')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {displayTeam.map((member) => {
              const phoneDigits = (member.phone || '').replace(/\D/g, '');
              return (
                <article
                  key={member.id}
                  onClick={() => openProfile(member)}
                  className="group sr-img-card-hover cursor-pointer rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] overflow-hidden shadow-sm hover:border-[#D49B2A] dark:hover:border-[#168BFF] flex flex-col justify-between"
                >
                  <div>
                    {/* 1. Photo (Full uncropped portrait with adaptive natural ratio) */}
                    <div className="relative w-full bg-[#F5EFE6] dark:bg-[#111111] flex items-center justify-center p-2">
                      {member.photoData ? (
                        <AdaptiveImage
                          src={member.photoData}
                          alt={member.name}
                          initialAspect="4 / 3"
                          minRatio={0.75}
                          maxRatio={1.8}
                          maxHeightPx={260}
                          loading="eager"
                          className="w-full rounded-lg"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-2 py-10">
                          <div
                            className={`h-20 w-20 rounded-2xl font-display font-bold text-2xl flex items-center justify-center shadow-sm ${
                              member.isOwner
                                ? 'bg-[#181411] dark:bg-[#168BFF] text-white border-b-4 border-[#D49B2A] dark:border-[#00C8FF]'
                                : 'bg-white dark:bg-[#18181B] text-[#181411] dark:text-white border border-[#EAD8C5] dark:border-[#242424]'
                            }`}
                          >
                            {getInitials(member.name)}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 2. Name -> 3. Designation/Role -> 4. Short Bio -> 5. Qualifications/Experience */}
                    <div className="p-5 space-y-2">
                      <h3 className="font-display text-lg font-bold text-[#181411] dark:text-white group-hover:text-[#B47B1B] dark:group-hover:text-[#00C8FF] transition-colors truncate">
                        {member.name}
                      </h3>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#B47B1B] dark:text-[#38BDF8]">
                        {tr(member.roleTitle)}
                      </p>
                      {(member.shortBio || member.specialization) && (
                        <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] line-clamp-3 leading-relaxed">
                          {tr(member.shortBio || member.specialization)}
                        </p>
                      )}
                      {(member.qualification || member.experience) && (
                        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-[11px] font-medium text-[#6E5A49] dark:text-[#A1A1AA]">
                          {member.qualification && (
                            <span className="inline-flex items-center gap-1">
                              <Award className="w-3 h-3 text-[#B47B1B]" /> {tr(member.qualification)}
                            </span>
                          )}
                          {member.qualification && member.experience && <span aria-hidden="true">·</span>}
                          {member.experience && (
                            <span className="inline-flex items-center gap-1">
                              <Briefcase className="w-3 h-3 text-[#B47B1B]" /> {tr(member.experience)}
                            </span>
                          )}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-3 border-t border-[#EAD8C5] dark:border-[#242424] space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#181411] dark:text-[#00C8FF] group-hover:underline">
                        {t('team.viewProfile')} →
                      </span>
                      {member.phone && (
                        <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-1">
                          <CopyButton text={member.phone} />
                        </div>
                      )}
                    </div>
                    {member.phone && (
                      <div className="grid grid-cols-2 gap-2" onClick={(e) => e.stopPropagation()}>
                        <a
                          href={`tel:${member.phone.replace(/\s+/g, '')}`}
                          onClick={() => trackEvent('call_tap', `team_${member.id}`)}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#111111] px-2 py-2 text-[11px] font-semibold text-[#181411] dark:text-white hover:border-[#D49B2A]"
                        >
                          <Phone className="w-3 h-3 text-[#B47B1B] dark:text-[#00C8FF]" /> {t('team.call')}
                        </a>
                        {phoneDigits.length >= 10 && (
                          <a
                            href={buildWhatsAppLink(phoneDigits, BUSINESS_CONFIG.whatsappPrefill)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => trackEvent('whatsapp_tap', `team_${member.id}`)}
                            className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] px-2 py-2 text-[11px] font-semibold text-white"
                          >
                            <MessageCircle className="w-3 h-3 text-[#D49B2A] dark:text-white" /> {t('team.whatsapp')}
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {fullPage && (
        <>
          <div className="border-y border-[#EAD8C5] dark:border-[#242424] bg-white/95 dark:bg-[#050505]/95">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
              {JUMP_LINKS.map((link) => (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  className="whitespace-nowrap rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] px-3 py-1.5 text-xs font-semibold text-[#6E5A49] dark:text-[#A1A1AA] hover:border-[#D49B2A] dark:hover:border-[#168BFF] hover:text-[#181411] dark:hover:text-white transition-colors"
                >
                  {link.label}
                </a>
              ))}
            </div>
          </div>

          {/* 1. About SR ASSOCIATES */}
          {companyIntro.visible !== false && (
            <section id="about-sr" className="scroll-mt-32 py-14 lg:py-20 border-b border-[#EAD8C5] dark:border-[#242424]">
              <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <SectionHeader
                  eyebrow={aboutOverride?.eyebrow || companyIntro.eyebrow || 'TEAM & COMPANY PROFILE'}
                  title={aboutOverride?.title || companyIntro.heading || 'About SR ASSOCIATES'}
                  subtitle={
                    aboutOverride?.subtitle ||
                    'Trusted private land surveying specialists delivering precise field measurements, boundary clarity, and engineering-ready drawings across Pune and Maharashtra.'
                  }
                />
                <div
                  className={
                    companyIntro.layout === 'centered'
                      ? 'space-y-6 max-w-4xl mx-auto'
                      : 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch'
                  }
                >
                  <div className="lg:col-span-7 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-6 sm:p-8 space-y-5 shadow-sm">
                    <p className="text-sm sm:text-base text-[#1C1612] dark:text-white/90 leading-relaxed whitespace-pre-line">
                      {aboutOverride?.body ||
                        companyIntro.description ||
                        `${companyName} is a dedicated land surveying practice headquartered in Ganesh Peth, Pune, Maharashtra, 411002. Led by ${BUSINESS_CONFIG.owner.name} and an experienced field crew, we support farmers, landowners, architects, builders, and civil contractors with dependable technical survey data.`}
                    </p>
                    {Array.isArray(companyIntro.highlights) && companyIntro.highlights.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                        {companyIntro.highlights.map((h) => (
                          <div
                            key={h.id}
                            className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3.5 py-2.5"
                          >
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8E7763] dark:text-[#A1A1AA]">
                              {h.label}
                            </p>
                            <p className="text-xs font-bold text-[#181411] dark:text-white mt-0.5">
                              {h.value}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-3 pt-2">
                      <Link
                        to="/contact"
                        className="inline-flex items-center gap-2 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors"
                      >
                        Request a Survey <ArrowRight className="w-4 h-4 text-[#D49B2A] dark:text-white" />
                      </Link>
                      {companyIntro.ctaLabel && (
                        <Link
                          to={companyIntro.ctaLink || '/projects'}
                          className="inline-flex items-center gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FDF1E6] dark:bg-[#111111] px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#181411] dark:text-white hover:border-[#D49B2A] transition-colors"
                        >
                          {companyIntro.ctaLabel}
                        </Link>
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-5 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FDF1E6]/75 dark:bg-[#050505] overflow-hidden flex flex-col justify-between">
                    {companyIntro.imageUrl && (
                      <div className="w-full overflow-hidden border-b border-[#EAD8C5] dark:border-[#242424] bg-[#F5EFE6] dark:bg-[#111]">
                        <AdaptiveImage
                          src={companyIntro.imageUrl}
                          alt={companyIntro.imageAlt || companyName}
                          initialAspect="16 / 10"
                          maxHeightPx={300}
                          className="w-full"
                        />
                      </div>
                    )}
                    <div className="p-6 sm:p-7 space-y-3">
                      <p className="font-display text-xs font-bold uppercase tracking-[0.18em] text-[#B47B1B] dark:text-[#00C8FF]">
                        At a Glance
                      </p>
                      <dl className="space-y-3 text-sm">
                        <div className="flex items-start gap-2.5">
                          <Building2 className="w-4 h-4 text-[#B47B1B] dark:text-[#168BFF] shrink-0 mt-0.5" />
                          <div>
                            <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#8E7763]">Organization</dt>
                            <dd className="font-semibold text-[#181411] dark:text-white">{companyName}</dd>
                          </div>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <MapPin className="w-4 h-4 text-[#B47B1B] dark:text-[#168BFF] shrink-0 mt-0.5" />
                          <div>
                            <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#8E7763]">Head Office</dt>
                            <dd className="text-[#1C1612] dark:text-white/90">{companyAddress}</dd>
                          </div>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <Clock className="w-4 h-4 text-[#B47B1B] dark:text-[#168BFF] shrink-0 mt-0.5" />
                          <div>
                            <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#8E7763]">Working Hours</dt>
                            <dd className="text-[#1C1612] dark:text-white/90">{companyHours}</dd>
                          </div>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <Phone className="w-4 h-4 text-[#B47B1B] dark:text-[#168BFF] shrink-0 mt-0.5" />
                          <div>
                            <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#8E7763]">Direct Phone</dt>
                            <dd className="font-semibold text-[#181411] dark:text-white tabular-nums">{companyPhone}</dd>
                          </div>
                        </div>
                      </dl>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* 2. Our Company */}
          <section id="our-company" className="scroll-mt-32 py-14 lg:py-16 bg-white dark:bg-[#050505] border-b border-[#EAD8C5] dark:border-[#242424]">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
              <div>
                <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-[#B47B1B] dark:text-[#00C8FF]">
                  {companyOverride?.eyebrow || 'FOUNDATION & IDENTITY'}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#181411] dark:text-white mt-1">
                  {companyOverride?.title || 'Our Company'}
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] p-6 space-y-2 md:col-span-2">
                  <h3 className="font-display text-lg font-bold text-[#181411] dark:text-white">
                    {companyOverride?.subtitle || companyTagline}
                  </h3>
                  <p className="text-sm text-[#6E5A49] dark:text-[#A1A1AA] leading-relaxed whitespace-pre-line">
                    {companyOverride?.body ||
                      'We serve agricultural landowners, residential developers, civil engineers, and infrastructure teams throughout Daund taluka, Pune district, and surrounding regions in Maharashtra. Every field project is backed by calibrated surveying hardware, structured data checks, and direct owner accountability.'}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] p-6 space-y-2">
                  <ShieldCheck className="w-6 h-6 text-[#B47B1B] dark:text-[#168BFF]" />
                  <h3 className="font-display text-base font-bold text-[#181411] dark:text-white">
                    Private Technical Reference
                  </h3>
                  <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] leading-relaxed">
                    We provide technical measurements, CAD drawings, and layout marking for planning and construction reference. Where statutory demarcation is required, official TILR / Bhumi Abhilekh surveys remain applicable.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 3. Our Mission and Vision */}
          <section id="mission-vision" className="scroll-mt-32 py-14 lg:py-16 border-b border-[#EAD8C5] dark:border-[#242424]">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
              <div>
                <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-[#B47B1B] dark:text-[#00C8FF]">
                  {missionOverride?.eyebrow || 'PURPOSE & DIRECTION'}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#181411] dark:text-white mt-1">
                  {missionOverride?.title || 'Our Mission and Vision'}
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-6 sm:p-7 space-y-3 shadow-sm">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FDF1E6] dark:bg-[#111111] border border-[#EAD8C5] dark:border-[#242424] text-[#B47B1B] dark:text-[#168BFF]">
                    <Target className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#181411] dark:text-white">
                    {companyIntro.missionHeading || 'Our Mission'}
                  </h3>
                  <p className="text-sm text-[#6E5A49] dark:text-[#A1A1AA] leading-relaxed">
                    {missionOverride?.subtitle ||
                      companyIntro.missionText ||
                      'To deliver accurate, transparent, and timely land surveying solutions using modern GNSS, Total Station, and digital GIS workflows — explained clearly so every landowner and engineer can build with confidence.'}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-6 sm:p-7 space-y-3 shadow-sm">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FDF1E6] dark:bg-[#111111] border border-[#EAD8C5] dark:border-[#242424] text-[#181411] dark:text-[#00C8FF]">
                    <Eye className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#181411] dark:text-white">
                    {companyIntro.visionHeading || 'Our Vision'}
                  </h3>
                  <p className="text-sm text-[#6E5A49] dark:text-[#A1A1AA] leading-relaxed">
                    {missionOverride?.body ||
                      companyIntro.visionText ||
                      'To set the regional standard for dependable private land surveying in Maharashtra by combining field precision, digital client transparency, and disciplined engineering integrity on every parcel we measure.'}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 4. Our Expertise */}
          <section id="our-expertise" className="scroll-mt-32 py-14 lg:py-16 bg-white dark:bg-[#050505] border-b border-[#EAD8C5] dark:border-[#242424]">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
              <div>
                <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-[#B47B1B] dark:text-[#00C8FF]">
                  {expertiseOverride?.eyebrow || 'TECHNICAL CAPABILITIES'}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#181411] dark:text-white mt-1">
                  {expertiseOverride?.title || 'Our Expertise'}
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {expertiseItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] p-5 space-y-3 hover:border-[#D49B2A] dark:hover:border-[#168BFF] transition-colors"
                    >
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white dark:bg-[#111111] border border-[#EAD8C5] dark:border-[#242424] text-[#B47B1B] dark:text-[#168BFF]">
                        <Icon className="w-5 h-5" />
                      </div>
                      <h3 className="font-display text-base font-bold text-[#181411] dark:text-white leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </>
      )}

      {/* Projects Summary & Commitment (displayed below About & Team) */}
      <section className="py-12 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Projects summary list preserved */}
          <div className="mb-14">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
              <h3 className="font-display text-2xl font-bold text-[#181411] dark:text-white">
                {content.people.projectsHeading}
              </h3>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#FDF0D5] dark:bg-[#168BFF]/15 border border-[#EAD8C5] dark:border-[#168BFF]/35 px-3 py-1 text-xs font-semibold text-[#B47B1B] dark:text-[#00C8FF] w-fit">
                <FileWarning className="w-3.5 h-3.5" />
                {content.people.projectsBadge}
              </span>
            </div>

            <div className="border border-[#EAD8C5] dark:border-[#242424] rounded-2xl overflow-hidden bg-white dark:bg-[#0A0A0A] divide-y divide-[#EAD8C5] dark:divide-[#242424]">
              {content.people.projects.map((proj) => (
                <div
                  key={proj.id}
                  className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-start"
                >
                  <div className="md:col-span-3">
                    <span className="font-display text-xs font-bold uppercase tracking-[0.16em] text-[#8E7763] tabular-nums">
                      {proj.code}
                    </span>
                    <span className="block text-xs text-[#B47B1B] dark:text-[#00C8FF] font-semibold mt-1">{proj.surveyType}</span>
                  </div>
                  <div className="md:col-span-9">
                    <p className="font-display text-base font-bold text-[#181411] dark:text-white">{proj.title}</p>
                    <p className="text-sm text-[#6E5A49] dark:text-[#A1A1AA] mt-1 leading-relaxed">{proj.summary}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Commitment card */}
          <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FDF1E6]/80 dark:bg-[#0A0A0A] p-6 sm:p-8 flex flex-col sm:flex-row items-start gap-5">
            <div className="h-11 w-11 shrink-0 rounded-xl bg-white dark:bg-[#111111] border border-[#EAD8C5] dark:border-[#242424] flex items-center justify-center text-[#B47B1B] dark:text-[#00C8FF]">
              <MessageSquareDashed className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display text-xs font-semibold uppercase tracking-[0.18em] text-[#B47B1B] dark:text-[#00C8FF] mb-1">
                {content.people.testimonialsHeading}
              </p>
              <h4 className="font-display text-lg font-bold text-[#181411] dark:text-white">
                {content.people.testimonialsPlaceholderTitle}
              </h4>
              <p className="mt-1.5 text-sm text-[#6E5A49] dark:text-[#A1A1AA] leading-relaxed max-w-3xl">
                {content.people.testimonialsPlaceholderText}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Our Professional Approach */}
      {fullPage && (
        <section id="professional-approach" className="scroll-mt-32 py-14 lg:py-16 bg-white dark:bg-[#050505] border-t border-[#EAD8C5] dark:border-[#242424]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
            <div>
              <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-[#B47B1B] dark:text-[#00C8FF]">
                {approachOverride?.eyebrow || 'QUALITY & WORK ETHIC'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#181411] dark:text-white mt-1">
                {approachOverride?.title || 'Our Professional Approach'}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {approachSteps.map((step) => (
                <div
                  key={step.num}
                  className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] p-5 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-bold tracking-widest text-[#B47B1B] dark:text-[#00C8FF] tabular-nums">
                      STEP {step.num}
                    </span>
                    <CheckCircle2 className="w-4 h-4 text-[#181411] dark:text-[#168BFF]" />
                  </div>
                  <h3 className="font-display text-base font-bold text-[#181411] dark:text-white leading-snug">
                    {step.title}
                  </h3>
                  <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <div className="pb-10 pt-4">
        <AssignedSectionGallery
          section={gallerySection}
          eyebrow="Team & Field Crew"
          heading="Field & Instrument Gallery"
          className="border-t-0 py-6"
        />
      </div>

      {/* Interactive Full Team Member Profile Modal */}
      <TeamMemberProfileModal member={selectedMember} onClose={closeProfile} />
    </div>
  );
};
