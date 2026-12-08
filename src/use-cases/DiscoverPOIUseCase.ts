import { IPoiRepository } from '../domain/repositories/IPoiRepository';
import { IProgressRepository } from '../domain/repositories/IProgressRepository';
import { ILocationService } from '../domain/repositories/ILocationService';
import { calculateDistanceInMeters } from '../domain/utils/distanceCalculator';

export const DISCOVERY_RADIUS_METERS = 25;

export class DiscoverPOIUseCase {
  constructor(
    private readonly pois: IPoiRepository,
    private readonly progress: IProgressRepository,
    private readonly location: ILocationService,
    private readonly now: () => Date = () => new Date()
  ) {}

  async execute(userId: string, poiId: string): Promise<number> {
    const poi = await this.pois.getById(poiId);

    if (!poi) {
      throw new Error('Nie znaleziono punktu POI.');
    }

    if (await this.progress.hasDiscovered(userId, poiId)) {
      throw new Error('Ten punkt został już odkryty.');
    }

    const position = await this.location.getCurrentPosition();

    const distance = calculateDistanceInMeters(
      position.latitude,
      position.longitude,
      poi.coordinates.latitude,
      poi.coordinates.longitude
    );

    if (distance > DISCOVERY_RADIUS_METERS) {
      throw new Error(
        `Podejdź bliżej obiektu (wymagane <= ${DISCOVERY_RADIUS_METERS} m).`
      );
    }

    await this.progress.addDiscovery({
      userId,
      poiId,
      xpGained: poi.xpReward,
      discoveredAt: this.now().toISOString(),
    });

    return poi.xpReward;
  }
}
