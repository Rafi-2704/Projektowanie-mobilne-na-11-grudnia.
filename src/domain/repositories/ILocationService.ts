import { Coordinates } from '../entities/POI';

export interface ILocationService {
  requestPermissions(): Promise<boolean>;
  getCurrentPosition(): Promise<Coordinates>;
}