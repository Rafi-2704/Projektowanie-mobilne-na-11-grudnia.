import { calculateDistanceInMeters } from '../distanceCalculator'
import { createBoundingBox, isInsideBoundingBox } from '../boundingBox'

const GDANSK = { latitude: 54.352, longitude: 18.6466 }

describe('createBoundingBox', () => {
	it('jest symetryczny względem środka', () => {
		const box = createBoundingBox(GDANSK, 500)

		expect(GDANSK.latitude - box.minLat).toBeCloseTo(box.maxLat - GDANSK.latitude, 9)
		expect(GDANSK.longitude - box.minLng).toBeCloseTo(box.maxLng - GDANSK.longitude, 9)
	})

	it('promień 0 daje pudełko zredukowane do punktu', () => {
		const box = createBoundingBox(GDANSK, 0)

		expect(box).toEqual({
			minLat: GDANSK.latitude,
			maxLat: GDANSK.latitude,
			minLng: GDANSK.longitude,
			maxLng: GDANSK.longitude,
		})
	})

	it('rośnie proporcjonalnie do promienia', () => {
		const small = createBoundingBox(GDANSK, 100)
		const big = createBoundingBox(GDANSK, 200)

		expect(big.maxLat - big.minLat).toBeCloseTo(2 * (small.maxLat - small.minLat), 9)
	})

	it('boki pudełka leżą dokładnie w odległości promienia (północ i wschód)', () => {
		const radius = 1000
		const box = createBoundingBox(GDANSK, radius)

		const north = calculateDistanceInMeters(GDANSK.latitude, GDANSK.longitude, box.maxLat, GDANSK.longitude)
		const east = calculateDistanceInMeters(GDANSK.latitude, GDANSK.longitude, GDANSK.latitude, box.maxLng)

		expect(north).toBeCloseTo(radius, -1)
		expect(east).toBeCloseTo(radius, -1)
	})

	it('na wyższej szerokości geograficznej jest szersze w stopniach długości', () => {
		const equator = createBoundingBox({ latitude: 0, longitude: 0 }, 1000)
		const gdansk = createBoundingBox(GDANSK, 1000)

		expect(gdansk.maxLng - gdansk.minLng).toBeGreaterThan(equator.maxLng - equator.minLng)
	})

	it('rzuca błąd dla ujemnego promienia', () => {
		expect(() => createBoundingBox(GDANSK, -1)).toThrow('Promień nie może być ujemny.')
	})
})

describe('isInsideBoundingBox', () => {
	const box = { minLat: 54, maxLat: 55, minLng: 18, maxLng: 19 }

	it('punkt w środku jest w pudełku', () => {
		expect(isInsideBoundingBox({ latitude: 54.5, longitude: 18.5 }, box)).toBe(true)
	})

	it.each([
		['dolna krawędź', 54, 18.5],
		['górna krawędź', 55, 18.5],
		['lewa krawędź', 54.5, 18],
		['prawa krawędź', 54.5, 19],
		['narożnik', 54, 18],
	])('punkt na granicy (%s) należy do pudełka', (_name, latitude, longitude) => {
		expect(isInsideBoundingBox({ latitude, longitude }, box)).toBe(true)
	})

	it.each([
		['poniżej', 53.999999, 18.5],
		['powyżej', 55.000001, 18.5],
		['na zachód', 54.5, 17.999999],
		['na wschód', 54.5, 19.000001],
	])('punkt tuż za granicą (%s) jest poza pudełkiem', (_name, latitude, longitude) => {
		expect(isInsideBoundingBox({ latitude, longitude }, box)).toBe(false)
	})
})
