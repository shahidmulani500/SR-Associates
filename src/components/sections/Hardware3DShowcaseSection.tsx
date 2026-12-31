import React, { Suspense, lazy, memo, useState } from 'react';
import {
  Box,
  Compass,
  Image as ImageIcon,
  Info,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import type { Equipment3DId } from '../three/LazyProceduralEquipmentViewer';

const LazyProceduralEquipmentViewer = lazy(() =>
  import('../three/LazyProceduralEquipmentViewer').then((m) => ({
    default: m.LazyProceduralEquipmentViewer,
  }))
);

interface ShowcaseItem {
  id: Equipment3DId;
  tabLabel: string;
  title: string;
  category: string;
  referencePhoto: string;
  specs: string;
}

const SHOWCASE_ITEMS: ShowcaseItem[] = [
  {
    id: 'sokkia',
    tabLabel: 'SOKKIA Auto Level',
    title: 'SOKKIA Auto Level Set',
    category: 'Auto Levels · SOKKIA',
    referencePhoto: '/assets/aistudio/Meshy_AI_Sokkia_Auto_Level_Set_on_Pedestal_c75f6470.png',
    specs: 'Optical level head, aluminum/yellow tripod, graduated E-staff & hard carrying case.',
  },
  {
    id: 'leica',
    tabLabel: 'Leica Total Station',
    title: 'Leica Total Station',
    category: 'Total Stations · Leica',
    referencePhoto: '/assets/aistudio/Meshy_AI_Leica_Station_on_Red_Leica_Base_46655451.png',
    specs: 'Robotic angular & EDM station on yellow/red tripod for boundary, topo & layout stakeout.',
  },
  {
    id: 'trimble',
    tabLabel: 'Trimble GPS / GNSS',
    title: 'Trimble GPS / GNSS System',
    category: 'GPS/GNSS · Trimble',
    referencePhoto: '/assets/aistudio/Meshy_AI_Survey_Equipment_Diorama_Concept_a84ca781.png',
    specs: 'Base station receiver on tripod + carbon-fiber rover pole for RTK satellite positioning.',
  },
];

/**
 * Strictly enforces mutual exclusion across all three 3D viewers using ONE state:
 * `activeEquipment = 'leica' | 'trimble' | 'sokkia' | null`.
 * Switching equipment completely unmounts and disposes the previous WebGL canvas.
 */
export const Hardware3DShowcaseSection: React.FC<{ compact?: boolean }> = memo(({ compact = false }) => {
  const { theme } = useApp();
  const [selectedId, setSelectedId] = useState<Equipment3DId>('sokkia');
  const [activeEquipment, setActiveEquipment] = useState<Equipment3DId | null>(null);

  const current = SHOWCASE_ITEMS.find((item) => item.id === selectedId) || SHOWCASE_ITEMS[0];
  const is3DOpen = activeEquipment === current.id;
  const isLight = theme === 'light';

  const handleSelectEquipment = (id: Equipment3DId) => {
    setSelectedId(id);
    // Mutual exclusion: if a 3D viewer was active, close the previous WebGL context cleanly
    // and switch activeEquipment exclusively to the newly selected instrument (or null in photo mode).
    setActiveEquipment((prev) => (prev === null ? null : id));
  };

  const handleToggle3D = () => {
    setActiveEquipment((prev) => (prev === current.id ? null : current.id));
  };

  return (
    <div
      className={`relative w-full rounded-2xl border transition-colors duration-200 overflow-hidden ${
        isLight
          ? 'bg-[#FCF8F0] border-[#DCCCB4] shadow-lg text-[#241A12]'
          : 'bg-[#0A0A0A] border-[#242424] shadow-instrument text-white'
      }`}
    >
      {/* Instrument Category Tabs & Photo/3D Switch */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-5 py-3 border-b ${
          isLight ? 'bg-[#EDE3D0]/90 border-[#DCCCB4]' : 'bg-[#050505] border-[#242424]'
        }`}
      >
        <div
          role="tablist"
          aria-label="Field equipment categories"
          className="flex flex-wrap items-center gap-1.5 rounded-xl p-1 border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A]"
        >
          {SHOWCASE_ITEMS.map((item) => {
            const active = item.id === selectedId;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-sr-accent-btn={active ? 'true' : undefined}
                onClick={() => handleSelectEquipment(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#181411] dark:bg-[#168BFF] text-white shadow-sm'
                    : 'text-[#614F3D] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white'
                }`}
              >
                {item.tabLabel}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleToggle3D}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
            is3DOpen
              ? 'border-[#181411] dark:border-[#168BFF] bg-[#181411] dark:bg-[#168BFF] text-white'
              : isLight
              ? 'border-[#DCCCB4] bg-white text-[#181411] hover:border-[#8C5828]'
              : 'border-[#242424] bg-[#111111] text-white hover:border-[#168BFF]'
          }`}
        >
          {is3DOpen ? <ImageIcon className="w-3.5 h-3.5" data-keep-color="true" /> : <Box className="w-3.5 h-3.5" />}
          <span>{is3DOpen ? 'Show Studio Photo' : 'Open Interactive 3D'}</span>
        </button>
      </div>

      {/* Single Active Viewport — never mounts two WebGL canvases at once */}
      <div
        className={`relative w-full ${
          compact ? 'h-[380px] sm:h-[440px]' : 'h-[440px] sm:h-[510px]'
        }`}
      >
        {is3DOpen && activeEquipment ? (
          <Suspense
            fallback={
              <div className="h-full w-full flex items-center justify-center gap-2 text-xs font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">
                <Compass className="w-4 h-4 animate-spin text-[#B47B1B] dark:text-[#168BFF]" />
                Loading {current.title} 3D view…
              </div>
            }
          >
            {/* key forces full unmount + WebGL disposal whenever switching between Leica, Trimble, and SOKKIA */}
            <LazyProceduralEquipmentViewer
              key={activeEquipment}
              instrumentId={activeEquipment}
              title={current.title}
              fallbackPhotoUrl={current.referencePhoto}
              onReturnToPhotos={() => setActiveEquipment(null)}
            />
          </Suspense>
        ) : (
          <div className="relative h-full w-full flex items-center justify-center bg-gradient-to-b from-white to-[#F2E9DD] dark:from-[#16181E] dark:to-[#07080A] p-4">
            <img
              src={current.referencePhoto}
              alt={`${current.title} studio reference`}
              className="max-h-full max-w-full w-auto object-contain rounded-xl drop-shadow-xl"
              loading="lazy"
              decoding="async"
            />
          </div>
        )}
      </div>

      {/* Clean Honest Footer Strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-2.5 border-t text-[11px] ${
          isLight
            ? 'bg-[#FFF9F2] border-[#DCCCB4] text-[#5A4839]'
            : 'bg-[#050505] border-[#242424] text-[#A1A1AA]'
        }`}
      >
        <div className="min-w-0">
          <span className="font-display font-bold text-[#181411] dark:text-white mr-2">
            {current.category}
          </span>
          <span className="hidden sm:inline">{current.specs}</span>
        </div>
        <span className="inline-flex items-center gap-1 text-[10px] shrink-0">
          <Info className="w-3 h-3 text-[#B47B1B] dark:text-[#00C8FF]" />
          {is3DOpen
            ? 'Illustrative 3D model · Single active viewer · Upload .glb/.gltf in Admin for CAD'
            : 'Studio reference photo · Click "Open Interactive 3D" for 360° preview'}
        </span>
      </div>
    </div>
  );
});

Hardware3DShowcaseSection.displayName = 'Hardware3DShowcaseSection';
