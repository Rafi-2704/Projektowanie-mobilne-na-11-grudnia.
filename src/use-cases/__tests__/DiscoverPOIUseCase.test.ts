import { LocationPermissionError } from '../../domain/errors/LocationPermissionError'
import {
	InMemoryPoiRepository,
	InMemoryProgressRepository,
	makeLocationService,
	makePoi,
	offsetCoordinates,
	TEST_USER_ID,
} from '../../testing/factories'
import { DISCOVERY_RADIUS_METERS, DiscoverPOIUseCase } from '../DiscoverPOIUseCase'

const POI_POSITION = { latitude: 54, longitude: 18 }
const FIXED_NOW = new Date('2026-12-10T12:00:00.000Z')

function setup(options: { distance?: number; xpReward?: number } = {}) {
	const { distance = 0, xpReward = 70 } = options
	const pois = new InMemoryPoiRepository([makePoi({ id: 'a', xpReward, coordinates: POI_POSITION })])
	const progress = new InMemoryProgressRepository()
	const location = makeLocationService(offsetCoordinates(POI_POSITION, distance))
	const useCase = new DiscoverPOIUseCase(pois, progress, location, () => FIXED_NOW)

	return { pois, progress, location, useCase }
}

describe('DiscoverPOIUseCase', () => {
	it('promień odkrywania to 25 m', () => {
		expect(DISCOVERY_RADIUS_METERS).toBe(25)
	})

	it('odkrywa obiekt w zasięgu i zwraca nagrodę XP', async () => {
		const { useCase } = setup({ distance: 20, xpReward: 70 })

		await expect(useCase.execute(TEST_USER_ID, 'a')).resolves.toBe(70)
	})

	it('zapisuje odkrycie z użytkownikiem, XP i czasem z wstrzykniętego zegara', async () => {
		const { useCase, progress } = setup({ distance: 5, xpReward: 70 })

		await useCase.execute(TEST_USER_ID, 'a')

		expect(progress.discoveries).toEqual([
			{
				userId: TEST_USER_ID,
				poiId: 'a',
				xpGained: 70,
				discoveredAt: '2026-12-10T12:00:00.000Z',
			},
		])
	})

	it('postęp użytkownika to suma XP, a poziom liczy domena', async () => {
		const { useCase, progress } = setup({ xpReward: 100 })

		await useCase.execute(TEST_USER_ID, 'a')

		await expect(progress.getProgress(TEST_USER_ID)).resolves.toEqual({
			id: TEST_USER_ID,
			totalXP: 100,
			discoveredPOIs: ['a'],
			level: 2,
		})
	})

	it.each([[0], [10], [24.99]])('odkrywa obiekt z odległości %p m (w zasięgu)', async distance => {
		const { useCase, progress } = setup({ distance })

		await expect(useCase.execute(TEST_USER_ID, 'a')).resolves.toBe(70)
		expect(progress.discoveries).toHaveLength(1)
	})

	it.each([[25.01], [26], [100], [5000]])('odrzuca odkrycie z odległości %p m i nic nie zapisuje', async distance => {
		const { useCase, progress } = setup({ distance })

		await expect(useCase.execute(TEST_USER_ID, 'a')).rejects.toThrow('Podejdź bliżej obiektu (wymagane <= 25 m).')
		expect(progress.discoveries).toHaveLength(0)
	})

	it('rzuca błąd, gdy obiekt nie istnieje (bez pytania o GPS)', async () => {
		const { useCase, location } = setup()

		await expect(useCase.execute(TEST_USER_ID, 'brak')).rejects.toThrow('Nie znaleziono punktu POI.')
		expect(location.getCurrentPosition).not.toHaveBeenCalled()
	})

	it('rzuca błąd, gdy użytkownik już odkrył obiekt (bez pytania o GPS)', async () => {
		const { useCase, location } = setup()
		await useCase.execute(TEST_USER_ID, 'a')
		location.getCurrentPosition.mockClear()

		await expect(useCase.execute(TEST_USER_ID, 'a')).rejects.toThrow('Ten punkt został już odkryty.')
		expect(location.getCurrentPosition).not.toHaveBeenCalled()
	})

	it('ten sam obiekt mogą odkryć różni użytkownicy – każdy dostaje XP osobno', async () => {
		const { useCase, progress } = setup({ xpReward: 40 })

		await useCase.execute('user-1', 'a')
		await useCase.execute('user-2', 'a')

		expect((await progress.getProgress('user-1')).totalXP).toBe(40)
		expect((await progress.getProgress('user-2')).totalXP).toBe(40)
		expect(progress.discoveries).toHaveLength(2)
	})

	it('przekazuje błąd braku uprawnień do GPS i nic nie zapisuje', async () => {
		const { useCase, location, progress } = setup()
		location.getCurrentPosition.mockRejectedValue(new LocationPermissionError())

		await expect(useCase.execute(TEST_USER_ID, 'a')).rejects.toBeInstanceOf(LocationPermissionError)
		expect(progress.discoveries).toHaveLength(0)
	})

	describe('domyślny zegar', () => {
		beforeEach(() => {
			jest.useFakeTimers()
			jest.setSystemTime(new Date('2026-01-15T08:30:00.000Z'))
		})

		afterEach(() => {
			jest.useRealTimers()
		})

		it('bez wstrzykniętego zegara używa czasu systemowego', async () => {
			const pois = new InMemoryPoiRepository([makePoi({ id: 'a', coordinates: POI_POSITION })])
			const progress = new InMemoryProgressRepository()
			const useCase = new DiscoverPOIUseCase(pois, progress, makeLocationService(POI_POSITION))

			await useCase.execute(TEST_USER_ID, 'a')

			expect(progress.discoveries[0].discoveredAt).toBe('2026-01-15T08:30:00.000Z')
		})
	})
})
