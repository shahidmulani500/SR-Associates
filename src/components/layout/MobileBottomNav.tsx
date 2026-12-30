import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, FolderKanban, Users, Images, Phone, Shield } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

export const MobileBottomNav: React.FC = () => {
  const { isAdmin } = useApp();

  const items = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/projects', label: 'Projects', icon: FolderKanban },
    { to: '/team', label: 'Team', icon: Users },
    { to: '/gallery', label: 'Gallery', icon: Images },
    isAdmin
      ? { to: '/admin', label: 'Admin', icon: Shield }
      : { to: '/contact', label: 'Contact', icon: Phone },
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="min-[840px]:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#EAD8C5] dark:border-[#242424] bg-white/95 dark:bg-[#000000]/95 backdrop-blur-md pb-[max(0.35rem,env(safe-area-inset-bottom))]"
    >
      <div
        className="grid items-center h-14 px-1.5"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((it) => {
          const Icon = it.icon;
          return (
            <NavLink
              key={it.to}
              to={it.to}
              end={it.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-semibold transition-all ${
                  isActive
                    ? 'bg-[#181411] dark:bg-[#168BFF]/15 text-white dark:text-[#00C8FF]'
                    : 'text-[#6E5A49] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#D49B2A] dark:text-[#00C8FF]' : ''}`} />
                  <span className="truncate max-w-[60px]">{it.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};
