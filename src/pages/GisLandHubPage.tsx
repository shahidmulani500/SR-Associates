import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, Layers, MapPin, Ruler } from 'lucide-react';
import { GisMapExplorer } from '../components/gis/GisMapExplorer';
import { LandSurveyResourcesSection } from '../components/sections/LandSurveyResourcesSection';

/**
 * Dedicated "GIS & Land Resources Hub" page (/gis):
 * Area A: Interactive GIS Tools & Map Explorer
 * Area B: Admin-managed Land Survey Resources & External Links (moved off the homepage)
 */
export const GisLandHubPage: React.FC = () => {
  return (
    <div className="bg-[#FAF6F0] dark:bg-[#000000] min-h-screen transition-colors duration-200">
      {/* Hub Header */}
      <section className="border-b border-[#EAD8C5] dark:border-[#1E2532] bg-white dark:bg-[#060A11] py-12 lg:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-4">
          <p className="font-display text-xs font-semibold uppercase tracking-[0.16em] text-[#8C6521] dark:text-[#38BDF8]">
            Geospatial &amp; Land Information
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#181411] dark:text-white text-balance">
            GIS &amp; Land Resources Hub
          </h1>
          <p className="text-sm sm:text-base text-[#5B4B3D] dark:text-[#94A3B8] max-w-2xl leading-relaxed">
            Explore interactive surveying maps, coordinate tools, and verified external land-record portals in one dedicated workspace.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href="#gis-tools-explorer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C121D] dark:bg-[#0E7490] px-4 py-2 text-xs font-semibold text-white"
            >
              <MapPin className="w-3.5 h-3.5" data-keep-color="true" />
              GIS Tools &amp; Map Explorer
            </a>
            <a
              href="#land-survey-resources"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#1E293B] bg-[#FAF6F0] dark:bg-[#0E1522] px-4 py-2 text-xs font-semibold text-[#181411] dark:text-white"
            >
              <Compass className="w-3.5 h-3.5 text-[#8C6521] dark:text-[#38BDF8]" />
              Land Survey Resources &amp; External Links
            </a>
            <Link
              to="/tools"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#1E293B] bg-white dark:bg-[#0E1522] px-4 py-2 text-xs font-semibold text-[#181411] dark:text-white"
            >
              <Ruler className="w-3.5 h-3.5 text-[#8C6521] dark:text-[#38BDF8]" />
              Survey Calculators
            </Link>
          </div>
        </div>
      </section>

      {/* Area A: GIS Tools & Map Explorer */}
      <section id="gis-tools-explorer" className="py-12 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="space-y-1.5">
            <p className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-[#8C6521] dark:text-[#38BDF8]">
              A. Interactive Mapping Workspace
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#181411] dark:text-white">
              GIS Tools &amp; Map Explorer
            </h2>
            <p className="text-sm text-[#5B4B3D] dark:text-[#94A3B8] max-w-2xl">
              Search locations across Maharashtra, inspect WGS84 latitude/longitude coordinates, toggle basemap layers, and preview uploaded GeoJSON, KML, KMZ, CSV, or XLSX surveying files.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="rounded-xl border border-[#EAD8C5] dark:border-[#1E2532] bg-white dark:bg-[#0D131F] p-4 space-y-1">
              <MapPin className="w-4 h-4 text-[#8C6521] dark:text-[#38BDF8]" />
              <p className="font-semibold text-[#181411] dark:text-white">Coordinates &amp; Search</p>
              <p className="text-[#5B4B3D] dark:text-[#94A3B8]">Jump directly to villages, talukas, or exact decimal coordinates.</p>
            </div>
            <div className="rounded-xl border border-[#EAD8C5] dark:border-[#1E2532] bg-white dark:bg-[#0D131F] p-4 space-y-1">
              <Layers className="w-4 h-4 text-[#8C6521] dark:text-[#38BDF8]" />
              <p className="font-semibold text-[#181411] dark:text-white">File Overlay Preview</p>
              <p className="text-[#5B4B3D] dark:text-[#94A3B8]">Load GeoJSON, KML, CSV, and XLSX point/boundary exports directly on the map.</p>
            </div>
            <div className="rounded-xl border border-[#EAD8C5] dark:border-[#1E2532] bg-white dark:bg-[#0D131F] p-4 space-y-1">
              <Compass className="w-4 h-4 text-[#8C6521] dark:text-[#38BDF8]" />
              <p className="font-semibold text-[#181411] dark:text-white">Surveyor Caveat</p>
              <p className="text-[#5B4B3D] dark:text-[#94A3B8]">Basemaps show reference imagery; official boundaries require field demarcation.</p>
            </div>
          </div>

          <GisMapExplorer heightClass="h-[520px]" />
        </div>
      </section>

      {/* Area B: Land Survey Resources & External Links */}
      <LandSurveyResourcesSection />
    </div>
  );
};
