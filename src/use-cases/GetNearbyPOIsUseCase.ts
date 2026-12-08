import { Coordinates, POI } from '../domain/entities/POI';
import { IPoiRepository } from '../domain/repositories/IPoiRepository';
import { createBoundingBox } from '../domain/utils/boundingBox';
import { calculateDistanceInMeters } from '../domain/utils/distanceCalculator';

export type POIWithDistance = POI & { distance: number };

export class GetNearbyPOIsUseCase {
  constructor(private readonly repository: IPoiRepository) {}

  async execute(
    position: Coordinates,
    radius: number = 1000
  ): Promise<POIWithDistance[]> {
    // 1. Coarse DB filter (lat/lng index).
    const candidates = await this.repository.findInBoundingBox(
      createBoundingBox(position, radius)
    );

    // 2. Exact distance check (excludes bounding box corners outside the radius).
    return candidates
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
