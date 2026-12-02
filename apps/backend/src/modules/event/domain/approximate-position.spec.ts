import { approximatePosition } from './approximate-position';

const distanceM = (
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number => {
  const rad = (degrees: number): number => (degrees * Math.PI) / 180;
  const h =
    Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) *
      Math.cos(rad(b.latitude)) *
      Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
};

describe('approximatePosition', () => {
  // The Dress Prague, Václavské náměstí.
  const exact = { latitude: 50.083428, longitude: 14.42418 };

  it('moves the place to the middle of its grid cell', () => {
    expect(approximatePosition(exact.latitude, exact.longitude)).toEqual({
      latitude: 50.085,
      longitude: 14.429688,
      radiusM: 800,
    });
  });

  it('gives every place of one cell the same point', () => {
    const corner = approximatePosition(50.0801, 14.422);
    const otherCorner = approximatePosition(50.0899, 14.437);
    expect(corner).toEqual(otherCorner);
  });

  it('keeps the exact place inside the circle it draws', () => {
    const places = [
      exact,
      { latitude: 50.0801, longitude: 14.422 },
      { latitude: 50.0899, longitude: 14.437 },
      { latitude: 49.1951, longitude: 16.6068 },
      { latitude: -33.8688, longitude: 151.2093 },
      { latitude: 40.7128, longitude: -74.006 },
    ];
    for (const place of places) {
      const area = approximatePosition(place.latitude, place.longitude);
      expect(distanceM(area, place)).toBeLessThanOrEqual(area.radiusM);
    }
  });

  it('does not give the exact place away', () => {
    const area = approximatePosition(exact.latitude, exact.longitude);
    expect(distanceM(area, exact)).toBeGreaterThan(300);
  });
});
