import { BUSINESS_CONFIG } from '../../../config/business';

export const siteContent = {
  brandName: BUSINESS_CONFIG.brandName,
  tagline: BUSINESS_CONFIG.tagline,
  owner: BUSINESS_CONFIG.owner,
  nav: [
    { label: 'Home', to: '/' },
    { label: 'Projects', to: '/projects' },
    { label: 'Working', to: '/how-we-survey' },
    { label: 'Team', to: '/team' },
    { label: 'Contact', to: '/contact' },
    { label: 'Gallery', to: '/gallery' },
    { label: 'Services', to: '/services' },
    { label: 'Tools', to: '/tools' },
  ],
  hero: {
    eyebrow: 'S.R. Associates · Ganesh Peth, Pune',
    headline: 'See how your land turns from ground into drawing.',
    subheadline:
      'Accurate boundary, contour, layout and levelling surveys performed with Total Station, GNSS/RTK and Auto Level — explained in plain language before you book.',
    primaryCta: 'Get a free quote',
    secondaryCta: 'How we survey',
    metaNote: `Owner: ${BUSINESS_CONFIG.owner.name} · ${BUSINESS_CONFIG.workingHours}`,
    modeField: 'Field Terrain',
    modeCad: 'CAD Plan',
  },
  footer: {
    govDisclaimer:
      'Important notice: A private land survey conducted by S.R. Associates provides technical measurement, mapping, and layout support for planning, design, and reference. It does not replace an official government land measurement (such as a TILR / Bhumi Abhilekh / Revenue Department survey) where statutory demarcation is required.',
    copyrightNote: '© {year} S.R. Associates. All rights reserved.',
    privacyLabel: 'Privacy Policy',
    termsLabel: 'Terms of Use',
  },
  languageReadyNote: 'English (Hindi & Marathi structure ready)',
};
