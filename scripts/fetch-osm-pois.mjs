/**
 * Downloads viewpoints and historic objects in Gdańsk from OpenStreetMap
 * (Overpass API) to data-sources/osm-gdansk.json. License: ODbL.
 *
 * Run: npm run seed:fetch   (then: npm run seed:build)
 */

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'data-sources', 'osm-gdansk.json');
const ENDPOINT = process.env.OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter';

const QUERY = `
[out:json][timeout:120];
area["boundary"="administrative"]["name"="Gdańsk"]["admin_level"~"^(6|8)$"]->.gdansk;
(
  nwr["tourism"="viewpoint"](area.gdansk);
  nwr["historic"]["name"](area.gdansk);
  nwr["heritage"]["name"](area.gdansk);
);
out geom;
`;

const response = await fetch(ENDPOINT, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
    'User-Agent': 'EventScout-seed/1.0 (student project)',
  },
  body: new URLSearchParams({ data: QUERY }),
});
if (!response.ok) {
  throw new Error(`Overpass: HTTP ${response.status} – spróbuj ponownie za chwilę`);
}
const json = await response.json();
// Overpass reports timeouts in "remark" with HTTP 200 and partial data.
if (json.remark || !json.elements?.length) {
  throw new Error(`Overpass: niepełna lub pusta odpowiedź ${json.remark ?? ''}`);
}
writeFileSync(OUT, JSON.stringify(json), 'utf8');
console.log(`Zapisano ${json.elements.length} obiektów OSM do ${OUT}`);
