export interface EquipmentPhotoSlide {
  id: string;
  url: string;
  title: string;
  caption: string;
  /** Optional crop hint strictly applied inside cover mode; default showcase always uses contain. */
  isStudio?: boolean;
}

export type BuiltInEquipmentId = 'sokkia' | 'leica' | 'trimble';

export interface EquipmentInstrumentConfig {
  id: string;
  name: string;
  shortName: string;
  subtitle: string;
  highlightSpecs: string[];
  photos: EquipmentPhotoSlide[];
  /** Optional verified metadata — only non-empty values render publicly. */
  manufacturer?: string;
  model?: string;
  category?: string;
  application?: string;
  accuracy?: string;
  capabilities?: string;
  gnssCapabilities?: string;
  isCustom?: boolean;
  /** Optional admin-uploaded real 3D model (.glb / .gltf URL). Strictly gated on real URL. */
  enable3DModel?: boolean;
  model3DUrl?: string;
}

export interface EquipmentShowcaseConfig {
  sokkia: EquipmentInstrumentConfig;
  leica: EquipmentInstrumentConfig;
  trimble: EquipmentInstrumentConfig;
  /** Default equipment ID highlighted first on the public featured showcase. */
  featuredId?: string;
  /** Ordered list of instrument IDs for the public selector strip. */
  order?: string[];
  /** Optional admin-added custom equipment records persisted alongside built-in instruments. */
  customInstruments?: EquipmentInstrumentConfig[];
}

export const DEFAULT_SOKKIA_PHOTOS: EquipmentPhotoSlide[] = [
  {
    id: 'sokkia-1',
    url: '/assets/aistudio/Meshy_AI_Sokkia_Auto_Level_Set_on_Pedestal_c75f6470.webp',
    title: 'SOKKIA Auto Level Complete Set',
    caption: 'Studio view of SOKKIA optical Auto Level on heavy-duty aluminum/yellow tripod with graduated E-staff and orange hard carrying case.',
    isStudio: true,
  },
];

export const DEFAULT_LEICA_PHOTOS: EquipmentPhotoSlide[] = [
  {
    id: 'leica-1',
    url: '/images/leica-ts10-survey.jpg',
    title: 'Leica TS10 Field Total Station',
    caption: 'Open-terrain boundary and contour traversing in Maharashtra with Leica TS10 optical precision.',
  },
  {
    id: 'leica-2',
    url: '/assets/aistudio/ts10_1f19a925.jpg',
    title: 'Leica TS10 Complete Unit',
    caption: 'Close-up of Leica TS10 dual-face display, keypad interface, and precision EDM housing.',
    isStudio: true,
  },
  {
    id: 'leica-3',
    url: '/assets/aistudio/0016240_leica-ts20-robotic-total-station_1900_6fca3c1c.webp',
    title: 'Leica Total Station Structural Layout',
    caption: 'On-site layout & structural control stationing on active construction deck.',
  },
  {
    id: 'leica-4',
    url: '/assets/aistudio/leica-ts02_0f23e624.jpg',
    title: 'Leica Optical Series on Tripod',
    caption: 'Studio reference view of Leica optical total station mounted on red & yellow survey tripod.',
    isStudio: true,
  },
  {
    id: 'leica-5',
    url: '/assets/aistudio/land-suveyor-thumb-960x533-2_f946d7ba.jpg',
    title: 'Contour & Quarry Volume Sighting',
    caption: 'Elevated bench sighting for earthwork volume calculation and contour mapping.',
  },
];

export const DEFAULT_TRIMBLE_PHOTOS: EquipmentPhotoSlide[] = [
  {
    id: 'trimble-1',
    url: '/assets/aistudio/trimble-dgps_998f78ce.png',
    title: 'Trimble GNSS / DGPS Receiver Series',
    caption: 'Multi-constellation Trimble rover receivers mounted on carbon-fiber survey poles.',
    isStudio: true,
  },
  {
    id: 'trimble-2',
    url: '/assets/aistudio/trimble-r10-price_b0676ac9.jpg',
    title: 'Trimble R10 & TSC3 Controller',
    caption: 'Integrated GNSS receiver paired with ruggedized field data collector.',
    isStudio: true,
  },
  {
    id: 'trimble-3',
    url: '/assets/aistudio/Introducing_the_Trimble_R980_GNSS_System_lrmuld_ee826e27.jpg',
    title: 'Trimble R980 Field Rover',
    caption: 'Active riverbank kinematic positioning and rapid boundary coordinate capture.',
  },
  {
    id: 'trimble-4',
    url: '/assets/aistudio/images__14__e0d4ec51.jpg',
    title: 'GNSS Base Station Tripod Setup',
    caption: 'Fixed base station receiver broadcasting real-time RTK corrections across open terrain.',
  },
  {
    id: 'trimble-5',
    url: '/assets/aistudio/trimble-r780-gnss-receiver-system_931189a1.webp',
    title: 'Trimble R780 GNSS Receiver',
    caption: 'High-accuracy rural and hill terrain control station setup in Maharashtra conditions.',
  },
  {
    id: 'trimble-6',
    url: '/assets/aistudio/images__16__ad1932e4.jpg',
    title: 'Trimble Field Case & Accessories',
    caption: 'Receiver head, TSC3 controller, dual-bay charger, and rugged yellow transport case.',
    isStudio: true,
  },
  {
    id: 'trimble-7',
    url: '/assets/aistudio/images__15__80d1602c.jpg',
    title: 'Complete Dual GNSS Base & Rover Kit',
    caption: 'Full twin-receiver survey deployment kit with tribrach, cables, batteries, and case.',
    isStudio: true,
  },
];

export const DEFAULT_EQUIPMENT_SHOWCASE: EquipmentShowcaseConfig = {
  featuredId: 'leica',
  order: ['leica', 'trimble', 'sokkia'],
  customInstruments: [],
  sokkia: {
    id: 'sokkia',
    name: 'SOKKIA Auto Level Set',
    shortName: 'SOKKIA Level',
    manufacturer: 'SOKKIA',
    model: 'Auto Level',
    category: 'Optical Auto Levels',
    application: 'Road profiles, canal sections, drainage gradients & benchmark transfer',
    accuracy: '',
    capabilities: 'Compensated optical levelling with E-pattern graduated staff',
    gnssCapabilities: '',
    subtitle: 'Automatic optical levelling for road profiles, canal sections, drainage gradients & site benchmark transfer.',
    highlightSpecs: ['Compensated optical axis', 'E-pattern graduated staff', 'Heavy-duty aluminum tripod'],
    photos: DEFAULT_SOKKIA_PHOTOS,
    enable3DModel: false,
    model3DUrl: '',
  },
  leica: {
    id: 'leica',
    name: 'Leica TS10',
    shortName: 'Leica TS10',
    manufacturer: 'Leica Geosystems',
    model: 'TS10',
    category: 'Total Stations',
    application: 'Boundary demarcation, bridge & road alignment, structural stakeout',
    accuracy: '',
    capabilities: 'Dual-face optical & EDM layout with precision manual sighting',
    gnssCapabilities: '',
    subtitle: 'Precision manual total station (TS10) for boundaries, bridges, roads & structural stakeout.',
    highlightSpecs: ['TS10 dual-face manual optics', 'Prism & EDM stakeout sighting', 'Sub-centimeter layout precision'],
    photos: DEFAULT_LEICA_PHOTOS,
    enable3DModel: false,
    model3DUrl: '',
  },
  trimble: {
    id: 'trimble',
    name: 'Trimble GPS / GNSS Receiver',
    shortName: 'Trimble GNSS',
    manufacturer: 'Trimble',
    model: 'R10 / R780 / R980',
    category: 'GNSS / DGPS Systems',
    application: 'RTK satellite positioning, boundary mapping, topographic control',
    accuracy: '',
    capabilities: 'Field data collection with ruggedized controller & carbon-fiber pole',
    gnssCapabilities: 'Multi-constellation RTK base + rover workflow',
    subtitle: 'Multi-constellation RTK satellite positioning for fast boundary mapping, control & topography.',
    highlightSpecs: ['Base + Rover RTK workflow', 'Centimeter-grade GNSS fix', 'All-terrain carbon pole setup'],
    photos: DEFAULT_TRIMBLE_PHOTOS,
    enable3DModel: false,
    model3DUrl: '',
  },
};

export function getEffectiveEquipmentShowcase(
  override?: Partial<EquipmentShowcaseConfig> | null
): EquipmentShowcaseConfig {
  const safePhotos = (
    list: EquipmentPhotoSlide[] | undefined,
    fallback: EquipmentPhotoSlide[]
  ): EquipmentPhotoSlide[] => {
    if (!Array.isArray(list) || list.length === 0) return fallback;
    const valid = list.filter(
      (p) => p && typeof p.url === 'string' && p.url.trim().length > 0
    );
    return valid.length > 0 ? valid : fallback;
  };

  const normalizeCustom = (
    items: EquipmentInstrumentConfig[] | undefined
  ): EquipmentInstrumentConfig[] => {
    if (!Array.isArray(items)) return [];
    return items
      .filter((item) => item && typeof item.id === 'string' && item.id.trim().length > 0)
      .map((item) => ({
        ...item,
        id: item.id.trim(),
        name: item.name?.trim() || 'Survey Instrument',
        shortName: item.shortName?.trim() || item.name?.trim() || 'Instrument',
        subtitle: item.subtitle || '',
        highlightSpecs: Array.isArray(item.highlightSpecs) ? item.highlightSpecs.filter(Boolean) : [],
        photos: Array.isArray(item.photos)
          ? item.photos.filter((p) => p && typeof p.url === 'string' && p.url.trim().length > 0)
          : [],
        isCustom: true,
        enable3DModel: Boolean(item.enable3DModel && item.model3DUrl?.trim()),
        model3DUrl: item.model3DUrl?.trim() || '',
      }));
  };

  const customInstruments = normalizeCustom(override?.customInstruments);
  const builtInIds: BuiltInEquipmentId[] = ['leica', 'trimble', 'sokkia'];
  const allValidIds = new Set<string>([
    ...builtInIds,
    ...customInstruments.map((c) => c.id),
  ]);

  const rawOrder = Array.isArray(override?.order)
    ? override.order.filter((id): id is string => typeof id === 'string' && allValidIds.has(id))
    : [];
  const mergedOrder: string[] = [...rawOrder];
  for (const id of [...builtInIds, ...customInstruments.map((c) => c.id)]) {
    if (!mergedOrder.includes(id)) mergedOrder.push(id);
  }

  const featuredId =
    override?.featuredId && allValidIds.has(override.featuredId)
      ? override.featuredId
      : mergedOrder[0] || 'leica';

  return {
    featuredId,
    order: mergedOrder,
    customInstruments,
    sokkia: {
      ...DEFAULT_EQUIPMENT_SHOWCASE.sokkia,
      ...(override?.sokkia || {}),
      id: 'sokkia',
      photos: safePhotos(override?.sokkia?.photos, DEFAULT_SOKKIA_PHOTOS),
      enable3DModel: Boolean(override?.sokkia?.enable3DModel && override?.sokkia?.model3DUrl?.trim()),
      model3DUrl: override?.sokkia?.model3DUrl?.trim() || '',
    },
    leica: {
      ...DEFAULT_EQUIPMENT_SHOWCASE.leica,
      ...(override?.leica || {}),
      id: 'leica',
      name: (override?.leica?.name || DEFAULT_EQUIPMENT_SHOWCASE.leica.name)
        .replace(/TS16\s*(&|\/|and)\s*TS10/gi, 'TS10')
        .replace(/Total Station\s*16/gi, 'TS10')
        .replace(/TS16/gi, 'TS10'),
      shortName: (override?.leica?.shortName || DEFAULT_EQUIPMENT_SHOWCASE.leica.shortName)
        .replace(/TS16\s*(&|\/|and)\s*TS10/gi, 'TS10')
        .replace(/TS16/gi, 'TS10'),
      model: (override?.leica?.model || DEFAULT_EQUIPMENT_SHOWCASE.leica.model || 'TS10')
        .replace(/TS16\s*(&|\/|and)\s*TS10/gi, 'TS10')
        .replace(/TS16/gi, 'TS10'),
      subtitle: (override?.leica?.subtitle || DEFAULT_EQUIPMENT_SHOWCASE.leica.subtitle)
        .replace(/robotic\s*&\s*manual\s*total\s*stations\s*\(TS16\s*&\s*TS10\)/gi, 'manual total station (TS10)')
        .replace(/TS16\s*&\s*TS10/gi, 'TS10')
        .replace(/TS16/gi, 'TS10'),
      capabilities: (override?.leica?.capabilities || DEFAULT_EQUIPMENT_SHOWCASE.leica.capabilities || '')
        .replace(/Robotic prism tracking \(TS16\)\s*&\s*/gi, '')
        .replace(/TS16/gi, 'TS10'),
      highlightSpecs: (
        Array.isArray(override?.leica?.highlightSpecs) && override.leica.highlightSpecs.length > 0
          ? override.leica.highlightSpecs
          : DEFAULT_EQUIPMENT_SHOWCASE.leica.highlightSpecs
      ).filter((s) => !/ts16/i.test(s)),
      photos: safePhotos(
        override?.leica?.photos?.filter(
          (p) => p && typeof p.url === 'string' && !/leica-ts16/i.test(p.url) && !/ts16/i.test(p.title || '')
        ),
        DEFAULT_LEICA_PHOTOS
      ),
      enable3DModel: Boolean(override?.leica?.enable3DModel && override?.leica?.model3DUrl?.trim()),
      model3DUrl: override?.leica?.model3DUrl?.trim() || '',
    },
    trimble: {
      ...DEFAULT_EQUIPMENT_SHOWCASE.trimble,
      ...(override?.trimble || {}),
      id: 'trimble',
      photos: safePhotos(override?.trimble?.photos, DEFAULT_TRIMBLE_PHOTOS),
      enable3DModel: Boolean(override?.trimble?.enable3DModel && override?.trimble?.model3DUrl?.trim()),
      model3DUrl: override?.trimble?.model3DUrl?.trim() || '',
    },
  };
}

export function getOrderedEquipmentList(
  config: EquipmentShowcaseConfig,
  customOrder?: string[]
): EquipmentInstrumentConfig[] {
  const byId = new Map<string, EquipmentInstrumentConfig>();
  byId.set('sokkia', config.sokkia);
  byId.set('leica', config.leica);
  byId.set('trimble', config.trimble);
  for (const item of config.customInstruments || []) {
    if (item?.id) byId.set(item.id, item);
  }

  const order = customOrder && customOrder.length > 0 ? customOrder : config.order || ['leica', 'trimble', 'sokkia'];
  const result: EquipmentInstrumentConfig[] = [];
  const seen = new Set<string>();

  for (const id of order) {
    const found = byId.get(id);
    if (found && !seen.has(id)) {
      result.push(found);
      seen.add(id);
    }
  }
  for (const [id, item] of byId.entries()) {
    if (!seen.has(id)) {
      result.push(item);
      seen.add(id);
    }
  }
  return result;
}

export function getFeaturedInstrumentId(
  config: EquipmentShowcaseConfig,
  visibleList: EquipmentInstrumentConfig[]
): string {
  if (config.featuredId && visibleList.some((item) => item.id === config.featuredId)) {
    return config.featuredId;
  }
  return visibleList[0]?.id || 'leica';
}

export function isBuiltInEquipmentId(id: string): id is BuiltInEquipmentId {
  return id === 'sokkia' || id === 'leica' || id === 'trimble';
}

