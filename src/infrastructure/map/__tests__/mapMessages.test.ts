import { buildSetUserPositionScript, buildUpdateMarkersScript, parseMapMessage } from '../mapMessages'

describe('parseMapMessage', () => {
	it('rozpoznaje kliknięcie w obiekt', () => {
		expect(parseMapMessage('{"type":"POI_CLICK","id":"pomnik-121"}')).toEqual({
			type: 'POI_CLICK',
			id: 'pomnik-121',
		})
	})

	it('rozpoznaje gotowość mapy', () => {
		expect(parseMapMessage('{"type":"MAP_READY"}')).toEqual({ type: 'MAP_READY' })
	})

	it('ignoruje dodatkowe pola', () => {
		expect(parseMapMessage('{"type":"MAP_READY","extra":1}')).toEqual({
			type: 'MAP_READY',
		})
	})

	it.each([
		['niepoprawny JSON', '{type:'],
		['pusty tekst', ''],
		['liczba', '42'],
		['null', 'null'],
		['tablica', '[]'],
		['nieznany typ', '{"type":"UNKNOWN"}'],
		['brak typu', '{"id":"a"}'],
		['POI_CLICK bez id', '{"type":"POI_CLICK"}'],
		['POI_CLICK z pustym id', '{"type":"POI_CLICK","id":""}'],
		['POI_CLICK z id jako liczbą', '{"type":"POI_CLICK","id":7}'],
	])('zwraca null dla: %s', (_name, raw) => {
		expect(parseMapMessage(raw)).toBeNull()
	})
})

describe('buildUpdateMarkersScript', () => {
	it('buduje wywołanie window.updateMarkers z danymi w JSON', () => {
		const script = buildUpdateMarkersScript([{ id: 'a', name: 'Dąb', latitude: 54.35, longitude: 18.65 }])

		expect(script).toBe('window.updateMarkers([{"id":"a","name":"Dąb","latitude":54.35,"longitude":18.65}]); true;')
	})

	it('dla pustej listy czyści mapę', () => {
		expect(buildUpdateMarkersScript([])).toBe('window.updateMarkers([]); true;')
	})

	it('nie pozwala, by nazwa wyszła poza literał tekstowy', () => {
		const script = buildUpdateMarkersScript([{ id: 'a', name: 'x"); alert(1); ("', latitude: 1, longitude: 2 }])

		expect(script).toContain('\\"); alert(1); (\\"')
	})

	it('zabezpiecza znaki U+2028 i U+2029, które łamią skrypty JS', () => {
		const script = buildUpdateMarkersScript([{ id: 'a', name: 'a\u2028b\u2029c', latitude: 1, longitude: 2 }])

		expect(script).not.toMatch(/[\u2028\u2029]/)
		expect(script).toContain('a\\u2028b\\u2029c')
	})
})

describe('buildSetUserPositionScript', () => {
	it('buduje wywołanie window.setUserPosition bez śledzenia', () => {
		expect(buildSetUserPositionScript({ latitude: 54.35, longitude: 18.65 })).toBe(
			'window.setUserPosition(54.35, 18.65, false); true;',
		)
	})

	it('pozwala włączyć podążanie mapy za użytkownikiem', () => {
		expect(buildSetUserPositionScript({ latitude: 54.35, longitude: 18.65 }, true)).toBe(
			'window.setUserPosition(54.35, 18.65, true); true;',
		)
	})
})
