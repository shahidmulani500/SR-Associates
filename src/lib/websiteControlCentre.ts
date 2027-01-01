import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { BUSINESS_CONFIG } from '../config/business';
import { CURATED_SURVEY_PHOTOS } from './siteCustomization';
import { DEFAULT_EQUIPMENT_SHOWCASE } from '../config/equipmentShowcase';
import { servicesContent } from '../content/locales/en/services';
import type {
  AnimationSystemConfig,
  CmsRevisionEntry,
  ContactQuotationCmsConfig,
  ControlModuleKey,
  DesignSystemConfig,
  EditableGalleryCuratedItem,
  EquipmentCmsConfig,
  HeaderFooterCmsConfig,
  HeroIntroCmsConfig,
  LandResourcesCmsConfig,
  PerImageStyleConfig,
  RealFieldworkFullConfig,
  ServicesCmsConfig,
} from '../types/cmsControl';
import type { QuotationRequestRecord } from './quotationReceipt';

export const DEFAULT_PER_IMAGE_STYLE: PerImageStyleConfig = {
  widthPct: 100,
  heightPx: 0,
  aspectRatio: 'auto',
  objectFit: 'contain',
  alignment: 'center',
  borderRadiusPx: 14,
  paddingPx: 0,
  zoomIntensity: 1.03,
  shadowIntensity: 0.25,
  showCaption: true,
  captionPosition: 'below',
};

export const DEFAULT_HEADER_FOOTER_CMS: HeaderFooterCmsConfig = {
  header: {
    visible: true,
    sticky: true,
    heightPx: 72,
    logoUrl: BUSINESS_CONFIG.logoSrc,
    logoWidthPx: 40,
    logoHeightPx: 40,
    siteName: BUSINESS_CONFIG.brandName,
    tagline: 'Land Surveying',
    navLinks: [
      { id: 'home', label: 'Home', to: '/', end: true, visible: true, sortOrder: 1 },
      { id: 'projects', label: 'Projects', to: '/projects', visible: true, sortOrder: 2 },
      { id: 'working', label: 'Working', to: '/how-we-survey', visible: true, sortOrder: 3 },
      { id: 'team', label: 'Team', to: '/team', matchPaths: ['/team', '/about'], visible: true, sortOrder: 4 },
      { id: 'contact', label: 'Contact', to: '/contact', visible: true, sortOrder: 5 },
      { id: 'gallery', label: 'Gallery', to: '/gallery', highlight: true, visible: true, sortOrder: 6 },
    ],
    lightColors: {
      background: '#FFFFFF',
      text: '#181411',
      mutedText: '#6E5A49',
      iconColor: '#181411',
      borderColor: '#EAD8C5',
      activeBg: '#181411',
      activeText: '#FFFFFF',
    },
    darkColors: {
      background: '#000000',
      text: '#FFFFFF',
      mutedText: '#A1A1AA',
      iconColor: '#E4E4E7',
      borderColor: '#242424',
      activeBg: '#168BFF',
      activeText: '#FFFFFF',
    },
  },
  footer: {
    visible: true,
    showTopCta: true,
    ctaEyebrow: 'Precision Surveying & Geospatial Engineering',
    ctaHeading: 'Need an accurate boundary, contour, or layout survey?',
    ctaPrimaryLabel: 'Request a Quotation',
    ctaPrimaryLink: '/contact',
    ctaWhatsAppLabel: 'WhatsApp',
    logoUrl: BUSINESS_CONFIG.logoSrc,
    logoWidthPx: 40,
    logoHeightPx: 40,
    logoContainerTheme: 'light-badge',
    description:
      'Practical land surveying and geospatial mapping powered by Leica Total Station, Trimble GNSS/RTK, and SOKKIA Auto Level systems for clear CAD and GIS deliverables.',
    workingHours: BUSINESS_CONFIG.workingHours,
    phone: BUSINESS_CONFIG.owner.phoneDisplay,
    email: BUSINESS_CONFIG.businessEmail,
    address: BUSINESS_CONFIG.officeAddress,
    mapUrl: BUSINESS_CONFIG.mapQueryUrl,
    whatsappDigits: BUSINESS_CONFIG.owner.whatsappDigits,
    quickLinks: [
      { id: 'home', label: 'Home', to: '/', visible: true, sortOrder: 1 },
      { id: 'about', label: 'About Us', to: '/team', visible: true, sortOrder: 2 },
      { id: 'services', label: 'Services', to: '/services', visible: true, sortOrder: 3 },
      { id: 'projects', label: 'Projects', to: '/projects', visible: true, sortOrder: 4 },
      { id: 'gallery', label: 'Gallery', to: '/gallery', visible: true, sortOrder: 5 },
      { id: 'equipment', label: 'Equipment', to: '/instrument-lab', visible: true, sortOrder: 6 },
      { id: 'gis', label: 'GIS Map Explorer', to: '/gis', visible: true, sortOrder: 7 },
      { id: 'tools', label: 'Tools', to: '/tools', visible: true, sortOrder: 8 },
      { id: 'contact', label: 'Contact', to: '/contact', visible: true, sortOrder: 9 },
    ],
    serviceLinks: [
      { id: 's1', label: 'Land Surveying', to: '/services', visible: true, sortOrder: 1 },
      { id: 's2', label: 'Total Station Survey', to: '/services', visible: true, sortOrder: 2 },
      { id: 's3', label: 'DGPS / GNSS Survey', to: '/services', visible: true, sortOrder: 3 },
      { id: 's4', label: 'Topographical Survey', to: '/services', visible: true, sortOrder: 4 },
      { id: 's5', label: 'Boundary Survey', to: '/services', visible: true, sortOrder: 5 },
      { id: 's6', label: 'Levelling and Mapping', to: '/services', visible: true, sortOrder: 6 },
    ],
    socialLinks: [
      {
        id: 'wa',
        platform: 'whatsapp',
        label: 'WhatsApp Consultation',
        url: `https://wa.me/${BUSINESS_CONFIG.owner.whatsappDigits}`,
        visible: true,
      },
    ],
    disclaimer:
      'A private land survey conducted by S.R. Associates provides technical measurement, mapping, and layout support for planning, design, and reference. It does not replace an official government land measurement (TILR / Bhumi Abhilekh / Revenue Department).',
    copyrightText: '© {year} S.R. Associates — Land Surveyors. All rights reserved.',
    colors: {
      background: '#0C121D',
      ctaStripBg: '#0F1726',
      surfaceBg: '#111A2B',
      text: '#F1F5F9',
      mutedText: '#94A3B8',
      headingColor: '#FFFFFF',
      accentColor: '#F59E0B',
      iconColor: '#F59E0B',
      borderColor: '#1E293B',
    },
  },
};

export const DEFAULT_HERO_INTRO_CMS: HeroIntroCmsConfig = {
  hero: {
    visible: true,
    eyebrow: 'GANESH PETH, PUNE · MAHARASHTRA · PRIVATE LAND SURVEYORS',
    headline: 'Precision Land Surveying. From Field to Verified Drawing.',
    subheadline:
      'Boundary demarcation, contour mapping, layout marking, road & canal levelling, and GIS deliverables executed with Trimble GPS R12i GNSS/RTK and Leica TS10 Total Station.',
    primaryCtaLabel: 'Get a Free Quote',
    primaryCtaLink: '/contact',
    primaryCtaBg: '',
    primaryCtaText: '#FFFFFF',
    secondaryCtaLabel: 'Explore Our Work',
    secondaryCtaLink: '/gallery',
    showAiCta: true,
    aiCtaLabel: 'SurveyX AI',
    metaNote: 'Amir Mulani & Team · Ganesh Peth, Pune, Maharashtra, 411002 · Mon–Sun 9 AM – 6 PM',
    backgroundImageUrl: '',
    backgroundOverlayOpacity: 0.72,
    alignment: 'left',
    equipmentHeaderLabel: 'Primary Survey Equipment',
    equipmentHeaderSub: 'Leica Total Station & Trimble GPS / GNSS',
    showEquipmentShowcase: true,
    animationStyle: 'fade-up',
    lightColors: {
      background: '#FFF9F2',
      headingColor: '#181411',
      textColor: '#6E5A49',
      eyebrowColor: '#B47B1B',
      accentColor: '#D49B2A',
    },
    darkColors: {
      background: '#000000',
      headingColor: '#FFFFFF',
      textColor: '#A1A1AA',
      eyebrowColor: '#00C8FF',
      accentColor: '#168BFF',
    },
  },
  companyIntro: {
    visible: true,
    eyebrow: 'ABOUT S.R. ASSOCIATES',
    heading: 'Practical Field Surveying Backed by Digital Precision',
    description:
      'Led by Amir Mulani from Ganesh Peth, Pune, S.R. Associates delivers verified Total Station, GNSS/RTK, contour, boundary demarcation, and CAD/GIS deliverables for landowners, civil contractors, architects, and industrial estates across Maharashtra.',
    imageUrl: '/assets/aistudio/image_3_bf13371a.webp',
    imageAlt: 'S.R. Associates field surveying operation with robotic total station',
    ctaLabel: 'Meet Our Survey Team',
    ctaLink: '/team',
    layout: 'split',
    missionHeading: 'Our Mission',
    missionText:
      'Deliver verifiable, transparent, and timely geospatial measurements using calibrated Leica, Trimble, and SOKKIA equipment.',
    visionHeading: 'Our Vision',
    visionText:
      'Bridge traditional Maharashtra land surveying with accessible digital CAD, GIS mapping, and client-friendly tracking.',
    highlights: [
      { id: 'h1', label: 'Primary Instruments', value: 'Leica · Trimble · SOKKIA' },
      { id: 'h2', label: 'Survey Formats', value: 'DWG · DXF · KML · PDF' },
      { id: 'h3', label: 'Headquarters', value: 'Ganesh Peth, Pune' },
    ],
  },
};

export const DEFAULT_REAL_FIELDWORK_FULL_CONFIG: RealFieldworkFullConfig = {
  visible: true,
  eyebrow: 'Field Engineering',
  heading: 'Real Work. Real Precision.',
  description:
    'Authentic optical total station, GNSS base-rover, contour grading, and boundary stakeout operations carried out by S.R. Associates on active project sites.',
  layoutMode: 'editorial',
  columnsDesktop: 3,
  gapPx: 20,
  paddingYpx: 72,
  borderRadiusPx: 16,
  aspectRatio: '4/3',
  objectFit: 'cover',
  captionPosition: 'below',
  showLocations: true,
  showCaptions: true,
  animationStyle: 'fade-up',
  animationDurationMs: 420,
  hoverZoomIntensity: 1.03,
  hoverShadowIntensity: 0.25,
  lightColors: {
    background: '#FFFFFF',
    headingColor: '#181411',
    descriptionColor: '#5B4B3D',
    eyebrowColor: '#8C6521',
    cardBg: '#FFFDF9',
    cardBorder: '#EAD8C5',
    accentColor: '#C48A3A',
  },
  darkColors: {
    background: '#05080F',
    headingColor: '#FFFFFF',
    descriptionColor: '#94A3B8',
    eyebrowColor: '#38BDF8',
    cardBg: '#0D131F',
    cardBorder: '#1E2532',
    accentColor: '#0E7490',
  },
  items: [
    {
      id: 'fw-viaduct',
      url: '/assets/aistudio/image_7_10bf0044.webp',
      title: 'Viaduct Prism Alignment',
      category: 'Field Operations',
      location: 'Elevated Viaduct Corridor',
      caption: 'Structural control traverse and prism alignment checks along active civil infrastructure.',
      date: '',
      altText: 'Survey engineers performing viaduct prism alignment traverse',
      focalPosition: 'center',
      featured: true,
      published: true,
      archived: false,
      sortOrder: 1,
      origin: 'curated',
      style: { ...DEFAULT_PER_IMAGE_STYLE },
    },
    {
      id: 'fw-highway',
      url: '/assets/aistudio/image_1_b74693bf.webp',
      title: 'Highway Interchange Traverse',
      category: 'Total Station Survey',
      location: 'Multi-Level Interchange',
      caption: 'Sub-millimetre optical angular and EDM control across active transit corridors.',
      date: '',
      altText: 'Total station highway interchange traverse setup',
      focalPosition: 'center',
      featured: false,
      published: true,
      archived: false,
      sortOrder: 2,
      origin: 'curated',
      style: { ...DEFAULT_PER_IMAGE_STYLE },
    },
    {
      id: 'fw-rtk',
      url: '/assets/aistudio/image_2_ecc54d24.webp',
      title: 'RTK Base & Rover Control',
      category: 'DGPS/GNSS Survey',
      location: '45-Hectare Development Zone',
      caption: 'Real-time kinematic satellite positioning for rapid topographic and boundary control.',
      date: '',
      altText: 'GNSS RTK rover surveying a large commercial site',
      focalPosition: 'center',
      featured: false,
      published: true,
      archived: false,
      sortOrder: 3,
      origin: 'curated',
      style: { ...DEFAULT_PER_IMAGE_STYLE },
    },
    {
      id: 'fw-grading',
      url: '/assets/aistudio/image_5_e111a734.webp',
      title: 'Commercial Grading Inspection',
      category: 'Field Operations',
      location: 'Civil Earthworks Site',
      caption: 'Continuous elevation verification and digital plan validation alongside civil earthworks teams.',
      date: '',
      altText: 'Civil earthworks commercial grading inspection survey',
      focalPosition: 'center',
      featured: false,
      published: true,
      archived: false,
      sortOrder: 4,
      origin: 'curated',
      style: { ...DEFAULT_PER_IMAGE_STYLE },
    },
    {
      id: 'fw-boundary',
      url: '/assets/aistudio/image_4_d51e60df.webp',
      title: 'Boundary Monument Staking',
      category: 'Land Survey',
      location: 'Commercial Plot Perimeter',
      caption: 'Verified property corner marking and perimeter stakeout with dual-person survey crew.',
      date: '',
      altText: 'Surveyors staking property boundary corner monument',
      focalPosition: 'center',
      featured: false,
      published: true,
      archived: false,
      sortOrder: 5,
      origin: 'curated',
      style: { ...DEFAULT_PER_IMAGE_STYLE },
    },
    {
      id: 'fw-bridge',
      url: '/assets/aistudio/image_3_bf13371a.webp',
      title: 'Cable-Stayed Bridge Control',
      category: 'Total Station Survey',
      location: 'Infrastructure Monitoring',
      caption: 'Precision night-shift robotic total station setup overlooking cable-stayed bridge alignment.',
      date: '',
      altText: 'Robotic total station overlooking cable-stayed bridge at dusk',
      focalPosition: 'center',
      featured: false,
      published: true,
      archived: false,
      sortOrder: 6,
      origin: 'curated',
      style: { ...DEFAULT_PER_IMAGE_STYLE },
    },
  ],
};

export const DEFAULT_EDITABLE_GALLERY_ITEMS: EditableGalleryCuratedItem[] = CURATED_SURVEY_PHOTOS.map((p, idx) => ({
  id: p.id,
  url: p.url,
  title: p.title,
  category: p.category,
  location: p.location,
  caption: p.caption,
  equipment: p.equipment || '',
  focalPosition: 'center',
  featured: Boolean(p.featured),
  published: true,
  sortOrder: idx + 1,
  verticalColumn: ((idx % 3) + 1) as 1 | 2 | 3,
  objectFit: 'contain',
  captionPosition: 'overlay',
}));

export const DEFAULT_SERVICES_CMS: ServicesCmsConfig = {
  visible: true,
  eyebrow: servicesContent.eyebrow,
  title: servicesContent.title,
  subtitle: servicesContent.subtitle,
  ctaLabel: servicesContent.ctaLabel,
  layoutMode: 'drafting-sheet',
  lightColors: {
    background: '#FFF9F2',
    headingColor: '#181411',
    textColor: '#6E5A49',
    accentColor: '#B47B1B',
  },
  darkColors: {
    background: '#000000',
    headingColor: '#FFFFFF',
    textColor: '#A1A1AA',
    accentColor: '#168BFF',
  },
  items: servicesContent.items.map((s, idx) => ({
    id: s.id,
    code: s.code,
    title: s.title,
    shortDesc: s.shortDesc,
    typicalInstrument: s.typicalInstrument,
    whoNeedsIt: s.whoNeedsIt,
    whatYouReceive: [...s.whatYouReceive],
    whatToKeepReady: [...s.whatToKeepReady],
    imageUrl: '',
    iconKey: idx === 1 ? 'layers' : idx === 2 ? 'ruler' : idx === 3 ? 'map' : idx === 4 ? 'satellite' : 'compass',
    visible: true,
    sortOrder: idx + 1,
  })),
};

export const DEFAULT_EQUIPMENT_CMS: EquipmentCmsConfig = {
  heroSectionVisible: true,
  stripVisible: true,
  stripEyebrow: 'Surveying Instrumentation',
  stripTitle: 'Calibrated Field Equipment',
  stripSubtitle:
    'Industry-standard optical and satellite instrumentation deployed across every S.R. Associates engagement.',
  instruments: [
    {
      id: 'leica',
      visibleOnHero: true,
      visibleOnStrip: true,
      sortOrder: 1,
      stripImage: DEFAULT_EQUIPMENT_SHOWCASE.leica.photos[0]?.url || '/assets/aistudio/image_6_9dac4462.webp',
      stripCategory: 'Optical & Electronic',
      stripTitle: 'Leica TS10',
      stripDescription:
        'High-precision electronic distance and angular measurement for topographic, structural, and boundary control surveys.',
      stripCtaLabel: 'Explore Equipment',
    },
    {
      id: 'trimble',
      visibleOnHero: true,
      visibleOnStrip: true,
      sortOrder: 2,
      stripImage: DEFAULT_EQUIPMENT_SHOWCASE.trimble.photos[0]?.url || '/assets/aistudio/image_9_305cc216.webp',
      stripCategory: 'Satellite Positioning',
      stripTitle: 'Trimble GPS / GNSS',
      stripDescription:
        'Multi-constellation RTK GNSS receiver system engineered for rapid geodetic control and large-area land mapping.',
      stripCtaLabel: 'Explore Equipment',
    },
    {
      id: 'sokkia',
      visibleOnHero: false,
      visibleOnStrip: true,
      sortOrder: 3,
      stripImage: DEFAULT_EQUIPMENT_SHOWCASE.sokkia.photos[0]?.url || '/assets/aistudio/image_8_aa8f9d34.webp',
      stripCategory: 'Optical Levelling',
      stripTitle: 'SOKKIA Auto Level',
      stripDescription:
        'Rugged automatic optical compensator level for dependable benchmark transfer, slab checks, and grading verification.',
      stripCtaLabel: 'Explore Equipment',
    },
  ],
};

export const DEFAULT_LAND_RESOURCES_CMS: LandResourcesCmsConfig = {
  visible: true,
  eyebrow: 'B. External Portals & Public Records',
  title: 'Land Survey Resources & External Links',
  subtitle:
    'Verified government portals and independent mapping services for land records, survey information, and satellite imagery. Every link opens safely in a new tab.',
  disclaimer:
    'S.R. Associates does not operate, control, or fetch records via API from these external websites. Official record availability (including 7/12 or survey-number extracts) varies by portal and district. Verify records directly on the official website.',
  lightColors: {
    background: '#FFFFFF',
    cardBg: '#FFFDF9',
    headingColor: '#181411',
    textColor: '#5B4B3D',
    accentColor: '#8C6521',
  },
  darkColors: {
    background: '#05080F',
    cardBg: '#0D131F',
    headingColor: '#FFFFFF',
    textColor: '#94A3B8',
    accentColor: '#38BDF8',
  },
};

export const DEFAULT_CONTACT_CMS: ContactQuotationCmsConfig = {
  visible: true,
  eyebrow: 'Direct Contact & Quotation Desk',
  title: 'Request a Land Survey Quote',
  subtitle:
    'Share your survey requirement below. You receive an instant branded reference receipt (JPG, PDF & Print) and optional direct WhatsApp confirmation to our lead desk.',
  companyName: BUSINESS_CONFIG.brandName,
  officeAddress: BUSINESS_CONFIG.officeAddress,
  phone: BUSINESS_CONFIG.owner.phoneDisplay,
  whatsappDigits: BUSINESS_CONFIG.owner.whatsappDigits,
  email: BUSINESS_CONFIG.businessEmail,
  workingHours: BUSINESS_CONFIG.workingHours,
  mapEmbedUrl: BUSINESS_CONFIG.mapEmbedUrl,
  mapQueryUrl: BUSINESS_CONFIG.mapQueryUrl,
  submitButtonLabel: 'Submit Quotation Request & Generate Receipt',
  enableWhatsAppReceiptDispatch: true,
  whatsAppDispatchLabel: 'Send Receipt to WhatsApp (+91 99757 65600)',
  confirmationHeading: 'Your Quotation Request Has Been Submitted!',
  confirmationSubtext:
    'Your official acknowledgement receipt is ready below. Download JPG/PDF or forward your summary directly to S.R. Associates on WhatsApp.',
  receiptPrimaryNotice:
    'Thank you for contacting S.R. Associates. Your quotation request has been successfully received. Our team will review the provided information and contact you regarding the next steps.',
  receiptDisclaimer:
    'This document confirms receipt of your quotation request only. It is not a final quotation, payment receipt, work order, or confirmation of project acceptance. Final pricing and project details will be communicated separately after review.',
  receiptFooterText: 'Thank you for choosing S.R. Associates.',
  fieldToggles: {
    showEmail: true,
    showCityDistrict: true,
    showPreferredContact: true,
    showPropertyType: true,
    showPlotNumber: true,
    showLandArea: true,
    showPreferredDate: true,
    showAttachments: true,
    showAdditionalRequirements: true,
  },
};

export const DEFAULT_DESIGN_SYSTEM: DesignSystemConfig = {
  light: {
    background: '#FFF9F2',
    pureSurface: '#FFFFFF',
    warmSurface: '#FDF1E6',
    secondarySurface: '#F8E8D8',
    heading: '#181411',
    bodyText: '#1C1612',
    mutedText: '#6E5A49',
    border: '#EAD8C5',
    primaryAccent: '#181411',
    primaryAccentHover: '#2C241E',
    secondaryAccent: '#D49B2A',
    buttonBg: '#181411',
    buttonText: '#FFFFFF',
    iconColor: '#181411',
  },
  dark: {
    background: '#000000',
    pureSurface: '#0A0A0A',
    warmSurface: '#111111',
    secondarySurface: '#050505',
    heading: '#FFFFFF',
    bodyText: '#FFFFFF',
    mutedText: '#A1A1AA',
    border: '#242424',
    primaryAccent: '#168BFF',
    primaryAccentHover: '#0E74E0',
    secondaryAccent: '#00C8FF',
    buttonBg: '#168BFF',
    buttonText: '#FFFFFF',
    iconColor: '#E4E4E7',
  },
  typography: {
    fontFamily: 'Inter',
    displayFont: 'Space Grotesk',
    headingScale: 1,
    bodySizePx: 16,
  },
  layout: {
    borderRadiusPx: 16,
    sectionSpacingYpx: 72,
    maxContainerWidthPx: 1280,
    shadowIntensity: 'soft',
    hoverStyle: 'zoom',
  },
};

export const DEFAULT_ANIMATION_SYSTEM: AnimationSystemConfig = {
  enabled: true,
  respectReducedMotion: true,
  entranceStyle: 'fade-up',
  scrollRevealEnabled: true,
  revealDurationMs: 420,
  speedMultiplier: 1,
  tilt3DEnabled: true,
  tiltIntensity: 5,
  parallaxEnabled: true,
  parallaxIntensity: 35,
  hoverZoomEnabled: true,
  hoverZoomScale: 1.03,
  galleryFlowSpeed: 1,
  sectionOverrides: {
    hero: { enabled: true, entrance: 'inherit', durationMs: 420 },
    gallery: { enabled: true, entrance: 'inherit', durationMs: 420 },
    fieldwork: { enabled: true, entrance: 'inherit', durationMs: 420 },
    equipment: { enabled: true, entrance: 'inherit', durationMs: 400 },
    services: { enabled: true, entrance: 'inherit', durationMs: 400 },
    resources: { enabled: true, entrance: 'inherit', durationMs: 380 },
    contact: { enabled: true, entrance: 'inherit', durationMs: 400 },
    footer: { enabled: true, entrance: 'none', durationMs: 320 },
  },
};

// ---------------------------------------------------------------------------
// Module Storage Mapping (Draft vs Published) + Local Cache
// ---------------------------------------------------------------------------
interface ModuleSpec<T> {
  publishedId: string;
  draftId: string;
  defaults: T;
}

const MODULE_SPECS = {
  header_footer: {
    publishedId: 'header_footer_published',
    draftId: 'header_footer_draft',
    defaults: DEFAULT_HEADER_FOOTER_CMS,
  },
  hero_intro: {
    publishedId: 'hero_intro_published',
    draftId: 'hero_intro_draft',
    defaults: DEFAULT_HERO_INTRO_CMS,
  },
  gallery_items: {
    publishedId: 'gallery_items_published',
    draftId: 'gallery_items_draft',
    defaults: DEFAULT_EDITABLE_GALLERY_ITEMS,
  },
  fieldwork: {
    publishedId: 'fieldwork_config',
    draftId: 'fieldwork_config_draft',
    defaults: DEFAULT_REAL_FIELDWORK_FULL_CONFIG,
  },
  services_cms: {
    publishedId: 'services_cms_published',
    draftId: 'services_cms_draft',
    defaults: DEFAULT_SERVICES_CMS,
  },
  equipment_cms: {
    publishedId: 'equipment_cms_published',
    draftId: 'equipment_cms_draft',
    defaults: DEFAULT_EQUIPMENT_CMS,
  },
  land_resources_cms: {
    publishedId: 'land_resources_cms_published',
    draftId: 'land_resources_cms_draft',
    defaults: DEFAULT_LAND_RESOURCES_CMS,
  },
  contact_cms: {
    publishedId: 'contact_cms_published',
    draftId: 'contact_cms_draft',
    defaults: DEFAULT_CONTACT_CMS,
  },
  design_system: {
    publishedId: 'design_system_published',
    draftId: 'design_system_draft',
    defaults: DEFAULT_DESIGN_SYSTEM,
  },
  animation_system: {
    publishedId: 'animation_system_published',
    draftId: 'animation_system_draft',
    defaults: DEFAULT_ANIMATION_SYSTEM,
  },
} satisfies Record<ControlModuleKey, ModuleSpec<unknown>>;

const LS_KEY = 'sr_wcc_v1_';
const CACHE_TTL = 45_000;
const cache = new Map<string, { val: unknown; ts: number }>();

function mergeDeep<T>(base: T, override: unknown): T {
  if (override === undefined || override === null) return base;
  if (Array.isArray(base)) {
    return (Array.isArray(override) ? override : base) as T;
  }
  if (typeof base === 'object' && typeof override === 'object' && !Array.isArray(override)) {
    const res: Record<string, unknown> = { ...(base as Record<string, unknown>) };
    for (const [k, v] of Object.entries(override as Record<string, unknown>)) {
      if (v === undefined) continue;
      const b = res[k];
      res[k] =
        b && typeof b === 'object' && !Array.isArray(b) && v && typeof v === 'object' && !Array.isArray(v)
          ? mergeDeep(b, v)
          : v;
    }
    return res as T;
  }
  return override as T;
}

function readLocal<T>(docId: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(LS_KEY + docId);
    if (!raw) return fallback;
    return mergeDeep(fallback, JSON.parse(raw));
  } catch {
    return fallback;
  }
}

function writeLocal<T>(docId: string, val: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LS_KEY + docId, JSON.stringify(val));
  } catch {
    // ignore storage quota errors
  }
}

export function notifyControlUpdate(moduleKey: string): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sr:control-centre', { detail: { moduleKey } }));
    window.dispatchEvent(new CustomEvent('sr:customization', { detail: { key: moduleKey } }));
  }
}

export function subscribeControlUpdates(cb: (moduleKey: string) => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = (e: Event) => {
    const detail = (e as CustomEvent<{ moduleKey?: string; key?: string }>).detail;
    cb(detail?.moduleKey || detail?.key || 'all');
  };
  window.addEventListener('sr:control-centre', handler);
  return () => window.removeEventListener('sr:control-centre', handler);
}

export function getModuleSync<K extends ControlModuleKey>(
  key: K,
  mode: 'published' | 'draft' = 'published'
): (typeof MODULE_SPECS)[K]['defaults'] {
  const spec = MODULE_SPECS[key];
  const docId = mode === 'draft' ? spec.draftId : spec.publishedId;
  const cached = cache.get(docId);
  if (cached) return cached.val as (typeof MODULE_SPECS)[K]['defaults'];
  const local = readLocal(docId, spec.defaults);
  return local as (typeof MODULE_SPECS)[K]['defaults'];
}

export async function fetchControlModule<K extends ControlModuleKey>(
  key: K,
  options: { mode?: 'published' | 'draft'; force?: boolean } = {}
): Promise<(typeof MODULE_SPECS)[K]['defaults']> {
  const mode = options.mode || 'published';
  const spec = MODULE_SPECS[key];
  const docId = mode === 'draft' ? spec.draftId : spec.publishedId;
  const hit = cache.get(docId);
  if (!options.force && hit && Date.now() - hit.ts < CACHE_TTL) {
    return hit.val as (typeof MODULE_SPECS)[K]['defaults'];
  }

  let fallbackVal = readLocal(docId, spec.defaults);
  // If draft hasn't been created yet, fall back to published version
  if (mode === 'draft' && fallbackVal === spec.defaults) {
    fallbackVal = readLocal(spec.publishedId, spec.defaults);
  }

  try {
    const snap = await getDoc(doc(db, 'siteSettings', docId));
    if (snap.exists()) {
      const raw = snap.data()?.configJson;
      if (typeof raw === 'string') {
        const merged = mergeDeep(spec.defaults, JSON.parse(raw));
        cache.set(docId, { val: merged, ts: Date.now() });
        writeLocal(docId, merged);
        return merged as (typeof MODULE_SPECS)[K]['defaults'];
      }
    }
    if (mode === 'draft') {
      const pubSnap = await getDoc(doc(db, 'siteSettings', spec.publishedId));
      if (pubSnap.exists()) {
        const raw = pubSnap.data()?.configJson;
        if (typeof raw === 'string') {
          const merged = mergeDeep(spec.defaults, JSON.parse(raw));
          cache.set(docId, { val: merged, ts: Date.now() });
          writeLocal(docId, merged);
          return merged as (typeof MODULE_SPECS)[K]['defaults'];
        }
      }
    }
  } catch {
    // fallback cleanly when offline or guest reading draft
  }

  cache.set(docId, { val: fallbackVal, ts: Date.now() });
  return fallbackVal as (typeof MODULE_SPECS)[K]['defaults'];
}

async function writeSettingToFirestore(docId: string, configJson: string): Promise<number> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in as an authorized admin to save changes.');
  if (configJson.length > 245_000) {
    throw new Error('Configuration size exceeds safe limit. Use external or Storage URLs instead of large text.');
  }

  const ref = doc(db, 'siteSettings', docId);
  try {
    const snap = await getDoc(ref);
    const nextVersion = snap.exists() ? Number(snap.data()?.version || 0) + 1 : 1;
    if (snap.exists()) {
      await updateDoc(ref, {
        configJson,
        version: nextVersion,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        settingId: docId,
        configJson,
        version: nextVersion,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    }
    return nextVersion;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `siteSettings/${docId}`);
  }
}

async function recordRevisionAndAudit(
  moduleKey: ControlModuleKey,
  action: CmsRevisionEntry['action'],
  configJson: string,
  version: number,
  note?: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const revId = `rev_${moduleKey}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'cms_revisions', revId), {
      moduleKey,
      action,
      configJson: configJson.slice(0, 245_000),
      version,
      note: (note || `${action} on ${moduleKey}`).slice(0, 240),
      actorUid: user.uid,
      actorEmail: (user.email || '').slice(0, 200),
      createdAt: serverTimestamp(),
    });
  } catch {
    // revision write failure shouldn't block already-saved config
  }
  try {
    const logId = `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    await setDoc(doc(db, 'auditLogs', logId), {
      actorUid: user.uid,
      actorEmail: (user.email || 'admin').slice(0, 200),
      action: `cms_${action}`,
      targetType: 'website_control_centre',
      targetId: moduleKey,
      details: `${note || action} (v${version})`.slice(0, 1500),
      createdAt: serverTimestamp(),
    });
  } catch {
    // ignore non-critical audit log errors
  }
}

export async function saveControlModuleDraft<K extends ControlModuleKey>(
  key: K,
  value: (typeof MODULE_SPECS)[K]['defaults'],
  note?: string
): Promise<{ version: number }> {
  const spec = MODULE_SPECS[key];
  const json = JSON.stringify(value);
  writeLocal(spec.draftId, value);
  cache.set(spec.draftId, { val: value, ts: Date.now() });
  notifyControlUpdate(key);
  const version = await writeSettingToFirestore(spec.draftId, json);
  await recordRevisionAndAudit(key, 'save_draft', json, version, note);
  return { version };
}

export async function publishControlModule<K extends ControlModuleKey>(
  key: K,
  value: (typeof MODULE_SPECS)[K]['defaults'],
  note?: string
): Promise<{ version: number }> {
  const spec = MODULE_SPECS[key];
  const json = JSON.stringify(value);
  writeLocal(spec.draftId, value);
  writeLocal(spec.publishedId, value);
  cache.set(spec.draftId, { val: value, ts: Date.now() });
  cache.set(spec.publishedId, { val: value, ts: Date.now() });
  notifyControlUpdate(key);

  await writeSettingToFirestore(spec.draftId, json);
  const version = await writeSettingToFirestore(spec.publishedId, json);
  await recordRevisionAndAudit(key, 'publish', json, version, note);
  return { version };
}

export async function resetControlModuleToDefault<K extends ControlModuleKey>(
  key: K,
  publishImmediately = false
): Promise<(typeof MODULE_SPECS)[K]['defaults']> {
  const spec = MODULE_SPECS[key];
  const defaultsCopy = JSON.parse(JSON.stringify(spec.defaults)) as (typeof MODULE_SPECS)[K]['defaults'];
  if (publishImmediately) {
    await publishControlModule(key, defaultsCopy, 'Reset to verified defaults');
  } else {
    await saveControlModuleDraft(key, defaultsCopy, 'Reset draft to defaults');
  }
  return defaultsCopy;
}

export async function fetchModuleRevisions(moduleKey?: ControlModuleKey): Promise<CmsRevisionEntry[]> {
  try {
    await auth.authStateReady();
    if (!auth.currentUser) return [];
    const col = collection(db, 'cms_revisions');
    const q = moduleKey
      ? query(col, where('moduleKey', '==', moduleKey), orderBy('createdAt', 'desc'), limit(25))
      : query(col, orderBy('createdAt', 'desc'), limit(40));
    const snap = await getDocs(q);
    const out: CmsRevisionEntry[] = [];
    snap.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      const ts = data.createdAt as { toDate?: () => Date } | undefined;
      out.push({
        id: d.id,
        moduleKey: String(data.moduleKey || 'fieldwork') as ControlModuleKey,
        action: (data.action as CmsRevisionEntry['action']) || 'publish',
        configJson: String(data.configJson || '{}'),
        version: Number(data.version || 1),
        note: data.note ? String(data.note) : undefined,
        actorUid: String(data.actorUid || ''),
        actorEmail: data.actorEmail ? String(data.actorEmail) : undefined,
        createdAtIso: ts?.toDate ? ts.toDate().toISOString() : undefined,
      });
    });
    return out;
  } catch {
    return [];
  }
}

export async function restoreRevision(entry: CmsRevisionEntry, publishImmediately = false): Promise<void> {
  const spec = MODULE_SPECS[entry.moduleKey];
  if (!spec) throw new Error('Unknown CMS module.');
  const parsed = mergeDeep(spec.defaults, JSON.parse(entry.configJson));
  if (publishImmediately) {
    await publishControlModule(
      entry.moduleKey,
      parsed as never,
      `Restored v${entry.version}`
    );
  } else {
    await saveControlModuleDraft(
      entry.moduleKey,
      parsed as never,
      `Restored v${entry.version} to draft`
    );
  }
}

// ---------------------------------------------------------------------------
// Live CSS Variables Application (Design System + Animation System)
// ---------------------------------------------------------------------------
export function applyDesignSystemCssVars(design: DesignSystemConfig, activeTheme: 'light' | 'dark'): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const tokens = activeTheme === 'light' ? design.light : design.dark;

  root.style.setProperty('--bg-paper', tokens.background);
  root.style.setProperty('--bg-paper-pure', tokens.pureSurface);
  root.style.setProperty('--bg-paper-warm', tokens.warmSurface);
  root.style.setProperty('--bg-secondary', tokens.secondarySurface);
  root.style.setProperty('--text-navy', tokens.heading);
  root.style.setProperty('--text-ink', tokens.bodyText);
  root.style.setProperty('--text-ink-muted', tokens.mutedText);
  root.style.setProperty('--border-gridline', tokens.border);
  root.style.setProperty('--accent-peg', tokens.primaryAccent);
  root.style.setProperty('--accent-peg-hover', tokens.primaryAccentHover);
  root.style.setProperty('--accent-secondary', tokens.secondaryAccent);
  root.style.setProperty('--sr-bg', tokens.background);
  root.style.setProperty('--sr-surface', tokens.pureSurface);
  root.style.setProperty('--sr-border', tokens.border);
  root.style.setProperty('--sr-text', tokens.heading);
  root.style.setProperty('--sr-text-muted', tokens.mutedText);
  root.style.setProperty('--sr-icon', tokens.iconColor);
  root.style.setProperty('--sr-button-text', tokens.buttonText);

  const fontStack =
    design.typography.fontFamily === 'Space Grotesk'
      ? "'Space Grotesk', 'Inter', system-ui, sans-serif"
      : design.typography.fontFamily === 'Plus Jakarta Sans'
      ? "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif"
      : design.typography.fontFamily === 'Roboto'
      ? "'Roboto', system-ui, sans-serif"
      : design.typography.fontFamily === 'System'
      ? 'system-ui, -apple-system, sans-serif'
      : "'Inter', 'Noto Sans Devanagari', system-ui, sans-serif";

  root.style.setProperty('--sr-body-font', fontStack);
  root.style.setProperty('--sr-body-size', `${Math.max(13, Math.min(20, design.typography.bodySizePx))}px`);
  root.style.setProperty('--sr-heading-scale', String(Math.max(0.8, Math.min(1.3, design.typography.headingScale))));
  root.style.setProperty('--sr-radius', `${Math.max(4, Math.min(28, design.layout.borderRadiusPx))}px`);
  root.style.setProperty('--sr-section-y', `${Math.max(32, Math.min(120, design.layout.sectionSpacingYpx))}px`);
  root.style.setProperty('--sr-container-max', `${Math.max(1040, Math.min(1536, design.layout.maxContainerWidthPx))}px`);
}

export function applyAnimationSystemCssVars(anim: AnimationSystemConfig): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const reduced =
    anim.respectReducedMotion &&
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const effectiveEnabled = anim.enabled && !reduced;

  root.dataset.srAnimEnabled = effectiveEnabled ? 'true' : 'false';
  root.style.setProperty(
    '--sr-reveal-duration',
    effectiveEnabled ? `${Math.max(120, Math.min(1400, Math.round(anim.revealDurationMs / Math.max(0.4, anim.speedMultiplier))))}ms` : '0ms'
  );
  root.style.setProperty('--sr-parallax-factor', effectiveEnabled && anim.parallaxEnabled ? String(anim.parallaxIntensity / 100) : '0');
  root.style.setProperty('--sr-hover-zoom', effectiveEnabled && anim.hoverZoomEnabled ? String(anim.hoverZoomScale) : '1');
}

// ---------------------------------------------------------------------------
// Real Fieldwork Merge & Helper Builders
// ---------------------------------------------------------------------------
export function buildQuotationWhatsAppUrl(
  record: QuotationRequestRecord,
  whatsappDigits = '919975765600'
): string {
  const digits = whatsappDigits.replace(/\D/g, '') || '919975765600';
  const lines = [
    `*S.R. Associates — Quotation Request Receipt*`,
    `Ref No: *${record.referenceId}*`,
    `Client: ${record.fullName}`,
    `Mobile: ${record.mobile}`,
    record.email ? `Email: ${record.email}` : null,
    `Service: ${record.surveyService}`,
    `Location: ${record.siteLocation}${record.cityDistrict ? `, ${record.cityDistrict}` : ''}`,
    record.plotOrSurveyNumber ? `Plot / Survey / Gat No.: ${record.plotOrSurveyNumber}` : null,
    record.landArea ? `Land Area: ${record.landArea} ${record.areaUnit || ''}`.trim() : null,
    record.preferredDate ? `Preferred Date: ${record.preferredDate}` : null,
    record.projectDescription ? `Notes: ${record.projectDescription.slice(0, 220)}` : null,
    `Submitted via S.R. Associates Website`,
  ].filter(Boolean);
  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function extractAllMediaReferences(input: {
  headerFooter?: HeaderFooterCmsConfig;
  heroIntro?: HeroIntroCmsConfig;
  fieldwork?: RealFieldworkFullConfig;
  galleryItems?: EditableGalleryCuratedItem[];
  services?: ServicesCmsConfig;
  equipment?: EquipmentCmsConfig;
}): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const add = (url: string | undefined | null, label: string) => {
    const clean = (url || '').trim();
    if (!clean) return;
    const list = map.get(clean) || [];
    if (!list.includes(label)) list.push(label);
    map.set(clean, list);
  };

  if (input.headerFooter) {
    add(input.headerFooter.header.logoUrl, 'Header Logo');
    add(input.headerFooter.footer.logoUrl, 'Footer Logo');
  }
  if (input.heroIntro) {
    add(input.heroIntro.hero.backgroundImageUrl, 'Hero Background');
    add(input.heroIntro.companyIntro.imageUrl, 'Company Introduction');
  }
  input.fieldwork?.items.forEach((it) => {
    if (!it.archived) add(it.url, `Real Fieldwork: ${it.title}`);
  });
  input.galleryItems?.forEach((it) => {
    if (it.published) add(it.url, `Gallery: ${it.title}`);
  });
  input.services?.items.forEach((s) => {
    if (s.imageUrl) add(s.imageUrl, `Service: ${s.title}`);
  });
  input.equipment?.instruments.forEach((eq) => {
    add(eq.stripImage, `Equipment: ${eq.stripTitle}`);
  });

  return map;
}
