export type InstrumentId = 'total-station' | 'gnss-rtk' | 'auto-level';

export interface InstrumentHotspot {
  id: string;
  label: string;
  shortNote: string;
  position: [number, number, number];
}

export interface InstrumentSpec {
  id: InstrumentId;
  name: string;
  shortName: string;
  tagline: string;
  bestFor: string;
  precisionNote: string;
  hotspots: InstrumentHotspot[];
  simTitle: string;
  simHint: string;
}

export const instrumentsContent: {
  eyebrow: string;
  title: string;
  subtitle: string;
  demoBadge: string;
  items: InstrumentSpec[];
} = {
  eyebrow: '03 // Interactive Instrument Lab',
  title: 'Inspect the gear. Try how each reading works.',
  subtitle:
    'Rotate each instrument, tap numbered parts for plain-language explanations, and test a live interactive demonstration below.',
  demoBadge: 'Demonstration — illustrative values only',
  items: [
    {
      id: 'total-station',
      name: 'Total Station',
      shortName: 'Total Station',
      tagline: 'Electronic angle + laser distance measurer for precise boundaries and stakeout.',
      bestFor: 'Plot boundaries, layout marking, building stakeout, and dense topographic sites.',
      precisionNote:
        'Combines horizontal angle (Hz), zenith angle (Z), and slope distance (SD) to compute exact horizontal distance and coordinates.',
      hotspots: [
        {
          id: 'ts-handle',
          label: 'Carry Handle & Optical Sight',
          shortNote: 'Used to lift the instrument safely and aim roughly toward the prism before locking on.',
          position: [0, 1.24, 0],
        },
        {
          id: 'ts-telescope',
          label: 'Telescope & EDM Lens',
          shortNote: 'Houses crosshairs and the infrared/laser Electronic Distance Measurement emitter aimed at the prism.',
          position: [0, 0.88, 0.34],
        },
        {
          id: 'ts-screen',
          label: 'Display & Keypad',
          shortNote: 'Shows live Hz/Z angles, distances, point IDs, and Easting/Northing/Elevation coordinates.',
          position: [0.02, 0.6, 0.27],
        },
        {
          id: 'ts-tribrach',
          label: 'Tribrach & Foot Screws',
          shortNote: 'Three leveling screws center the bubble so the instrument’s vertical axis matches true gravity.',
          position: [0.22, 0.38, 0.16],
        },
        {
          id: 'ts-tripod',
          label: 'Heavy-Duty Tripod',
          shortNote: 'Three adjustable legs planted firmly over the ground peg keep measurements steady during the setup.',
          position: [-0.36, -0.3, 0.28],
        },
      ],
      simTitle: 'Prism Distance & Coordinate Calculator',
      simHint: 'Drag the sliders or click anywhere on the plot grid to move the prism target.',
    },
    {
      id: 'gnss-rtk',
      name: 'GNSS / RTK System',
      shortName: 'GNSS / RTK',
      tagline: 'Satellite receiver pair delivering fast centimetre-level positions under open sky.',
      bestFor: 'Large farmland, road corridors, rapid control points, and wide open layouts.',
      precisionNote:
        'The stationary Base sends real-time correction messages to the mobile Rover. Status upgrades from SINGLE → FLOAT → FIXED when signals are clean.',
      hotspots: [
        {
          id: 'gnss-dome',
          label: 'GNSS Antenna Dome',
          shortNote: 'Receives L1/L2 signals from GPS, GLONASS, Galileo, and BeiDou satellites above the horizon.',
          position: [0, 1.48, 0],
        },
        {
          id: 'gnss-body',
          label: 'Receiver Housing & Status LEDs',
          shortNote: 'Processes carrier-phase satellite data and shows battery, Bluetooth, and radio lock indicators.',
          position: [0.24, 1.24, 0.12],
        },
        {
          id: 'gnss-uhf',
          label: 'UHF Radio Antenna',
          shortNote: 'Picks up live RTK correction signals broadcast from the Base station (or internet NTRIP link).',
          position: [-0.22, 0.85, -0.05],
        },
        {
          id: 'gnss-controller',
          label: 'Field Data Controller',
          shortNote: 'Rugged handheld unit running survey software to log points, view CAD overlays, and check FIX quality.',
          position: [0.26, 0.25, 0.22],
        },
        {
          id: 'gnss-pole',
          label: 'Carbon Rover Pole',
          shortNote: 'Fixed-height vertical pole with a bubble level so antenna height above ground stays exact.',
          position: [0.06, -0.55, 0.05],
        },
      ],
      simTitle: 'Base, Rover & Satellite Fix Demonstration',
      simHint: 'Switch sky visibility conditions and toggle the base radio link to observe RTK status changes.',
    },
    {
      id: 'auto-level',
      name: 'Auto Level',
      shortName: 'Auto Level',
      tagline: 'Optical instrument with a self-levelling pendulum for reliable elevation readings.',
      bestFor: 'Road and canal levelling, plinth height checks, drainage slopes, and cut-and-fill.',
      precisionNote:
        'Establishes a perfectly horizontal line of sight (HI). Reading a graduated staff gives accurate Reduced Levels (RL) along a line.',
      hotspots: [
        {
          id: 'al-objective',
          label: 'Objective Lens & Peep Sight',
          shortNote: 'Gathers light from the distant leveling staff; top sight helps line up the telescope quickly.',
          position: [0, 0.92, 0.42],
        },
        {
          id: 'al-focus',
          label: 'Focusing Knob',
          shortNote: 'Sharpens the staff numerals so millimetre-scale ticks align clearly against the crosshairs.',
          position: [0.28, 0.9, 0.04],
        },
        {
          id: 'al-circle',
          label: 'Horizontal Degree Ring',
          shortNote: 'Allows quick approximate horizontal angle turning when checking squareness or cross-sections.',
          position: [-0.24, 0.65, 0.14],
        },
        {
          id: 'al-screws',
          label: 'Levelling Foot Screws',
          shortNote: 'Centers the circular bubble so the internal compensator pendulum can fine-level the line of sight.',
          position: [0.22, 0.48, 0.18],
        },
        {
          id: 'al-tripod',
          label: 'Flat-Head Tripod',
          shortNote: 'Provides a rigid platform at comfortable eye height while rotating smoothly through 360°.',
          position: [-0.4, -0.35, 0.35],
        },
      ],
      simTitle: 'Staff Reading & Live Level-Book Demonstration',
      simHint: 'Adjust the ground position along the site profile to inspect the staff reading and record shots.',
    },
  ],
};
