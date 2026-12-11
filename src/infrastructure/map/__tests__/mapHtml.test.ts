import { DEFAULT_MAP_OPTIONS, buildMapHtml, mapHtml } from '../mapHtml'
import { LEAFLET_JS } from '../leafletAssets'

describe('mapHtml', () => {
	it('jest kompletnym dokumentem HTML', () => {
		expect(mapHtml.startsWith('<!DOCTYPE html>')).toBe(true)
		expect(mapHtml).toContain('<div id="map"></div>')
		expect(mapHtml.trimEnd().endsWith('</html>')).toBe(true)
	})

	it('zawiera Leaflet w treści strony (bez pobierania z internetu)', () => {
		expect(mapHtml).toContain(LEAFLET_JS)
		expect(mapHtml).not.toMatch(/<script[^>]*\ssrc=/i)
		expect(mapHtml).not.toMatch(/<link[^>]*rel=["']stylesheet/i)
		expect(mapHtml).not.toContain('unpkg.com')
	})

	it('jedynym zasobem z sieci w kodzie aplikacji są kafelki OpenStreetMap', () => {
		const appPart = mapHtml.slice(mapHtml.indexOf(LEAFLET_JS) + LEAFLET_JS.length)
		const urls = appPart.match(/https?:\/\/[^\s'"<>)]+/g) ?? []

		expect(urls).toEqual(['https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'])
	})

	it('udostępnia funkcje wywoływane z React Native', () => {
		expect(mapHtml).toContain('window.updateMarkers = function')
		expect(mapHtml).toContain('window.setUserPosition = function')
	})

	it('wysyła do aplikacji zdarzenia MAP_READY i POI_CLICK', () => {
		expect(mapHtml).toContain("type: 'MAP_READY'")
		expect(mapHtml).toContain("type: 'POI_CLICK'")
		expect(mapHtml).toContain('window.ReactNativeWebView.postMessage')
	})

	it('używa markerów wektorowych (domyślna ikona Leaflet wymaga plików PNG)', () => {
		expect(mapHtml).toContain('L.circleMarker')
		expect(mapHtml).not.toContain('L.marker(')
	})

	it('wstawia nazwę obiektu jako tekst, a nie HTML', () => {
		expect(mapHtml).toContain('label.textContent = point.name')
	})
})

describe('buildMapHtml', () => {
	it('osadza środek, zoom i promień odkrywania z opcji', () => {
		const html = buildMapHtml({
			center: { latitude: 50.5, longitude: 19.5 },
			zoom: 11,
			discoveryRadiusMeters: 40,
		})

		expect(html).toContain('"center":{"latitude":50.5,"longitude":19.5},"zoom":11,"discoveryRadiusMeters":40')
	})

	it('domyślnie centruje mapę na Gdańsku z promieniem 25 m', () => {
		expect(DEFAULT_MAP_OPTIONS).toEqual({
			center: { latitude: 54.352, longitude: 18.6466 },
			zoom: 14,
			discoveryRadiusMeters: 25,
		})
	})

	it('nie pozwala, by opcje zamknęły znacznik <script>', () => {
		const html = buildMapHtml({
			...DEFAULT_MAP_OPTIONS,
			center: { latitude: '</script><b>' as unknown as number, longitude: 0 },
		})

		expect(html).toContain('\\u003c/script>')
		expect(html).not.toContain('"latitude":"</script>')
	})
})
