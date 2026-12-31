import type { GalleryPortfolioCategory } from '../lib/galleryFirebase';

export type ControlModuleKey =
  | 'header_footer'
  | 'hero_intro'
  | 'gallery_items'
  | 'fieldwork'
  | 'services_cms'
  | 'equipment_cms'
  | 'land_resources_cms'
  | 'contact_cms'
  | 'design_system'
  | 'animation_system';

export interface NavLinkConfig {
  id: string;
  label: string;
  to: string;
  visible: boolean;
  highlight?: boolean;
  matchPaths?: string[];
  end?: boolean;
  sortOrder: number;
}

export interface FooterLinkItem {
  id: string;
  label: string;
  to: string;
  visible: boolean;
  sortOrder: number;
}

export interface SocialLinkItem {
  id: string;
  platform: 'whatsapp' | 'instagram' | 'linkedin' | 'facebook' | 'youtube' | 'website';
  label: string;
  url: string;
  visible: boolean;
}

export interface HeaderBarColors {
  background: string;
  text: string;
  mutedText: string;
  iconColor: string;
  borderColor: string;
  activeBg: string;
  activeText: string;
}

export interface FooterThemeColors {
  background: string;
  ctaStripBg: string;
  surfaceBg: string;
  text: string;
  mutedText: string;
  headingColor: string;
  accentColor: string;
  iconColor: string;
  borderColor: string;
}

export type HeaderCmsConfig = HeaderFooterCmsConfig['header'];
export type FooterCmsConfig = HeaderFooterCmsConfig['footer'];

export interface HeaderFooterCmsConfig {
  header: {
    visible: boolean;
    sticky: boolean;
    heightPx: number;
    logoUrl: string;
    logoWidthPx: number;
    logoHeightPx: number;
    siteName: string;
    tagline: string;
    navLinks: NavLinkConfig[];
    lightColors: HeaderBarColors;
    darkColors: HeaderBarColors;
  };
  footer: {
    visible: boolean;
    showTopCta: boolean;
    ctaEyebrow: string;
    ctaHeading: string;
    ctaPrimaryLabel: string;
    ctaPrimaryLink: string;
    ctaWhatsAppLabel: string;
    logoUrl: string;
    logoWidthPx: number;
    logoHeightPx: number;
    logoContainerTheme: 'auto' | 'light-badge' | 'dark-badge' | 'transparent';
    description: string;
    workingHours: string;
    phone: string;
    email: string;
    address: string;
    mapUrl: string;
    whatsappDigits: string;
    quickLinks: FooterLinkItem[];
    serviceLinks: FooterLinkItem[];
    socialLinks: SocialLinkItem[];
    disclaimer: string;
    copyrightText: string;
    colors: FooterThemeColors;
  };
}

export interface HeroIntroThemeColors {
  background: string;
  headingColor: string;
  textColor: string;
  eyebrowColor: string;
  accentColor: string;
}

export type HeroCmsConfig = HeroIntroCmsConfig['hero'];

export interface HeroIntroCmsConfig {
  hero: {
    visible: boolean;
    eyebrow: string;
    headline: string;
    subheadline: string;
    primaryCtaLabel: string;
    primaryCtaLink: string;
    primaryCtaBg: string;
    primaryCtaText: string;
    secondaryCtaLabel: string;
    secondaryCtaLink: string;
    showAiCta: boolean;
    aiCtaLabel: string;
    metaNote: string;
    backgroundImageUrl: string;
    backgroundOverlayOpacity: number;
    alignment: 'left' | 'center';
    equipmentHeaderLabel: string;
    equipmentHeaderSub: string;
    showEquipmentShowcase: boolean;
    animationStyle: 'fade-up' | 'scale-in' | 'slide-in' | 'none';
    lightColors: HeroIntroThemeColors;
    darkColors: HeroIntroThemeColors;
  };
  companyIntro: {
    visible: boolean;
    eyebrow: string;
    heading: string;
    description: string;
    imageUrl: string;
    imageAlt: string;
    ctaLabel: string;
    ctaLink: string;
    layout: 'split' | 'centered';
    missionHeading: string;
    missionText: string;
    visionHeading: string;
    visionText: string;
    highlights: Array<{ id: string; label: string; value: string }>;
  };
}

export type FramingAspectRatio =
  | 'auto'
  | '4/3'
  | '16/10'
  | '16/9'
  | '1/1'
  | '3/2'
  | '3/4'
  | '21/9';

export type CaptionPositionMode = 'overlay' | 'below';

export interface PerImageStyleConfig {
  widthPct: number; // 50 - 100
  heightPx: number; // 0 = auto aspect, 180 - 600
  aspectRatio: FramingAspectRatio;
  objectFit: 'cover' | 'contain';
  alignment: 'left' | 'center' | 'right';
  borderRadiusPx: number;
  paddingPx: number;
  zoomIntensity: number; // 1.0 - 1.15
  shadowIntensity: number; // 0 - 1
  showCaption: boolean;
  captionPosition?: CaptionPositionMode;
}

export interface RealFieldworkItem {
  id: string;
  url: string;
  storagePath?: string;
  title: string;
  caption: string;
  category: GalleryPortfolioCategory;
  location: string;
  date: string;
  altText: string;
  focalPosition: string;
  featured: boolean;
  published: boolean;
  archived: boolean;
  sortOrder: number;
  origin: 'curated' | 'uploaded';
  style: PerImageStyleConfig;
}

export interface SectionPaletteColors {
  background: string;
  headingColor: string;
  descriptionColor: string;
  eyebrowColor: string;
  cardBg: string;
  cardBorder: string;
  accentColor: string;
}

export interface RealFieldworkFullConfig {
  visible: boolean;
  eyebrow: string;
  heading: string;
  description: string;
  layoutMode: 'editorial' | 'grid';
  columnsDesktop: 2 | 3 | 4;
  gapPx: number;
  paddingYpx: number;
  borderRadiusPx: number;
  aspectRatio: FramingAspectRatio;
  objectFit: 'cover' | 'contain';
  captionPosition?: CaptionPositionMode;
  showLocations: boolean;
  showCaptions: boolean;
  animationStyle: 'fade-up' | 'scale-in' | 'slide-in' | 'none';
  animationDurationMs: number;
  hoverZoomIntensity: number;
  hoverShadowIntensity: number;
  lightColors: SectionPaletteColors;
  darkColors: SectionPaletteColors;
  items: RealFieldworkItem[];
}

export interface EditableGalleryCuratedItem {
  id: string;
  url: string;
  title: string;
  category: string;
  location: string;
  caption: string;
  equipment?: string;
  focalPosition: string;
  featured: boolean;
  published: boolean;
  sortOrder: number;
  verticalColumn?: 1 | 2 | 3;
  aspectRatio?: FramingAspectRatio;
  objectFit?: 'cover' | 'contain';
  captionPosition?: CaptionPositionMode;
}

export interface EditableServiceItem {
  id: string;
  code: string;
  title: string;
  shortDesc: string;
  typicalInstrument: string;
  whoNeedsIt: string;
  whatYouReceive: string[];
  whatToKeepReady: string[];
  imageUrl?: string;
  iconKey: 'compass' | 'layers' | 'ruler' | 'map' | 'satellite' | 'building';
  visible: boolean;
  sortOrder: number;
}

export interface ServicesCmsConfig {
  visible: boolean;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  layoutMode: 'drafting-sheet' | 'cards';
  lightColors: {
    background: string;
    headingColor: string;
    textColor: string;
    accentColor: string;
  };
  darkColors: {
    background: string;
    headingColor: string;
    textColor: string;
    accentColor: string;
  };
  items: EditableServiceItem[];
}

export interface EquipmentVisibilityItem {
  id: 'leica' | 'trimble' | 'sokkia';
  visibleOnHero: boolean;
  visibleOnStrip: boolean;
  sortOrder: number;
  stripImage: string;
  stripCategory: string;
  stripTitle: string;
  stripDescription: string;
  stripCtaLabel: string;
}

export interface EquipmentCmsConfig {
  heroSectionVisible: boolean;
  stripVisible: boolean;
  stripEyebrow: string;
  stripTitle: string;
  stripSubtitle: string;
  instruments: EquipmentVisibilityItem[];
}

export interface LandResourcesCmsConfig {
  visible: boolean;
  eyebrow: string;
  title: string;
  subtitle: string;
  disclaimer: string;
  lightColors: {
    background: string;
    cardBg: string;
    headingColor: string;
    textColor: string;
    accentColor: string;
  };
  darkColors: {
    background: string;
    cardBg: string;
    headingColor: string;
    textColor: string;
    accentColor: string;
  };
}

export interface ContactQuotationCmsConfig {
  visible: boolean;
  eyebrow: string;
  title: string;
  subtitle: string;
  companyName: string;
  officeAddress: string;
  phone: string;
  whatsappDigits: string;
  email: string;
  workingHours: string;
  mapEmbedUrl: string;
  mapQueryUrl: string;
  submitButtonLabel: string;
  enableWhatsAppReceiptDispatch: boolean;
  whatsAppDispatchLabel: string;
  confirmationHeading: string;
  confirmationSubtext: string;
  receiptPrimaryNotice: string;
  receiptDisclaimer: string;
  receiptFooterText: string;
  fieldToggles: {
    showEmail: boolean;
    showCityDistrict: boolean;
    showPreferredContact: boolean;
    showPropertyType: boolean;
    showPlotNumber: boolean;
    showLandArea: boolean;
    showPreferredDate: boolean;
    showAttachments: boolean;
    showAdditionalRequirements: boolean;
  };
}

export interface ThemeTokenSet {
  background: string;
  pureSurface: string;
  warmSurface: string;
  secondarySurface: string;
  heading: string;
  bodyText: string;
  mutedText: string;
  border: string;
  primaryAccent: string;
  primaryAccentHover: string;
  secondaryAccent: string;
  buttonBg: string;
  buttonText: string;
  iconColor: string;
}

export interface DesignSystemConfig {
  light: ThemeTokenSet;
  dark: ThemeTokenSet;
  typography: {
    fontFamily: 'Inter' | 'Space Grotesk' | 'Plus Jakarta Sans' | 'Roboto' | 'System';
    displayFont: 'Space Grotesk' | 'Inter' | 'Plus Jakarta Sans' | 'System';
    headingScale: number; // 0.85 - 1.2
    bodySizePx: number; // 14 - 18
  };
  layout: {
    borderRadiusPx: number; // 6 - 24
    sectionSpacingYpx: number; // 40 - 110
    maxContainerWidthPx: number; // 1120 - 1440
    shadowIntensity: 'none' | 'soft' | 'elevated';
    hoverStyle: 'lift' | 'zoom' | 'glow' | 'subtle';
  };
}

export type SectionAnimKey =
  | 'hero'
  | 'gallery'
  | 'fieldwork'
  | 'equipment'
  | 'services'
  | 'resources'
  | 'contact'
  | 'footer';

export interface AnimationSystemConfig {
  enabled: boolean;
  respectReducedMotion: boolean;
  entranceStyle: 'fade-up' | 'scale-in' | 'slide-in' | 'none';
  scrollRevealEnabled: boolean;
  revealDurationMs: number;
  speedMultiplier: number; // 0.4 - 2.0
  tilt3DEnabled: boolean;
  tiltIntensity: number; // 0 - 12
  parallaxEnabled: boolean;
  parallaxIntensity: number; // 0 - 100
  hoverZoomEnabled: boolean;
  hoverZoomScale: number; // 1.0 - 1.12
  galleryFlowSpeed: number; // 0.4 - 2.0
  sectionOverrides: Record<
    SectionAnimKey,
    {
      enabled: boolean;
      entrance: 'inherit' | 'fade-up' | 'scale-in' | 'slide-in' | 'none';
      durationMs: number;
    }
  >;
}

export interface CmsRevisionEntry {
  id: string;
  moduleKey: ControlModuleKey;
  action: 'save_draft' | 'publish' | 'restore' | 'reset_default';
  configJson: string;
  version: number;
  note?: string;
  actorUid: string;
  actorEmail?: string;
  createdAtIso?: string;
}
