import { calculateDistanceInMeters } from '../distanceCalculator'

describe('calculateDistanceInMeters', () => {
	it('zwraca 0 dla tego samego punktu', () => {
		expect(calculateDistanceInMeters(54.352, 18.6466, 54.352, 18.6466)).toBe(0)
	})

	it('jeden stopień szerokości to ok. 111,19 km', () => {
		expect(calculateDistanceInMeters(0, 0, 1, 0)).toBeCloseTo(111194.93, 1)
	})

	it('jeden stopień długości na równiku to ok. 111,19 km', () => {
		expect(calculateDistanceInMeters(0, 0, 0, 1)).toBeCloseTo(111194.93, 1)
	})

	it('liczy realną odległość w Gdańsku (Fontanna Neptuna – Żuraw)', () => {
		const distance = calculateDistanceInMeters(54.34868, 18.6533, 54.3504, 18.6575)

		expect(distance).toBeCloseTo(332.67, 1)
	})

	it('liczy dłuższy dystans (Fontanna Neptuna – Westerplatte)', () => {
		const distance = calculateDistanceInMeters(54.34868, 18.6533, 54.4066, 18.667)

		expect(distance).toBeCloseTo(6501.24, 1)
	})

	it('jest symetryczna', () => {
		const forward = calculateDistanceInMeters(54.35, 18.65, 54.41, 18.57)
		const backward = calculateDistanceInMeters(54.41, 18.57, 54.35, 18.65)

		expect(forward).toBeCloseTo(backward, 6)
	})

	it('nie zaokrągla wyniku do pełnych metrów', () => {
		const distance = calculateDistanceInMeters(54, 18, 54.000224, 18)

		expect(Number.isInteger(distance)).toBe(false)
		expect(distance).toBeCloseTo(24.91, 2)
	})

	it('działa dla punktów antypodycznych (połowa obwodu Ziemi)', () => {
		expect(calculateDistanceInMeters(0, 0, 0, 180)).toBeCloseTo(20015086.8, 0)
	})

	it('działa przez południk 180° i przez równik', () => {
		const across = calculateDistanceInMeters(0.5, 179.5, -0.5, -179.5)
		const direct = calculateDistanceInMeters(0.5, 0, -0.5, 1)

		expect(across).toBeCloseTo(direct, 6)
	})
})
