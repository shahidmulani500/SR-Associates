export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const faqsContent = {
  eyebrow: '08 // Frequently Asked Questions',
  title: 'Plain answers before we visit your site.',
  items: [
    {
      id: 'gov-vs-private',
      question: 'Does a private survey replace an official government land measurement?',
      answer:
        'No. A private survey by SR Associates gives you accurate technical measurements, contour maps, layout markings, and CAD plans for planning, buying checks, design, and construction. Whenever official statutory demarcation or a revenue record update is required, you must apply for an official government measurement (for example, through TILR / Bhumi Abhilekh).',
    },
    {
      id: 'documents',
      question: 'What documents should I keep ready before the survey?',
      answer:
        'If available, share a copy or photo of your 7/12 extract, property card, sale deed sketch, or architect layout plan. Even if documents are missing, a boundary or topographic measurement of the ground as it currently stands can still be carried out — we simply note that in the drawing.',
    },
    {
      id: 'instruments',
      question: 'How do you decide between Total Station, GNSS/RTK, and Auto Level?',
      answer:
        'Total Station works best for tight plots, buildings, trees, and high-precision layout marking. GNSS/RTK covers wide open farmland and long corridors quickly when the sky is clear. Auto Level is ideal for accurate ground heights along roads, canals, drains, and plinth levels. Often two instruments are combined on one site.',
    },
    {
      id: 'guntha-size',
      question: 'Which guntha conversion does your site use?',
      answer:
        'Our tools use the standard Maharashtra conversion: 1 guntha = 33 ft × 33 ft = 1,089 sq ft (≈ 101.17 sq m), and 40 guntha = 1 acre = 43,560 sq ft. If your region uses a slightly different local measurement convention, let us know when requesting a quote.',
    },
    {
      id: 'turnaround',
      question: 'How long does fieldwork and final drawing delivery take?',
      answer:
        'Duration depends on plot size, ground slope, vegetation cover, and how much detail is needed. Call or WhatsApp Amir Mulani on +91 99757 65600 with your site location and approximate area for a realistic schedule.',
    },
    {
      id: 'pricing',
      question: 'Is the online quote estimator a final price?',
      answer:
        'No — the Quote Estimator shows an approximate range based on editable sample rates. Your final quote is shared after reviewing site access, travel distance, clearing requirements, and the deliverable format (PDF only vs. CAD/DXF).',
    },
    {
      id: 'preparation',
      question: 'Do I need to clear the plot before the survey team arrives?',
      answer:
        'Light clearing of tall grass or thorny bushes along boundary lines helps achieve faster, clearer sightlines and cleaner peg placement. If heavy vegetation blocks visibility, mention it when booking so we can plan accordingly.',
    },
  ] as FaqItem[],
};
