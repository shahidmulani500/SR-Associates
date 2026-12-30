import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, Briefcase, Sparkles, MapPin, Phone, Shield } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

export const MobileBottomNav: React.FC = () => {
  const { isAdmin, cmsConfig } = useApp();

  const items = [
    { to: '/', label: 'Home', icon: <Home className="w-4 h-4" />, end: true },
    { to: '/portal', label: 'Portal', icon: <Briefcase className="w-4 h-4" /> },
    ...(cmsConfig.surveyGptEnabled !== false
      ? [{ to: '/survey-gpt', label: 'SurveyX', icon: <Sparkles className="w-4 h-4" /> }]
      : []),
    { to: '/gis', label: 'GIS Map', icon: <MapPin className="w-4 h-4" /> },
    isAdmin
      ? { to: '/admin', label: 'Admin', icon: <Shield className="w-4 h-4" /> }
      : { to: '/contact', label: 'Quote', icon: <Phone className="w-4 h-4" /> },
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="min-[840px]:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 dark:border-[#242424] bg-white/95 dark:bg-[#000000]/95 backdrop-blur-md pb-[max(0.35rem,env(safe-area-inset-bottom))]"
    >
      <div
        className="grid items-center h-14 px-1"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((it) => (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg text-[10px] font-semibold transition-colors ${
                isActive ? 'text-[#168BFF]' : 'text-slate-600 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white'
              }`
            }
          >
            {it.icon}
            <span className="truncate max-w-[60px]">{it.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
};
