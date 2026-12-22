import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, useLocation, useNavigate, Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { getContent, type LocaleCode } from './content';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { WhatsAppFloat } from './components/ui/WhatsAppFloat';
import { MobileStickyBar } from './components/ui/MobileStickyBar';
import { HeroSection } from './components/sections/HeroSection';
import { HowWeSurveyPage } from './components/sections/HowWeSurveyPage';
import { InstrumentLabSection } from './components/sections/InstrumentLabSection';
import { ServicesSection } from './components/sections/ServicesSection';
import { ToolsSection } from './components/sections/ToolsSection';
import { DeliverablesSection } from './components/sections/DeliverablesSection';
import { PeopleSection } from './components/sections/PeopleSection';
import { FaqSection } from './components/sections/FaqSection';
import { ContactSection } from './components/sections/ContactSection';
import { NotFoundPage } from './components/sections/NotFoundPage';
import { initGA4, trackPageView } from './lib/analytics';
import { initGoogleTranslate, applyPageLanguage } from './lib/translate';

const ROUTE_TITLES: Record<string, string> = {
  '/': 'S.R. Associates — Land Surveying | Daund, Pune',
  '/services': 'Services | S.R. Associates Land Surveying',
  '/how-we-survey': 'How We Survey | S.R. Associates',
  '/instrument-lab': 'Instrument Lab | S.R. Associates',
  '/tools': 'Area Calculator & Unit Converter | S.R. Associates',
  '/projects': 'Projects & Sample Deliverables | S.R. Associates',
  '/about': 'About & Team | S.R. Associates',
  '/contact': 'Contact & Free Quote | S.R. Associates',
};

function ScrollAndTitleManager() {
  const { pathname } = useLocation();
  useEffect(() => {
    initGA4();
    initGoogleTranslate();
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
    const title = ROUTE_TITLES[pathname] || '404 | S.R. Associates';
    document.title = title;
    trackPageView(pathname, title);
  }, [pathname]);
  return null;
}

function AppShell() {
  const [locale, setLocale] = useState<LocaleCode>('en');
  const content = getContent(locale);
  const navigate = useNavigate();
  const [preselectedService, setPreselectedService] = useState(content.services.items[0].title);

  const handleSelectServiceForQuote = (serviceTitle: string) => {
    setPreselectedService(serviceTitle);
    navigate('/contact');
  };

  const handleLanguageChange = (loc: LocaleCode) => {
    setLocale(loc);
    applyPageLanguage(loc);
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-paper text-ink pb-14 md:pb-0">
      <ScrollAndTitleManager />
      <a href="#main" className="skip-link">
        Skip to main content
      </a>

      <Header content={content} locale={locale} onChangeLocale={handleLanguageChange} />

      <main id="main" className="flex-1">
        <Routes>
          <Route
            path="/"
            element={
              <>
                <HeroSection content={content} />
                <section className="bg-paper-pure border-b border-gridline py-14">
                  <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-6">
                    {[
                      {
                        title: 'Survey Services',
                        desc: 'Boundary, contour, layout marking, road/canal levelling, subdivision & stakeout.',
                        to: '/services',
                      },
                      {
                        title: 'Instrument Lab',
                        desc: 'Inspect Total Station, GNSS/RTK & Auto Level and try live demonstrations.',
                        to: '/instrument-lab',
                      },
                      {
                        title: 'Land Area Tools',
                        desc: 'Calculate plot area by coordinates and convert sq m, sq ft, guntha, acre & hectare.',
                        to: '/tools',
                      },
                    ].map((card) => (
                      <Link
                        key={card.to}
                        to={card.to}
                        className="group rounded-lg border border-gridline bg-paper p-6 hover:border-peg transition-colors flex flex-col justify-between gap-4"
                      >
                        <div>
                          <h2 className="font-display text-xl font-bold text-navy group-hover:text-peg transition-colors">
                            {card.title}
                          </h2>
                          <p className="mt-2 text-sm text-ink-muted leading-relaxed">{card.desc}</p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-contour">
                          Open page <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </Link>
                    ))}
                  </div>
                </section>
                <FaqSection content={content} />
              </>
            }
          />
          <Route
            path="/services"
            element={
              <ServicesSection
                content={content}
                onSelectServiceForQuote={handleSelectServiceForQuote}
              />
            }
          />
          <Route path="/how-we-survey" element={<HowWeSurveyPage />} />
          <Route path="/instrument-lab" element={<InstrumentLabSection content={content} />} />
          <Route path="/tools" element={<ToolsSection />} />
          <Route
            path="/projects"
            element={
              <>
                <DeliverablesSection />
                <PeopleSection content={content} />
              </>
            }
          />
          <Route path="/about" element={<PeopleSection content={content} />} />
          <Route
            path="/contact"
            element={
              <ContactSection content={content} preselectedService={preselectedService} />
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>

      <Footer content={content} />
      <WhatsAppFloat />
      <MobileStickyBar />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}

export default App;
