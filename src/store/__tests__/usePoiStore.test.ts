import { IPoiRepository } from '../../domain/repositories/IPoiRepository'
import { makePoi } from '../../testing/factories'
import { usePoiStore } from '../usePoiStore'

function makeRepository(save: IPoiRepository['save']): jest.Mocked<IPoiRepository> {
	return {
		getAll: jest.fn(),
		getById: jest.fn(),
		save: save as jest.Mocked<IPoiRepository>['save'],
		saveMany: jest.fn(),
		findInBoundingBox: jest.fn(),
	}
}

describe('usePoiStore', () => {
	beforeEach(() => {
		usePoiStore.setState({ pois: [], loading: false })
	})

	it('startuje z pustą listą obiektów', () => {
		expect(usePoiStore.getState().pois).toEqual([])
		expect(usePoiStore.getState().loading).toBe(false)
	})

	it('setPois podmienia całą listę', () => {
		const pois = [makePoi({ id: 'a' }), makePoi({ id: 'b' })]

		usePoiStore.getState().setPois(pois)

		expect(usePoiStore.getState().pois).toEqual(pois)
	})

	it('setPois zastępuje poprzednią zawartość, a nie dopisuje do niej', () => {
		usePoiStore.getState().setPois([makePoi({ id: 'stary' })])

		usePoiStore.getState().setPois([makePoi({ id: 'nowy' })])

		expect(usePoiStore.getState().pois.map(p => p.id)).toEqual(['nowy'])
	})

	describe('addPoiOptimistic', () => {
		it('dodaje obiekt od razu, jeszcze przed zakończeniem zapisu', async () => {
			let finishSave!: () => void
			const save = jest.fn(() => new Promise<void>(resolve => (finishSave = resolve)))
			const poi = makePoi({ id: 'nowy' })

			const pending = usePoiStore.getState().addPoiOptimistic(poi, makeRepository(save))

			expect(usePoiStore.getState().pois).toEqual([poi])

			finishSave()
			await expect(pending).resolves.toBe(true)
		})

		it('dopisuje nowy obiekt na początek listy', async () => {
			usePoiStore.getState().setPois([makePoi({ id: 'stary' })])

			await usePoiStore
				.getState()
				.addPoiOptimistic(makePoi({ id: 'nowy' }), makeRepository(jest.fn().mockResolvedValue(undefined)))

			expect(usePoiStore.getState().pois.map(p => p.id)).toEqual(['nowy', 'stary'])
		})

		it('zapisuje obiekt w repozytorium', async () => {
			const save = jest.fn().mockResolvedValue(undefined)
			const poi = makePoi({ id: 'nowy' })

			await usePoiStore.getState().addPoiOptimistic(poi, makeRepository(save))

			expect(save).toHaveBeenCalledWith(poi)
		})

		it('cofa zmianę i zwraca false, gdy zapis się nie powiedzie', async () => {
			const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined)
			usePoiStore.getState().setPois([makePoi({ id: 'stary' })])

			const result = await usePoiStore
				.getState()
				.addPoiOptimistic(makePoi({ id: 'nowy' }), makeRepository(jest.fn().mockRejectedValue(new Error('disk full'))))

			expect(result).toBe(false)
			expect(usePoiStore.getState().pois.map(p => p.id)).toEqual(['stary'])
			expect(consoleError).toHaveBeenCalled()

			consoleError.mockRestore()
		})

		it('cofając zmianę, nie usuwa innych obiektów dodanych w międzyczasie', async () => {
			const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined)
			let failSave!: (error: Error) => void
			const save = jest.fn(() => new Promise<void>((_resolve, reject) => (failSave = reject)))

			const pending = usePoiStore.getState().addPoiOptimistic(makePoi({ id: 'nieudany' }), makeRepository(save))
			usePoiStore.getState().setPois([makePoi({ id: 'nieudany' }), makePoi({ id: 'inny' })])

			failSave(new Error('disk full'))
			await pending

			expect(usePoiStore.getState().pois.map(p => p.id)).toEqual(['inny'])
			consoleError.mockRestore()
		})
	})
})
