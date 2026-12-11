import { BoundingBox } from '../entities/BoundingBox'
import { Coordinates } from '../entities/POI'

export const GDANSK_BOUNDING_BOX: BoundingBox = {
	minLat: 54.25,
	maxLat: 54.46,
	minLng: 18.4,
	maxLng: 18.96,
}

export function isValidCoordinates(point: Coordinates): boolean {
	return (
		Number.isFinite(point.latitude) &&
		Number.isFinite(point.longitude) &&
		point.latitude >= -90 &&
		point.latitude <= 90 &&
		point.longitude >= -180 &&
		point.longitude <= 180
	)
}
