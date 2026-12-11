import * as Location from 'expo-location'

import { Coordinates } from '../../domain/entities/POI'
import { LocationPermissionError } from '../../domain/errors/LocationPermissionError'
import {
	ILocationService,
	LocationErrorHandler,
	LocationUpdateHandler,
} from '../../domain/repositories/ILocationService'

const WATCH_OPTIONS: Location.LocationOptions = {
	accuracy: Location.Accuracy.High,
	distanceInterval: 2,
	timeInterval: 1000,
}

function toCoordinates(position: Location.LocationObject): Coordinates {
	return {
		latitude: position.coords.latitude,
		longitude: position.coords.longitude,
	}
}

export class ExpoLocationService implements ILocationService {
	async requestPermissions(): Promise<boolean> {
		const { status } = await Location.requestForegroundPermissionsAsync()

		return status === 'granted'
	}

	async getCurrentPosition(): Promise<Coordinates> {
		if (!(await this.requestPermissions())) {
			throw new LocationPermissionError()
		}

		const position = await Location.getCurrentPositionAsync({
			accuracy: Location.Accuracy.High,
		})

		return toCoordinates(position)
	}

	async watchPosition(onUpdate: LocationUpdateHandler, onError?: LocationErrorHandler): Promise<() => void> {
		if (!(await this.requestPermissions())) {
			throw new LocationPermissionError()
		}

		const subscription = await Location.watchPositionAsync(
			WATCH_OPTIONS,
			position => onUpdate(toCoordinates(position)),
			reason => onError?.(new Error(reason)),
		)

		return () => subscription.remove()
	}
}
