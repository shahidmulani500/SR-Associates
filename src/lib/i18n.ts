import { useCallback } from 'react';
import { useApp } from '../contexts/AppContext';
import type { LocaleCode } from '../content';

export type TranslationKey =
  | 'common.all'
  | 'common.loading'
  | 'common.loadMore'
  | 'common.save'
  | 'common.cancel'
  | 'common.delete'
  | 'common.edit'
  | 'common.search'
  | 'common.view'
  | 'common.close'
  | 'common.back'
  | 'common.more'
  | 'common.language'
  | 'common.appearance'
  | 'common.call'
  | 'common.whatsapp'
  | 'nav.home'
  | 'nav.services'
  | 'nav.gallery'
  | 'nav.projects'
  | 'nav.team'
  | 'nav.equipment'
  | 'nav.tools'
  | 'nav.gis'
  | 'nav.contact'
  | 'nav.portal'
  | 'nav.admin'
  | 'nav.getQuote'
  | 'gallery.all'
  | 'gallery.photos'
  | 'gallery.videos'
  | 'gallery.grid'
  | 'gallery.carousel'
  | 'gallery.viewFull'
  | 'gallery.emptyTitle'
  | 'gallery.emptyDesc'
  | 'gallery.noVideosTitle'
  | 'gallery.noVideosDesc'
  | 'gallery.browsePhotos'
  | 'projects.title'
  | 'projects.subtitle'
  | 'projects.allCategories'
  | 'projects.details'
  | 'projects.date'
  | 'projects.status'
  | 'projects.technicalDetails'
  | 'projects.videos'
  | 'projects.photos'
  | 'projects.noProjects'
  | 'projects.emptyTitle'
  | 'projects.emptyDesc'
  | 'team.heading'
  | 'team.viewProfile'
  | 'team.call'
  | 'team.whatsapp'
  | 'booking.heading'
  | 'booking.subtitle'
  | 'booking.totalBookings'
  | 'booking.newEnquiries'
  | 'booking.completed'
  | 'booking.submit'
  | 'footer.rights'
  | 'footer.quickLinks'
  | 'footer.contactUs';

const DICTIONARY: Record<LocaleCode, Record<TranslationKey, string>> = {
  en: {
    'common.all': 'All',
    'common.loading': 'Loading…',
    'common.loadMore': 'Load More',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.delete': 'Delete',
    'common.edit': 'Edit',
    'common.search': 'Search…',
    'common.view': 'View',
    'common.close': 'Close',
    'common.back': 'Back',
    'common.more': 'More',
    'common.language': 'Language',
    'common.appearance': 'Appearance',
    'common.call': 'Call',
    'common.whatsapp': 'WhatsApp',
    'nav.home': 'Home',
    'nav.services': 'Services',
    'nav.gallery': 'Gallery',
    'nav.projects': 'Survey Projects',
    'nav.team': 'Our Team',
    'nav.equipment': 'Equipment',
    'nav.tools': 'Area Tools',
    'nav.gis': 'GIS & Land Hub',
    'nav.contact': 'Contact',
    'nav.portal': 'Client Portal',
    'nav.admin': 'Admin Panel',
    'nav.getQuote': 'Request Quote',
    'gallery.all': 'All Media',
    'gallery.photos': 'Photos',
    'gallery.videos': 'Videos',
    'gallery.grid': 'Grid',
    'gallery.carousel': 'Carousel',
    'gallery.viewFull': 'View Full Gallery',
    'gallery.emptyTitle': 'No Photos Published Yet',
    'gallery.emptyDesc': 'Published company photos uploaded by S.R. Associates will appear here automatically.',
    'gallery.noVideosTitle': 'No Field Videos Yet',
    'gallery.noVideosDesc': 'MP4, WEBM, and MOV field videos uploaded by S.R. Associates will appear here with built-in playback.',
    'gallery.browsePhotos': 'Browse Photos',
    'projects.title': 'Survey Projects',
    'projects.subtitle': 'Completed and ongoing land surveying assignments across Pune and Maharashtra.',
    'projects.allCategories': 'All Categories',
    'projects.details': 'Project Details',
    'projects.date': 'Project Date',
    'projects.status': 'Status',
    'projects.technicalDetails': 'Technical Details',
    'projects.videos': 'Field Videos',
    'projects.photos': 'Site Photographs',
    'projects.noProjects': 'No projects match this category yet.',
    'projects.emptyTitle': 'No Survey Projects Published Yet',
    'projects.emptyDesc': 'Project listings added from the Admin Panel will appear here.',
    'team.heading': 'Meet Our Team',
    'team.viewProfile': 'View Full Profile',
    'team.call': 'Call',
    'team.whatsapp': 'WhatsApp',
    'booking.heading': 'Booking Requests & Enquiries',
    'booking.subtitle': 'Every submitted request appears immediately with its unique reference ID and contact details.',
    'booking.totalBookings': 'Total Bookings',
    'booking.newEnquiries': 'New Enquiries',
    'booking.completed': 'Completed',
    'booking.submit': 'Send Quotation Request',
    'footer.rights': 'All rights reserved.',
    'footer.quickLinks': 'Quick Links',
    'footer.contactUs': 'Contact Us',
  },
  mr: {
    'common.all': 'सर्व',
    'common.loading': 'लोड होत आहे…',
    'common.loadMore': 'अधिक पहा',
    'common.save': 'जतन करा',
    'common.cancel': 'रद्द करा',
    'common.delete': 'हटवा',
    'common.edit': 'संपादित करा',
    'common.search': 'शोधा…',
    'common.view': 'पहा',
    'common.close': 'बंद करा',
    'common.back': 'मागे',
    'common.more': 'अधिक',
    'common.language': 'भाषा',
    'common.appearance': 'दिसणे (थीम)',
    'common.call': 'कॉल करा',
    'common.whatsapp': 'WhatsApp',
    'nav.home': 'मुख्यपृष्ठ',
    'nav.services': 'सेवा',
    'nav.gallery': 'गॅलरी',
    'nav.projects': 'सर्व्हे प्रकल्प',
    'nav.team': 'आमची टीम',
    'nav.equipment': 'उपकरणे',
    'nav.tools': 'क्षेत्रफळ साधने',
    'nav.gis': 'GIS आणि भूमी केंद्र',
    'nav.contact': 'संपर्क',
    'nav.portal': 'ग्राहक पोर्टल',
    'nav.admin': 'अॅडमिन पॅनेल',
    'nav.getQuote': 'दरपत्रक मागवा',
    'gallery.all': 'सर्व मीडिया',
    'gallery.photos': 'छायाचित्रे',
    'gallery.videos': 'व्हिडिओ',
    'gallery.grid': 'ग्रिड',
    'gallery.carousel': 'स्लाइडर',
    'gallery.viewFull': 'संपूर्ण गॅलरी पहा',
    'gallery.emptyTitle': 'अद्याप छायाचित्रे प्रकाशित नाहीत',
    'gallery.emptyDesc': 'S.R. Associates ने अपलोड केलेली छायाचित्रे येथे आपोआप दिसतील.',
    'gallery.noVideosTitle': 'अद्याप फील्ड व्हिडिओ नाहीत',
    'gallery.noVideosDesc': 'अपलोड केलेले MP4, WEBM आणि MOV व्हिडिओ येथे प्लेबॅक सुविधेसह दिसतील.',
    'gallery.browsePhotos': 'छायाचित्रे पहा',
    'projects.title': 'सर्व्हे प्रकल्प',
    'projects.subtitle': 'पुणे आणि महाराष्ट्रातील पूर्ण झालेले व सुरू असलेले जमीन मोजणी प्रकल्प.',
    'projects.allCategories': 'सर्व प्रकार',
    'projects.details': 'प्रकल्प तपशील',
    'projects.date': 'प्रकल्प तारीख',
    'projects.status': 'स्थिती',
    'projects.technicalDetails': 'तांत्रिक तपशील',
    'projects.videos': 'फील्ड व्हिडिओ',
    'projects.photos': 'साइट छायाचित्रे',
    'projects.noProjects': 'या प्रकारात अद्याप प्रकल्प उपलब्ध नाहीत.',
    'projects.emptyTitle': 'अद्याप कोणतेही प्रकल्प प्रकाशित नाहीत',
    'projects.emptyDesc': 'अॅडमिन पॅनेलमधून जोडलेले प्रकल्प येथे दिसतील.',
    'team.heading': 'आमची टीम',
    'team.viewProfile': 'संपूर्ण प्रोफाइल पहा',
    'team.call': 'कॉल करा',
    'team.whatsapp': 'WhatsApp',
    'booking.heading': 'बुकिंग विनंत्या आणि चौकशी',
    'booking.subtitle': 'प्रत्येक ग्राहकाची विनंती तिच्या युनिक संदर्भ क्रमांकासह येथे तात्काळ दिसते.',
    'booking.totalBookings': 'एकूण बुकिंग',
    'booking.newEnquiries': 'नवीन चौकशी',
    'booking.completed': 'पूर्ण',
    'booking.submit': 'दरपत्रक विनंती पाठवा',
    'footer.rights': 'सर्व हक्क राखीव.',
    'footer.quickLinks': 'महत्त्वाच्या लिंक्स',
    'footer.contactUs': 'आमच्याशी संपर्क साधा',
  },
  hi: {
    'common.all': 'सभी',
    'common.loading': 'लोड हो रहा है…',
    'common.loadMore': 'और देखें',
    'common.save': 'सहेजें',
    'common.cancel': 'रद्द करें',
    'common.delete': 'हटाएँ',
    'common.edit': 'संपादित करें',
    'common.search': 'खोजें…',
    'common.view': 'देखें',
    'common.close': 'बंद करें',
    'common.back': 'वापस',
    'common.more': 'अधिक',
    'common.language': 'भाषा',
    'common.appearance': 'थीम',
    'common.call': 'कॉल करें',
    'common.whatsapp': 'WhatsApp',
    'nav.home': 'होम',
    'nav.services': 'सेवाएँ',
    'nav.gallery': 'गैलरी',
    'nav.projects': 'सर्वे प्रोजेक्ट्स',
    'nav.team': 'हमारी टीम',
    'nav.equipment': 'उपकरण',
    'nav.tools': 'क्षेत्रफल टूल',
    'nav.gis': 'GIS और भूमि केंद्र',
    'nav.contact': 'संपर्क',
    'nav.portal': 'क्लाइंट पोर्टल',
    'nav.admin': 'एडमिन पैनल',
    'nav.getQuote': 'कोटेशन माँगें',
    'gallery.all': 'सभी मीडिया',
    'gallery.photos': 'तस्वीरें',
    'gallery.videos': 'वीडियो',
    'gallery.grid': 'ग्रिड',
    'gallery.carousel': 'स्लाइडर',
    'gallery.viewFull': 'पूरी गैलरी देखें',
    'gallery.emptyTitle': 'अभी कोई फोटो प्रकाशित नहीं है',
    'gallery.emptyDesc': 'S.R. Associates द्वारा अपलोड की गई तस्वीरें यहाँ स्वतः दिखाई देंगी।',
    'gallery.noVideosTitle': 'अभी कोई फील्ड वीडियो नहीं है',
    'gallery.noVideosDesc': 'अपलोड किए गए MP4, WEBM और MOV वीडियो यहाँ प्लेबैक के साथ दिखाई देंगे।',
    'gallery.browsePhotos': 'तस्वीरें देखें',
    'projects.title': 'सर्वे प्रोजेक्ट्स',
    'projects.subtitle': 'पुणे और महाराष्ट्र में पूर्ण और चल रहे भूमि सर्वेक्षण प्रोजेक्ट्स।',
    'projects.allCategories': 'सभी श्रेणियाँ',
    'projects.details': 'प्रोजेक्ट विवरण',
    'projects.date': 'प्रोजेक्ट तिथि',
    'projects.status': 'स्थिति',
    'projects.technicalDetails': 'तकनीकी विवरण',
    'projects.videos': 'फील्ड वीडियो',
    'projects.photos': 'साइट तस्वीरें',
    'projects.noProjects': 'इस श्रेणी में अभी कोई प्रोजेक्ट नहीं है।',
    'projects.emptyTitle': 'अभी कोई प्रोजेक्ट प्रकाशित नहीं है',
    'projects.emptyDesc': 'एडमिन पैनल से जोड़े गए प्रोजेक्ट्स यहाँ दिखाई देंगे।',
    'team.heading': 'हमारी टीम',
    'team.viewProfile': 'पूरी प्रोफाइल देखें',
    'team.call': 'कॉल करें',
    'team.whatsapp': 'WhatsApp',
    'booking.heading': 'बुकिंग अनुरोध और पूछताछ',
    'booking.subtitle': 'प्रत्येक सबमिट किया गया अनुरोध अपनी विशिष्ट संदर्भ आईडी के साथ तुरंत यहाँ दिखाई देता है।',
    'booking.totalBookings': 'कुल बुकिंग',
    'booking.newEnquiries': 'नई पूछताछ',
    'booking.completed': 'पूर्ण',
    'booking.submit': 'कोटेशन अनुरोध भेजें',
    'footer.rights': 'सर्वाधिकार सुरक्षित।',
    'footer.quickLinks': 'त्वरित लिंक',
    'footer.contactUs': 'संपर्क करें',
  },
};

export function translateKey(locale: LocaleCode, key: TranslationKey): string {
  return DICTIONARY[locale]?.[key] ?? DICTIONARY.en[key] ?? key;
}

export function useT(): (key: TranslationKey) => string {
  const { locale } = useApp();
  return useCallback((key: TranslationKey) => translateKey(locale, key), [locale]);
}
