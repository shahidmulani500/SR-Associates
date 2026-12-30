import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Briefcase,
  Sparkles,
  MapPin,
  Compass,
  Wrench,
  Ruler,
  Phone,
  Shield,
  Layers,
  FileText,
  Calendar,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { BUSINESS_CONFIG } from '../../config/business';
import type { LocaleBundle } from '../../content';

interface SidebarProps {
  content: LocaleBundle;
}

export const Sidebar: React.FC<SidebarProps> = () => {
  const { user, profile, isAdmin, realtimeConnected, businessSettings } = useApp();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('sr_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sr_sidebar_collapsed', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const sections = [
    {
      group: 'Survey & AI Operations',
      items: [
        {
          key: 'surveyGpt',
          to: '/survey-gpt',
          label: 'SurveyX AI',
          icon: <Sparkles className="w-4 h-4 text-[#168BFF] dark:text-[#00C8FF] shrink-0" />,
          badge: 'AI',
        },
        {
          key: 'portal',
          to: '/portal',
          label: 'Client Portal',
          icon: <Briefcase className="w-4 h-4 text-slate-600 dark:text-zinc-400 shrink-0" />,
        },
        {
          key: 'gis',
          to: '/gis',
          label: 'GIS Map Explorer',
          icon: <MapPin className="w-4 h-4 text-emerald-500 shrink-0" />,
        },
      ],
    },
    {
      group: 'Engineering & Field',
      items: [
        {
          key: 'services',
          to: '/services',
          label: 'Survey Services',
          icon: <Compass className="w-4 h-4 text-indigo-500 shrink-0" />,
        },
        {
          key: 'instrumentLab',
          to: '/instrument-lab',
          label: 'Field Hardware 3D Lab',
          icon: <Wrench className="w-4 h-4 text-amber-500 shrink-0" />,
        },
        {
          key: 'howWeSurvey',
          to: '/how-we-survey',
          label: 'Working Process',
          icon: <Layers className="w-4 h-4 text-cyan-500 shrink-0" />,
        },
        {
          key: 'tools',
          to: '/tools',
          label: 'Area & Unit Tools',
          icon: <Ruler className="w-4 h-4 text-rose-500 shrink-0" />,
        },
      ],
    },
    {
      group: 'Operations & Records',
      items: [
        {
          key: 'reports',
          to: '/portal',
          label: 'Documents & Reports',
          icon: <FileText className="w-4 h-4 text-sky-500 shrink-0" />,
        },
        {
          key: 'booking',
          to: '/contact',
          label: 'Enquiries / Booking',
          icon: <Calendar className="w-4 h-4 text-violet-500 shrink-0" />,
        },
      ],
    },
  ];

  return (
    <aside
      aria-label="Workspace sidebar navigation"
      className={`hidden min-[840px]:flex flex-col shrink-0 border-r border-slate-200 dark:border-[#242424] bg-white dark:bg-[#050505] min-h-[calc(100vh-4.5rem)] sticky top-[72px] self-start justify-between p-3 transition-all duration-300 z-30 ${
        collapsed ? 'w-16 items-center' : 'w-60'
      }`}
    >
      <div className="w-full space-y-4">
        {/* Toggle Collapse Button */}
        <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between'} border-b border-slate-100 dark:border-[#242424] pb-2`}>
          {!collapsed && (
            <span className="text-[11px] font-display font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-500">
              Operations
            </span>
          )}
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* User Card when signed in */}
        {user && !collapsed && (
          <div className="rounded-xl border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#0A0A0A] p-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-bold text-slate-800 dark:text-white truncate">
                {profile?.displayName || user.email}
              </span>
              <span
                title={realtimeConnected ? 'Live real-time sync active' : 'Sync polling active'}
                className={`h-2 w-2 rounded-full shrink-0 ${
                  realtimeConnected ? 'bg-emerald-500' : 'bg-[#168BFF]'
                }`}
              />
            </div>
            <p className="text-[10px] text-slate-500 dark:text-[#A1A1AA] uppercase font-semibold tracking-wider mt-0.5">
              {(profile?.role || 'client').replace('_', ' ')}
            </p>
          </div>
        )}

        {/* Navigation Sections */}
        <nav className="space-y-4 w-full">
          {sections.map((sec, secIdx) => (
            <div key={secIdx} className="space-y-1">
              {!collapsed && (
                <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-600 mb-1">
                  {sec.group}
                </p>
              )}
              {sec.items.map((item) => (
                <NavLink
                  key={item.key}
                  to={item.to}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center rounded-lg px-2.5 py-2 text-xs font-semibold transition-all ${
                      collapsed ? 'justify-center' : 'justify-between gap-2.5'
                    } ${
                      isActive
                        ? 'bg-[#168BFF]/10 text-[#168BFF] dark:text-white dark:bg-[#168BFF]/15 border border-[#168BFF]/30 font-bold'
                        : 'text-slate-700 dark:text-[#A1A1AA] hover:bg-slate-100 dark:hover:bg-[#111111] hover:text-slate-900 dark:hover:text-white border border-transparent'
                    }`
                  }
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {item.icon}
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </div>
                  {!collapsed && item.badge && (
                    <span className="rounded bg-gradient-to-r from-[#168BFF] to-[#00C8FF] px-1.5 py-0.5 text-[9px] font-bold text-white uppercase tracking-wider shadow-sm">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          ))}

          {/* Admin link if user has admin privileges */}
          {isAdmin && (
            <div className="pt-2 border-t border-slate-100 dark:border-[#242424]">
              <NavLink
                to="/admin"
                title={collapsed ? 'Admin Console' : undefined}
                className={({ isActive }) =>
                  `flex items-center rounded-lg px-2.5 py-2 text-xs font-bold transition-colors ${
                    collapsed ? 'justify-center' : 'gap-2.5'
                  } ${
                    isActive
                      ? 'border-[#168BFF] bg-[#168BFF] text-white'
                      : 'border border-[#168BFF]/40 bg-[#168BFF]/10 text-[#168BFF] dark:text-[#00C8FF] hover:border-[#168BFF]'
                  }`
                }
              >
                <Shield className="w-4 h-4 shrink-0" />
                {!collapsed && <span>Admin Console</span>}
              </NavLink>
            </div>
          )}
        </nav>
      </div>

      {/* Footer info (only when expanded) */}
      {!collapsed && (
        <div className="mt-4 rounded-xl border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#0A0A0A] p-2.5 text-xs space-y-1.5 w-full">
          <p className="font-display font-bold text-slate-800 dark:text-white text-[11px]">{BUSINESS_CONFIG.owner.name}</p>
          <p className="text-[10px] text-slate-500 dark:text-[#A1A1AA] leading-snug">
            Daund, Pune · {businessSettings.workingHours}
          </p>
          <a
            href={`tel:${(businessSettings.phone || BUSINESS_CONFIG.owner.phoneDisplay).replace(/\s+/g, '')}`}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-gradient-to-r from-[#168BFF] to-[#00C8FF] px-2.5 py-1.5 text-[10px] font-semibold text-white hover:opacity-90 tabular-nums shadow-sm"
          >
            <Phone className="w-3 h-3" />
            {businessSettings.phone || BUSINESS_CONFIG.owner.phoneDisplay}
          </a>
        </div>
      )}
    </aside>
  );
};
