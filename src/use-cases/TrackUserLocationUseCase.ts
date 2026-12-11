import { LocationPermissionError } from '../domain/errors/LocationPermissionError'
import { ILocationService, LocationErrorHandler, LocationUpdateHandler } from '../domain/repositories/ILocationService'

export class TrackUserLocationUseCase {
	constructor(private readonly location: ILocationService) {}

	async execute(onUpdate: LocationUpdateHandler, onError?: LocationErrorHandler): Promise<() => void> {
		const granted = await this.location.requestPermissions()

		if (!granted) {
			throw new LocationPermissionError()
		}

		return this.location.watchPosition(onUpdate, onError)
	}
}
