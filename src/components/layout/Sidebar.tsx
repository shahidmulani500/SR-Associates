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

export const Sidebar: React.FC<SidebarProps> = React.memo(() => {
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
          className={`h-full overflow-y-auto overscroll-contain sidebar-scroll ${
            collapsed ? 'px-0' : 'pr-1'
          }`}
        >
          <nav className={`w-full py-1 ${collapsed ? 'space-y-2' : 'space-y-4'}`}>
            {SIDEBAR_NAV_GROUPS.map((sec, secIdx) => (
              <div key={secIdx} className={collapsed ? 'space-y-1.5 flex flex-col items-center' : 'space-y-1'}>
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
                      title={item.label}
                      aria-label={item.label}
                      className={({ isActive }) =>
                        collapsed
                          ? `group relative flex h-10 w-10 mx-auto items-center justify-center rounded-xl border transition-colors duration-200 ${
                              isActive
                                ? 'bg-[#181411] dark:bg-[#168BFF]/25 text-[#F5C55C] dark:text-[#38D6FF] border-[#181411] dark:border-[#168BFF]/60 shadow-sm'
                                : 'border-transparent text-[#5A4839] dark:text-[#C4C4CC] hover:bg-[#FDF1E6] dark:hover:bg-[#141418] hover:border-[#EAD8C5] dark:hover:border-[#168BFF]/35'
                            }`
                          : `sr-sidebar-link group flex items-center justify-between gap-2 rounded-xl px-2 py-2 text-xs font-semibold border ${
                              isActive
                                ? 'bg-[#181411] dark:bg-[#168BFF]/18 text-white border-[#181411] dark:border-[#168BFF]/50 font-bold shadow-sm'
                                : 'text-[#5A4839] dark:text-[#C4C4CC] hover:bg-[#FDF1E6]/90 dark:hover:bg-[#111111] hover:text-[#181411] dark:hover:text-white border-transparent hover:border-[#EAD8C5] dark:hover:border-[#168BFF]/35'
                            }`
                      }
                    >
                      {({ isActive }) =>
                        collapsed ? (
                          <span
                            className={`flex h-7 w-7 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-105 ${
                              isActive
                                ? 'bg-[#D49B2A]/20 dark:bg-[#168BFF]/30 ring-1 ring-[#D49B2A]/50 dark:ring-[#00C8FF]/45'
                                : item.iconBgClass
                            }`}
                          >
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isActive
                                  ? 'text-[#F5C55C] dark:text-[#38D6FF]'
                                  : item.iconColorClass
                              }`}
                            />
                          </span>
                        ) : (
                          <>
                            <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                              <span
                                className={`h-7 w-7 shrink-0 rounded-lg flex items-center justify-center transition-transform duration-200 group-hover:scale-105 ${
                                  isActive
                                    ? 'bg-[#D49B2A]/20 dark:bg-[#168BFF]/30 ring-1 ring-[#D49B2A]/50 dark:ring-[#00C8FF]/45'
                                    : item.iconBgClass
                                }`}
                              >
                                <Icon
                                  className={`w-4 h-4 shrink-0 ${
                                    isActive
                                      ? 'text-[#F5C55C] dark:text-[#38D6FF]'
                                      : item.iconColorClass
                                  }`}
                                />
                              </span>
                              <span className="truncate">{item.label}</span>
                            </div>
                            {item.badge && (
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
                        )
                      }
                    </NavLink>
                  );
                })}
              </div>
            ))}

            {/* Admin Console Link */}
            {isAdmin && (() => {
              const AdminIcon = ADMIN_NAV_ITEM.icon;
              return (
                <div className="pt-2 border-t border-[#EAD8C5] dark:border-[#242424] flex justify-center">
                  <NavLink
                    to={ADMIN_NAV_ITEM.to}
                    title={ADMIN_NAV_ITEM.label}
                    aria-label={ADMIN_NAV_ITEM.label}
                    className={({ isActive }) =>
                      collapsed
                        ? `group flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                            isActive
                              ? 'bg-[#181411] dark:bg-[#168BFF] text-white shadow-sm'
                              : 'border border-[#EAD8C5] dark:border-[#168BFF]/40 bg-[#FDF1E6] dark:bg-[#168BFF]/10 text-[#181411] dark:text-[#00C8FF] hover:border-[#D49B2A] dark:hover:border-[#168BFF]'
                          }`
                        : `group flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-xs font-bold transition-colors ${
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
                            className={`w-4 h-4 shrink-0 ${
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

      {/* Compact Install App + Amir Mulani Call Bar */}
      {collapsed ? (
        <div className="shrink-0 mt-2 w-full flex flex-col items-center gap-1.5">
          <PWAInstallButton variant="icon" className="h-9 w-9 rounded-lg" />
          <a
            href={`tel:${(businessSettings.phone || BUSINESS_CONFIG.owner.phoneDisplay).replace(/\s+/g, '')}`}
            title={`Call ${BUSINESS_CONFIG.owner.name}: ${businessSettings.phone || BUSINESS_CONFIG.owner.phoneDisplay}`}
            aria-label={`Call ${BUSINESS_CONFIG.owner.name}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#181411] dark:bg-[#0A0A0A] border border-[#181411] dark:border-[#2A2A2A] text-[#D49B2A] hover:bg-[#2C241E] dark:hover:border-[#168BFF] transition-colors"
          >
            <Phone className="w-3.5 h-3.5" />
          </a>
        </div>
      ) : (
        <div className="shrink-0 mt-2 pt-2 border-t border-[#EAD8C5] dark:border-[#242424] w-full space-y-1.5">
          <div className="flex items-center gap-1.5 w-full">
            <PWAInstallButton variant="mini" />
            <a
              href={`tel:${(businessSettings.phone || BUSINESS_CONFIG.owner.phoneDisplay).replace(/\s+/g, '')}`}
              title={`Call ${BUSINESS_CONFIG.owner.name} · ${businessSettings.phone || BUSINESS_CONFIG.owner.phoneDisplay}`}
              aria-label={`Call ${BUSINESS_CONFIG.owner.name}`}
              className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#181411] dark:bg-[#111111] border border-[#181411] dark:border-[#2A2A2A] px-2.5 py-2 text-[11px] font-bold text-white hover:bg-[#2C241E] dark:hover:border-[#168BFF] transition-colors whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5 text-[#D49B2A] shrink-0" />
              <span className="truncate">Call Amir</span>
            </a>
          </div>
          <p
            title={businessSettings.address || BUSINESS_CONFIG.officeAddress}
            className="text-[10px] text-[#6E5A49] dark:text-[#A1A1AA] px-0.5 truncate"
          >
            {businessSettings.address || BUSINESS_CONFIG.officeAddress}
          </p>
        </div>
      )}
    </aside>
  );
});
