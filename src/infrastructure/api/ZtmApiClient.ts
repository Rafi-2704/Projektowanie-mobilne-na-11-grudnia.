import { Departure, Disruption, Stop } from '../../domain/entities/Transit';

const STOPS_URL = 'https://ckan.multimediagdansk.pl/dataset/c24aa637-3619-4dc2-a171-a23eec8f2172/resource/4c4025f0-01bf-41f7-a39f-d156d201b82b/download/stops.json';
const DEPARTURES_URL = 'https://ckan2.multimediagdansk.pl/departures';
/*
 * ZTM dispatcher messages shown on stop displays (TRISTAR system).
 * The "current situation" resource (files.cloudgdansk.pl/.../bsk.json) is not used:
 * that server sends an incomplete TLS certificate chain, which Android rejects
 * ("Trust anchor for certification path not found") — verified on a device.
 */
const DISRUPTIONS_URL = 'https://ckan2.multimediagdansk.pl/displayMessages';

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

/**
 * displayMessages: { lastUpdate, displaysMsg: [{ displayCode, displayName, messagePart1,
 * messagePart2, startDate, endDate, msgType, ... }] }.
 * The same message is usually shown on several displays, so entries with identical
 * text and validity are merged into one disruption listing all affected stops.
 */
export function parseDisruptions(json: unknown): Disruption[] {
  if (!isObject(json) || !Array.isArray(json.displaysMsg)) {
    throw new Error('Nieprawidłowy format komunikatów TRISTAR (displayMessages)');
  }

  const grouped = new Map<string, Disruption & { stops: Set<string> }>();
  for (const raw of json.displaysMsg) {
    if (!isObject(raw)) continue;
    const text = [asString(raw.messagePart1), asString(raw.messagePart2)]
      .map((part) => (part === null ? '' : stripHtml(part)))
      .filter((part) => part !== '')
      .join(' ');
    if (text === '') continue;

    const validFrom = asString(raw.startDate);
    const validTo = asString(raw.endDate);
    const id = `${text}|${validFrom ?? ''}|${validTo ?? ''}`;
    const stopName = asString(raw.displayName);

    let entry = grouped.get(id);
    if (!entry) {
      entry = { id, title: text, body: '', validFrom, validTo, stops: new Set<string>() };
      grouped.set(id, entry);
    }
    if (stopName) entry.stops.add(stopName.trim());
  }

  return [...grouped.values()].map(({ stops, ...disruption }) => ({
    ...disruption,
    body: stops.size > 0 ? `Przystanki: ${[...stops].sort().join(', ')}` : '',
  }));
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
