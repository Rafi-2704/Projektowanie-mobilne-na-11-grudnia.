import { BoundingBox } from '../entities/BoundingBox';
import {
  CachedResult,
  Departure,
  Disruption,
  Stop,
} from '../entities/Transit';

export interface ITransitRepository {
  findStopsInBoundingBox(box: BoundingBox): Promise<Stop[]>;
  getDepartures(stopId: number): Promise<CachedResult<Departure[]>>;
  getDisruptions(): Promise<CachedResult<Disruption[]>>;
}
