/**
 * Single source of truth for S.R. Associates contact details, team, office & WhatsApp.
 */
export interface TeamContact {
  id: string;
  name: string;
  initials: string;
  role: string;
  phoneDisplay: string;
  phoneHref: string;
  whatsappDigits: string; // e.g. 918552008921
}

export const BUSINESS_CONFIG = {
  brandName: 'S.R. Associates',
  tagline: 'From Field to Drawing',
  logoSrc: '/assets/aistudio/square-image__1__4896e53e.jpg',
  businessEmail: 'srassociatesdaund@gmail.com',
  directEmail: 'amirmulani82@gmail.com',
  owner: {
    name: 'Amir Mulani',
    role: 'Owner',
    phoneDisplay: '+91 99757 65600',
    phoneHref: 'tel:+919975765600',
    whatsappDigits: '919975765600',
  },
  team: [
    {
      id: 'sohel-shaikh',
      name: 'Sohel Shaikh',
      initials: 'SS',
      role: 'Senior Surveyor',
      phoneDisplay: '+91 85520 08921',
      phoneHref: 'tel:+918552008921',
      whatsappDigits: '918552008921',
    },
    {
      id: 'anwar-shaikh',
      name: 'Anwar Shaikh',
      initials: 'AS',
      role: 'Senior Surveyor',
      phoneDisplay: '+91 97666 74386',
      phoneHref: 'tel:+919766674386',
      whatsappDigits: '919766674386',
    },
    {
      id: 'sahil-mulani',
      name: 'Sahil Mulani',
      initials: 'SM',
      role: 'Assistant',
      phoneDisplay: '+91 91454 80531',
      phoneHref: 'tel:+919145480531',
      whatsappDigits: '919145480531',
    },
  ] as TeamContact[],
  officeAddress: 'Roshan Manzil, Patil Chowk, Lingali, Daund, Pune 413801',
  serviceArea: 'S.R. Associates, Vetalnagar, Daund, Pune 413801',
  workingHours: 'Monday to Sunday, 9 am to 6 pm',
  mapQueryUrl:
    'https://www.google.com/maps/search/?api=1&query=Patil+Chowk+Lingali+Daund+Pune+413801',
  directionsUrl:
    'https://www.google.com/maps/dir/?api=1&destination=Patil+Chowk+Lingali+Daund+Pune+413801',
  mapEmbedUrl:
    'https://www.openstreetmap.org/export/embed.html?bbox=74.565%2C18.450%2C74.595%2C18.475&layer=mapnik',
  whatsappPrefill: 'Hello S.R. Associates, I need a land survey. My location is: ',
};

export function buildWhatsAppLink(whatsappDigits: string, message: string): string {
  return `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(message)}`;
}

export function buildMailtoLink(email: string, subject = 'Land Survey Enquiry — S.R. Associates'): string {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}`;
}

export function buildGmailLink(email: string, subject = 'Land Survey Enquiry — S.R. Associates'): string {
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}&su=${encodeURIComponent(subject)}`;
}
