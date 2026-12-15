import { pragueDay } from './legal-document';

describe('pragueDay', () => {
  it.each([
    ['in winter, an hour before UTC', '2026-12-31T23:00:00Z', '2027-01-01'],
    ['in summer, two hours before UTC', '2026-06-30T22:00:00Z', '2026-07-01'],
    ['still the old day just before', '2026-12-31T22:59:59Z', '2026-12-31'],
  ])('starts a day at midnight in Prague: %s', (_name, at, day) => {
    expect(pragueDay(new Date(at))).toBe(day);
  });
});
