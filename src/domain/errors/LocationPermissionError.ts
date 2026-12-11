export class LocationPermissionError extends Error {
  constructor(message = 'Brak uprawnień do lokalizacji.') {
    super(message);
    this.name = 'LocationPermissionError';

    Object.setPrototypeOf(this, LocationPermissionError.prototype);
  }
}