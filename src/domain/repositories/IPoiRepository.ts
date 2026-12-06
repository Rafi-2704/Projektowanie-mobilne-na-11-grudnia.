import { POI } from '../entities/POI';

export interface IPoiRepository {
  getAll(): Promise<POI[]>;
  save(poi: POI): Promise<void>;
  getById(id: string): Promise<POI | null>;
}