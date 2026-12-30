import JSZip from 'jszip';
import * as XLSX from 'xlsx';

export interface ParsedGisResult {
  format: 'geojson' | 'kml' | 'kmz' | 'csv' | 'xlsx';
  featureCount: number;
  centerLat: number;
  centerLng: number;
  bounds: { minLat: number; maxLat: number; minLng: number; maxLng: number };
  featureCollection: {
    type: 'FeatureCollection';
    features: Array<{
      type: 'Feature';
      properties: Record<string, unknown>;
      geometry: { type: string; coordinates: unknown };
    }>;
  };
  summaryText: string;
}

function collectCoords(coords: unknown, out: Array<[number, number]>): void {
  if (!Array.isArray(coords)) return;
  if (coords.length >= 2 && typeof coords[0] === 'number' && typeof coords[1] === 'number') {
    const lng = coords[0];
    const lat = coords[1];
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      out.push([lat, lng]);
    }
    return;
  }
  for (const child of coords) {
    collectCoords(child, out);
  }
}

function computeSummary(
  format: ParsedGisResult['format'],
  features: ParsedGisResult['featureCollection']['features']
): ParsedGisResult {
  const allPts: Array<[number, number]> = [];
  for (const f of features) {
    if (f.geometry?.coordinates) collectCoords(f.geometry.coordinates, allPts);
  }

  if (allPts.length === 0) {
    throw new Error(
      'No valid WGS84 latitude/longitude coordinates were found in this file. Please ensure columns are named lat/latitude and lng/lon/longitude or use valid GeoJSON/KML.'
    );
  }

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const [lat, lng] of allPts) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }

  const centerLat = Number(((minLat + maxLat) / 2).toFixed(6));
  const centerLng = Number(((minLng + maxLng) / 2).toFixed(6));

  return {
    format,
    featureCount: features.length,
    centerLat,
    centerLng,
    bounds: { minLat, maxLat, minLng, maxLng },
    featureCollection: { type: 'FeatureCollection', features },
    summaryText: `Format: ${format.toUpperCase()} | Features: ${features.length} | Coordinate vertices: ${allPts.length} | Center: ${centerLat}, ${centerLng} | Extent: [${minLat.toFixed(5)}, ${minLng.toFixed(5)}] to [${maxLat.toFixed(5)}, ${maxLng.toFixed(5)}]`,
  };
}

function parseKmlString(kmlText: string): ParsedGisResult['featureCollection']['features'] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(kmlText, 'text/xml');
  const placemarks = Array.from(doc.getElementsByTagName('Placemark'));
  const features: ParsedGisResult['featureCollection']['features'] = [];

  for (const pm of placemarks) {
    const name = pm.getElementsByTagName('name')[0]?.textContent?.trim() || 'Placemark';
    const desc = pm.getElementsByTagName('description')[0]?.textContent?.trim() || '';

    const parseCoordStr = (raw: string): Array<[number, number]> =>
      raw
        .trim()
        .split(/\s+/)
        .map((pair) => pair.split(',').map(Number))
        .filter((nums) => nums.length >= 2 && Number.isFinite(nums[0]) && Number.isFinite(nums[1]))
        .map((nums) => [nums[0], nums[1]] as [number, number]); // [lng, lat]

    const polyCoord = pm.getElementsByTagName('Polygon')[0]?.getElementsByTagName('coordinates')[0]?.textContent;
    if (polyCoord) {
      const ring = parseCoordStr(polyCoord);
      if (ring.length >= 3) {
        features.push({
          type: 'Feature',
          properties: { name, description: desc },
          geometry: { type: 'Polygon', coordinates: [ring] },
        });
        continue;
      }
    }

    const lineCoord = pm.getElementsByTagName('LineString')[0]?.getElementsByTagName('coordinates')[0]?.textContent;
    if (lineCoord) {
      const pts = parseCoordStr(lineCoord);
      if (pts.length >= 2) {
        features.push({
          type: 'Feature',
          properties: { name, description: desc },
          geometry: { type: 'LineString', coordinates: pts },
        });
        continue;
      }
    }

    const ptCoord = pm.getElementsByTagName('Point')[0]?.getElementsByTagName('coordinates')[0]?.textContent;
    if (ptCoord) {
      const pts = parseCoordStr(ptCoord);
      if (pts.length >= 1) {
        features.push({
          type: 'Feature',
          properties: { name, description: desc },
          geometry: { type: 'Point', coordinates: pts[0] },
        });
      }
    }
  }
  return features;
}

function parseRowsToFeatures(
  rows: Array<Record<string, unknown>>
): ParsedGisResult['featureCollection']['features'] {
  const features: ParsedGisResult['featureCollection']['features'] = [];
  for (let i = 0; i < Math.min(rows.length, 500); i++) {
    const row = rows[i];
    const keys = Object.keys(row);
    const latKey = keys.find((k) => /^(lat|latitude|northing_lat|y)$/i.test(k.trim()));
    const lngKey = keys.find((k) => /^(lng|lon|long|longitude|easting_lon|x)$/i.test(k.trim()));
    if (!latKey || !lngKey) continue;
    const lat = Number(row[latKey]);
    const lng = Number(row[lngKey]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      continue;
    }
    const nameKey = keys.find((k) => /^(name|point|id|label|station|code|desc)/i.test(k.trim()));
    features.push({
      type: 'Feature',
      properties: {
        name: nameKey ? String(row[nameKey]) : `Point ${i + 1}`,
        ...row,
      },
      geometry: { type: 'Point', coordinates: [lng, lat] },
    });
  }
  return features;
}

export async function parseGisFile(file: File): Promise<ParsedGisResult> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  if (ext === 'geojson' || ext === 'json') {
    const text = await file.text();
    const parsed = JSON.parse(text) as {
      type?: string;
      features?: ParsedGisResult['featureCollection']['features'];
      geometry?: { type: string; coordinates: unknown };
      properties?: Record<string, unknown>;
    };
    const features =
      parsed.type === 'FeatureCollection' && Array.isArray(parsed.features)
        ? parsed.features.slice(0, 500)
        : parsed.type === 'Feature' && parsed.geometry
        ? [{ type: 'Feature' as const, properties: parsed.properties || {}, geometry: parsed.geometry }]
        : [];
    return computeSummary('geojson', features);
  }

  if (ext === 'kml') {
    const text = await file.text();
    const features = parseKmlString(text);
    return computeSummary('kml', features);
  }

  if (ext === 'kmz') {
    const buffer = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(buffer);
    const kmlName = Object.keys(zip.files).find((f) => f.toLowerCase().endsWith('.kml'));
    if (!kmlName) throw new Error('No .kml file found inside the uploaded .kmz archive.');
    const kmlText = await zip.files[kmlName].async('text');
    const features = parseKmlString(kmlText);
    return computeSummary('kmz', features);
  }

  if (ext === 'csv') {
    const text = await file.text();
    const wb = XLSX.read(text, { type: 'string' });
    const firstSheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet);
    return computeSummary('csv', parseRowsToFeatures(rows));
  }

  if (ext === 'xlsx' || ext === 'xls') {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const firstSheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet);
    return computeSummary('xlsx', parseRowsToFeatures(rows));
  }

  throw new Error(
    `Unsupported geospatial file format ".${ext}". Supported formats: .geojson, .kml, .kmz, .csv, .xlsx.`
  );
}
