import * as Location from 'expo-location';

import { ILocationService } from '../../domain/repositories/ILocationService';

export class ExpoLocationService implements ILocationService {
  async requestPermissions(): Promise<boolean> {
    const { status } =
      await Location.requestForegroundPermissionsAsync();

    return status === 'granted';
  }

  async getCurrentPosition() {
    const permission = await this.requestPermissions();

    if (!permission) {
      throw new Error('Brak uprawnień do lokalizacji.');
    }

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    };
  }
}