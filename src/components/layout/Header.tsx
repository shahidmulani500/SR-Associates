import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, Phone, X } from 'lucide-react';
import { Logo } from '../ui/Logo';
import { BUSINESS_CONFIG } from '../../config/business';
import { trackEvent } from '../../lib/analytics';
import type { LocaleBundle, LocaleCode } from '../../content';

interface HeaderProps {
  content: LocaleBundle;
  locale: LocaleCode;
  onChangeLocale: (loc: LocaleCode) => void;
}

export const Header: React.FC<HeaderProps> = ({ content, locale, onChangeLocale }) => {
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
            ? 'bg-paper/95 backdrop-blur-md border-b border-gridline'
            : 'bg-paper/90 backdrop-blur-sm border-b border-transparent'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px]">
          <Link to="/" className="shrink-0" aria-label="S.R. Associates home">
            <Logo />
          </Link>

          <nav aria-label="Primary navigation" className="hidden xl:flex items-center gap-5">
            {content.site.nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive ? 'text-peg font-semibold' : 'text-ink-muted hover:text-navy'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <div
              className="inline-flex items-center rounded-full border border-navy/20 bg-paper-warm p-0.5 text-[11px] font-bold shadow-sm"
              role="group"
              aria-label="Language switcher"
            >
              {([
                { code: 'en', label: 'EN' },
                { code: 'mr', label: 'मराठी' },
                { code: 'hi', label: 'हिन्दी' },
              ] as { code: LocaleCode; label: string }[]).map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => onChangeLocale(l.code)}
                  className={`px-2.5 py-1 rounded-full transition-colors ${
                    locale === l.code
                      ? 'bg-peg text-white shadow-sm'
                      : 'text-navy/75 hover:text-navy'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
            <a
              href={BUSINESS_CONFIG.owner.phoneHref}
              onClick={() => trackEvent('call_tap', 'header')}
              className="inline-flex items-center gap-1.5 px-2 py-2 text-sm font-semibold text-navy hover:text-peg transition-colors tabular-nums whitespace-nowrap"
            >
              <Phone className="w-4 h-4 text-contour" aria-hidden="true" />
              <span>{BUSINESS_CONFIG.owner.phoneDisplay}</span>
            </a>
            <Link
              to="/contact"
              className="inline-flex items-center justify-center rounded-md bg-peg px-4 py-2.5 text-sm font-semibold text-white hover:bg-peg-hover transition-colors whitespace-nowrap"
            >
              {content.site.hero.primaryCta}
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="inline-flex xl:hidden h-10 w-10 items-center justify-center rounded-md bg-navy text-paper"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <a
              href={BUSINESS_CONFIG.owner.phoneHref}
              aria-label={`Call ${BUSINESS_CONFIG.owner.name} on ${BUSINESS_CONFIG.owner.phoneDisplay}`}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-gridline text-navy"
            >
              <Phone className="w-4 h-4 text-contour" />
            </a>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-navy text-paper"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div
          className="xl:hidden fixed inset-x-0 top-16 sm:top-[72px] bottom-0 z-50 bg-paper border-t border-gridline overflow-y-auto px-5 py-6"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <nav aria-label="Mobile navigation" className="mx-auto max-w-md flex flex-col divide-y divide-gridline">
            {content.site.nav.map((item, idx) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between py-3.5 font-display text-lg font-semibold transition-colors ${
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

          <div className="mx-auto max-w-md mt-6 space-y-3">
            <div className="flex items-center justify-center gap-2 pb-2">
              {([
                { code: 'en', label: 'English' },
                { code: 'mr', label: 'मराठी' },
                { code: 'hi', label: 'हिन्दी' },
              ] as { code: LocaleCode; label: string }[]).map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => onChangeLocale(l.code)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                    locale === l.code
                      ? 'bg-peg border-peg text-white'
                      : 'bg-paper-pure border-gridline text-navy'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
            <Link
              to="/contact"
              onClick={() => setMenuOpen(false)}
              className="flex w-full items-center justify-center rounded-md bg-peg px-5 py-3.5 text-sm font-semibold text-white"
            >
              {content.site.hero.primaryCta}
            </Link>
            <a
              href={BUSINESS_CONFIG.owner.phoneHref}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-navy px-5 py-3 text-sm font-semibold text-navy tabular-nums"
            >
              <Phone className="w-4 h-4 text-contour" />
              Call {BUSINESS_CONFIG.owner.name}: {BUSINESS_CONFIG.owner.phoneDisplay}
            </a>
          </div>
        </div>
      )}
    </>
  );
};
