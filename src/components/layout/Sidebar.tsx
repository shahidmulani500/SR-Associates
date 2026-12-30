import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Phone,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { BUSINESS_CONFIG } from '../../config/business';
import { SIDEBAR_NAV_GROUPS, ADMIN_NAV_ITEM } from '../../config/navigation';
import { useUserDisplayPreferences } from '../../hooks/useUserPreferences';
import { PWAInstallButton } from '../ui/PWAInstallButton';
import type { LocaleBundle } from '../../content';

interface SidebarProps {
  content: LocaleBundle;
}

export const Sidebar: React.FC<SidebarProps> = () => {
  const { user, profile, isAdmin, realtimeConnected, businessSettings } = useApp();
  const { prefs, updatePrefs } = useUserDisplayPreferences(user?.uid);
  const collapsed = prefs.sidebarStyle === 'compact';

  const navRef = useRef<HTMLDivElement | null>(null);
  const [scrollState, setScrollState] = useState({
    canScroll: false,
    atBottom: true,
  });

  const updateScrollIndicator = useCallback(() => {
    const el = navRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const maxScroll = Math.max(0, scrollHeight - clientHeight);
    setScrollState({
      canScroll: maxScroll > 6,
      atBottom: scrollTop >= maxScroll - 4,
    });
  }, []);

  useEffect(() => {
    updateScrollIndicator();
    window.addEventListener('resize', updateScrollIndicator);
    return () => window.removeEventListener('resize', updateScrollIndicator);
  }, [updateScrollIndicator, collapsed, isAdmin, user]);

  const toggleCollapsed = () => {
    updatePrefs({ sidebarStyle: collapsed ? 'expanded' : 'compact' });
  };

  return (
    <aside
      aria-label="Workspace sidebar navigation"
      className={`hidden min-[840px]:flex flex-col shrink-0 border-r border-[#EAD8C5] dark:border-[#242424] bg-[#FFFFFF] dark:bg-[#050505] h-[calc(100vh-4.5rem)] sticky top-[72px] self-start overflow-hidden p-3 transition-all duration-300 z-30 ${
        collapsed ? 'w-[72px] items-center' : 'w-64'
      }`}
    >
      {/* Top Pinned Header + User Card */}
      <div className="w-full shrink-0 space-y-3 pb-2">
        <div
          className={`flex items-center ${
            collapsed ? 'justify-center' : 'justify-between'
          } border-b border-[#EAD8C5] dark:border-[#242424] pb-2`}
        >
          {!collapsed && (
            <span className="text-[11px] font-display font-bold uppercase tracking-wider text-[#8E7763] dark:text-zinc-500">
              Navigation
            </span>
          )}
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-[#6E5A49] hover:text-[#181411] dark:text-zinc-400 dark:hover:text-white hover:bg-[#FDF1E6] dark:hover:bg-zinc-800 transition-colors"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {user && !collapsed && (
          <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] p-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-bold text-[#181411] dark:text-white truncate">
                {profile?.displayName || user.email}
              </span>
              <span
                title={realtimeConnected ? 'Live sync active' : 'Sync active'}
                className={`h-2 w-2 rounded-full shrink-0 ${
                  realtimeConnected ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-[#D49B2A] dark:bg-[#168BFF]'
                }`}
              />
            </div>
            <p className="text-[10px] text-[#8E7763] dark:text-[#A1A1AA] uppercase font-semibold tracking-wider mt-0.5">
              {(profile?.role || 'client').replace('_', ' ')}
            </p>
          </div>
        )}
      </div>

      {/* Single Clean Scrollable Navigation Region with Distinct Colored Icons */}
      <div className="relative flex-1 min-h-0 w-full">
        <div
          ref={navRef}
          onScroll={updateScrollIndicator}
          className="h-full overflow-y-auto overscroll-contain pr-1 sidebar-scroll"
        >
          <nav className="space-y-4 w-full py-1">
            {SIDEBAR_NAV_GROUPS.map((sec, secIdx) => (
              <div key={secIdx} className="space-y-1">
                {!collapsed && (
                  <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-[#8E7763] dark:text-zinc-500 mb-1">
                    {sec.group}
                  </p>
                )}
                {sec.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.key}
                      to={item.to}
                      end={item.end}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `sr-sidebar-link group flex items-center rounded-xl px-2 py-2 text-xs font-semibold border ${
                          collapsed ? 'justify-center' : 'justify-between gap-2'
                        } ${
                          isActive
                            ? 'bg-[#181411] dark:bg-[#168BFF]/18 text-white border-[#181411] dark:border-[#168BFF]/50 font-bold shadow-sm'
                            : 'text-[#5A4839] dark:text-[#C4C4CC] hover:bg-[#FDF1E6]/90 dark:hover:bg-[#111111] hover:text-[#181411] dark:hover:text-white border-transparent hover:border-[#EAD8C5] dark:hover:border-[#168BFF]/35'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                            <span
                              className={`h-7 w-7 shrink-0 rounded-lg flex items-center justify-center transition-all duration-200 group-hover:scale-110 group-hover:shadow-sm ${
                                isActive
                                  ? 'bg-[#D49B2A]/20 dark:bg-[#168BFF]/30 ring-1 ring-[#D49B2A]/50 dark:ring-[#00C8FF]/45'
                                  : item.iconBgClass
                              }`}
                            >
                              <Icon
                                className={`w-4 h-4 ${
                                  isActive
                                    ? 'text-[#F5C55C] dark:text-[#38D6FF]'
                                    : item.iconColorClass
                                }`}
                              />
                            </span>
                            {!collapsed && <span className="truncate">{item.label}</span>}
                          </div>
                          {!collapsed && item.badge && (
                            <span
                              className={`relative z-10 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider shrink-0 ${
                                isActive
                                  ? 'bg-[#D49B2A] text-[#181411]'
                                  : 'bg-violet-100 dark:bg-violet-500/25 text-violet-700 dark:text-violet-300'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            ))}

            {/* Admin Console Link */}
            {isAdmin && (() => {
              const AdminIcon = ADMIN_NAV_ITEM.icon;
              return (
                <div className="pt-2 border-t border-[#EAD8C5] dark:border-[#242424]">
                  <NavLink
                    to={ADMIN_NAV_ITEM.to}
                    title={collapsed ? ADMIN_NAV_ITEM.label : undefined}
                    className={({ isActive }) =>
                      `group flex items-center rounded-xl px-2 py-2 text-xs font-bold transition-all ${
                        collapsed ? 'justify-center' : 'gap-2.5'
                      } ${
                        isActive
                          ? 'bg-[#181411] dark:bg-[#168BFF] text-white shadow-sm'
                          : 'border border-[#EAD8C5] dark:border-[#168BFF]/40 bg-[#FDF1E6] dark:bg-[#168BFF]/10 text-[#181411] dark:text-[#00C8FF] hover:border-[#D49B2A] dark:hover:border-[#168BFF]'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className={`h-7 w-7 shrink-0 rounded-lg flex items-center justify-center ${
                            isActive
                              ? 'bg-[#D49B2A]/25 dark:bg-white/20'
                              : ADMIN_NAV_ITEM.iconBgClass
                          }`}
                        >
                          <AdminIcon
                            className={`w-4 h-4 ${
                              isActive
                                ? 'text-[#F5C55C] dark:text-white'
                                : ADMIN_NAV_ITEM.iconColorClass
                            }`}
                          />
                        </span>
                        {!collapsed && <span>{ADMIN_NAV_ITEM.label}</span>}
                      </>
                    )}
                  </NavLink>
                </div>
              );
            })()}
          </nav>
        </div>

        {/* Bottom Scroll Cue */}
        {scrollState.canScroll && !scrollState.atBottom && !collapsed && (
          <button
            type="button"
            onClick={() => navRef.current?.scrollBy({ top: 120, behavior: 'smooth' })}
            aria-label="Scroll down sidebar menu"
            className="absolute bottom-1 right-2 inline-flex items-center gap-1 rounded-full border border-[#EAD8C5] dark:border-[#242424] bg-white/95 dark:bg-[#0A0A0A]/95 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#B47B1B] dark:text-[#00C8FF] shadow-sm"
          >
            <span>More</span>
            <ChevronDown className="w-2.5 h-2.5" />
          </button>
        )}
      </div>

      {/* Install App / Open App Card + Dark Espresso Footer Contact Card */}
      {collapsed ? (
        <div className="shrink-0 mt-3 w-full flex justify-center">
          <PWAInstallButton variant="icon" />
        </div>
      ) : (
        <div className="shrink-0 mt-3 space-y-2 w-full">
          <PWAInstallButton variant="card" />
          <a
            href={`tel:${(businessSettings.phone || BUSINESS_CONFIG.owner.phoneDisplay).replace(/\s+/g, '')}`}
            className="flex items-center justify-between gap-2 rounded-2xl bg-[#181411] dark:bg-[#0A0A0A] dark:border dark:border-[#242424] p-3 text-white hover:bg-[#2C241E] dark:hover:border-[#168BFF] transition-colors shadow-sm"
          >
            <div className="min-w-0">
              <p className="font-display font-bold text-xs truncate">
                {BUSINESS_CONFIG.owner.name}
              </p>
              <p className="text-[10px] text-white/70 tabular-nums truncate">
                {businessSettings.phone || BUSINESS_CONFIG.owner.phoneDisplay}
              </p>
            </div>
            <span className="h-9 w-9 shrink-0 rounded-full bg-[#D49B2A] text-[#181411] flex items-center justify-center">
              <Phone className="w-4 h-4" />
            </span>
          </a>
          <p className="text-[10px] text-[#8E7763] dark:text-[#A1A1AA] px-1 leading-snug">
            {businessSettings.address || BUSINESS_CONFIG.officeAddress}
          </p>
        </div>
      )}
    </aside>
  );
};
