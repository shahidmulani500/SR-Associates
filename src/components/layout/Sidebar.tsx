import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Home,
  Briefcase,
  Sparkles,
  MapPin,
  Compass,
  Wrench,
  Ruler,
  FolderKanban,
  Phone,
  Shield,
  Users,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { BUSINESS_CONFIG } from '../../config/business';
import type { LocaleBundle } from '../../content';

interface SidebarProps {
  content: LocaleBundle;
}

export const Sidebar: React.FC<SidebarProps> = ({ content }) => {
  const { user, profile, isAdmin, realtimeConnected, cmsConfig, businessSettings } = useApp();

  const vis = cmsConfig.navVisibility || {};
  const lbl = cmsConfig.navLabels || {};

  const navItems = [
    { key: 'home', to: '/', label: lbl['/'] || content.site.nav[0]?.label || 'Home', icon: <Home className="w-4 h-4" />, end: true, show: true },
    { key: 'portal', to: '/portal', label: lbl['/portal'] || 'Client Portal', icon: <Briefcase className="w-4 h-4" />, show: vis.portal !== false },
    {
      key: 'surveyGpt',
      to: '/survey-gpt',
      label: lbl['/survey-gpt'] || 'SurveyX AI',
      icon: <Sparkles className="w-4 h-4 text-[#00C8FF]" />,
      show: vis.surveyGpt !== false && cmsConfig.surveyGptEnabled !== false,
    },
    { key: 'gis', to: '/gis', label: lbl['/gis'] || 'GIS Explorer', icon: <MapPin className="w-4 h-4" />, show: vis.gis !== false },
    { key: 'services', to: '/services', label: lbl['/services'] || content.site.nav[1]?.label || 'Services', icon: <Compass className="w-4 h-4" />, show: vis.services !== false },
    { key: 'instrumentLab', to: '/instrument-lab', label: lbl['/instrument-lab'] || content.site.nav[3]?.label || 'Instrument Lab', icon: <Wrench className="w-4 h-4" />, show: vis.instrumentLab !== false },
    { key: 'tools', to: '/tools', label: lbl['/tools'] || content.site.nav[4]?.label || 'Area Tools', icon: <Ruler className="w-4 h-4" />, show: vis.tools !== false },
    { key: 'projects', to: '/projects', label: lbl['/projects'] || content.site.nav[5]?.label || 'Projects', icon: <FolderKanban className="w-4 h-4" />, show: vis.projects !== false },
    { key: 'about', to: '/about', label: lbl['/about'] || content.site.nav[6]?.label || 'Team', icon: <Users className="w-4 h-4" />, show: vis.about !== false },
    { key: 'contact', to: '/contact', label: lbl['/contact'] || content.site.nav[7]?.label || 'Request Survey', icon: <Phone className="w-4 h-4" />, show: vis.contact !== false },
  ].filter((item) => item.show);

  return (
    <aside
      aria-label="Workspace sidebar navigation"
      className="hidden min-[840px]:flex flex-col w-60 shrink-0 border-r border-[#242424] bg-[#050505] min-h-[calc(100vh-4.5rem)] sticky top-[72px] self-start justify-between p-3.5"
    >
      <div className="space-y-4">
        {user && (
          <div className="rounded-xl border border-[#242424] bg-[#0A0A0A] p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-bold text-white truncate">
                {profile?.displayName || user.email}
              </span>
              <span
                title={realtimeConnected ? 'Live real-time sync active' : 'Sync polling active'}
                className={`h-2 w-2 rounded-full shrink-0 ${
                  realtimeConnected ? 'bg-[#00C8FF]' : 'bg-[#168BFF]'
                }`}
              />
            </div>
            <p className="text-[11px] text-[#A1A1AA] uppercase font-semibold tracking-wider mt-0.5">
              {(profile?.role || 'client').replace('_', ' ')}
            </p>
          </div>
        )}

        <nav className="space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? 'bg-[#168BFF]/15 text-white border border-[#168BFF]/50'
                    : 'text-[#A1A1AA] hover:bg-[#111111] hover:text-white border border-transparent'
                }`
              }
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}

          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `mt-2 flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs font-bold transition-colors ${
                  isActive
                    ? 'border-[#168BFF] bg-[#168BFF] text-white'
                    : 'border-[#168BFF]/40 bg-[#168BFF]/10 text-[#00C8FF] hover:border-[#168BFF]'
                }`
              }
            >
              <Shield className="w-4 h-4" />
              <span>Admin Console</span>
            </NavLink>
          )}
        </nav>
      </div>

      <div className="mt-6 rounded-xl border border-[#242424] bg-[#0A0A0A] p-3 text-xs space-y-2">
        <p className="font-display font-bold text-white">{BUSINESS_CONFIG.owner.name}</p>
        <p className="text-[11px] text-[#A1A1AA] leading-snug">
          Daund, Pune · {businessSettings.workingHours}
        </p>
        <a
          href={`tel:${(businessSettings.phone || BUSINESS_CONFIG.owner.phoneDisplay).replace(/\s+/g, '')}`}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-gradient-to-r from-[#168BFF] to-[#00C8FF] px-3 py-2 text-[11px] font-semibold text-white hover:opacity-90 tabular-nums"
        >
          <Phone className="w-3.5 h-3.5" />
          {businessSettings.phone || BUSINESS_CONFIG.owner.phoneDisplay}
        </a>
      </div>
    </aside>
  );
};
