export type POICategory =
  | 'MONUMENT'
  | 'HISTORICAL'
  | 'VIEWPOINT'
  | 'NATURE'
  | 'TOURISM';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface POI {
  id: string;
  name: string;
  description: string;
  category: POICategory;
  coordinates: Coordinates;
  xpReward: number;
  isDiscovered: boolean;
  createdAt: string;
}