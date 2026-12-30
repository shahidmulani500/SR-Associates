import React, { useEffect } from 'react';
import {
  ArrowLeft,
  Award,
  Briefcase,
  CheckCircle2,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BUSINESS_CONFIG, buildWhatsAppLink } from '../../config/business';

export interface PublicTeamMemberProfile {
  id: number | string;
  name: string;
  roleTitle: string;
  phone?: string;
  email?: string | null;
  specialization?: string | null;
  photoData?: string | null;
  shortBio?: string;
  qualification?: string;
  experience?: string;
  expertise?: string;
  responsibilities?: string;
  detailedBio?: string;
  isOwner?: boolean;
}

function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'SR';
}

interface TeamMemberProfileModalProps {
  member: PublicTeamMemberProfile | null;
  onClose: () => void;
}

export const TeamMemberProfileModal: React.FC<TeamMemberProfileModalProps> = ({ member, onClose }) => {
  useEffect(() => {
    if (!member) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [member, onClose]);

  if (!member) return null;

  const expertiseList = (member.expertise || member.specialization || '')
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const responsibilityList = (member.responsibilities || '')
    .split(/\n+/)
    .map((s) => s.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);

  const waDigits = (member.phone || '').replace(/\D/g, '');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm sm:p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label={`${member.name} — Team Profile`}
      onClick={onClose}
    >
      <div
        className="relative w-full sm:max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar with Back & Close */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#EAD8C5] dark:border-[#242424] bg-white/95 dark:bg-[#050505]/95 backdrop-blur-md px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#181411] dark:text-white hover:text-[#B47B1B] dark:hover:text-[#00C8FF]"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Team
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#111111] text-[#6E5A49] hover:text-[#181411] dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Hero Profile Layout */}
        <div className="p-5 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
            {/* Dedicated Portrait Frame (NEVER shows company logo) */}
            <div className="sm:col-span-5">
              <div className="aspect-[4/5] w-full max-w-[260px] mx-auto sm:max-w-none overflow-hidden rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FDF1E6] dark:bg-[#111111] flex items-center justify-center shadow-sm">
                {member.photoData ? (
                  <img
                    src={member.photoData}
                    alt={member.name}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-3 p-6 text-center">
                    <div className="h-24 w-24 rounded-3xl bg-[#181411] dark:bg-[#168BFF] text-white font-display text-4xl font-bold flex items-center justify-center shadow-md border-b-4 border-[#D49B2A] dark:border-[#00C8FF]">
                      {initialsOf(member.name)}
                    </div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8E7763] dark:text-[#A1A1AA]">
                      {BUSINESS_CONFIG.brandName}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Identity & Key Highlights */}
            <div className="sm:col-span-7 space-y-4">
              <div>
                <p className="inline-flex items-center gap-1.5 rounded-lg bg-[#FDF0D5] dark:bg-[#168BFF]/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-[#B47B1B] dark:text-[#00C8FF]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {member.roleTitle}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#181411] dark:text-white mt-2">
                  {member.name}
                </h2>
                {member.shortBio && (
                  <p className="text-sm text-[#6E5A49] dark:text-[#A1A1AA] mt-2 leading-relaxed">
                    {member.shortBio}
                  </p>
                )}
              </div>

              {(member.qualification || member.experience) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {member.qualification && (
                    <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] p-3.5">
                      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#8E7763]">
                        <Award className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" /> Qualification
                      </p>
                      <p className="font-semibold text-[#181411] dark:text-white mt-1">{member.qualification}</p>
                    </div>
                  )}
                  {member.experience && (
                    <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] p-3.5">
                      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#8E7763]">
                        <Briefcase className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" /> Experience
                      </p>
                      <p className="font-semibold text-[#181411] dark:text-white mt-1">{member.experience}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Direct Contact Actions */}
              <div className="flex flex-wrap gap-2.5 pt-1">
                {member.phone && (
                  <a
                    href={`tel:${member.phone.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] px-4 py-2.5 text-xs font-bold text-white transition-colors tabular-nums"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#D49B2A] dark:text-white" />
                    Call {member.phone}
                  </a>
                )}
                {waDigits.length >= 10 && (
                  <a
                    href={buildWhatsAppLink(waDigits, BUSINESS_CONFIG.whatsappPrefill)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#111111] px-4 py-2.5 text-xs font-bold text-[#181411] dark:text-white hover:border-[#D49B2A]"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                    WhatsApp
                  </a>
                )}
                {member.email && (
                  <a
                    href={`mailto:${member.email}`}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#111111] px-4 py-2.5 text-xs font-semibold text-[#6E5A49] dark:text-[#A1A1AA] hover:text-[#181411]"
                  >
                    <Mail className="w-3.5 h-3.5" /> Email
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Areas of Expertise */}
          {expertiseList.length > 0 && (
            <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">
                Areas of Expertise
              </h3>
              <div className="flex flex-wrap gap-2">
                {expertiseList.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FDF1E6] dark:bg-[#111111] px-3 py-1.5 text-xs font-semibold text-[#181411] dark:text-white"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Role & Responsibilities */}
          {responsibilityList.length > 0 && (
            <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">
                Role &amp; Responsibilities at {BUSINESS_CONFIG.brandName}
              </h3>
              <ul className="space-y-2 text-xs sm:text-sm text-[#6E5A49] dark:text-[#A1A1AA]">
                {responsibilityList.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#B47B1B] dark:text-[#00C8FF] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Detailed Bio */}
          {member.detailedBio && (
            <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] p-5 space-y-2.5">
              <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">
                About {member.name}
              </h3>
              <p className="text-xs sm:text-sm text-[#6E5A49] dark:text-[#A1A1AA] leading-relaxed whitespace-pre-line">
                {member.detailedBio}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TeamMemberProfileModal;
