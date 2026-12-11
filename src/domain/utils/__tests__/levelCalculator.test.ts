import { calculateLevel, XP_PER_LEVEL } from '../levelCalculator'

describe('calculateLevel', () => {
	it('co XP_PER_LEVEL punktów XP gracz awansuje o jeden poziom', () => {
		expect(XP_PER_LEVEL).toBe(100)
	})

	it.each([
		[0, 1],
		[1, 1],
		[99, 1],
		[100, 2],
		[199, 2],
		[200, 3],
		[999, 10],
		[1000, 11],
		[10000, 101],
	])('%i XP -> poziom %i', (xp, level) => {
		expect(calculateLevel(xp)).toBe(level)
	})

	it('ułamkowe XP nie przeskakuje progu', () => {
		expect(calculateLevel(99.99)).toBe(1)
		expect(calculateLevel(100.5)).toBe(2)
	})

	it.each([[-1], [-0.01], [NaN], [Infinity], [-Infinity]])('odrzuca nieprawidłową liczbę XP (%p)', xp => {
		expect(() => calculateLevel(xp)).toThrow('XP musi być nieujemną liczbą.')
	})
})
