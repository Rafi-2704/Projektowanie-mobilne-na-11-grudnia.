import { Discovery } from '../domain/entities/Discovery'
import { BoundingBox } from '../domain/entities/BoundingBox'
import { Coordinates, POI } from '../domain/entities/POI'
import { UserProgress } from '../domain/entities/UserProgress'
import { ILocationService } from '../domain/repositories/ILocationService'
import { IPoiRepository } from '../domain/repositories/IPoiRepository'
import { IProgressRepository } from '../domain/repositories/IProgressRepository'
import { isInsideBoundingBox } from '../domain/utils/boundingBox'
import { calculateLevel } from '../domain/utils/levelCalculator'

export const TEST_USER_ID = 'user-1'

const METERS_PER_DEGREE = (Math.PI / 180) * 6371e3

export function offsetCoordinates(origin: Coordinates, northMeters: number, eastMeters = 0): Coordinates {
	const cosLat = Math.cos((origin.latitude * Math.PI) / 180)

	return {
		latitude: origin.latitude + northMeters / METERS_PER_DEGREE,
		longitude: origin.longitude + eastMeters / (METERS_PER_DEGREE * cosLat),
	}
}

export function makePoi(overrides: Partial<POI> = {}): POI {
	return {
		id: 'poi-1',
		name: 'Testowy obiekt',
		description: 'Opis testowego obiektu',
		category: 'MONUMENT',
		coordinates: { latitude: 54, longitude: 18 },
		xpReward: 50,
		createdAt: '2026-01-01T00:00:00.000Z',
		...overrides,
	}
}

export function makeDiscovery(overrides: Partial<Discovery> = {}): Discovery {
	return {
		userId: TEST_USER_ID,
		poiId: 'poi-1',
		xpGained: 50,
		discoveredAt: '2026-01-02T10:00:00.000Z',
		...overrides,
	}
}

export function makeLocationService(
	position: Coordinates = { latitude: 54, longitude: 18 },
): jest.Mocked<ILocationService> {
	return {
		requestPermissions: jest.fn().mockResolvedValue(true),
		getCurrentPosition: jest.fn().mockResolvedValue(position),
		watchPosition: jest.fn().mockResolvedValue(jest.fn()),
	}
}

export class InMemoryPoiRepository implements IPoiRepository {
	private readonly items = new Map<string, POI>()

	constructor(initial: POI[] = []) {
		initial.forEach(poi => this.items.set(poi.id, poi))
	}

	async getAll(): Promise<POI[]> {
		return [...this.items.values()]
	}

	async getById(id: string): Promise<POI | null> {
		return this.items.get(id) ?? null
	}

	async save(poi: POI): Promise<void> {
		this.items.set(poi.id, poi)
	}

	async saveMany(pois: POI[]): Promise<void> {
		pois.forEach(poi => this.items.set(poi.id, poi))
	}

	async findInBoundingBox(box: BoundingBox): Promise<POI[]> {
		return [...this.items.values()].filter(poi => isInsideBoundingBox(poi.coordinates, box))
	}
}

export class InMemoryProgressRepository implements IProgressRepository {
	readonly discoveries: Discovery[] = []

	async getProgress(userId: string): Promise<UserProgress> {
		const mine = this.discoveries.filter(item => item.userId === userId)
		const totalXP = mine.reduce((sum, item) => sum + item.xpGained, 0)

		return {
			id: userId,
			totalXP,
			discoveredPOIs: mine.map(item => item.poiId),
			level: calculateLevel(totalXP),
		}
	}

	async hasDiscovered(userId: string, poiId: string): Promise<boolean> {
		return this.discoveries.some(item => item.userId === userId && item.poiId === poiId)
	}

	async addDiscovery(discovery: Discovery): Promise<void> {
		if (await this.hasDiscovered(discovery.userId, discovery.poiId)) {
			throw new Error('UNIQUE constraint failed: discoveries.user_id, discoveries.poi_id')
		}

		this.discoveries.push({ ...discovery })
	}
}
