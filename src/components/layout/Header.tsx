import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, Phone, X, Sparkles, UserCheck, Shield, LogOut, Sun, Moon, Images } from 'lucide-react';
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

  // Strict 6 primary navigation links as required by user prompt
  const primaryNavLinks = [
    { to: '/', label: 'Home', end: true },
    { to: '/projects', label: 'Projects' },
    { to: '/about', label: 'About' },
    { to: '/about#team', label: 'Team' },
    { to: '/contact', label: 'Contact' },
    { to: '/gallery', label: 'Gallery', highlight: true },
  ];

  return (
    <>
      <header
        className={`sticky top-0 z-40 w-full transition-colors duration-200 ${
          scrolled
            ? 'bg-white/95 dark:bg-[#000000]/95 backdrop-blur-md border-b border-slate-200 dark:border-[#242424] shadow-sm'
            : 'bg-white/90 dark:bg-[#000000]/90 backdrop-blur-sm border-b border-slate-200/80 dark:border-[#242424]/70'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px]">
          {/* Logo */}
          <Link to="/" className="shrink-0" aria-label="S.R. Associates home">
            <Logo />
          </Link>

          {/* Desktop 6 Primary Horizontal Navigation Links */}
          <nav aria-label="Primary site navigation" className="hidden min-[960px]:flex items-center gap-1 lg:gap-2">
            {primaryNavLinks.map((item) => {
              if (item.to.includes('#')) {
                return (
                  <a
                    key={item.to}
                    href={item.to}
                    className="px-3 py-2 text-xs lg:text-sm font-semibold text-slate-700 dark:text-[#A1A1AA] hover:text-[#168BFF] dark:hover:text-white rounded-lg transition-colors"
                  >
                    {item.label}
                  </a>
                );
              }
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `px-3 py-2 text-xs lg:text-sm font-semibold rounded-lg transition-all ${
                      item.highlight
                        ? isActive
                          ? 'bg-[#168BFF] text-white shadow-sm'
                          : 'border border-[#168BFF]/40 text-[#168BFF] dark:text-[#00C8FF] hover:bg-[#168BFF]/10'
                        : isActive
                        ? 'text-[#168BFF] dark:text-white bg-slate-100 dark:bg-white/10 font-bold'
                        : 'text-slate-700 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/5'
                    }`
                  }
                >
                  <span className="flex items-center gap-1.5">
                    {item.highlight && <Images className="w-3.5 h-3.5" />}
                    {item.label}
                  </span>
                </NavLink>
              );
            })}
          </nav>

          {/* Top Right Actions: Theme Switcher, Language, Notification, Auth */}
          <div className="hidden min-[840px]:flex items-center gap-2 shrink-0">
            {/* Sun / Moon Light & Dark Theme Toggle Button */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              title={theme === 'dark' ? 'Switch to Light Theme (Sun)' : 'Switch to Dark Theme (Moon)'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#0A0A0A] text-slate-700 dark:text-[#A1A1AA] hover:text-[#168BFF] dark:hover:text-white hover:border-[#168BFF] transition-all"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400 animate-in fade-in duration-200" />
              ) : (
                <Moon className="w-4 h-4 text-[#168BFF] animate-in fade-in duration-200" />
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
                      `inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                        isActive
                          ? 'border-[#168BFF] bg-[#168BFF] text-white'
                          : 'border-[#168BFF]/40 bg-[#168BFF]/10 text-[#168BFF] dark:text-[#00C8FF] hover:border-[#168BFF]'
                      }`
                    }
                  >
                    <Shield className="w-3.5 h-3.5 text-[#168BFF]" />
                    <span>Admin</span>
                  </NavLink>
                )}
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  title={`Signed in as ${profile?.displayName || user.email} — Click to sign out`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#0A0A0A] px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-white hover:border-[#168BFF] transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5 text-slate-500 dark:text-[#A1A1AA]" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                title="Optional sign-in for cross-device sync or staff access"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#0A0A0A] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-white hover:border-[#168BFF] transition-colors whitespace-nowrap"
              >
                <UserCheck className="w-3.5 h-3.5 text-[#168BFF]" />
                <span>Account</span>
              </button>
            )}
          </div>

          {/* Mobile (<840px) Top Bar Actions */}
          <div className="flex items-center gap-1.5 min-[840px]:hidden">
            {/* Mobile Theme Toggle Button */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#0A0A0A] text-slate-700 dark:text-[#A1A1AA]"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-[#168BFF]" />
              )}
            </button>
            <LanguagePanel locale={locale} onChangeLocale={onChangeLocale} compact />
            <NotificationBell />
            <a
              href={BUSINESS_CONFIG.owner.phoneHref}
              onClick={() => trackEvent('call_tap', 'header_mobile')}
              aria-label={`Call ${BUSINESS_CONFIG.owner.name}`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-[#242424] text-slate-800 dark:text-white bg-slate-50 dark:bg-[#0A0A0A]"
            >
              <Phone className="w-4 h-4 text-[#168BFF]" />
            </a>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900"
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
          className="min-[840px]:hidden fixed inset-x-0 top-16 sm:top-[72px] bottom-0 z-50 bg-white dark:bg-[#000000] border-t border-slate-200 dark:border-[#242424] overflow-y-auto px-5 py-6 pb-20 text-slate-900 dark:text-white"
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
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#168BFF] to-[#00C8FF] px-3 py-3 text-xs font-bold text-white shadow-sm"
                >
                  <Sparkles className="w-4 h-4" /> SurveyX AI
                </Link>
              )}
              <Link
                to="/gallery"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[#168BFF]/40 bg-[#168BFF]/10 px-3 py-3 text-xs font-bold text-[#168BFF] dark:text-[#00C8FF] hover:border-[#168BFF]"
              >
                <Images className="w-4 h-4" /> Project Gallery
              </Link>
              <Link
                to="/portal"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#0A0A0A] px-3 py-2.5 text-xs font-bold text-slate-800 dark:text-white hover:border-[#168BFF]"
              >
                <UserCheck className="w-4 h-4 text-[#168BFF]" /> Client Portal
              </Link>
              <Link
                to="/gis"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#0A0A0A] px-3 py-2.5 text-xs font-semibold text-slate-800 dark:text-white"
              >
                GIS Map Explorer
              </Link>
              {isAdmin ? (
                <Link
                  to="/admin"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-center gap-1 rounded-lg border border-[#168BFF] bg-[#168BFF]/15 px-3 py-2.5 text-xs font-bold text-[#00C8FF]"
                >
                  <Shield className="w-3.5 h-3.5" /> Admin Panel
                </Link>
              ) : (
                <PWAInstallButton className="w-full col-span-2" />
              )}
            </div>

            {isAdmin && <PWAInstallButton className="w-full" />}

            <nav aria-label="Mobile navigation" className="flex flex-col divide-y divide-slate-100 dark:divide-[#242424]">
              {[
                { to: '/', label: 'Home' },
                { to: '/projects', label: 'Projects' },
                { to: '/about', label: 'About & Team' },
                { to: '/gallery', label: 'Work Gallery' },
                { to: '/services', label: 'Survey Services' },
                { to: '/how-we-survey', label: 'Working Process' },
                { to: '/instrument-lab', label: 'Hardware Lab' },
                { to: '/tools', label: 'Area Calculator' },
                { to: '/contact', label: 'Contact & Quote' },
              ].map((item, idx) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between py-3 font-display text-base font-semibold transition-colors ${
                      isActive ? 'text-[#168BFF] font-bold' : 'text-slate-800 dark:text-white hover:text-[#168BFF]'
                    }`
                  }
                >
                  <span>{item.label}</span>
                  <span className="text-xs font-medium text-slate-400 dark:text-zinc-500 tabular-nums">
                    0{idx + 1}
                  </span>
                </NavLink>
              ))}
            </nav>

            <div className="space-y-3 pt-2">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    void signOutUser();
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-md border border-navy px-5 py-3 text-xs font-semibold text-navy"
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
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-peg px-5 py-3 text-sm font-semibold text-white"
                >
                  <UserCheck className="w-4 h-4" /> Sign In / Create Account
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
