import { BoundingBox } from '../entities/BoundingBox'
import { Coordinates } from '../entities/POI'

const METERS_PER_DEGREE_LAT = 111_320

export function createBoundingBox(center: Coordinates, radiusMeters: number): BoundingBox {
	if (radiusMeters < 0) {
		throw new Error('Promień nie może być ujemny.')
	}

	const dLat = radiusMeters / METERS_PER_DEGREE_LAT
	const dLng = radiusMeters / (METERS_PER_DEGREE_LAT * Math.cos((center.latitude * Math.PI) / 180))

	return {
		minLat: center.latitude - dLat,
		maxLat: center.latitude + dLat,
		minLng: center.longitude - dLng,
		maxLng: center.longitude + dLng,
	}
}

export function isInsideBoundingBox(point: Coordinates, box: BoundingBox): boolean {
	return (
		point.latitude >= box.minLat &&
		point.latitude <= box.maxLat &&
		point.longitude >= box.minLng &&
		point.longitude <= box.maxLng
	)
}
