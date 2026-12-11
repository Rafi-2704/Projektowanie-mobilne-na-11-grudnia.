import * as Location from 'expo-location'

import { LocationPermissionError } from '../../../domain/errors/LocationPermissionError'
import { ExpoLocationService } from '../../location/ExpoLocationService'

jest.mock('expo-location', () => ({
	Accuracy: { Balanced: 3, High: 4 },
	requestForegroundPermissionsAsync: jest.fn(),
	getCurrentPositionAsync: jest.fn(),
	watchPositionAsync: jest.fn(),
}))

const mocked = jest.mocked(Location)

const gpsFix = (latitude: number, longitude: number) => ({ coords: { latitude, longitude } }) as Location.LocationObject

function grant(granted: boolean) {
	mocked.requestForegroundPermissionsAsync.mockResolvedValue({
		status: granted ? 'granted' : 'denied',
	} as Location.LocationPermissionResponse)
}

describe('ExpoLocationService', () => {
	beforeEach(() => {
		jest.clearAllMocks()
	})

	describe('requestPermissions', () => {
		it('zwraca true, gdy użytkownik wyraził zgodę', async () => {
			grant(true)

			await expect(new ExpoLocationService().requestPermissions()).resolves.toBe(true)
		})

		it('zwraca false, gdy użytkownik odmówił', async () => {
			grant(false)

			await expect(new ExpoLocationService().requestPermissions()).resolves.toBe(false)
		})
	})

	describe('getCurrentPosition', () => {
		it('zwraca współrzędne z odczytu GPS', async () => {
			grant(true)
			mocked.getCurrentPositionAsync.mockResolvedValue(gpsFix(54.35, 18.65))

			await expect(new ExpoLocationService().getCurrentPosition()).resolves.toEqual({
				latitude: 54.35,
				longitude: 18.65,
			})
		})

		it('prosi o najwyższą dokładność (promień odkrywania to 25 m)', async () => {
			grant(true)
			mocked.getCurrentPositionAsync.mockResolvedValue(gpsFix(54, 18))

			await new ExpoLocationService().getCurrentPosition()

			expect(mocked.getCurrentPositionAsync).toHaveBeenCalledWith({
				accuracy: Location.Accuracy.High,
			})
		})

		it('rzuca LocationPermissionError bez zgody i nie uruchamia GPS', async () => {
			grant(false)

			await expect(new ExpoLocationService().getCurrentPosition()).rejects.toBeInstanceOf(LocationPermissionError)
			expect(mocked.getCurrentPositionAsync).not.toHaveBeenCalled()
		})
	})

	describe('watchPosition', () => {
		function setupWatch() {
			const remove = jest.fn()
			let onPosition!: (position: Location.LocationObject) => void
			let onFailure!: (reason: string) => void
			mocked.watchPositionAsync.mockImplementation(async (_options, callback, errorHandler) => {
				onPosition = callback
				onFailure = errorHandler as (reason: string) => void
				return { remove }
			})
			return {
				remove,
				emit: (position: Location.LocationObject) => onPosition(position),
				fail: (reason: string) => onFailure(reason),
			}
		}

		it('przekazuje kolejne pozycje jako współrzędne', async () => {
			const watch = setupWatch()
			const onUpdate = jest.fn()
			grant(true)

			await new ExpoLocationService().watchPosition(onUpdate)
			watch.emit(gpsFix(54.35, 18.65))
			watch.emit(gpsFix(54.36, 18.66))

			expect(onUpdate).toHaveBeenNthCalledWith(1, { latitude: 54.35, longitude: 18.65 })
			expect(onUpdate).toHaveBeenNthCalledWith(2, { latitude: 54.36, longitude: 18.66 })
		})

		it('zamienia komunikat błędu GPS na obiekt Error', async () => {
			const watch = setupWatch()
			const onError = jest.fn()
			grant(true)

			await new ExpoLocationService().watchPosition(jest.fn(), onError)
			watch.fail('Utracono sygnał')

			expect(onError).toHaveBeenCalledWith(new Error('Utracono sygnał'))
		})

		it('nie zawiesza się na błędzie, gdy nie podano obsługi błędu', async () => {
			const watch = setupWatch()
			grant(true)

			await new ExpoLocationService().watchPosition(jest.fn())

			expect(() => watch.fail('Utracono sygnał')).not.toThrow()
		})

		it('zwrócona funkcja zatrzymuje śledzenie', async () => {
			const watch = setupWatch()
			grant(true)

			const stop = await new ExpoLocationService().watchPosition(jest.fn())
			expect(watch.remove).not.toHaveBeenCalled()
			stop()

			expect(watch.remove).toHaveBeenCalledTimes(1)
		})

		it('śledzi z wysoką dokładnością i ograniczeniem częstotliwości (bateria)', async () => {
			setupWatch()
			grant(true)

			await new ExpoLocationService().watchPosition(jest.fn())

			expect(mocked.watchPositionAsync).toHaveBeenCalledWith(
				expect.objectContaining({
					accuracy: Location.Accuracy.High,
					distanceInterval: 2,
					timeInterval: 1000,
				}),
				expect.any(Function),
				expect.any(Function),
			)
		})
	})
})
