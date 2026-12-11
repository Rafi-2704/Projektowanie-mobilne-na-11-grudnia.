import { Coordinates } from '../../domain/entities/POI'

export type MapMessage = { type: 'MAP_READY' } | { type: 'POI_CLICK'; id: string }

export function parseMapMessage(raw: string): MapMessage | null {
	let data: unknown

	try {
		data = JSON.parse(raw)
	} catch {
		return null
	}

	if (typeof data !== 'object' || data === null) {
		return null
	}

	const message = data as Record<string, unknown>

	if (message.type === 'MAP_READY') {
		return { type: 'MAP_READY' }
	}

	if (message.type === 'POI_CLICK' && typeof message.id === 'string' && message.id !== '') {
		return { type: 'POI_CLICK', id: message.id }
	}

	return null
}

function toJsLiteral(value: unknown): string {
	return JSON.stringify(value)
		.replace(/\u2028/g, '\\u2028')
		.replace(/\u2029/g, '\\u2029')
}

export interface MapMarker {
	id: string
	name: string
	latitude: number
	longitude: number
}

export function buildUpdateMarkersScript(markers: MapMarker[]): string {
	return `window.updateMarkers(${toJsLiteral(markers)}); true;`
}

export function buildSetUserPositionScript(position: Coordinates, follow = false): string {
	return `window.setUserPosition(${toJsLiteral(position.latitude)}, ${toJsLiteral(
		position.longitude,
	)}, ${follow ? 'true' : 'false'}); true;`
}
