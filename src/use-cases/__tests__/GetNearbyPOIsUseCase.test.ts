import { InMemoryPoiRepository, makePoi, offsetCoordinates } from '../../testing/factories'
import { GetNearbyPOIsUseCase } from '../GetNearbyPOIsUseCase'

const ORIGIN = { latitude: 54, longitude: 18 }

const poiAt = (id: string, northMeters: number, eastMeters = 0) =>
	makePoi({ id, coordinates: offsetCoordinates(ORIGIN, northMeters, eastMeters) })

describe('GetNearbyPOIsUseCase', () => {
	it('zwraca pustą listę, gdy nie ma żadnych obiektów', async () => {
		const useCase = new GetNearbyPOIsUseCase(new InMemoryPoiRepository())

		await expect(useCase.execute(ORIGIN)).resolves.toEqual([])
	})

	it('zwraca tylko obiekty w podanym promieniu', async () => {
		const repository = new InMemoryPoiRepository([poiAt('blisko', 100), poiAt('daleko', 1000)])

		const result = await new GetNearbyPOIsUseCase(repository).execute(ORIGIN, 500)

		expect(result.map(poi => poi.id)).toEqual(['blisko'])
	})

	it('odfiltrowuje obiekty z narożnika pudełka, które leżą poza okręgiem', async () => {
		const repository = new InMemoryPoiRepository([poiAt('narożnik', 400, 400), poiAt('w-okregu', 400, 100)])

		const result = await new GetNearbyPOIsUseCase(repository).execute(ORIGIN, 500)

		expect(result.map(poi => poi.id)).toEqual(['w-okregu'])
	})

	it('sortuje wyniki od najbliższego do najdalszego', async () => {
		const repository = new InMemoryPoiRepository([poiAt('trzeci', 300), poiAt('pierwszy', 100), poiAt('drugi', 200)])

		const result = await new GetNearbyPOIsUseCase(repository).execute(ORIGIN)

		expect(result.map(poi => poi.id)).toEqual(['pierwszy', 'drugi', 'trzeci'])
	})

	it('dodaje do każdego wyniku odległość w metrach', async () => {
		const repository = new InMemoryPoiRepository([poiAt('a', 111)])

		const [poi] = await new GetNearbyPOIsUseCase(repository).execute(ORIGIN)

		expect(poi.distance).toBeCloseTo(111, 1)
		expect(poi.name).toBe('Testowy obiekt')
	})

	it('domyślny promień to 1000 m', async () => {
		const repository = new InMemoryPoiRepository([poiAt('w-zasiegu', 990), poiAt('poza-zasiegiem', 1010)])

		const result = await new GetNearbyPOIsUseCase(repository).execute(ORIGIN)

		expect(result.map(poi => poi.id)).toEqual(['w-zasiegu'])
	})

	it('wartości brzegowe: 0,5 m w środku promienia, 0,5 m za nim', async () => {
		const repository = new InMemoryPoiRepository([poiAt('tuz-w', 99.5), poiAt('tuz-za', 100.5)])

		const result = await new GetNearbyPOIsUseCase(repository).execute(ORIGIN, 100)

		expect(result.map(poi => poi.id)).toEqual(['tuz-w'])
	})

	it('obiekt w punkcie środka ma odległość 0 i jest zwrócony', async () => {
		const repository = new InMemoryPoiRepository([poiAt('na-miejscu', 0)])

		const [poi] = await new GetNearbyPOIsUseCase(repository).execute(ORIGIN, 0)

		expect(poi.distance).toBe(0)
	})

	it('rzuca błąd dla ujemnego promienia', async () => {
		const useCase = new GetNearbyPOIsUseCase(new InMemoryPoiRepository())

		await expect(useCase.execute(ORIGIN, -1)).rejects.toThrow('Promień nie może być ujemny.')
	})

	it('nie modyfikuje obiektów w repozytorium', async () => {
		const repository = new InMemoryPoiRepository([poiAt('a', 100)])

		await new GetNearbyPOIsUseCase(repository).execute(ORIGIN)

		expect(await repository.getById('a')).not.toHaveProperty('distance')
	})
})
