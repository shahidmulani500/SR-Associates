export interface EquipmentPhotoSlide {
  id: string;
  url: string;
  title: string;
  caption: string;
  /** Optional crop hint strictly applied inside cover mode; default showcase always uses contain. */
  isStudio?: boolean;
}

export interface EquipmentInstrumentConfig {
  id: 'sokkia' | 'leica' | 'trimble';
  name: string;
  shortName: string;
  subtitle: string;
  highlightSpecs: string[];
  photos: EquipmentPhotoSlide[];
  /** Optional admin-uploaded real 3D model (.glb / .gltf URL). Disabled by default so real photos lead. */
  enable3DModel?: boolean;
  model3DUrl?: string;
}

export interface EquipmentShowcaseConfig {
  sokkia: EquipmentInstrumentConfig;
  leica: EquipmentInstrumentConfig;
  trimble: EquipmentInstrumentConfig;
}

export const DEFAULT_SOKKIA_PHOTOS: EquipmentPhotoSlide[] = [
  {
    id: 'sokkia-1',
    url: '/assets/aistudio/Meshy_AI_Sokkia_Auto_Level_Set_on_Pedestal_c75f6470.png',
    title: 'SOKKIA Auto Level Complete Set',
    caption: 'Studio view of SOKKIA optical Auto Level on heavy-duty aluminum/yellow tripod with graduated E-staff and orange hard carrying case.',
    isStudio: true,
  },
];

export const DEFAULT_LEICA_PHOTOS: EquipmentPhotoSlide[] = [
  {
    id: 'leica-studio-ref',
    url: '/assets/aistudio/Meshy_AI_Leica_Station_on_Red_Leica_Base_46655451.png',
    title: 'Leica Robotic Total Station — Studio Pedestal',
    caption: 'High-resolution studio reference of Leica Total Station mounted on yellow & red survey tripod on branded Leica pedestal.',
    isStudio: true,
  },
  {
    id: 'leica-1',
    url: '/assets/aistudio/leica-ts02_0f23e624.jpg',
    title: 'Leica TS02 FlexField Plus',
    caption: 'Complete studio view of Leica optical total station mounted on red & yellow survey tripod.',
    isStudio: true,
  },
  {
    id: 'leica-2',
    url: '/assets/aistudio/0016240_leica-ts20-robotic-total-station_1900_6fca3c1c.png',
    title: 'Leica TS20 Robotic Total Station',
    caption: 'On-site robotic layout & structural control stationing on active construction deck.',
  },
  {
    id: 'leica-3',
    url: '/assets/aistudio/images__10__f92f5e6f.jpg',
    title: 'Leica FlexPoint Precision Optics',
    caption: 'Close-up of onboard keypad, dual-face display, and precision optical EDM lens.',
  },
  {
    id: 'leica-4',
    url: '/assets/aistudio/images__12__6e46c5da.jpg',
    title: 'Long-Range Traverse Setup',
    caption: 'Field deployment at dusk capturing stable angular reference observations.',
  },
  {
    id: 'leica-5',
    url: '/assets/aistudio/images__13__871759ce.jpg',
    title: 'Live Bridge & Road Alignment',
    caption: 'Two-person survey crew capturing prism coordinates along concrete infrastructure.',
  },
  {
    id: 'leica-6',
    url: '/assets/aistudio/images__11__a1fdeadf.jpg',
    title: 'Industrial Tank Dimensional Survey',
    caption: 'High-accuracy interior geometry verification inside steel industrial tank.',
  },
  {
    id: 'leica-7',
    url: '/assets/aistudio/land-suveyor-thumb-960x533-2_f946d7ba.jpg',
    title: 'Contour & Quarry Volume Sighting',
    caption: 'Elevated bench sighting for earthwork volume calculation and contour mapping.',
  },
];

export const DEFAULT_TRIMBLE_PHOTOS: EquipmentPhotoSlide[] = [
  {
    id: 'trimble-studio-ref',
    url: '/assets/aistudio/Meshy_AI_Survey_Equipment_Diorama_Concept_a84ca781.png',
    title: 'Trimble GNSS Base & Rover — Studio Diorama',
    caption: 'Studio reference of Trimble yellow GNSS base receiver on tripod beside carbon-fiber rover pole with R12i-class head.',
    isStudio: true,
  },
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
    url: '/assets/aistudio/trimble-r780-gnss-receiver-system_931189a1.png',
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
  sokkia: {
    id: 'sokkia',
    name: 'SOKKIA Auto Level Set',
    shortName: 'SOKKIA Level',
    subtitle: 'Automatic optical levelling for road profiles, canal sections, drainage gradients & site benchmark transfer.',
    highlightSpecs: ['Compensated optical axis', 'E-pattern graduated staff', 'Heavy-duty aluminum tripod'],
    photos: DEFAULT_SOKKIA_PHOTOS,
    enable3DModel: false,
    model3DUrl: '',
  },
  leica: {
    id: 'leica',
    name: 'Leica Total Station',
    shortName: 'Leica TS',
    subtitle: 'High-precision optical angular & EDM measurement for boundaries, stakeout & engineering layout.',
    highlightSpecs: ['Angular & EDM accuracy', 'Prism & reflectorless mode', 'Sub-centimeter layout stakeout'],
    photos: DEFAULT_LEICA_PHOTOS,
    enable3DModel: false,
    model3DUrl: '',
  },
  trimble: {
    id: 'trimble',
    name: 'Trimble GPS / GNSS Receiver',
    shortName: 'Trimble GNSS',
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

  return {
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
      photos: safePhotos(override?.leica?.photos, DEFAULT_LEICA_PHOTOS),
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
