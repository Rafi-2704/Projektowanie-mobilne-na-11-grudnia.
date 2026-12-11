import { Coordinates } from '../entities/POI'

export type LocationUpdateHandler = (position: Coordinates) => void
export type LocationErrorHandler = (error: Error) => void

export interface ILocationService {
	requestPermissions(): Promise<boolean>

	getCurrentPosition(): Promise<Coordinates>

	watchPosition(onUpdate: LocationUpdateHandler, onError?: LocationErrorHandler): Promise<() => void>
}
