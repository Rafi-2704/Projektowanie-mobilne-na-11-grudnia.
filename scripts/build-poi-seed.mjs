/**
 * Generates assets/data/pois-seed.json from data in data-sources/.
 *
 * Source: pomniki-przyrody-2018.csv - Gdańsk Open Data Catalogue,
 * "List of natural monuments in Gdańsk" (XLSX saved as CSV; coordinates in Google Maps links).
 * Other required categories lack coordinate data - see data-sources/README.md.
 *
 * Run: node scripts/build-poi-seed.mjs
 */

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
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

// ---------- Write ----------

const pois = buildNaturePois();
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
