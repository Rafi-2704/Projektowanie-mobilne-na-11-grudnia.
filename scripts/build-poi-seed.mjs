/**
 * Generates assets/data/pois-seed.json from data in data-sources/.
 *
 * Sources:
 *  - pomniki-przyrody-2018.csv - Gdańsk Open Data Catalogue (natural monuments),
 *  - osm-gdansk.json - OpenStreetMap (viewpoints and historic objects), because
 *    the city catalogue has no coordinates for them. See data-sources/README.md.
 *
 * Run: npm run seed:fetch && npm run seed:build
 */

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'data-sources');
const OUT = join(ROOT, 'assets', 'data', 'pois-seed.json');

const SEED_CREATED_AT = '2026-12-10T00:00:00.000Z';
const NATURE_XP = 10;

// Bounding box covering Gdańsk with a margin - rejects coordinate typos.
const BOUNDS = { minLat: 54.25, maxLat: 54.46, minLng: 18.40, maxLng: 18.96 };

const warnings = [];

/** CSV parser (semicolon separator, quoted fields). */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const input = text.replace(/^﻿/, '');
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ';') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && input[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += ch;
  }
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim() !== ''));
}

function readCsvObjects(file) {
  const [header, ...rows] = parseCsv(readFileSync(join(SRC, file), 'utf8'));
  return rows.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

function inBounds(lat, lng) {
  return lat >= BOUNDS.minLat && lat <= BOUNDS.maxLat && lng >= BOUNDS.minLng && lng <= BOUNDS.maxLng;
}

/** Coordinates from a Google Maps link: !3d<lat>!4d<lng> format or q=54°21.807 N 18°38.413 E. */
function coordsFromGoogleUrl(url) {
  const precise = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(url);
  if (precise) return { latitude: Number(precise[1]), longitude: Number(precise[2]) };

  const decoded = decodeURIComponent(url.replace(/&amp;/g, '&')).replace(/\+/g, ' ');
  const dm = /(\d+)°\s*([\d.]+)\s*N\s+(\d+)°\s*([\d.]+)\s*E/.exec(decoded);
  if (dm) {
    return {
      latitude: Number(dm[1]) + Number(dm[2]) / 60,
      longitude: Number(dm[3]) + Number(dm[4]) / 60,
    };
  }
  return null;
}

const round6 = (n) => Math.round(n * 1e6) / 1e6;

// ---------- Natural monuments ----------

function buildNaturePois() {
  const rows = readCsvObjects('pomniki-przyrody-2018.csv');
  const groups = new Map();
  for (const r of rows) {
    const key = r['Lp. pomnika przyrody'];
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }

  const pois = [];
  let skippedPrivate = 0;
  for (const trees of groups.values()) {
    const first = trees[0];
    const where = `${first['Położenie']} ${first['Szczegóły położenia']}`.toLowerCase();
    if (where.includes('prywat')) { skippedPrivate++; continue; } // gracz nie wejdzie na posesję

    const coords = trees.map((t) => coordsFromGoogleUrl(t['Położenie na mapie'])).find(Boolean);
    const number = first['* Numer Pomnika Przyrody'];
    if (!coords || !inBounds(coords.latitude, coords.longitude)) {
      warnings.push(`Pomnik nr ${number}: brak poprawnych współrzędnych – pominięty`);
      continue;
    }

    const district = first['Dzielnica'].replace(/^Sródmieście$/, 'Śródmieście');
    const names = [...new Set(trees.map((t) => t['Nazwa polska']))];
    const baseName = names.length === 1 ? names[0] : 'Grupa drzew';
    const name = trees.length > 1 ? `${baseName} (${trees.length} szt.) – ${district}` : `${baseName} – ${district}`;
    const details = first['Szczegóły położenia'];

    pois.push({
      id: `pomnik-${number}`,
      name,
      description: [
        `Pomnik przyrody nr ${number}.`,
        first['Położenie'] ? `${first['Położenie']}${details && details !== '-' ? ` – ${details}` : ''}.` : '',
      ].filter(Boolean).join(' '),
      category: 'NATURE',
      coordinates: { latitude: round6(coords.latitude), longitude: round6(coords.longitude) },
      xpReward: NATURE_XP,
      createdAt: SEED_CREATED_AT,
    });
  }
  console.log(`Pomniki przyrody: ${pois.length} (pominięte na posesjach prywatnych: ${skippedPrivate})`);
  return pois;
}

// ---------- Viewpoints and historic objects (OpenStreetMap) ----------

const OSM_FILE = join(SRC, 'osm-gdansk.json');
const OSM_XP = { VIEWPOINT: 20, MONUMENT: 15, HISTORICAL: 10 };
const OSM_LABEL = { VIEWPOINT: 'Punkt widokowy', MONUMENT: 'Zabytek', HISTORICAL: 'Miejsce pamięci' };
const MEMORIALS = new Set(['memorial', 'monument', 'wayside_cross', 'wayside_shrine', 'boundary_stone']);
// Tiny or very numerous objects that would flood the map.
const SKIPPED_MEMORIALS = new Set(['stolperstein', 'plaque']);
// A big object whose centre is further than this from its walls gets a point on the outline,
// otherwise the player could never come within 25 m of it.
const MAX_CENTER_DEPTH_M = 15;
const DUPLICATE_RADIUS_M = 50;

const metersPerLng = (lat) => 111_320 * Math.cos((lat * Math.PI) / 180);

function distanceM(a, b) {
  return Math.hypot((a.lat - b.lat) * 111_320, (a.lon - b.lon) * metersPerLng(a.lat));
}

/** Closest point to p on the segment a-b (flat approximation, fine at city scale). */
function closestOnSegment(p, a, b) {
  const k = metersPerLng(p.lat) / 111_320;
  const dx = (b.lon - a.lon) * k;
  const dy = b.lat - a.lat;
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0
    : Math.max(0, Math.min(1, ((p.lon - a.lon) * k * dx + (p.lat - a.lat) * dy) / length));
  return { lat: a.lat + t * (b.lat - a.lat), lon: a.lon + t * (b.lon - a.lon) };
}

/** A node's own position, or a reachable point for a way / relation. */
function osmPoint(el) {
  if (el.type === 'node') return { lat: el.lat, lon: el.lon };
  const lines = el.type === 'way'
    ? [el.geometry ?? []]
    : (el.members ?? []).filter((m) => m.role !== 'inner').map((m) => m.geometry ?? []);
  const vertices = lines.flat().filter(Boolean);
  if (vertices.length === 0) return null;

  const lats = vertices.map((v) => v.lat);
  const lons = vertices.map((v) => v.lon);
  const center = {
    lat: (Math.min(...lats) + Math.max(...lats)) / 2,
    lon: (Math.min(...lons) + Math.max(...lons)) / 2,
  };

  let nearest = vertices[0];
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) {
      if (!line[i - 1] || !line[i]) continue;
      const candidate = closestOnSegment(center, line[i - 1], line[i]);
      if (distanceM(center, candidate) < distanceM(center, nearest)) nearest = candidate;
    }
  }
  return distanceM(center, nearest) > MAX_CENTER_DEPTH_M ? nearest : center;
}

function osmCategory(tags) {
  if (tags.tourism === 'viewpoint') return 'VIEWPOINT';
  if (SKIPPED_MEMORIALS.has(tags.memorial) || SKIPPED_MEMORIALS.has(tags.historic)) return null;
  if (MEMORIALS.has(tags.historic)) return 'HISTORICAL';
  return tags.historic || tags.heritage ? 'MONUMENT' : null;
}

function buildOsmPois() {
  if (!existsSync(OSM_FILE)) {
    warnings.push('Brak data-sources/osm-gdansk.json – uruchom "npm run seed:fetch" (zabytki i widoki pominięte)');
    return [];
  }
  const { elements } = JSON.parse(readFileSync(OSM_FILE, 'utf8'));
  const pois = [];
  const seen = new Map(); // category|name -> points already added

  // Stable order, so the seed version changes only when the data changes.
  const sorted = [...elements].sort((a, b) => a.type.localeCompare(b.type) || a.id - b.id);
  for (const el of sorted) {
    const tags = el.tags ?? {};
    const category = osmCategory(tags);
    if (!category || tags.access === 'private' || tags.access === 'no') continue;

    const name = (tags['name:pl'] ?? tags.name ?? '').trim() || (category === 'VIEWPOINT' ? OSM_LABEL.VIEWPOINT : '');
    const point = name ? osmPoint(el) : null;
    if (!point || !inBounds(point.lat, point.lon)) continue;

    const key = `${category}|${name.toLowerCase()}`;
    const same = seen.get(key) ?? [];
    if (same.some((other) => distanceM(other, point) < DUPLICATE_RADIUS_M)) continue;
    seen.set(key, [...same, point]);

    const street = [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(' ');
    pois.push({
      id: `osm-${el.type[0]}${el.id}`,
      name,
      description: [
        `${OSM_LABEL[category]}.`,
        tags.description ? `${tags.description.replace(/\.$/, '')}.` : '',
        street ? `Adres: ${street}.` : '',
        'Źródło: © OpenStreetMap contributors (ODbL).',
      ].filter(Boolean).join(' '),
      category,
      coordinates: { latitude: round6(point.lat), longitude: round6(point.lon) },
      xpReward: OSM_XP[category],
      createdAt: SEED_CREATED_AT,
    });
  }
  for (const category of Object.keys(OSM_XP)) {
    console.log(`${OSM_LABEL[category]}: ${pois.filter((p) => p.category === category).length}`);
  }
  return pois;
}

// ---------- Write ----------

const pois = [...buildNaturePois(), ...buildOsmPois()];
const ids = new Set();
for (const p of pois) {
  if (ids.has(p.id)) throw new Error(`Zduplikowane id: ${p.id}`);
  ids.add(p.id);
}

// Version - content hash: changes only when the data changes.
const version = createHash('sha1').update(JSON.stringify(pois)).digest('hex').slice(0, 12);
writeFileSync(OUT, `${JSON.stringify({ version, pois }, null, 2)}\n`, 'utf8');

console.log(`Zapisano ${pois.length} POI do ${OUT} (wersja ${version})`);
if (warnings.length > 0) {
  console.log(`\nOstrzeżenia (${warnings.length}):`);
  for (const w of warnings) console.log(`  - ${w}`);
}
