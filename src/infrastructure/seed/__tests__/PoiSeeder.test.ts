import seedFile from '../../../../assets/data/pois-seed.json'
import { POICategory } from '../../../domain/entities/POI'
import { isInsideBoundingBox } from '../../../domain/utils/boundingBox'
import { GDANSK_BOUNDING_BOX, isValidCoordinates } from '../../../domain/utils/coordinates'
import { createFakeDb } from '../../../testing/fakeDB'
import { InMemoryPoiRepository, makePoi } from '../../../testing/factories'
import { getDb } from '../../db/Database'
import { parsePoiSeed, SEED_ID_PREFIXES, seedPoisIfNeeded } from '../PoiSeeder'

jest.mock('../../db/Database', () => ({ getDb: jest.fn() }))

const CATEGORIES: POICategory[] = ['MONUMENT', 'HISTORICAL', 'VIEWPOINT', 'NATURE', 'TOURISM']

const rawPoi = (overrides: Record<string, unknown> = {}) => ({
	id: 'p1',
	name: 'Dąb',
	description: 'Opis',
	category: 'NATURE',
	coordinates: { latitude: 54.35, longitude: 18.65 },
	xpReward: 10,
	createdAt: '2026-12-10T00:00:00.000Z',
	...overrides,
})

function mockDb(initialMeta: Record<string, string> = {}) {
	const db = createFakeDb(initialMeta)
	jest.mocked(getDb).mockResolvedValue(db as never)
	return db
}

describe('parsePoiSeed', () => {
	it('mapuje poprawny plik na obiekty POI', () => {
		const result = parsePoiSeed({ version: 'v1', pois: [rawPoi()] })

		expect(result.version).toBe('v1')
		expect(result.pois).toEqual([
			{
				id: 'p1',
				name: 'Dąb',
				description: 'Opis',
				category: 'NATURE',
				coordinates: { latitude: 54.35, longitude: 18.65 },
				xpReward: 10,
				createdAt: '2026-12-10T00:00:00.000Z',
			},
		])
	})

	it('przyjmuje pustą listę obiektów', () => {
		expect(parsePoiSeed({ version: 'v1', pois: [] }).pois).toEqual([])
	})

	it.each([
		['null', null],
		['tablica', []],
		['brak wersji', { pois: [] }],
		['wersja nie jest tekstem', { version: 1, pois: [] }],
		['pois nie jest tablicą', { version: 'v1', pois: {} }],
	])('odrzuca nieprawidłowy format pliku (%s)', (_name, json) => {
		expect(() => parsePoiSeed(json)).toThrow('Nieprawidłowy format pois-seed.json')
	})

	it.each([
		['nieznana kategoria', rawPoi({ category: 'PARK' })],
		['brak nazwy', rawPoi({ name: undefined })],
		['brak współrzędnych', rawPoi({ coordinates: undefined })],
		['współrzędna jako tekst', rawPoi({ coordinates: { latitude: '54', longitude: 18 } })],
		['XP jako tekst', rawPoi({ xpReward: '10' })],
		['wpis nie jest obiektem', 'pomnik'],
	])('odrzuca nieprawidłowy wpis (%s)', (_name, poi) => {
		expect(() => parsePoiSeed({ version: 'v1', pois: [poi] })).toThrow('Nieprawidłowy wpis w pois-seed.json')
	})
})

describe('seedPoisIfNeeded', () => {
	const seed = parsePoiSeed(seedFile)

	it('importuje wszystkie obiekty do pustej bazy i zapisuje wersję seeda', async () => {
		const db = mockDb()
		const repository = new InMemoryPoiRepository()

		const imported = await seedPoisIfNeeded(repository)

		expect(imported).toBe(seed.pois.length)
		expect(await repository.getAll()).toHaveLength(seed.pois.length)
		expect(db.meta.get('poi_seed_version')).toBe(seed.version)
	})

	it('nie importuje ponownie, gdy wersja seeda się zgadza', async () => {
		mockDb({ poi_seed_version: seed.version })
		const repository = new InMemoryPoiRepository()
		const saveMany = jest.spyOn(repository, 'saveMany')

		await expect(seedPoisIfNeeded(repository)).resolves.toBe(0)
		expect(saveMany).not.toHaveBeenCalled()
	})

	it('importuje ponownie, gdy wersja seeda się zmieniła', async () => {
		const db = mockDb({ poi_seed_version: 'stara-wersja' })
		const repository = new InMemoryPoiRepository()

		await expect(seedPoisIfNeeded(repository)).resolves.toBe(seed.pois.length)
		expect(db.meta.get('poi_seed_version')).toBe(seed.version)
	})

	it('kolejne wywołanie po imporcie jest idempotentne', async () => {
		mockDb()
		const repository = new InMemoryPoiRepository()

		await seedPoisIfNeeded(repository)

		await expect(seedPoisIfNeeded(repository)).resolves.toBe(0)
		expect(await repository.getAll()).toHaveLength(seed.pois.length)
	})

	it('zachowuje obiekty spoza seeda', async () => {
		mockDb()
		const repository = new InMemoryPoiRepository([makePoi({ id: 'wlasny' })])

		await seedPoisIfNeeded(repository)

		expect(await repository.getById('wlasny')).not.toBeNull()
	})

	it('usuwa nieaktualne POI seeda (także przy aktualnej wersji), zostawiając obiekty spoza seeda', async () => {
		const db = mockDb({ poi_seed_version: seed.version })
		const repository = new InMemoryPoiRepository()

		await seedPoisIfNeeded(repository)

		const deleteCall = db.runAsync.mock.calls.find(([sql]) => sql.startsWith('DELETE FROM pois'))
		expect(deleteCall).toBeDefined()
		const [sql, params] = deleteCall as [string, unknown[]]
		expect(sql).toContain('(id LIKE ? OR id LIKE ?) AND id NOT IN')
		expect(params.slice(0, SEED_ID_PREFIXES.length)).toEqual(SEED_ID_PREFIXES.map(prefix => `${prefix}%`))
		expect(params.slice(SEED_ID_PREFIXES.length)).toEqual(seed.pois.map(poi => poi.id))
	})

	it('nie zapisuje wersji, gdy import się nie powiódł', async () => {
		const db = mockDb()
		const repository = new InMemoryPoiRepository()
		jest.spyOn(repository, 'saveMany').mockRejectedValue(new Error('disk full'))

		await expect(seedPoisIfNeeded(repository)).rejects.toThrow('disk full')
		expect(db.meta.has('poi_seed_version')).toBe(false)
	})
})

describe('assets/data/pois-seed.json', () => {
	const { version, pois } = parsePoiSeed(seedFile)

	it('ma wersję będącą skrótem SHA-1 (12 znaków)', () => {
		expect(version).toMatch(/^[0-9a-f]{12}$/)
	})

	it('zawiera obiekty startowe', () => {
		expect(pois.length).toBeGreaterThan(0)
	})

	it('ma unikalne identyfikatory', () => {
		const ids = pois.map(poi => poi.id)

		expect(new Set(ids).size).toBe(ids.length)
	})

	it('identyfikatory mają postać pomnik-<numer> lub osm-<typ><id>', () => {
		for (const { id } of pois) {
			expect(id).toMatch(/^(pomnik-\d+(?:[/-]\d+)?|osm-[nwr]\d+)$/)
		}
	})

	it('każdy obiekt ma poprawne dane', () => {
		for (const poi of pois) {
			expect(poi.name.trim()).not.toBe('')
			expect(poi.description.trim()).not.toBe('')
			expect(CATEGORIES).toContain(poi.category)
			expect(poi.xpReward).toBeGreaterThan(0)
			expect(Number.isNaN(Date.parse(poi.createdAt))).toBe(false)
		}
	})

	it('wszystkie współrzędne są poprawne i leżą w obrębie Gdańska', () => {
		for (const { coordinates } of pois) {
			expect(isValidCoordinates(coordinates)).toBe(true)
			expect(isInsideBoundingBox(coordinates, GDANSK_BOUNDING_BOX)).toBe(true)
		}
	})

	it('opis zawiera numer pomnika z identyfikatora', () => {
		for (const { id, description } of pois.filter(poi => poi.id.startsWith('pomnik-'))) {
			expect(description).toContain(`nr ${id.replace('pomnik-', '')}.`)
		}
	})

	it('pomniki przyrody mają kategorię NATURE, a obiekty z OSM inną', () => {
		for (const { id, category } of pois) {
			expect(category === 'NATURE').toBe(id.startsWith('pomnik-'))
		}
	})
})
