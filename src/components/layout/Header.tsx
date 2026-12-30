import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, Phone, X, Sparkles, UserCheck, Shield, LogOut } from 'lucide-react';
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

export const Header: React.FC<HeaderProps> = ({ content, locale, onChangeLocale }) => {
  const { user, profile, isAdmin, openAuthModal, signOutUser, cmsConfig } = useApp();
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

  return (
    <>
      <header
        className={`sticky top-0 z-40 w-full transition-colors duration-200 ${
          scrolled
            ? 'bg-[#000000]/95 backdrop-blur-md border-b border-[#242424]'
            : 'bg-[#000000]/90 backdrop-blur-sm border-b border-[#242424]/70'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px]">
          <Link to="/" className="shrink-0" aria-label="S.R. Associates home">
            <Logo />
          </Link>

          {/* Compact Desktop Top Actions (>=840px also has Sidebar navigation) */}
          <div className="hidden min-[840px]:flex items-center gap-2.5 shrink-0">
            <LanguagePanel locale={locale} onChangeLocale={onChangeLocale} compact />

            <PWAInstallButton compact />

            <NotificationBell />

            {user ? (
              <div className="inline-flex items-center gap-2">
                {isAdmin && (
                  <NavLink
                    to="/admin"
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1 rounded-md border px-2.5 py-2 text-xs font-bold transition-colors ${
                        isActive
                          ? 'border-peg bg-peg text-white'
                          : 'border-peg/40 bg-peg-pale/60 text-navy hover:border-peg'
                      }`
                    }
                  >
                    <Shield className="w-3.5 h-3.5 text-peg" />
                    <span>Admin</span>
                  </NavLink>
                )}
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  title={`Signed in as ${profile?.displayName || user.email} — Click to sign out`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-gridline bg-paper-pure px-2.5 py-2 text-xs font-semibold text-navy hover:border-peg transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5 text-ink-muted" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                title="Optional sign-in for cross-device sync or staff access"
                className="inline-flex items-center gap-1.5 rounded-md border border-gridline bg-paper-pure px-3 py-2 text-xs font-semibold text-navy hover:border-peg transition-colors whitespace-nowrap"
              >
                <UserCheck className="w-3.5 h-3.5 text-peg" />
                <span>Account (Optional)</span>
              </button>
            )}
          </div>

          {/* Mobile (<840px) Top Bar Actions */}
          <div className="flex items-center gap-1.5 min-[840px]:hidden">
            <LanguagePanel locale={locale} onChangeLocale={onChangeLocale} compact />
            <NotificationBell />
            <a
              href={BUSINESS_CONFIG.owner.phoneHref}
              onClick={() => trackEvent('call_tap', 'header_mobile')}
              aria-label={`Call ${BUSINESS_CONFIG.owner.name}`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-gridline text-navy bg-paper-pure"
            >
              <Phone className="w-4 h-4 text-contour" />
            </a>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-navy text-paper"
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
          className="min-[840px]:hidden fixed inset-x-0 top-16 sm:top-[72px] bottom-0 z-50 bg-[#000000] border-t border-[#242424] overflow-y-auto px-5 py-6 pb-20"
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
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#168BFF] to-[#00C8FF] px-3 py-3 text-xs font-bold text-white"
                >
                  <Sparkles className="w-4 h-4" /> SurveyX AI
                </Link>
              )}
              <Link
                to="/portal"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[#242424] bg-[#0A0A0A] px-3 py-3 text-xs font-bold text-white hover:border-[#168BFF]"
              >
                <UserCheck className="w-4 h-4 text-[#168BFF]" /> Client Portal
              </Link>
              <Link
                to="/gis"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center rounded-lg border border-[#242424] bg-[#0A0A0A] px-3 py-2.5 text-xs font-semibold text-white"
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
                <PWAInstallButton className="w-full" />
              )}
            </div>

            {isAdmin && <PWAInstallButton className="w-full" />}

            <nav aria-label="Mobile navigation" className="flex flex-col divide-y divide-gridline">
              {content.site.nav.map((item, idx) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between py-3 font-display text-base font-semibold transition-colors ${
                      isActive ? 'text-peg' : 'text-navy hover:text-peg'
                    }`
                  }
                >
                  <span>{item.label}</span>
                  <span className="text-xs font-medium text-ink-subtle tabular-nums">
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
