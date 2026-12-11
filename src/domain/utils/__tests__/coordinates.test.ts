import { GDANSK_BOUNDING_BOX, isValidCoordinates } from '../coordinates'
import { isInsideBoundingBox } from '../boundingBox'

describe('isValidCoordinates', () => {
	it.each([
		[0, 0],
		[54.352, 18.6466],
		[90, 180],
		[-90, -180],
	])('(%p, %p) są poprawne', (latitude, longitude) => {
		expect(isValidCoordinates({ latitude, longitude })).toBe(true)
	})

	it.each([
		[90.0001, 0],
		[-90.0001, 0],
		[0, 180.0001],
		[0, -180.0001],
		[NaN, 18],
		[54, NaN],
		[Infinity, 18],
		[54, -Infinity],
	])('(%p, %p) są niepoprawne', (latitude, longitude) => {
		expect(isValidCoordinates({ latitude, longitude })).toBe(false)
	})
})

describe('GDANSK_BOUNDING_BOX', () => {
	it.each([
		['Żuraw', 54.3504, 18.6575],
		['Westerplatte', 54.4066, 18.667],
		['Oliwa', 54.4105, 18.5575],
	])('obejmuje %s', (_name, latitude, longitude) => {
		expect(isInsideBoundingBox({ latitude, longitude }, GDANSK_BOUNDING_BOX)).toBe(true)
	})

	it.each([
		['Warszawa', 52.2297, 21.0122],
		['Gdynia, daleko na północ', 54.6, 18.5],
	])('nie obejmuje: %s', (_name, latitude, longitude) => {
		expect(isInsideBoundingBox({ latitude, longitude }, GDANSK_BOUNDING_BOX)).toBe(false)
	})
})
