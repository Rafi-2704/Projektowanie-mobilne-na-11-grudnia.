import { Incident } from '../entities/Incident';

export interface IIncidentRepository {
  save(incident: Incident): Promise<void>;
  getAllForStop(stopId: number): Promise<Incident[]>;
}