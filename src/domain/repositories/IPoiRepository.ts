import { BoundingBox } from '../entities/BoundingBox';
import { POI } from '../entities/POI';

export interface IPoiRepository {
  getAll(): Promise<POI[]>;
  getById(id: string): Promise<POI | null>;
  save(poi: POI): Promise<void>;
  saveMany(pois: POI[]): Promise<void>;
  findInBoundingBox(box: BoundingBox): Promise<POI[]>;
}
