import {
  formatDistance,
  HIDDEN_POI_NAME,
  isPoiRevealed,
  REVEAL_RADIUS_METERS,
} from '../fogOfWar';

describe('isPoiRevealed', () => {
  it('odsłania obiekt dokładnie na granicy 25 m', () => {
    expect(isPoiRevealed(REVEAL_RADIUS_METERS, false)).toBe(true);
  });

  it('ukrywa obiekt tuż za granicą (25,01 m)', () => {
    expect(isPoiRevealed(25.01, false)).toBe(false);
  });

  it('ukrywa obiekt, gdy nie ma pozycji GPS', () => {
    expect(isPoiRevealed(null, false)).toBe(false);
  });

  it('odkryty obiekt jest zawsze widoczny, niezależnie od odległości', () => {
    expect(isPoiRevealed(null, true)).toBe(true);
    expect(isPoiRevealed(5000, true)).toBe(true);
  });

  it('ma czytelną etykietę ukrytego obiektu', () => {
    expect(HIDDEN_POI_NAME).toBe('Nieodkryte miejsce');
  });
});

describe('formatDistance', () => {
  it.each([
    [0, '0 m'],
    [24.6, '25 m'],
    [999.4, '999 m'],
    [1000, '1,0 km'],
    [1234, '1,2 km'],
  ])('%p m → %p', (meters, expected) => {
    expect(formatDistance(meters)).toBe(expected);
  });
});
