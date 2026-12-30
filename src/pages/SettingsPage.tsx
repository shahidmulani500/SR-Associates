import React from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Globe,
  Image as ImageIcon,
  Moon,
  PanelLeft,
  RotateCcw,
  Shield,
  Sparkles,
  Sun,
  Type,
  Smartphone,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  useUserDisplayPreferences,
  type ImageFitPref,
  type MotionPref,
  type SidebarStylePref,
  type TextSizePref,
} from '../hooks/useUserPreferences';
import { applyPageLanguage } from '../lib/translate';
import type { LocaleCode } from '../content';

export const SettingsPage: React.FC = () => {
  const {
    theme,
    toggleTheme,
    locale,
    setLocale,
    user,
    profile,
    isAdmin,
    userSettings,
    saveUserSettings,
    openAuthModal,
    pushToast,
  } = useApp();

  const { prefs, updatePrefs, resetPrefs } = useUserDisplayPreferences(user?.uid);

  const handleLanguage = (loc: LocaleCode) => {
    setLocale(loc);
    applyPageLanguage(loc);
    void saveUserSettings({ language: loc }, { message: 'Language preference saved.' }).catch(() => undefined);
  };

  const handleTheme = (next: 'light' | 'dark') => {
    if (theme !== next) {
      toggleTheme();
    }
    pushToast(
      next === 'light' ? 'Switched to Badam Light Theme.' : 'Switched to Pitch Black Dark Theme.',
      'success'
    );
  };

  const handleToggleNotif = () => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    const next = !(userSettings?.notificationsEnabled ?? true);
    void saveUserSettings(
      { notificationsEnabled: next },
      { message: next ? 'Notifications enabled.' : 'Notifications muted.' }
    ).catch(() => undefined);
  };

  const handleToggleSwipe = () => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    const next = !(userSettings?.swipeEnabled ?? true);
    void saveUserSettings(
      { swipeEnabled: next },
      { message: next ? 'Swipe navigation enabled.' : 'Swipe navigation disabled.' }
    ).catch(() => undefined);
  };

  return (
    <section className="min-h-[70vh] bg-[#FFF9F2] dark:bg-[#000000] py-8 sm:py-12 transition-colors duration-200">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#EAD8C5] dark:border-[#242424] pb-5">
          <div>
            <p className="font-display text-xs font-bold uppercase tracking-[0.18em] text-[#B47B1B] dark:text-[#00C8FF]">
              Personal Preferences
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#181411] dark:text-white mt-1">
              Settings
            </h1>
            <p className="text-sm text-[#6E5A49] dark:text-[#A1A1AA] mt-1">
              Customize your theme, language, text size, motion, sidebar layout, and photo viewing experience. Saved just for you on this device{user ? ' and synced to your account' : ''}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              resetPrefs();
              pushToast('Display preferences reset to defaults.', 'success');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-3.5 py-2 text-xs font-semibold text-[#181411] dark:text-white hover:border-[#D49B2A] dark:hover:border-[#168BFF] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Display Defaults
          </button>
        </div>

        {/* 1. Theme Selection */}
        <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 sm:p-6 space-y-4 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center">
              {theme === 'dark' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-[#181411] dark:text-white">
                Theme
              </h2>
              <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                Choose between Badam Light Theme and Pitch Black Dark Theme.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleTheme('light')}
              className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition-all ${
                theme === 'light'
                  ? 'border-[#181411] bg-[#FFF9F2] ring-2 ring-[#D49B2A]/45'
                  : 'border-[#EAD8C5] dark:border-[#242424] bg-transparent hover:border-[#D49B2A]'
              }`}
            >
              <span className="h-10 w-10 shrink-0 rounded-xl bg-[#FFF9F2] border border-[#EAD8C5] flex items-center justify-center text-[#B47B1B]">
                <Sun className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#181411] dark:text-white">
                  Badam Light Theme
                </p>
                <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                  Warm almond cream, white surfaces &amp; gold accents
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleTheme('dark')}
              className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition-all ${
                theme === 'dark'
                  ? 'border-[#168BFF] bg-[#050505] ring-2 ring-[#00C8FF]/40'
                  : 'border-[#EAD8C5] dark:border-[#242424] bg-transparent hover:border-[#168BFF]'
              }`}
            >
              <span className="h-10 w-10 shrink-0 rounded-xl bg-[#000000] border border-[#242424] flex items-center justify-center text-[#00C8FF]">
                <Moon className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#181411] dark:text-white">
                  Pitch Black Dark Theme
                </p>
                <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                  Pure black canvas with electric blue highlights
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* 2. Language */}
        <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 sm:p-6 space-y-4 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-sky-100 dark:bg-sky-500/15 text-sky-700 dark:text-sky-400 flex items-center justify-center">
              <Globe className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-[#181411] dark:text-white">
                Language
              </h2>
              <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                Switch interface text across English, Hindi, and Marathi.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {[
              { code: 'en' as LocaleCode, label: 'English' },
              { code: 'hi' as LocaleCode, label: 'हिन्दी' },
              { code: 'mr' as LocaleCode, label: 'मराठी' },
            ].map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => handleLanguage(lang.code)}
                className={`rounded-xl border px-3 py-2.5 text-sm font-bold transition-all ${
                  locale === lang.code
                    ? 'border-[#181411] dark:border-[#168BFF] bg-[#181411] dark:bg-[#168BFF] text-white'
                    : 'border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] text-[#181411] dark:text-white hover:border-[#D49B2A]'
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3. Text Size & Animations */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-4 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="h-10 w-10 rounded-xl bg-teal-100 dark:bg-teal-500/15 text-teal-700 dark:text-teal-400 flex items-center justify-center">
                <Type className="w-5 h-5" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-[#181411] dark:text-white">
                  Text Size
                </h2>
                <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                  Adjust reading comfort.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([
                { value: 'compact', label: 'Compact' },
                { value: 'standard', label: 'Standard' },
                { value: 'large', label: 'Large' },
              ] as Array<{ value: TextSizePref; label: string }>).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    updatePrefs({ textSize: opt.value });
                    pushToast(`Text size set to ${opt.label}.`, 'success');
                  }}
                  className={`rounded-xl border px-2 py-2.5 text-xs font-bold transition-all ${
                    prefs.textSize === opt.value
                      ? 'border-[#181411] dark:border-[#168BFF] bg-[#181411] dark:bg-[#168BFF] text-white'
                      : 'border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] text-[#181411] dark:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-4 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="h-10 w-10 rounded-xl bg-violet-100 dark:bg-violet-500/15 text-violet-700 dark:text-violet-400 flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-[#181411] dark:text-white">
                  Animations
                </h2>
                <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                  Standard transitions or Reduced Motion.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {([
                { value: 'standard', label: 'Standard' },
                { value: 'reduced', label: 'Reduced Motion' },
              ] as Array<{ value: MotionPref; label: string }>).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    updatePrefs({ motionMode: opt.value });
                    pushToast(`Animation mode: ${opt.label}.`, 'success');
                  }}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-all ${
                    prefs.motionMode === opt.value
                      ? 'border-[#181411] dark:border-[#168BFF] bg-[#181411] dark:bg-[#168BFF] text-white'
                      : 'border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] text-[#181411] dark:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 4. Sidebar Appearance & Image Viewing */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-4 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="h-10 w-10 rounded-xl bg-indigo-100 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-400 flex items-center justify-center">
                <PanelLeft className="w-5 h-5" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-[#181411] dark:text-white">
                  Sidebar Layout
                </h2>
                <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                  Expanded labels or compact icon rail.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {([
                { value: 'expanded', label: 'Expanded' },
                { value: 'compact', label: 'Compact Rail' },
              ] as Array<{ value: SidebarStylePref; label: string }>).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    updatePrefs({ sidebarStyle: opt.value });
                    pushToast(`Sidebar set to ${opt.label}.`, 'success');
                  }}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-all ${
                    prefs.sidebarStyle === opt.value
                      ? 'border-[#181411] dark:border-[#168BFF] bg-[#181411] dark:bg-[#168BFF] text-white'
                      : 'border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] text-[#181411] dark:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-4 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="h-10 w-10 rounded-xl bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 flex items-center justify-center">
                <ImageIcon className="w-5 h-5" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-[#181411] dark:text-white">
                  Equipment Image View
                </h2>
                <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                  Full uncropped fit or fill frame.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {([
                { value: 'contain', label: 'Fit Complete' },
                { value: 'cover', label: 'Fill Frame' },
              ] as Array<{ value: ImageFitPref; label: string }>).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    updatePrefs({ imageFit: opt.value });
                    pushToast(`Image framing: ${opt.label}.`, 'success');
                  }}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-all ${
                    prefs.imageFit === opt.value
                      ? 'border-[#181411] dark:border-[#168BFF] bg-[#181411] dark:bg-[#168BFF] text-white'
                      : 'border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] text-[#181411] dark:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <label className="flex items-center justify-between gap-3 pt-1 text-xs cursor-pointer">
              <span className="font-semibold text-[#181411] dark:text-white">
                Auto-advance equipment photo slider
              </span>
              <input
                type="checkbox"
                checked={prefs.autoSlide}
                onChange={(e) => updatePrefs({ autoSlide: e.target.checked })}
                className="h-4 w-4 accent-[#181411] dark:accent-[#168BFF]"
              />
            </label>
          </div>
        </div>

        {/* 5. Notifications & Touch Navigation */}
        <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 sm:p-6 space-y-4 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-[#181411] dark:text-white">
                Notifications &amp; Gestures
              </h2>
              <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                {user
                  ? `Synced with ${profile?.displayName || user.email}.`
                  : 'Sign in to sync alerts and navigation gestures across devices.'}
              </p>
            </div>
          </div>

          <div className="divide-y divide-[#EAD8C5] dark:divide-[#242424] text-sm">
            <div className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="font-semibold text-[#181411] dark:text-white">Project &amp; Quotation Alerts</p>
                <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">Receive in-app updates for requests and drawings</p>
              </div>
              <button
                type="button"
                onClick={handleToggleNotif}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  userSettings?.notificationsEnabled ?? true
                    ? 'bg-[#181411] dark:bg-[#168BFF] text-white'
                    : 'border border-[#EAD8C5] dark:border-[#242424] text-[#6E5A49] dark:text-[#A1A1AA]'
                }`}
              >
                {userSettings?.notificationsEnabled ?? true ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 py-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#B47B1B] dark:text-[#00C8FF] shrink-0" />
                <div>
                  <p className="font-semibold text-[#181411] dark:text-white">Mobile Swipe Navigation</p>
                  <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">Swipe left/right between pages on phones</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleToggleSwipe}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  userSettings?.swipeEnabled ?? true
                    ? 'bg-[#181411] dark:bg-[#168BFF] text-white'
                    : 'border border-[#EAD8C5] dark:border-[#242424] text-[#6E5A49] dark:text-[#A1A1AA]'
                }`}
              >
                {userSettings?.swipeEnabled ?? true ? 'On' : 'Off'}
              </button>
            </div>
          </div>
        </div>

        {/* Admin-Only Shortcut (hidden from ordinary users) */}
        {isAdmin && (
          <div className="rounded-2xl border border-[#D49B2A]/45 dark:border-[#168BFF]/40 bg-[#FDF0D5]/65 dark:bg-[#168BFF]/10 p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Shield className="w-5 h-5 text-[#B47B1B] dark:text-[#00C8FF]" />
              <div>
                <p className="font-display text-sm font-bold text-[#181411] dark:text-white">
                  Administrator Website Controls
                </p>
                <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                  Global company details, equipment photos, and CMS settings are managed in the Admin Panel.
                </p>
              </div>
            </div>
            <Link
              to="/admin"
              className="rounded-xl bg-[#181411] dark:bg-[#168BFF] px-4 py-2 text-xs font-bold text-white"
            >
              Open Admin Panel
            </Link>
          </div>
        )}
      </div>
    </section>
  );
};

export default SettingsPage;
