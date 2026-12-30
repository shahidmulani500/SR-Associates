import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Layers,
  MapPin,
  Search,
  Upload,
  CheckCircle2,
  AlertCircle,
  Copy,
  Crosshair,
  LocateFixed,
  Plus,
  Minus,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';
import { parseGisFile, type ParsedGisResult } from '../../lib/gisParser';
import { useApp } from '../../contexts/AppContext';
import type { GisLayer } from '../../types/platform';

interface GisMapExplorerProps {
  centerLat?: number;
  centerLng?: number;
  markers?: Array<{ id: string; label: string; lat: number; lng: number; subtitle?: string }>;
  layers?: GisLayer[];
  onUploadLayer?: (result: ParsedGisResult, fileName: string, equipmentUsed: string) => Promise<void>;
  onSelectCoordinate?: (lat: number, lng: number) => void;
  heightClass?: string;
}

const DEFAULT_COORDS = { lat: 18.4631, lng: 74.5791 }; // Daund, Pune

type MapModeType = 'roadmap' | 'hybrid' | 'terrain';

interface GeoSuggestion {
  id: string;
  label: string;
  fetchLatLng: () => Promise<{ lat: number; lng: number; address: string } | null>;
}

const MapControllerBridge: React.FC<{
  targetViewport: { lat: number; lng: number; zoom?: number; ts: number } | null;
  layers: GisLayer[];
  localParsed: ParsedGisResult | null;
  zoomDeltaSignal: { delta: number; ts: number } | null;
}> = ({ targetViewport, layers, localParsed, zoomDeltaSignal }) => {
  const map = useMap('sr-gis-map');

  useEffect(() => {
    if (!map || !targetViewport) return;
    map.panTo({ lat: targetViewport.lat, lng: targetViewport.lng });
    if (typeof targetViewport.zoom === 'number') {
      map.setZoom(targetViewport.zoom);
    }
  }, [map, targetViewport]);

  useEffect(() => {
    if (!map || !zoomDeltaSignal) return;
    const currentZoom = map.getZoom() ?? 14;
    map.setZoom(Math.max(4, Math.min(21, currentZoom + zoomDeltaSignal.delta)));
  }, [map, zoomDeltaSignal]);

  // Render uploaded/verified GeoJSON, KML, KMZ, CSV, XLSX features directly on Google Maps Data Layer
  useEffect(() => {
    if (!map) return;
    const addedFeatures: google.maps.Data.Feature[] = [];
    const bounds = new google.maps.LatLngBounds();
    let hasBounds = false;

    const addGeoJsonSafe = (rawObj: unknown, verified: boolean) => {
      try {
        const features = map.data.addGeoJson(rawObj as object);
        features.forEach((feat) => {
          feat.setProperty('sr_verified', verified);
          addedFeatures.push(feat);
          feat.getGeometry()?.forEachLatLng((ll) => {
            bounds.extend(ll);
            hasBounds = true;
          });
        });
      } catch {
        // Ignore malformed geometry
      }
    };

    for (const layer of layers) {
      if (layer.geojsonData) {
        try {
          addGeoJsonSafe(JSON.parse(layer.geojsonData), layer.verified);
        } catch {
          // ignore
        }
      }
    }

    if (localParsed?.featureCollection) {
      addGeoJsonSafe(localParsed.featureCollection, false);
    }

    map.data.setStyle((feature) => {
      const verified = Boolean(feature.getProperty('sr_verified'));
      return {
        strokeColor: verified ? '#00C8FF' : '#168BFF',
        strokeWeight: 3,
        fillColor: verified ? '#00C8FF' : '#168BFF',
        fillOpacity: 0.18,
      };
    });

    if (hasBounds) {
      map.fitBounds(bounds, 48);
    }

    return () => {
      addedFeatures.forEach((f) => map.data.remove(f));
    };
  }, [map, layers, localParsed]);

  return null;
};

const PlacesAndGeocodeBar: React.FC<{
  onPickLocation: (lat: number, lng: number, label: string) => void;
  onError: (msg: string) => void;
}> = ({ onPickLocation, onError }) => {
  const placesLib = useMapsLibrary('places');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<GeoSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(false);
  const tokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setOpenDropdown(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      // Primary: Places API AutocompleteSuggestion (debounced >= 350ms, zero automatic retry)
      if (placesLib?.AutocompleteSuggestion) {
        try {
          if (!tokenRef.current && placesLib.AutocompleteSessionToken) {
            tokenRef.current = new placesLib.AutocompleteSessionToken();
          }
          const req: google.maps.places.AutocompleteRequest = {
            input: trimmed,
            includedRegionCodes: ['in'],
            sessionToken: tokenRef.current || undefined,
          };
          const { suggestions: rawList } =
            await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions(req);

          if (cancelled) return;
          const mapped: GeoSuggestion[] = (rawList || [])
            .filter((s) => s.placePrediction)
            .slice(0, 5)
            .map((s) => {
              const pred = s.placePrediction!;
              return {
                id: pred.placeId,
                label: pred.text.toString(),
                fetchLatLng: async () => {
                  const place = pred.toPlace();
                  await place.fetchFields({ fields: ['location', 'formattedAddress', 'displayName'] });
                  tokenRef.current = placesLib.AutocompleteSessionToken
                    ? new placesLib.AutocompleteSessionToken()
                    : null;
                  if (!place.location) return null;
                  return {
                    lat: place.location.lat(),
                    lng: place.location.lng(),
                    address: place.formattedAddress || place.displayName || pred.text.toString(),
                  };
                },
              };
            });

          if (mapped.length > 0) {
            setSuggestions(mapped);
            setOpenDropdown(true);
            return;
          }
        } catch {
          // Do NOT retry Places automatically on quota/error; fall back to clean submit search
        }
      }
    }, 360);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, placesLib]);

  const handleManualGeocodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setSearching(true);
    setOpenDropdown(false);
    onError('');

    try {
      const res = await fetch(`/api/gis/geocode?address=${encodeURIComponent(trimmed)}`);
      const data = (await res.json()) as {
        error?: string;
        results?: Array<{ formattedAddress: string; lat: number; lng: number }>;
      };
      if (!res.ok) {
        if (res.status === 429) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded', { detail: { reason: 'Geocoding 429' } }));
        }
        throw new Error(data.error || 'Could not geocode location.');
      }
      const first = data.results?.[0];
      if (!first) {
        onError('No location matched. Try adding village, taluka, district, or PIN code (e.g. Lingali, Daund).');
        return;
      }
      setQuery(first.formattedAddress);
      onPickLocation(first.lat, first.lng, first.formattedAddress);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Location search unavailable.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="relative flex-1 max-w-md">
      <form onSubmit={handleManualGeocodeSubmit} className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-[#85705B] dark:text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => suggestions.length > 0 && setOpenDropdown(true)}
            placeholder="Search village, taluka, PIN code, landmark…"
            className="w-full rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] pl-8 pr-3 py-2 text-xs text-[#241A12] dark:text-white focus:border-[#8C5828] dark:focus:border-[#168BFF]"
          />
        </div>
        <button
          type="submit"
          disabled={searching}
          className="rounded-lg bg-[#8C5828] hover:bg-[#6E431C] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-60 transition-colors"
        >
          {searching ? '…' : 'Find'}
        </button>
      </form>

      {openDropdown && suggestions.length > 0 && (
        <div className="absolute left-0 right-14 top-full mt-1.5 z-30 rounded-xl border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] shadow-lg dark:shadow-instrument overflow-hidden">
          {suggestions.map((sug) => (
            <button
              key={sug.id}
              type="button"
              onClick={async () => {
                setOpenDropdown(false);
                setSearching(true);
                try {
                  const res = await sug.fetchLatLng();
                  if (res) {
                    setQuery(res.address);
                    onPickLocation(res.lat, res.lng, res.address);
                  }
                } catch {
                  onError('Could not load coordinates for selected place.');
                } finally {
                  setSearching(false);
                }
              }}
              className="w-full flex items-center gap-2 px-3 py-2.5 text-left text-xs text-[#2E2218] dark:text-white hover:bg-[#EDE3D0] dark:hover:bg-[#111111] border-b border-[#DCCCB4]/70 dark:border-[#242424]/70 last:border-b-0"
            >
              <MapPin className="w-3.5 h-3.5 text-[#8C5828] dark:text-[#168BFF] shrink-0" />
              <span className="truncate">{sug.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const GisMapExplorer: React.FC<GisMapExplorerProps> = ({
  centerLat,
  centerLng,
  markers = [],
  layers = [],
  onUploadLayer,
  onSelectCoordinate,
  heightClass = 'h-[480px]',
}) => {
  const { userSettings, theme, pushToast } = useApp();
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';

  const initialCoords = useMemo(
    () => ({
      lat: typeof centerLat === 'number' && Number.isFinite(centerLat) ? centerLat : DEFAULT_COORDS.lat,
      lng: typeof centerLng === 'number' && Number.isFinite(centerLng) ? centerLng : DEFAULT_COORDS.lng,
    }),
    [centerLat, centerLng]
  );

  const preferredMapMode: MapModeType =
    userSettings?.mapStyle === 'satellite'
      ? 'hybrid'
      : userSettings?.mapStyle === 'topo'
      ? 'terrain'
      : 'roadmap';

  const [mapMode, setMapMode] = useState<MapModeType>(preferredMapMode);
  const [selectedPin, setSelectedPin] = useState<{ lat: number; lng: number; address?: string } | null>(
    null
  );
  const [targetViewport, setTargetViewport] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    ts: number;
  } | null>(null);
  const [zoomDeltaSignal, setZoomDeltaSignal] = useState<{ delta: number; ts: number } | null>(null);

  const [searchError, setSearchError] = useState('');
  const [quotaBlocked, setQuotaBlocked] = useState(false);
  const [locating, setLocating] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [equipmentUsed, setEquipmentUsed] = useState('Trimble GPS R12i');
  const [localParsed, setLocalParsed] = useState<ParsedGisResult | null>(null);

  useEffect(() => {
    const onQuota = () => setQuotaBlocked(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const reverseLookup = useCallback(async (lat: number, lng: number) => {
    try {
      const res = await fetch(`/api/gis/reverse-geocode?lat=${lat}&lng=${lng}`);
      if (!res.ok) return;
      const d = (await res.json()) as { formattedAddress?: string };
      if (d.formattedAddress) {
        setSelectedPin((prev) => (prev ? { ...prev, address: d.formattedAddress } : prev));
      }
    } catch {
      // ignore non-fatal reverse lookup failure
    }
  }, []);

  const commitPin = useCallback(
    (lat: number, lng: number, address?: string, zoom?: number) => {
      const fixedLat = Number(lat.toFixed(6));
      const fixedLng = Number(lng.toFixed(6));
      setSelectedPin({ lat: fixedLat, lng: fixedLng, address });
      setTargetViewport({ lat: fixedLat, lng: fixedLng, zoom, ts: Date.now() });
      onSelectCoordinate?.(fixedLat, fixedLng);
      if (!address) {
        void reverseLookup(fixedLat, fixedLng);
      }
    },
    [onSelectCoordinate, reverseLookup]
  );

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      pushToast('GPS geolocation is not supported in this browser.', 'error');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        commitPin(pos.coords.latitude, pos.coords.longitude, undefined, 17);
        pushToast('Centered map on your current GPS location.', 'success');
      },
      () => {
        setLocating(false);
        pushToast('Could not read GPS location. Allow browser location permission and try again.', 'error');
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadStatus(null);
    try {
      const parsed = await parseGisFile(file);
      setLocalParsed(parsed);
      if (onUploadLayer) {
        await onUploadLayer(parsed, file.name, equipmentUsed);
        setUploadStatus({
          ok: true,
          msg: `Loaded & saved "${file.name}" (${parsed.featureCount} features, ${parsed.format.toUpperCase()}). Pending admin verification.`,
        });
      } else {
        setUploadStatus({
          ok: true,
          msg: `Previewed "${file.name}": ${parsed.summaryText}`,
        });
      }
    } catch (err) {
      setUploadStatus({
        ok: false,
        msg: err instanceof Error ? err.message : 'Could not parse geospatial file.',
      });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      data-no-swipe="true"
      className="rounded-2xl border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] overflow-hidden shadow-sm dark:shadow-sheet"
    >
      {/* Top Map Toolbar */}
      <div className="p-3.5 sm:p-4 bg-[#EDE3D0] dark:bg-[#050505] border-b border-[#DCCCB4] dark:border-[#242424] flex flex-col xl:flex-row gap-3 xl:items-center xl:justify-between">
        {apiKey ? (
          <APIProvider apiKey={apiKey} language="en" region="IN">
            <PlacesAndGeocodeBar
              onPickLocation={(lat, lng, addr) => commitPin(lat, lng, addr, 16)}
              onError={setSearchError}
            />
          </APIProvider>
        ) : (
          <div className="text-xs text-[#614F3D] dark:text-[#A1A1AA]">
            Google Maps API key pending configuration.
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] p-0.5 text-[11px] font-semibold">
            <Layers className="w-3.5 h-3.5 text-[#85705B] dark:text-[#71717A] mx-1.5" />
            {(
              [
                { id: 'roadmap', label: theme === 'dark' ? 'Dark Map' : 'Map' },
                { id: 'hybrid', label: 'Satellite' },
                { id: 'terrain', label: 'Terrain' },
              ] as Array<{ id: MapModeType; label: string }>
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMapMode(m.id)}
                className={`px-2.5 py-1.5 rounded-md transition-colors ${
                  mapMode === m.id
                    ? 'bg-[#8C5828] dark:bg-[#168BFF] text-white'
                    : 'text-[#614F3D] dark:text-[#A1A1AA] hover:text-[#241A12] dark:hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={locating}
            onClick={handleUseMyLocation}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] px-3 py-1.5 text-[11px] font-semibold text-[#241A12] dark:text-white hover:border-[#8C5828] dark:hover:border-[#168BFF] transition-colors"
            title="Use current device GPS coordinates"
          >
            <LocateFixed className={`w-3.5 h-3.5 text-[#8C5828] dark:text-[#00C8FF] ${locating ? 'animate-spin' : ''}`} />
            <span>My GPS</span>
          </button>

          <select
            value={equipmentUsed}
            onChange={(e) => setEquipmentUsed(e.target.value)}
            aria-label="Field instrument source"
            className="rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] px-2.5 py-1.5 text-[11px] font-medium text-[#241A12] dark:text-white"
          >
            <option value="Trimble GPS R12i">Trimble GPS R12i</option>
            <option value="Leica TS10 Total Station">Leica TS10 Total Station</option>
            <option value="Auto Level">Auto Level</option>
            <option value="Uploaded Client File">Client Upload</option>
          </select>

          <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#8C5828] hover:bg-[#6E431C] dark:bg-gradient-to-r dark:from-[#168BFF] dark:to-[#00C8FF] px-3.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer transition-all">
            <Upload className="w-3.5 h-3.5" />
            <span>GIS Layer File</span>
            <input
              type="file"
              accept=".geojson,.json,.kml,.kmz,.csv,.xlsx,.xls"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {searchError && (
        <div className="px-4 py-2 bg-[#8C5828]/10 dark:bg-[#168BFF]/15 text-xs text-[#241A12] dark:text-white flex items-center gap-2 border-b border-[#DCCCB4] dark:border-[#242424]">
          <AlertCircle className="w-3.5 h-3.5 text-[#8C5828] dark:text-[#00C8FF] shrink-0" />
          <span>{searchError}</span>
        </div>
      )}

      {uploadStatus && (
        <div className="px-4 py-2 bg-[#EDE3D0] dark:bg-[#111111] text-xs text-[#241A12] dark:text-white flex items-center gap-2 border-b border-[#DCCCB4] dark:border-[#242424]">
          {uploadStatus.ok ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-[#8C5828] dark:text-[#00C8FF] shrink-0" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 text-[#8C5828] dark:text-[#168BFF] shrink-0" />
          )}
          <span>{uploadStatus.msg}</span>
        </div>
      )}

      {/* Google Map Canvas */}
      <div className={`relative w-full ${heightClass} bg-[#EDE3D0] dark:bg-[#000000]`}>
        {!apiKey || quotaBlocked ? (
          <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center space-y-3 bg-[#F6EFE2] dark:bg-[#050505]">
            <AlertTriangle className="w-8 h-8 text-[#8C5828] dark:text-[#00C8FF]" />
            <p className="font-display text-base font-bold text-[#241A12] dark:text-white">
              {quotaBlocked
                ? 'Google Maps API Quota Limit Reached'
                : 'Google Maps Key Required'}
            </p>
            <p className="text-xs text-[#614F3D] dark:text-[#A1A1AA] max-w-md">
              {quotaBlocked
                ? 'Interactive Google Maps tile loading is temporarily paused because the API project billing or quota ceiling was triggered.'
                : 'Configure VITE_GOOGLE_MAPS_API_KEY in environment secrets to enable live Google Maps & Places.'}
            </p>
          </div>
        ) : (
          <APIProvider apiKey={apiKey} language="en" region="IN">
            <GoogleMap
              id="sr-gis-map"
              mapId="DEMO_MAP_ID"
              colorScheme={theme === 'dark' ? 'DARK' : 'LIGHT'}
              mapTypeId={mapMode}
              defaultCenter={initialCoords}
              defaultZoom={14}
              gestureHandling="greedy"
              disableDefaultUI={true}
              internalUsageAttributionIds={['gmp_git_agentskills_v1']}
              onClick={(ev) => {
                const ll = ev.detail?.latLng;
                if (!ll) return;
                commitPin(ll.lat, ll.lng);
              }}
              className="w-full h-full"
            >
              {/* Default Office Marker when no custom markers exist */}
              {markers.length === 0 && (
                <AdvancedMarker position={DEFAULT_COORDS} title="S.R. Associates Office · Daund, Pune">
                  <Pin background="#168BFF" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
                </AdvancedMarker>
              )}

              {/* Supplied site/project markers */}
              {markers.map((m) =>
                Number.isFinite(m.lat) && Number.isFinite(m.lng) ? (
                  <AdvancedMarker
                    key={m.id}
                    position={{ lat: m.lat, lng: m.lng }}
                    title={`${m.label}${m.subtitle ? ` — ${m.subtitle}` : ''}`}
                    onClick={() => commitPin(m.lat, m.lng, m.label)}
                  >
                    <Pin background="#00C8FF" borderColor="#000000" glyphColor="#000000" />
                  </AdvancedMarker>
                ) : null
              )}

              {/* User Draggable Selected Site Pin */}
              {selectedPin && (
                <AdvancedMarker
                  position={{ lat: selectedPin.lat, lng: selectedPin.lng }}
                  draggable={true}
                  title="Drag pin to fine-tune site location"
                  onDragEnd={(ev) => {
                    const ll = ev.latLng;
                    if (!ll) return;
                    commitPin(ll.lat(), ll.lng());
                  }}
                >
                  <Pin background="#168BFF" borderColor="#00C8FF" glyphColor="#FFFFFF" scale={1.15} />
                </AdvancedMarker>
              )}

              <MapControllerBridge
                targetViewport={targetViewport}
                layers={layers}
                localParsed={localParsed}
                zoomDeltaSignal={zoomDeltaSignal}
              />
            </GoogleMap>

            {/* Zoom Controls */}
            <div className="absolute right-3 bottom-4 z-10 flex flex-col gap-1.5">
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => setZoomDeltaSignal({ delta: 1, ts: Date.now() })}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0]/95 dark:bg-black/85 text-[#241A12] dark:text-white hover:border-[#8C5828] dark:hover:border-[#168BFF] backdrop-blur-md shadow-sm"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => setZoomDeltaSignal({ delta: -1, ts: Date.now() })}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0]/95 dark:bg-black/85 text-[#241A12] dark:text-white hover:border-[#8C5828] dark:hover:border-[#168BFF] backdrop-blur-md shadow-sm"
              >
                <Minus className="w-4 h-4" />
              </button>
            </div>
          </APIProvider>
        )}
      </div>

      {/* Bottom Coordinate Readout, Save-to-Enquiry CTA & Legal Honesty Notice */}
      <div className="px-4 py-3 bg-[#EDE3D0] dark:bg-[#050505] border-t border-[#DCCCB4] dark:border-[#242424] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 text-xs text-[#614F3D] dark:text-[#A1A1AA]">
        <div className="flex flex-wrap items-center gap-2.5">
          <Crosshair className="w-4 h-4 text-[#8C5828] dark:text-[#168BFF] shrink-0" />
          {selectedPin ? (
            <>
              <span className="tabular-nums font-semibold text-[#241A12] dark:text-white">
                WGS84 Pin: {selectedPin.lat.toFixed(6)}, {selectedPin.lng.toFixed(6)}
              </span>
              {selectedPin.address && (
                <span className="text-[11px] text-[#8C5828] dark:text-[#00C8FF] truncate max-w-xs sm:max-w-md">
                  ({selectedPin.address})
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(`${selectedPin.lat}, ${selectedPin.lng}`);
                  pushToast('Coordinates copied to clipboard.', 'success');
                }}
                className="inline-flex items-center gap-1 rounded border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#111111] px-2 py-0.5 text-[11px] font-semibold text-[#8C5828] dark:text-[#00C8FF] hover:border-[#8C5828] dark:hover:border-[#168BFF]"
              >
                <Copy className="w-3 h-3" /> Copy
              </button>
              <Link
                to={`/contact?lat=${selectedPin.lat}&lng=${selectedPin.lng}${
                  selectedPin.address ? `&loc=${encodeURIComponent(selectedPin.address)}` : ''
                }`}
                className="inline-flex items-center gap-1 rounded bg-[#8C5828] hover:bg-[#6E431C] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-2.5 py-0.5 text-[11px] font-semibold text-white"
              >
                Use in Survey Quote <ArrowRight className="w-3 h-3" />
              </Link>
            </>
          ) : (
            <span>Click anywhere on Google Maps or search above to place a draggable site pin.</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-[#85705B] dark:text-[#71717A]">
          <MapPin className="w-3.5 h-3.5 text-[#8C5828] dark:text-[#00C8FF] shrink-0" />
          <span>
            Map pins &amp; GIS previews are spatial references only — not official legal boundary demarcation.
          </span>
        </div>
      </div>
    </div>
  );
};
