import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, Phone, X, Sparkles, UserCheck, Shield, LogOut, Sun, Moon, Images, Smartphone, Settings } from 'lucide-react';
import { Logo } from '../ui/Logo';
import { PWAInstallButton } from '../ui/PWAInstallButton';
import { NotificationBell } from '../ui/NotificationBell';
import { LanguagePanel } from '../ui/LanguagePanel';
import { BUSINESS_CONFIG } from '../../config/business';
import { trackEvent } from '../../lib/analytics';
import { useApp } from '../../contexts/AppContext';
import type { LocaleBundle, LocaleCode } from '../../content';

interface HeaderProps {
  content: LocaleBundle;
  locale: LocaleCode;
  onChangeLocale: (loc: LocaleCode) => void;
}

export const Header: React.FC<HeaderProps> = ({ locale, onChangeLocale }) => {
  const { user, profile, isAdmin, openAuthModal, signOutUser, cmsConfig, theme, toggleTheme } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  const primaryNavLinks = [
    { to: '/', label: 'Home', end: true },
    { to: '/projects', label: 'Projects' },
    { to: '/how-we-survey', label: 'Working' },
    { to: '/team', label: 'Team', matchPaths: ['/team', '/about'] },
    { to: '/contact', label: 'Contact' },
    { to: '/gallery', label: 'Gallery', highlight: true },
  ];

  return (
    <>
      <header
        className={`sticky top-0 z-40 w-full transition-colors duration-200 ${
          scrolled
            ? 'bg-white/95 dark:bg-[#000000]/95 backdrop-blur-md border-b border-[#EAD8C5] dark:border-[#242424] shadow-sm'
            : 'bg-white/90 dark:bg-[#000000]/90 backdrop-blur-sm border-b border-[#EAD8C5]/90 dark:border-[#242424]/70'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px]">
          <Link to="/" className="shrink-0" aria-label="S.R. Associates home">
            <Logo />
          </Link>

          <nav aria-label="Primary site navigation" className="hidden min-[960px]:flex items-center gap-1 lg:gap-1.5">
            {primaryNavLinks.map((item) => {
              const isMatched = item.matchPaths
                ? item.matchPaths.some((p) => location.pathname === p || location.pathname.startsWith(`${p}/`))
                : item.end
                ? location.pathname === item.to
                : location.pathname.startsWith(item.to);

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  data-active={isMatched ? 'true' : 'false'}
                  className={() =>
                    `sr-nav-link px-3.5 py-2 text-xs lg:text-sm font-semibold rounded-xl whitespace-nowrap border ${
                      isMatched
                        ? 'bg-[#181411] dark:bg-[#168BFF] border-[#181411] dark:border-[#38A0FF] text-white'
                        : item.highlight
                        ? 'border-[#EAD8C5] dark:border-[#168BFF]/40 bg-[#FDF1E6] dark:bg-[#168BFF]/10 text-[#181411] dark:text-[#00C8FF] hover:border-[#D49B2A] dark:hover:border-[#00C8FF] hover:bg-white dark:hover:bg-[#168BFF]/18'
                        : 'border-transparent text-[#6E5A49] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white hover:bg-[#FFF9F2] dark:hover:bg-white/[0.06] hover:border-[#EAD8C5] dark:hover:border-[#168BFF]/35'
                    }`
                  }
                >
                  <span className="relative z-10 flex items-center gap-1.5">
                    {item.highlight && <Images className={`w-3.5 h-3.5 ${isMatched ? 'text-[#D49B2A] dark:text-white' : 'text-[#B47B1B] dark:text-[#00C8FF]'}`} />}
                    {item.label}
                  </span>
                </NavLink>
              );
            })}
          </nav>

          <div className="hidden min-[840px]:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              title={theme === 'dark' ? 'Switch to Warm Cream Light Theme' : 'Switch to Dark Theme'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] text-[#6E5A49] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white hover:border-[#D49B2A] dark:hover:border-[#168BFF] transition-all"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-[#181411]" />
              )}
            </button>

            <LanguagePanel locale={locale} onChangeLocale={onChangeLocale} compact />
            <PWAInstallButton compact />
            <NotificationBell />

            {user ? (
              <div className="inline-flex items-center gap-2">
                {isAdmin && (
                  <NavLink
                    to="/admin"
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                        isActive
                          ? 'border-[#181411] dark:border-[#168BFF] bg-[#181411] dark:bg-[#168BFF] text-white'
                          : 'border-[#EAD8C5] dark:border-[#168BFF]/40 bg-[#FDF1E6] dark:bg-[#168BFF]/10 text-[#181411] dark:text-[#00C8FF] hover:border-[#D49B2A] dark:hover:border-[#168BFF]'
                      }`
                    }
                  >
                    <Shield className="w-3.5 h-3.5 text-[#D49B2A] dark:text-[#168BFF]" />
                    <span>Admin</span>
                  </NavLink>
                )}
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  title={`Signed in as ${profile?.displayName || user.email} — Click to sign out`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] px-2.5 py-1.5 text-xs font-semibold text-[#181411] dark:text-white hover:border-[#D49B2A] dark:hover:border-[#168BFF] transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5 text-[#6E5A49] dark:text-[#A1A1AA]" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap"
              >
                <UserCheck className="w-3.5 h-3.5 text-[#D49B2A] dark:text-white" />
                <span>Sign In</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 min-[840px]:hidden">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] text-[#181411] dark:text-[#A1A1AA]"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-[#181411]" />
              )}
            </button>
            <LanguagePanel locale={locale} onChangeLocale={onChangeLocale} compact />
            <NotificationBell />
            <a
              href={BUSINESS_CONFIG.owner.phoneHref}
              onClick={() => trackEvent('call_tap', 'header_mobile')}
              aria-label={`Call ${BUSINESS_CONFIG.owner.name}`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#EAD8C5] dark:border-[#242424] text-[#181411] dark:text-white bg-[#FFF9F2] dark:bg-[#0A0A0A]"
            >
              <Phone className="w-4 h-4 text-[#B47B1B] dark:text-[#168BFF]" />
            </a>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#181411] dark:bg-white text-white dark:text-slate-900"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div
          className="min-[840px]:hidden fixed inset-x-0 top-16 sm:top-[72px] bottom-0 z-50 bg-[#FFF9F2] dark:bg-[#000000] border-t border-[#EAD8C5] dark:border-[#242424] overflow-y-auto px-5 py-6 pb-20 text-[#1C1612] dark:text-white"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div className="mx-auto max-w-md space-y-5">
            <div className="grid grid-cols-2 gap-2.5">
              {cmsConfig.surveyGptEnabled !== false && (
                <Link
                  to="/survey-gpt"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-gradient-to-r dark:from-[#168BFF] dark:to-[#00C8FF] px-3 py-3 text-xs font-bold text-white shadow-sm"
                >
                  <Sparkles className="w-4 h-4 text-[#D49B2A] dark:text-white" /> SurveyX AI
                </Link>
              )}
              <Link
                to="/gallery"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#168BFF]/40 bg-[#FDF1E6] dark:bg-[#168BFF]/10 px-3 py-3 text-xs font-bold text-[#181411] dark:text-[#00C8FF]"
              >
                <Images className="w-4 h-4 text-[#B47B1B] dark:text-[#00C8FF]" /> Gallery
              </Link>
              <Link
                to="/app"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-3 py-2.5 text-xs font-bold text-[#181411] dark:text-white"
              >
                <Smartphone className="w-4 h-4 text-[#B47B1B] dark:text-[#168BFF]" /> App View
              </Link>
              <Link
                to="/portal"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-3 py-2.5 text-xs font-bold text-[#181411] dark:text-white"
              >
                <UserCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" /> Client Portal
              </Link>
              <Link
                to="/settings"
                onClick={() => setMenuOpen(false)}
                className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-3 py-2.5 text-xs font-bold text-[#181411] dark:text-white"
              >
                <Settings className="w-4 h-4 text-amber-600 dark:text-amber-400" /> Personal Settings (Theme, Text Size, Motion)
              </Link>
              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setMenuOpen(false)}
                  className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl border border-[#181411] dark:border-[#168BFF] bg-[#181411] dark:bg-[#168BFF]/15 px-3 py-2.5 text-xs font-bold text-white dark:text-[#00C8FF]"
                >
                  <Shield className="w-3.5 h-3.5 text-[#D49B2A] dark:text-[#00C8FF]" /> Admin Panel
                </Link>
              )}
              <PWAInstallButton className="w-full col-span-2" />
            </div>

            <nav aria-label="Mobile navigation" className="flex flex-col divide-y divide-[#EAD8C5] dark:divide-[#242424]">
              {[
                { to: '/', label: 'Home', end: true },
                { to: '/projects', label: 'Projects' },
                { to: '/how-we-survey', label: 'Working' },
                { to: '/team', label: 'Team', matchAbout: true },
                { to: '/contact', label: 'Contact' },
                { to: '/gallery', label: 'Gallery' },
                { to: '/services', label: 'Survey Services' },
                { to: '/instrument-lab', label: 'Hardware Lab' },
                { to: '/tools', label: 'Area Calculator' },
              ].map((item, idx) => {
                const isActive = item.end
                  ? location.pathname === item.to
                  : item.matchAbout
                  ? location.pathname.startsWith('/team') || location.pathname === '/about'
                  : location.pathname.startsWith(item.to);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMenuOpen(false)}
                    className={() =>
                      `flex items-center justify-between py-3 font-display text-base font-semibold transition-colors ${
                        isActive
                          ? 'text-[#181411] dark:text-[#168BFF] font-bold'
                          : 'text-[#6E5A49] dark:text-white hover:text-[#181411] dark:hover:text-[#168BFF]'
                      }`
                    }
                  >
                    <span>{item.label}</span>
                    <span className="text-xs font-medium text-[#8E7763] dark:text-zinc-500 tabular-nums">
                      0{idx + 1}
                    </span>
                  </NavLink>
                );
              })}
            </nav>

            <div className="space-y-3 pt-2">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    void signOutUser();
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-5 py-3 text-xs font-semibold text-[#181411] dark:text-white"
                >
                  <LogOut className="w-4 h-4" /> Sign Out ({user.email})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    openAuthModal('login');
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-5 py-3 text-sm font-semibold text-white"
                >
                  <UserCheck className="w-4 h-4 text-[#D49B2A] dark:text-white" /> Sign In / Create Account
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
