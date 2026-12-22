export interface JourneyStep {
  id: string;
  number: string;
  title: string;
  shortLabel: string;
  caption: string;
  detail: string;
  instrumentTag: string;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  /** Visual phase flags consumed by the 3D scene */
  showControlPegs: boolean;
  showInstrument: boolean;
  showSightlines: boolean;
  showPointCloud: boolean;
  cadBlend: number; // 0 = natural field, 1 = CAD drawing
}

export const journeyContent: {
  eyebrow: string;
  title: string;
  subtitle: string;
  steps: JourneyStep[];
} = {
  eyebrow: '02 // Field to Drawing Process',
  title: 'Six clear steps from raw land to final plan.',
  subtitle:
    'Scroll through each stage to see how the field crew turns physical ground into coordinates, contours, and a usable drawing.',
  steps: [
    {
      id: 'site-visit',
      number: '01',
      title: 'Site Visit & Walk-Through',
      shortLabel: 'Site visit',
      caption: 'We walk the plot first to spot corners, slopes, trees, walls, and obstacles.',
      detail:
        'Before setting any tripod, the team checks access, existing fencing, neighbouring boundaries, and clear lines of sight to plan the safest setup.',
      instrumentTag: 'Checklist & sketches',
      cameraPos: [9.5, 6.2, 9.8],
      cameraTarget: [0, 0.2, 0],
      showControlPegs: false,
      showInstrument: false,
      showSightlines: false,
      showPointCloud: false,
      cadBlend: 0,
    },
    {
      id: 'control-points',
      number: '02',
      title: 'Control Points & Benchmarks',
      shortLabel: 'Control points',
      caption: 'Sturdy pegs mark fixed reference points so every reading ties to one frame.',
      detail:
        'Control stations and a site benchmark (BM) are hammered into firm ground with clear visibility, letting the crew check accuracy or return later for marking.',
      instrumentTag: 'Survey pegs & GNSS/BM',
      cameraPos: [5.5, 4.4, 7.2],
      cameraTarget: [-0.4, 0.2, 0.2],
      showControlPegs: true,
      showInstrument: false,
      showSightlines: false,
      showPointCloud: false,
      cadBlend: 0.08,
    },
    {
      id: 'setup-levelling',
      number: '03',
      title: 'Setup & Instrument Levelling',
      shortLabel: 'Setup & level',
      caption: 'The tripod is centered tightly over a peg and levelled to within seconds of arc.',
      detail:
        'Using the optical plummet, circular bubble, and three foot screws, the Total Station or Auto Level sits dead plumb over the station before the first shot.',
      instrumentTag: 'Total Station / Auto Level',
      cameraPos: [2.3, 2.0, 2.6],
      cameraTarget: [-0.4, 0.78, 0.3],
      showControlPegs: true,
      showInstrument: true,
      showSightlines: false,
      showPointCloud: false,
      cadBlend: 0.14,
    },
    {
      id: 'measurement',
      number: '04',
      title: 'Angle, Distance & Height Shots',
      shortLabel: 'Measurement',
      caption: 'Sightlines hit the prism or staff to record angles, slope distance, and elevation.',
      detail:
        'Boundary bends, trees, road edges, walls, and spot heights are captured systematically so nothing critical is left guessed between corners.',
      instrumentTag: 'EDM beam & prism pole',
      cameraPos: [6.4, 3.6, 5.4],
      cameraTarget: [0.3, 0.4, -0.3],
      showControlPegs: true,
      showInstrument: true,
      showSightlines: true,
      showPointCloud: true,
      cadBlend: 0.25,
    },
    {
      id: 'data-processing',
      number: '05',
      title: 'Data Processing & Checks',
      shortLabel: 'Processing',
      caption: 'Field coordinates are reduced, checked for closure, and turned into contours.',
      detail:
        'Raw shots move from the data collector into survey software where bearings, distances, level-book totals, and triangulation (TIN) surfaces are verified.',
      instrumentTag: 'Coordinate checks & TIN',
      cameraPos: [4.2, 6.8, 5.8],
      cameraTarget: [0, 0.1, 0],
      showControlPegs: true,
      showInstrument: true,
      showSightlines: true,
      showPointCloud: true,
      cadBlend: 0.62,
    },
    {
      id: 'final-drawing',
      number: '06',
      title: 'Final CAD Drawing & Handover',
      shortLabel: 'Final drawing',
      caption: 'Clean contours, boundary dimensions, area tables, and spot levels — ready to use.',
      detail:
        'You receive a clear drawing sheet with north arrow, scale, peg schedule, and area summary in PDF (and CAD/DXF when required) plus a walkthrough of key notes.',
      instrumentTag: 'PDF & CAD/DXF plan',
      cameraPos: [0.2, 9.6, 4.2],
      cameraTarget: [0, 0, 0],
      showControlPegs: true,
      showInstrument: false,
      showSightlines: false,
      showPointCloud: false,
      cadBlend: 1,
    },
  ],
};
