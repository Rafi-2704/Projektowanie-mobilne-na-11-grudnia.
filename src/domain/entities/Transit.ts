import { Coordinates } from './POI';

export interface Stop {
  stopId: number;
  name: string;
  coordinates: Coordinates;
}

export interface Departure {
  line: string;
  headsign: string;
  estimatedTime: string; // ISO 8601
  delayInSeconds: number | null;
}

export interface Disruption {
  id: string;
  title: string;
  body: string;
  validFrom: string | null;
  validTo: string | null;
}

// Result from the network, falling back to local cache when offline.
export interface CachedResult<T> {
  data: T;
  fetchedAt: string; // ISO 8601
  isStale: boolean;
}
