import { BoundingBox } from '../entities/BoundingBox'
import { Discovery } from '../entities/Discovery'
import { POI } from '../entities/POI'
import { CachedResult, Departure, Disruption, Stop } from '../entities/Transit'
import { User } from '../entities/User'
import { IPasswordHasher } from '../repositories/IPasswordHasher'
import { IPoiRepository } from '../repositories/IPoiRepository'
import { IProgressRepository } from '../repositories/IProgressRepository'
import { ITransitRepository } from '../repositories/ITransitRepository'
import { IUserRepository } from '../repositories/IUserRepository'
import { createBoundingBox } from '../utils/boundingBox'
import { DiscoverPOIUseCase } from '../../use-cases/DiscoverPOIUseCase'
import {
	InMemoryPoiRepository,
	InMemoryProgressRepository,
	makeDiscovery,
	makeLocationService,
	makePoi,
	TEST_USER_ID,
} from '../../testing/factories'

describe('kontrakt domeny (docs/domain.txt)', () => {
	describe('encje', () => {
		it('POI nie ma pola isDiscovered – odkrycia trzyma tabela discoveries', () => {
			// @ts-expect-error
			const withRemovedField: POI = { ...makePoi(), isDiscovered: false }

			expect(withRemovedField).toBeDefined()
			expect(Object.keys(makePoi()).sort()).toEqual([
				'category',
				'coordinates',
				'createdAt',
				'description',
				'id',
				'name',
				'xpReward',
			])
		})

		it('BoundingBox ma cztery granice', () => {
			const box: BoundingBox = { minLat: 1, maxLat: 2, minLng: 3, maxLng: 4 }

			expect(Object.keys(box).sort()).toEqual(['maxLat', 'maxLng', 'minLat', 'minLng'])
		})

		it('Discovery opisuje odkrycie: użytkownik, obiekt, zdobyte XP i czas ISO', () => {
			const discovery: Discovery = makeDiscovery()

			expect(Object.keys(discovery).sort()).toEqual(['discoveredAt', 'poiId', 'userId', 'xpGained'])
			expect(new Date(discovery.discoveredAt).toISOString()).toBe(discovery.discoveredAt)
		})

		it('User ma id, login i createdAt (bez hasła)', () => {
			const user: User = {
				id: 'u1',
				login: 'kacper',
				createdAt: '2026-12-10T12:00:00.000Z',
			}

			expect(Object.keys(user).sort()).toEqual(['createdAt', 'id', 'login'])
		})

		it('typy transportu mają pola z domain.txt', () => {
			const stop: Stop = {
				stopId: 1,
				name: 'Brama Wyżynna',
				coordinates: { latitude: 54.349, longitude: 18.652 },
			}
			const departure: Departure = {
				line: '8',
				headsign: 'Jelitkowo',
				estimatedTime: '2026-12-10T12:05:00.000Z',
				delayInSeconds: null,
			}
			const disruption: Disruption = {
				id: 'd1',
				title: 'Utrudnienia',
				body: 'Objazd',
				validFrom: null,
				validTo: null,
			}
			const cached: CachedResult<Departure[]> = {
				data: [departure],
				fetchedAt: '2026-12-10T12:00:00.000Z',
				isStale: true,
			}

			expect(Object.keys(stop).sort()).toEqual(['coordinates', 'name', 'stopId'])
			expect(Object.keys(departure).sort()).toEqual(['delayInSeconds', 'estimatedTime', 'headsign', 'line'])
			expect(Object.keys(disruption).sort()).toEqual(['body', 'id', 'title', 'validFrom', 'validTo'])
			expect(Object.keys(cached).sort()).toEqual(['data', 'fetchedAt', 'isStale'])
		})
	})

	describe('createBoundingBox', () => {
		it('liczy pudełko wzorem z domain.txt (111 320 m na stopień)', () => {
			const center = { latitude: 54.352, longitude: 18.6466 }
			const radius = 500
			const dLat = radius / 111_320
			const dLng = radius / (111_320 * Math.cos((center.latitude * Math.PI) / 180))

			expect(createBoundingBox(center, radius)).toEqual({
				minLat: center.latitude - dLat,
				maxLat: center.latitude + dLat,
				minLng: center.longitude - dLng,
				maxLng: center.longitude + dLng,
			})
		})
	})

	describe('interfejsy repozytoriów', () => {
		it('IPoiRepository: getAll, getById, save, saveMany, findInBoundingBox', () => {
			const repository: IPoiRepository = new InMemoryPoiRepository()

			expect(typeof repository.getAll).toBe('function')
			expect(typeof repository.getById).toBe('function')
			expect(typeof repository.save).toBe('function')
			expect(typeof repository.saveMany).toBe('function')
			expect(typeof repository.findInBoundingBox).toBe('function')
		})

		it('IProgressRepository: totalXP to suma XP z odkryć, a poziom liczy domena', async () => {
			const repository: IProgressRepository = new InMemoryProgressRepository()
			await repository.addDiscovery(makeDiscovery({ poiId: 'a', xpGained: 60 }))
			await repository.addDiscovery(makeDiscovery({ poiId: 'b', xpGained: 70 }))

			await expect(repository.getProgress(TEST_USER_ID)).resolves.toEqual({
				id: TEST_USER_ID,
				totalXP: 130,
				discoveredPOIs: ['a', 'b'],
				level: 2,
			})
			await expect(repository.hasDiscovered(TEST_USER_ID, 'a')).resolves.toBe(true)
			await expect(repository.hasDiscovered(TEST_USER_ID, 'c')).resolves.toBe(false)
		})

		it('IUserRepository: create(user, passwordHash) i findByLogin zwracające użytkownika z hashem', async () => {
			const stored = new Map<string, { user: User; passwordHash: string }>()
			const repository: IUserRepository = {
				create: async (user, passwordHash) => {
					stored.set(user.login, { user, passwordHash })
				},
				findByLogin: async login => stored.get(login) ?? null,
			}
			const user: User = {
				id: 'u1',
				login: 'kacper',
				createdAt: '2026-12-10T12:00:00.000Z',
			}

			await repository.create(user, 'hash-1')

			await expect(repository.findByLogin('kacper')).resolves.toEqual({
				user,
				passwordHash: 'hash-1',
			})
			await expect(repository.findByLogin('nikt')).resolves.toBeNull()
		})

		it('IPasswordHasher: hash(plain) i verify(plain, hash)', async () => {
			const hasher: IPasswordHasher = {
				hash: async plain => `hash:${plain}`,
				verify: async (plain, hash) => hash === `hash:${plain}`,
			}

			const hash = await hasher.hash('tajne')

			await expect(hasher.verify('tajne', hash)).resolves.toBe(true)
			await expect(hasher.verify('inne', hash)).resolves.toBe(false)
		})

		it('ITransitRepository: przystanki w pudełku, odjazdy i utrudnienia z cache', async () => {
			const cached = <T>(data: T): CachedResult<T> => ({
				data,
				fetchedAt: '2026-12-10T12:00:00.000Z',
				isStale: true,
			})
			const repository: ITransitRepository = {
				findStopsInBoundingBox: async () => [],
				getDepartures: async () => cached<Departure[]>([]),
				getDisruptions: async () => cached<Disruption[]>([]),
			}
			const box = createBoundingBox({ latitude: 54.35, longitude: 18.65 }, 500)

			await expect(repository.findStopsInBoundingBox(box)).resolves.toEqual([])
			await expect(repository.getDepartures(1)).resolves.toMatchObject({ isStale: true })
			await expect(repository.getDisruptions()).resolves.toMatchObject({ data: [] })
		})
	})

	describe('DiscoverPOIUseCase – sygnatura z domain.txt', () => {
		it('execute(userId, poiId) zwraca nagrodę XP, a zegar jest wstrzykiwany jako czwarty argument', async () => {
			const progress = new InMemoryProgressRepository()
			const useCase = new DiscoverPOIUseCase(
				new InMemoryPoiRepository([makePoi({ id: 'a', xpReward: 55 })]),
				progress,
				makeLocationService({ latitude: 54, longitude: 18 }),
				() => new Date('2026-12-10T12:00:00.000Z'),
			)

			await expect(useCase.execute(TEST_USER_ID, 'a')).resolves.toBe(55)
			expect(progress.discoveries[0]).toEqual({
				userId: TEST_USER_ID,
				poiId: 'a',
				xpGained: 55,
				discoveredAt: '2026-12-10T12:00:00.000Z',
			})
		})
	})
})
