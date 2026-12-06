import { IPoiRepository } from '../domain/repositories/IPoiRepository';
import { Coordinates } from '../domain/entities/POI';
import { calculateDistanceInMeters } from '../domain/utils/distanceCalculator';

export class GetNearbyPOIsUseCase {
  constructor(
    private readonly repository: IPoiRepository
  ) {}

  async execute(
    position: Coordinates,
    radius: number = 1000
  ) {
    const pois = await this.repository.getAll();

    return pois
      .map((poi) => ({
        ...poi,
        distance: calculateDistanceInMeters(
          position.latitude,
          position.longitude,
          poi.coordinates.latitude,
          poi.coordinates.longitude
        ),
      }))
      .filter((poi) => poi.distance <= radius)
      .sort((a, b) => a.distance - b.distance);
  }
}