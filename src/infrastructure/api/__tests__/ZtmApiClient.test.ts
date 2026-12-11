import { parseDepartures, parseDisruptions, parseStops } from '../ZtmApiClient';

describe('parseDisruptions (displayMessages)', () => {
  const message = (overrides: Record<string, unknown> = {}) => ({
    displayCode: 804,
    displayName: 'Sucharskiego',
    messagePart1: 'PRZYSTANEK NIEOBSŁUGIWANY',
    messagePart2: '',
    startDate: '2026-01-12 08:14:00',
    endDate: '2026-12-31 23:59:00',
    msgType: 1,
    ...overrides,
  });

  it('łączy ten sam komunikat z kilku tablic w jeden wpis z listą przystanków', () => {
    const result = parseDisruptions({
      lastUpdate: '2026-12-10 19:13:09',
      displaysMsg: [message(), message({ displayCode: 805, displayName: 'Nowy Port' })],
    });

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      title: 'PRZYSTANEK NIEOBSŁUGIWANY',
      body: 'Przystanki: Nowy Port, Sucharskiego',
      validFrom: '2026-01-12 08:14:00',
      validTo: '2026-12-31 23:59:00',
    });
  });

  it('pomija puste komunikaty i nieprawidłowe wpisy', () => {
    const result = parseDisruptions({
      displaysMsg: [message({ messagePart1: '', messagePart2: '' }), 'tekst', null],
    });
    expect(result).toEqual([]);
  });

  it('odrzuca nieprawidłowy format odpowiedzi', () => {
    expect(() => parseDisruptions({ results: [] })).toThrow('displayMessages');
  });
});

describe('parseDepartures', () => {
  it('używa czasu rozkładowego, gdy brak czasu szacowanego', () => {
    const result = parseDepartures({
      departures: [
        {
          routeShortName: '106',
          headsign: 'Muzeum Westerplatte',
          estimatedTime: '2026-12-10T20:58:45Z',
          delayInSeconds: 165,
        },
        {
          routeId: 5,
          headsign: 'Oliwa',
          theoreticalTime: '2026-12-10T21:00:00Z',
          delayInSeconds: null,
        },
      ],
    });
    expect(result).toEqual([
      {
        line: '106',
        headsign: 'Muzeum Westerplatte',
        estimatedTime: '2026-12-10T20:58:45Z',
        delayInSeconds: 165,
      },
      { line: '5', headsign: 'Oliwa', estimatedTime: '2026-12-10T21:00:00Z', delayInSeconds: null },
    ]);
  });
});

describe('parseStops', () => {
  it('bierze najnowszą datę i pomija zajezdnie', () => {
    const stop = {
      stopId: 1,
      stopName: 'Stary',
      stopCode: '01',
      stopLat: 54.3,
      stopLon: 18.6,
      virtual: 0,
      nonpassenger: 0,
      depot: 0,
    };
    const result = parseStops({
      '2026-12-08': { stops: [stop] },
      '2026-12-09': {
        stops: [
          { ...stop, stopId: 2, stopName: 'Kameliowa', stopCode: '02' },
          { ...stop, stopId: 3, stopName: 'Zajezdnia', depot: 1 },
        ],
      },
    });
    expect(result).toEqual([
      { stopId: 2, name: 'Kameliowa 02', coordinates: { latitude: 54.3, longitude: 18.6 } },
    ]);
  });
});
