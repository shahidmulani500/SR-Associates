import {
  Briefcase,
  Calendar,
  Compass,
  Crosshair,
  FileText,
  FolderKanban,
  Home,
  Images,
  Layers,
  MapPin,
  Ruler,
  Settings,
  Shield,
  Smartphone,
  Sparkles,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavMenuItem {
  key: string;
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: string;
  /** Light & dark tinted icon chip background + foreground classes */
  iconBgClass: string;
  iconColorClass: string;
  end?: boolean;
  adminOnly?: boolean;
}

export interface NavMenuGroup {
  group: string;
  items: NavMenuItem[];
}

export const SIDEBAR_NAV_GROUPS: NavMenuGroup[] = [
  {
    group: 'Survey & AI Operations',
    items: [
      {
        key: 'home',
        to: '/',
        label: 'Home',
        icon: Home,
        end: true,
        iconBgClass: 'bg-amber-100 dark:bg-amber-500/20',
        iconColorClass: 'text-amber-700 dark:text-amber-300',
      },
      {
        key: 'surveyGpt',
        to: '/survey-gpt',
        label: 'SurveyX AI',
        icon: Sparkles,
        badge: 'AI',
        iconBgClass: 'bg-violet-100 dark:bg-violet-500/20',
        iconColorClass: 'text-violet-700 dark:text-violet-300',
      },
      {
        key: 'portal',
        to: '/portal',
        label: 'Client Portal',
        icon: Briefcase,
        iconBgClass: 'bg-blue-100 dark:bg-blue-500/20',
        iconColorClass: 'text-blue-700 dark:text-blue-300',
      },
      {
        key: 'gis',
        to: '/gis',
        label: 'GIS & Land Resources Hub',
        icon: MapPin,
        iconBgClass: 'bg-emerald-100 dark:bg-emerald-500/20',
        iconColorClass: 'text-emerald-700 dark:text-emerald-300',
      },
      {
        key: 'projects',
        to: '/projects',
        label: 'Survey Projects',
        icon: FolderKanban,
        iconBgClass: 'bg-orange-100 dark:bg-orange-500/20',
        iconColorClass: 'text-orange-700 dark:text-orange-300',
      },
      {
        key: 'gallery',
        to: '/gallery',
        label: 'Work Gallery',
        icon: Images,
        iconBgClass: 'bg-rose-100 dark:bg-rose-500/20',
        iconColorClass: 'text-rose-700 dark:text-rose-300',
      },
      {
        key: 'team',
        to: '/team',
        label: 'Our Team',
        icon: Users,
        iconBgClass: 'bg-teal-100 dark:bg-teal-500/20',
        iconColorClass: 'text-teal-700 dark:text-teal-300',
      },
    ],
  },
  {
    group: 'Engineering & Field',
    items: [
      {
        key: 'services',
        to: '/services',
        label: 'Survey Services',
        icon: Compass,
        iconBgClass: 'bg-cyan-100 dark:bg-cyan-500/20',
        iconColorClass: 'text-cyan-700 dark:text-cyan-300',
      },
      {
        key: 'instrumentLab',
        to: '/instrument-lab',
        label: 'Field Equipment Lab',
        icon: Crosshair,
        iconBgClass: 'bg-red-100 dark:bg-red-500/20',
        iconColorClass: 'text-red-700 dark:text-red-300',
      },
      {
        key: 'howWeSurvey',
        to: '/how-we-survey',
        label: 'Working Process',
        icon: Layers,
        iconBgClass: 'bg-sky-100 dark:bg-sky-500/20',
        iconColorClass: 'text-sky-700 dark:text-sky-300',
      },
      {
        key: 'tools',
        to: '/tools',
        label: 'Area & Unit Tools',
        icon: Ruler,
        iconBgClass: 'bg-lime-100 dark:bg-lime-500/20',
        iconColorClass: 'text-lime-700 dark:text-lime-300',
      },
    ],
  },
  {
    group: 'Operations & App',
    items: [
      {
        key: 'reports',
        to: '/portal?tab=documents',
        label: 'Documents & Reports',
        icon: FileText,
        iconBgClass: 'bg-indigo-100 dark:bg-indigo-500/20',
        iconColorClass: 'text-indigo-700 dark:text-indigo-300',
      },
      {
        key: 'booking',
        to: '/contact',
        label: 'Contact & Booking',
        icon: Calendar,
        iconBgClass: 'bg-pink-100 dark:bg-pink-500/20',
        iconColorClass: 'text-pink-700 dark:text-pink-300',
      },
      {
        key: 'mobileApp',
        to: '/app',
        label: 'Mobile App View',
        icon: Smartphone,
        iconBgClass: 'bg-purple-100 dark:bg-purple-500/20',
        iconColorClass: 'text-purple-700 dark:text-purple-300',
      },
      {
        key: 'settings',
        to: '/settings',
        label: 'Settings',
        icon: Settings,
        iconBgClass: 'bg-yellow-100 dark:bg-yellow-500/20',
        iconColorClass: 'text-yellow-800 dark:text-yellow-300',
      },
    ],
  },
];

export const ADMIN_NAV_ITEM: NavMenuItem = {
  key: 'admin',
  to: '/admin',
  label: 'Admin Panel',
  icon: Shield,
  adminOnly: true,
  iconBgClass: 'bg-[#FDF0D5] dark:bg-[#168BFF]/25',
  iconColorClass: 'text-[#B47B1B] dark:text-[#00C8FF]',
};
