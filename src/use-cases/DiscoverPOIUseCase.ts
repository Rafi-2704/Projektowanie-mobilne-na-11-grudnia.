import { IPoiRepository } from '../domain/repositories/IPoiRepository';
import { ILocationService } from '../domain/repositories/ILocationService';
import { calculateDistanceInMeters } from '../domain/utils/distanceCalculator';

export class DiscoverPOIUseCase {
  constructor(
    private readonly repository: IPoiRepository,
    private readonly location: ILocationService
  ) {}

  async execute(poiId: string): Promise<number> {
    const poi = await this.repository.getById(poiId);

    if (!poi) {
      throw new Error('Nie znaleziono punktu POI.');
    }

    if (poi.isDiscovered) {
      throw new Error('Ten punkt został już odkryty.');
    }

    const position = await this.location.getCurrentPosition();

    const distance = calculateDistanceInMeters(
      position.latitude,
      position.longitude,
      poi.coordinates.latitude,
      poi.coordinates.longitude
    );

    if (distance > 25) {
      throw new Error(
        'Podejdź bliżej obiektu (wymagane <= 25m).'
      );
    }

    await this.repository.save({
      ...poi,
      isDiscovered: true,
    });

    return poi.xpReward;
  }
}