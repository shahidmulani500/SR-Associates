import { siteContent } from './locales/en/site';
import { servicesContent } from './locales/en/services';
import { journeyContent } from './locales/en/journey';
import { instrumentsContent } from './locales/en/instruments';
import { peopleContent } from './locales/en/people';
import { faqsContent } from './locales/en/faqs';
import { legalContent } from './locales/en/legal';

export type LocaleCode = 'en' | 'hi' | 'mr';

export interface LocaleBundle {
  code: LocaleCode;
  label: string;
  nativeLabel: string;
  enabled: boolean;
  site: typeof siteContent;
  services: typeof servicesContent;
  journey: typeof journeyContent;
  instruments: typeof instrumentsContent;
  people: typeof peopleContent;
  faqs: typeof faqsContent;
  legal: typeof legalContent;
  contact: {
    eyebrow: string;
    title: string;
    subtitle: string;
    nameLabel: string;
    mobileLabel: string;
    emailLabel: string;
    serviceLabel: string;
    locationLabel: string;
    areaLabel: string;
    unitLabel: string;
    dateLabel: string;
    messageLabel: string;
    consentText: string;
    submitBtn: string;
    waBtn: string;
    csvBtn: string;
  };
}

export const enBundle: LocaleBundle = {
  code: 'en',
  label: 'English',
  nativeLabel: 'English',
  enabled: true,
  site: siteContent,
  services: servicesContent,
  journey: journeyContent,
  instruments: instrumentsContent,
  people: peopleContent,
  faqs: faqsContent,
  legal: legalContent,
  contact: {
    eyebrow: 'Contact & Quote',
    title: 'Get a free quote for your plot.',
    subtitle: 'Share your site details below, or call/email S.R. Associates directly.',
    nameLabel: 'Name *',
    mobileLabel: 'Mobile *',
    emailLabel: 'Email (Optional)',
    serviceLabel: 'Survey Type *',
    locationLabel: 'Location (Village / Area / City) *',
    areaLabel: 'Approx. Area',
    unitLabel: 'Area Unit',
    dateLabel: 'Preferred Date (dd/mm/yyyy)',
    messageLabel: 'Message',
    consentText:
      'I agree to be contacted by S.R. Associates regarding this land survey enquiry. I understand a private survey does not replace an official government measurement.',
    submitBtn: 'Get a Free Quote',
    waBtn: 'Send on WhatsApp',
    csvBtn: 'Download Excel (.csv)',
  },
};

export const mrBundle: LocaleBundle = {
  ...enBundle,
  code: 'mr',
  label: 'Marathi',
  nativeLabel: 'मराठी',
  site: {
    ...enBundle.site,
    nav: [
      { label: 'मुख्यपृष्ठ', to: '/' },
      { label: 'सेवा', to: '/services' },
      { label: 'मोजणी प्रक्रिया', to: '/how-we-survey' },
      { label: 'उपकरणे', to: '/instrument-lab' },
      { label: 'साधने', to: '/tools' },
      { label: 'प्रकल्प', to: '/projects' },
      { label: 'टीम', to: '/team' },
      { label: 'संपर्क', to: '/contact' },
      { label: 'गॅलरी', to: '/gallery' },
    ],
    hero: {
      ...enBundle.site.hero,
      eyebrow: 'एस. आर. असोसिएट्स · गणेश पेठ, पुणे',
      headline: 'जमिनीची मोजणी मैदानापासून नकाशापर्यंत कशी होते ते पहा.',
      subheadline:
        'टोटल स्टेशन, GNSS/RTK आणि ऑटो लेव्हलद्वारे अचूक हद्द, कंटूर, लेआउट आणि लेव्हलिंग मोजणी — सोप्या भाषेत समजून घ्या.',
      primaryCta: 'मोफत कोटेशन मिळवा',
      secondaryCta: 'मोजणी कशी होते',
      modeField: 'जमीन (Field)',
      modeCad: 'CAD नकाशा',
    },
    footer: {
      ...enBundle.site.footer,
      govDisclaimer:
        'महत्त्वाची सूचना: एस. आर. असोसिएट्स द्वारे केलेली खाजगी जमीन मोजणी नियोजन, बांधकाम आणि संदर्भासाठी तांत्रिक मोजमाप व नकाशा पुरवते. ती अधिकृत सरकारी मोजणीची (उदा. TILR / भूमि अभिलेख) जागा घेत नाही.',
      privacyLabel: 'गोपनीयता धोरण',
      termsLabel: 'वापराच्या अटी',
    },
  },
  services: {
    ...enBundle.services,
    eyebrow: 'आमच्या सेवा',
    title: 'जमिनीच्या स्वरूपानुसार अचूक मोजणी सेवा.',
    subtitle: 'प्रत्येक मोजणीनंतर आर्किटेक्ट, इंजिनियर किंवा खरेदी-विक्रीसाठी स्पष्ट नकाशा दिला जातो.',
    ctaLabel: 'या सेवेसाठी कोटेशन घ्या',
    items: enBundle.services.items.map((item, idx) => {
      const mrItems = [
        {
          title: 'हद्द व जमीन मोजणी',
          shortDesc: 'जमिनीचे कोपरे, बाजूंची लांबी, कोन आणि एकूण क्षेत्रफळ अचूक मोजले जाते.',
          whoNeedsIt: 'शेतकरी, जमीन मालक, खरेदीदार व विक्रेते यांना खरेदीपूर्वी किंवा कुंपणासाठी उपयुक्त.',
        },
        {
          title: 'टोपोग्राफिक व कंटूर सर्व्हे',
          shortDesc: 'जमिनीचा उतार, उंची, झाडे, भिंती, विहिरी आणि बांधकामांचा नकाशा तयार केला जातो.',
          whoNeedsIt: 'आर्किटेक्ट, सिव्हिल इंजिनियर आणि बिल्डर्सना लेव्हलिंग व प्लॅनिंगसाठी उपयुक्त.',
        },
        {
          title: 'लेआउट मार्किंग',
          shortDesc: 'मंजूर लेआउटप्रमाणे प्लॉटचे कोपरे व अंतर्गत रस्ते जागेवर खुणांनी निश्चित केले जातात.',
          whoNeedsIt: 'डेव्हलपर्स, सोसायट्या आणि जमीन मालकांना प्लॉट पाडण्यासाठी उपयुक्त.',
        },
        {
          title: 'रस्ता व कालवा लेव्हलिंग',
          shortDesc: 'रस्ता, कालवा किंवा नाल्याच्या लांबी-रुंदीप्रमाणे उंचीची नोंद करून सेक्शन तयार केले जातात.',
          whoNeedsIt: 'कंत्राटदार, ग्रामपंचायत आणि जलसंपदा कामांसाठी उपयुक्त.',
        },
        {
          title: 'पोटहिस्सा / सबडिव्हिजन प्लॅन',
          shortDesc: 'मोठ्या जमिनीचे समान किंवा ठरलेल्या वाट्यांनुसार रस्त्यासह विभागणी नकाशे तयार केले जातात.',
          whoNeedsIt: 'कुटुंबातील वाटणी, सह-मालक आणि बिल्डर्ससाठी उपयुक्त.',
        },
        {
          title: 'बांधकाम स्टेकआउट (सेंटरलाइन)',
          shortDesc: 'इमारतीचे कोपरे, कॉलम सेंटरलाइन आणि प्लिंथ लेव्हल जागेवर अचूक मार्क केले जातात.',
          whoNeedsIt: 'कंत्राटदार, साइट इंजिनियर आणि घर बांधणाऱ्यांसाठी उपयुक्त.',
        },
      ];
      return { ...item, ...mrItems[idx] };
    }),
  },
  people: {
    ...enBundle.people,
    eyebrow: 'आमच्याबद्दल आणि टीम',
    title: 'गणेश पेठ, पुणे येथील अनुभवी फील्ड टीम.',
    subtitle: 'अचूक मोजणी, स्पष्ट संवाद आणि वापरण्यास सोपे CAD नकाशे.',
    teamHeading: 'मोजणी टीम',
    projectsHeading: 'मुख्य मोजणी कामे',
    testimonialsHeading: 'प्रत्येक ग्राहकासाठी आमची बांधिलकी',
    testimonialsPlaceholderTitle: 'अचूक मोजमाप, वेळेवर काम आणि थेट संपर्क',
    testimonialsPlaceholderText:
      'एस. आर. असोसिएट्सच्या प्रत्येक मोजणीमध्ये जागेवर खुणा, नकाशाची सोप्या भाषेत माहिती आणि अमीर मुलाणी व टीमचा थेट फोन/व्हॉट्सॲप सपोर्ट मिळतो.',
  },
  faqs: {
    ...enBundle.faqs,
    eyebrow: 'नेहमी विचारले जाणारे प्रश्न',
    title: 'साइट भेटीपूर्वीची महत्त्वाची माहिती.',
  },
  contact: {
    eyebrow: 'संपर्क आणि कोटेशन',
    title: 'तुमच्या जमिनीसाठी मोफत कोटेशन मिळवा.',
    subtitle: 'खालील माहिती भरा किंवा एस. आर. असोसिएट्सशी थेट संपर्क साधा.',
    nameLabel: 'पूर्ण नाव *',
    mobileLabel: 'मोबाईल नंबर *',
    emailLabel: 'ईमेल (ऐच्छिक)',
    serviceLabel: 'मोजणीचा प्रकार *',
    locationLabel: 'ठिकाण (गाव / शहर) *',
    areaLabel: 'अंदाजे क्षेत्रफळ',
    unitLabel: 'एकक (Unit)',
    dateLabel: 'पसंतीची तारीख (dd/mm/yyyy)',
    messageLabel: 'संदेश',
    consentText:
      'मी या मोजणी चौकशीसाठी एस. आर. असोसिएट्सशी संपर्क साधण्यास संमती देतो. खाजगी मोजणी सरकारी मोजणीची जागा घेत नाही याची मला जाणीव आहे.',
    submitBtn: 'मोफत कोटेशन मिळवा',
    waBtn: 'WhatsApp वर पाठवा',
    csvBtn: 'Excel (.csv) डाउनलोड करा',
  },
};

export const hiBundle: LocaleBundle = {
  ...enBundle,
  code: 'hi',
  label: 'Hindi',
  nativeLabel: 'हिन्दी',
  site: {
    ...enBundle.site,
    nav: [
      { label: 'होम', to: '/' },
      { label: 'सेवाएं', to: '/services' },
      { label: 'सर्वे प्रक्रिया', to: '/how-we-survey' },
      { label: 'उपकरण लैब', to: '/instrument-lab' },
      { label: 'टूल्स', to: '/tools' },
      { label: 'प्रोजेक्ट्स', to: '/projects' },
      { label: 'टीम', to: '/team' },
      { label: 'संपर्क', to: '/contact' },
      { label: 'गैलरी', to: '/gallery' },
    ],
    hero: {
      ...enBundle.site.hero,
      eyebrow: 'एस. आर. एसोसिएट्स · गणेश पेठ, पुणे',
      headline: 'देखें कि आपकी ज़मीन मैदान से नक्शे में कैसे बदलती है।',
      subheadline:
        'टोटल स्टेशन, GNSS/RTK और ऑटो लेवल द्वारा सटीक सीमा, कंटूर, लेआउट और लेवलिंग सर्वे — आसान भाषा में समझें।',
      primaryCta: 'मुफ्त कोटेशन पाएं',
      secondaryCta: 'सर्वे कैसे होता है',
      modeField: 'मैदान (Field)',
      modeCad: 'CAD नक्शा',
    },
    footer: {
      ...enBundle.site.footer,
      govDisclaimer:
        'महत्वपूर्ण सूचना: एस. आर. एसोसिएट्स द्वारा किया गया निजी भूमि सर्वेक्षण योजना, निर्माण और संदर्भ के लिए तकनीकी माप प्रदान करता है। यह आधिकारिक सरकारी भूमि माप (जैसे TILR / भूमि अभिलेख) का स्थान नहीं लेता।',
      privacyLabel: 'गोपनीयता नीति',
      termsLabel: 'उपयोग की शर्तें',
    },
  },
  services: {
    ...enBundle.services,
    eyebrow: 'हमारी सेवाएं',
    title: 'प्लॉट और ज़रूरत के अनुसार सटीक सर्वे सेवाएं।',
    subtitle: 'हर सर्वे के बाद आर्किटेक्ट, इंजीनियर या निर्माण कार्य के लिए स्पष्ट नक्शा दिया जाता है।',
    ctaLabel: 'इस सेवा के लिए कोटेशन लें',
    items: enBundle.services.items.map((item, idx) => {
      const hiItems = [
        {
          title: 'सीमा और भूमि मापन',
          shortDesc: 'प्लॉट या खेत के कोने, भुजाओं की लंबाई, कोण और कुल क्षेत्रफल की सटीक माप।',
          whoNeedsIt: 'ज़मीन मालिक, किसान, खरीदार और विक्रेता (बाउंड्री और क्षेत्रफल जांचने के लिए)।',
        },
        {
          title: 'टोपोग्राफिक और कंटूर सर्वे',
          shortDesc: 'ज़मीन की ढलान, ऊंचाई, पेड़, दीवारें, कुएं और सड़कों का विस्तृत नक्शा।',
          whoNeedsIt: 'आर्किटेक्ट, सिविल इंजीनियर और बिल्डर (ग्रेडिंग और प्लानिंग के लिए)।',
        },
        {
          title: 'लेआउट मार्किंग',
          shortDesc: 'स्वीकृत लेआउट के अनुसार प्लॉट के कोने और आंतरिक सड़कें ज़मीन पर चिह्नित की जाती हैं।',
          whoNeedsIt: 'डेवलपर्स, हाउसिंग सोसाइटी और प्लॉटिंग करने वाले मालिक।',
        },
        {
          title: 'सड़क और नहर लेवलिंग',
          shortDesc: 'सड़क, नहर या नाले की लंबाई के साथ ऊंचाई (RL) मापकर L-सेक्शन तैयार किया जाता है।',
          whoNeedsIt: 'ठेकेदार, सिंचाई योजनाकार और ग्राम पंचायत।',
        },
        {
          title: 'सबडिवीजन (बंटवारा) प्लान',
          shortDesc: 'बड़े प्लॉट को रास्ते की पहुंच के साथ बराबर या तय हिस्सों में बांटने का नक्शा।',
          whoNeedsIt: 'परिवार में भूमि बंटवारा, सह-मालिक और बिल्डर।',
        },
        {
          title: 'कंस्ट्रक्शन स्टेकआउट (सेंटरलाइन)',
          shortDesc: 'नींव और निर्माण से पहले बिल्डिंग के कोने, कॉलम सेंटरलाइन और प्लिंथ लेवल की मार्किंग।',
          whoNeedsIt: 'ठेकेदार, साइट इंजीनियर, आर्किटेक्ट और घर बनाने वाले।',
        },
      ];
      return { ...item, ...hiItems[idx] };
    }),
  },
  people: {
    ...enBundle.people,
    eyebrow: 'हमारे बारे में और टीम',
    title: 'गणेश पेठ, पुणे की समर्पित फील्ड सर्वे टीम।',
    subtitle: 'सटीक फील्डवर्क, स्पष्ट संवाद और उपयोग के लिए तैयार CAD ड्राइंग।',
    teamHeading: 'सर्वे टीम',
    projectsHeading: 'प्रमुख सर्वे कार्य',
    testimonialsHeading: 'हर ग्राहक के प्रति हमारी प्रतिबद्धता',
    testimonialsPlaceholderTitle: 'सटीक माप, समय पर डिलीवरी और सीधा संपर्क',
    testimonialsPlaceholderText:
      'एस. आर. एसोसिएट्स के हर सर्वे में साइट पर पिलर/खूंटी मार्किंग, नक्शे की सरल व्याख्या और अमीर मुलानी व टीम का सीधा फोन/व्हाट्सएप सपोर्ट शामिल है।',
  },
  faqs: {
    ...enBundle.faqs,
    eyebrow: 'अक्सर पूछे जाने वाले प्रश्न',
    title: 'साइट विज़िट से पहले सरल जानकारी।',
  },
  contact: {
    eyebrow: 'संपर्क और कोटेशन',
    title: 'अपने प्लॉट के लिए मुफ्त कोटेशन पाएं।',
    subtitle: 'नीचे साइट का विवरण भरें, या एस. आर. एसोसिएट्स से सीधे संपर्क करें।',
    nameLabel: 'पूरा नाम *',
    mobileLabel: 'मोबाइल नंबर *',
    emailLabel: 'ईमेल (वैकल्पिक)',
    serviceLabel: 'सर्वे का प्रकार *',
    locationLabel: 'स्थान (गाँव / शहर) *',
    areaLabel: 'अनुमानित क्षेत्रफल',
    unitLabel: 'इकाई (Unit)',
    dateLabel: 'पसंदीदा तारीख (dd/mm/yyyy)',
    messageLabel: 'संदेश',
    consentText:
      'मैं इस भूमि सर्वेक्षण पूछताछ के लिए एस. आर. एसोसिएट्स द्वारा संपर्क किए जाने की सहमति देता हूँ। निजी सर्वे सरकारी माप का स्थान नहीं लेता।',
    submitBtn: 'मुफ्त कोटेशन पाएं',
    waBtn: 'WhatsApp पर भेजें',
    csvBtn: 'Excel (.csv) डाउनलोड करें',
  },
};

export function getContent(locale: LocaleCode = 'en'): LocaleBundle {
  if (locale === 'mr') return mrBundle;
  if (locale === 'hi') return hiBundle;
  return enBundle;
}
