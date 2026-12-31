import { BUSINESS_CONFIG } from '../../../config/business';

export interface ProjectItem {
  id: string;
  code: string;
  title: string;
  surveyType: string;
  summary: string;
}

export const peopleContent = {
  eyebrow: 'About & Team',
  title: 'Built by a dedicated field team in Ganesh Peth, Pune.',
  subtitle:
    'We focus on accurate fieldwork, clear communication, and clean CAD drawings you can use immediately.',
  teamHeading: 'Survey Team',
  team: [
    {
      id: 'amir-mulani',
      name: BUSINESS_CONFIG.owner.name,
      initials: 'AM',
      role: BUSINESS_CONFIG.owner.role,
      phoneDisplay: BUSINESS_CONFIG.owner.phoneDisplay,
      phoneHref: BUSINESS_CONFIG.owner.phoneHref,
      email: BUSINESS_CONFIG.directEmail,
      isOwner: true,
    },
    ...BUSINESS_CONFIG.team.map((m) => ({
      id: m.id,
      name: m.name,
      initials: m.initials,
      role: m.role,
      phoneDisplay: m.phoneDisplay,
      phoneHref: m.phoneHref,
      isOwner: false,
    })),
  ],
  projectsHeading: 'Typical Field Work',
  projectsBadge: 'Daund & Pune District',
  projects: [
    {
      id: 'proj-1',
      code: 'PRJ-01',
      title: 'Agricultural & Farm Boundary Demarcation',
      surveyType: 'Boundary Survey',
      summary:
        'Corner-to-corner Total Station and GNSS/RTK measurement with wooden/steel pegs, side lengths, and area summary in guntha, acre, and sq m.',
    },
    {
      id: 'proj-2',
      code: 'PRJ-02',
      title: 'Residential & Commercial Plot Contour Mapping',
      surveyType: 'Topographic & Contour',
      summary:
        'Detailed spot-level grid, 0.5 m contour intervals, existing trees, walls, and road edges delivered in PDF and CAD/DXF for architects.',
    },
    {
      id: 'proj-3',
      code: 'PRJ-03',
      title: 'Road, Canal & Drainage Longitudinal Levelling',
      surveyType: 'Auto Level & Section',
      summary:
        'Chainage-wise BS/IS/FS levelling tied to a site benchmark with L-section and cross-section drawings for earthwork planning.',
    },
  ] as ProjectItem[],
  testimonialsHeading: 'Our Commitment to Every Client',
  testimonialsPlaceholderTitle: 'Clear measurements, honest timelines, and direct support',
  testimonialsPlaceholderText:
    'Every survey by S.R. Associates includes on-site corner marking, a plain-language explanation of the drawing, and direct phone/WhatsApp support from Amir Mulani and our field team.',
};
