import { Departure, Disruption, Stop } from '../../domain/entities/Transit';

const STOPS_URL = 'https://ckan.multimediagdansk.pl/dataset/c24aa637-3619-4dc2-a171-a23eec8f2172/resource/4c4025f0-01bf-41f7-a39f-d156d201b82b/download/stops.json';
const DEPARTURES_URL = 'https://ckan2.multimediagdansk.pl/departures';
const DISRUPTIONS_URL = 'https://files.cloudgdansk.pl/d/otwarte-dane/ztm/bsk.json?v=2';

const REQUEST_TIMEOUT_MS = 10_000;
const STOPS_TIMEOUT_MS = 30_000; // Stops file is several MB.

// ---------- Helper type guards (API responses are treated as `unknown`) ----------

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

async function fetchJson(url: string, timeoutMs: number): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} dla ${url}`);
    }
    const json: unknown = await response.json();
    return json;
  } finally {
    clearTimeout(timer);
  }
}

// ---------- Map API responses to domain entities ----------

/**
 * stops.json has the shape { "YYYY-MM-DD": { lastUpdate, stops: [...] }, ... }.
 * Takes the latest date and skips virtual stops, technical stops, and depots.
 */
export function parseStops(json: unknown): Stop[] {
  if (!isObject(json)) {
    throw new Error('Nieprawidłowy format stops.json');
  }

  const latestKey = Object.keys(json).sort().reverse()
    .find((key) => {
      const entry = json[key];
      return isObject(entry) && Array.isArray(entry.stops);
    });
  const entry = latestKey ? json[latestKey] : undefined;
  if (!isObject(entry) || !Array.isArray(entry.stops)) {
    throw new Error('Brak listy przystanków w stops.json');
  }

  const byId = new Map<number, Stop>();
  for (const raw of entry.stops) {
    if (!isObject(raw)) continue;
    if (raw.virtual === 1 || raw.nonpassenger === 1 || raw.depot === 1) continue;

    const stopId = asNumber(raw.stopId);
    const lat = asNumber(raw.stopLat);
    const lng = asNumber(raw.stopLon);
    const name = asString(raw.stopName);
    if (stopId === null || lat === null || lng === null || name === null) continue;

    // Multiple stops share the same name — the stop number distinguishes them.
    const code = asString(raw.stopCode);
    byId.set(stopId, {
      stopId,
      name: code ? `${name} ${code}` : name,
      coordinates: { latitude: lat, longitude: lng },
    });
  }
  return [...byId.values()];
}

export function parseDepartures(json: unknown): Departure[] {
  if (!isObject(json) || !Array.isArray(json.departures)) {
    throw new Error('Nieprawidłowy format odpowiedzi departures');
  }

  const result: Departure[] = [];
  for (const raw of json.departures) {
    if (!isObject(raw)) continue;
    const line = asString(raw.routeShortName) ?? asNumber(raw.routeId)?.toString() ?? null;
    const headsign = asString(raw.headsign);
    const estimatedTime = asString(raw.estimatedTime) ?? asString(raw.theoreticalTime);
    if (line === null || headsign === null || estimatedTime === null) continue;

    result.push({
      line,
      headsign,
      estimatedTime,
      delayInSeconds: asNumber(raw.delayInSeconds),
    });
  }
  return result;
}

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

/** bsk.json?v=2: { metadata, count, results: [{ title, summary, content, publishFrom, publishTo, ... }] } */
export function parseDisruptions(json: unknown): Disruption[] {
  if (!isObject(json) || !Array.isArray(json.results)) {
    throw new Error('Nieprawidłowy format komunikatów TRISTAR');
  }

  const result: Disruption[] = [];
  for (const raw of json.results) {
    if (!isObject(raw)) continue;
    const title = asString(raw.title);
    if (title === null) continue;

    const validFrom = asString(raw.publishFrom);
    const summary = asString(raw.summary);
    const content = asString(raw.content);

    result.push({
      // The API does not provide an ID — build a deterministic key from date and title.
      id: `${validFrom ?? ''}|${title}`,
      title: stripHtml(title),
      body: stripHtml(summary ?? content ?? ''),
      validFrom,
      validTo: asString(raw.publishTo),
    });
  }
  return result;
}

// ---------- Client ----------

export class ZtmApiClient {
  async fetchStops(): Promise<Stop[]> {
    return parseStops(await fetchJson(STOPS_URL, STOPS_TIMEOUT_MS));
  }

  async fetchDepartures(stopId: number): Promise<Departure[]> {
    const url = `${DEPARTURES_URL}?stopId=${encodeURIComponent(String(stopId))}`;
    return parseDepartures(await fetchJson(url, REQUEST_TIMEOUT_MS));
  }

  async fetchDisruptions(): Promise<Disruption[]> {
    return parseDisruptions(await fetchJson(DISRUPTIONS_URL, REQUEST_TIMEOUT_MS));
  }
}
