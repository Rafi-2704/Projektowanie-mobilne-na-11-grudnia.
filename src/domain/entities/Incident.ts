export type IncidentType =
  | 'DELAY'
  | 'ACCIDENT'
  | 'ROADWORK'
  | 'OTHER';

export interface Incident {
  id: string;
  stopId: number;
  type: IncidentType;
  description: string;
  createdAt: string;
  coordinates: {
    latitude: number;
    longitude: number;
  };
}