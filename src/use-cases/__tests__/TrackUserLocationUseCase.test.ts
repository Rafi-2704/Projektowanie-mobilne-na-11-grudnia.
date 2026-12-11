import { LocationPermissionError } from '../../domain/errors/LocationPermissionError';
import { makeLocationService } from '../../testing/factories';
import { TrackUserLocationUseCase } from '../TrackUserLocationUseCase';

describe('TrackUserLocationUseCase', () => {
  it('po uzyskaniu zgody uruchamia śledzenie i zwraca funkcję zatrzymującą', async () => {
    const location = makeLocationService();
    const stop = jest.fn();
    location.watchPosition.mockResolvedValue(stop);
    const onUpdate = jest.fn();
    const onError = jest.fn();

    const result = await new TrackUserLocationUseCase(location).execute(onUpdate, onError);

    expect(location.watchPosition).toHaveBeenCalledWith(onUpdate, onError);
    expect(result).toBe(stop);
  });

  it('bez zgody na lokalizację rzuca LocationPermissionError i nie śledzi pozycji', async () => {
    const location = makeLocationService();
    location.requestPermissions.mockResolvedValue(false);

    await expect(new TrackUserLocationUseCase(location).execute(jest.fn())).rejects.toBeInstanceOf(
      LocationPermissionError,
    );
    expect(location.watchPosition).not.toHaveBeenCalled();
  });
});
