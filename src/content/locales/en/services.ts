export interface ServiceItem {
  id: string;
  code: string;
  title: string;
  shortDesc: string;
  whoNeedsIt: string;
  whatYouReceive: string[];
  whatToKeepReady: string[];
  typicalInstrument: string;
}

export const servicesContent: {
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  items: ServiceItem[];
} = {
  eyebrow: '04 // Services',
  title: 'Survey work tailored to the plot and the purpose.',
  subtitle:
    'Every job starts with choosing the right method and ends with a drawing you can hand directly to an architect, engineer, contractor, or buyer.',
  ctaLabel: 'Request quote for this survey',
  items: [
    {
      id: 'boundary',
      code: 'SV-01',
      title: 'Boundary & Land Measurement',
      shortDesc:
        'Measures the perimeter corners, side lengths, angles, and total area of a plot or farm as seen on the ground.',
      whoNeedsIt:
        'Landowners, buyers, sellers, and farmers checking plot area before purchase, fencing, or dispute discussion.',
      whatYouReceive: [
        'Dimensioned boundary drawing (PDF & CAD/DXF on request)',
        'Corner coordinates & side lengths table',
        'Area summary in sq m, sq ft, guntha, and acre',
        'On-site wooden/steel pegs at accessible corners',
      ],
      whatToKeepReady: [
        'Existing 7/12 extract, property card, or deed sketch (if available)',
        'Site access and someone who can point out approximate corners',
        'Light clearing of dense bushes along the boundary line',
      ],
      typicalInstrument: 'Total Station / GNSS-RTK',
    },
    {
      id: 'topographic',
      code: 'SV-02',
      title: 'Topographic & Contour Survey',
      shortDesc:
        'Maps ground height variations, slopes, trees, walls, poles, drains, wells, and existing structures across a site.',
      whoNeedsIt:
        'Architects, civil engineers, builders, and developers planning grading, drainage, rainwater harvesting, or building levels.',
      whatYouReceive: [
        'Contour map at requested interval (e.g., 0.25 m, 0.5 m, or 1.0 m)',
        'Spot-level grid and feature overlay (trees, roads, utilities)',
        'Digital drawing file (DWG/DXF) and printable PDF sheet',
        'Benchmark reference note used on site',
      ],
      whatToKeepReady: [
        'Plot boundary information or site extent to cover',
        'Required contour interval (confirm with your architect if unsure)',
        'Permission to enter neighboring edges if needed for sightlines',
      ],
      typicalInstrument: 'Total Station & Auto Level',
    },
    {
      id: 'layout',
      code: 'SV-03',
      title: 'Layout Marking',
      shortDesc:
        'Transfers approved plot layouts, internal roads, open spaces, and individual plot corners from paper directly onto the land.',
      whoNeedsIt:
        'Developers, housing societies, and landowners preparing plots for sale, compound walls, or phased development.',
      whatYouReceive: [
        'Physical pegs or lime/paint marks at plot and road corners',
        'Reference control points left outside the excavation zone',
        'As-marked verification summary noting any site obstructions',
      ],
      whatToKeepReady: [
        'Final approved layout drawing (CAD file preferred, or dimensioned PDF)',
        'Site roughly cleared of heavy debris or standing tall grass',
        'Pegs, chalk/lime, or rebar if permanent markers are wanted',
      ],
      typicalInstrument: 'Total Station / GNSS-RTK',
    },
    {
      id: 'levelling',
      code: 'SV-04',
      title: 'Road & Canal Levelling',
      shortDesc:
        'Records chainage heights along a linear alignment and across its width to plan earthwork, slopes, culverts, and drainage.',
      whoNeedsIt:
        'Civil contractors, irrigation planners, gram panchayats, and farm road / canal improvement projects.',
      whatYouReceive: [
        'Level-book sheet (BS, IS, FS, HI, RL) with arithmetic check',
        'Longitudinal section (L-section) and cross-section drawings',
        'Benchmarks tied to a stated site datum or existing structure',
      ],
      whatToKeepReady: [
        'Start and end points plus preferred interval (e.g., every 10 m or 20 m)',
        'Existing road/canal drawing or approximate width to capture',
        'Safe walking access along the alignment',
      ],
      typicalInstrument: 'Auto Level / Total Station',
    },
    {
      id: 'subdivision',
      code: 'SV-05',
      title: 'Subdivision Plans',
      shortDesc:
        'Splits a larger parcel on drawing into equal or custom-area shares with approach access, ready for review and pegging.',
      whoNeedsIt:
        'Families dividing ancestral land, co-owners, and builders carving multiple plots from one parent survey number.',
      whatYouReceive: [
        'Proposed subdivision drawing showing each share and dimensions',
        'Area reconciliation table matching total measured area',
        'Optional corner pegging after owners sign off on the split',
      ],
      whatToKeepReady: [
        'Target shares (by area, ratio, or frontage requirements)',
        'Agreed road/access width to reach each divided plot',
        'Existing ownership documents for reference (note: statutory mutation requires government survey)',
      ],
      typicalInstrument: 'Total Station & CAD',
    },
    {
      id: 'stakeout',
      code: 'SV-06',
      title: 'Construction Stakeout',
      shortDesc:
        'Sets out exact building corners, column centerlines, plinth levels, and offset reference pillars before and during construction.',
      whoNeedsIt:
        'Contractors, site engineers, architects, and homeowners starting excavation, foundation, or structural works.',
      whatYouReceive: [
        'Building corner, gridline, or column centre marks on site',
        'Offset reference marks clear of trench excavation',
        'Finished floor / plinth benchmark mark transferred to site',
      ],
      whatToKeepReady: [
        'Latest stamped structural/architectural CAD drawing (GFC)',
        'Confirmed building orientation & setback reference on site',
        'Site engineer or mason available to protect marks after setting out',
      ],
      typicalInstrument: 'Total Station & Auto Level',
    },
  ],
};
