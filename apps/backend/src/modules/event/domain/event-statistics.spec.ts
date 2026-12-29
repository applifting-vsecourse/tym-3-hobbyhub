import {
  eventStatisticsOf,
  STATISTICS_MAX_DAYS,
  statisticsDayOf,
} from './event-statistics';

const seats = { requested: 12, approved: 9, cancelled: 1 };
const now = new Date('2030-01-20T12:00:00Z');
const endAt = new Date('2030-01-25T20:00:00Z');

describe('statisticsDayOf', () => {
  it('reads the day in Prague, not in UTC', () => {
    expect(statisticsDayOf(new Date('2030-01-20T23:30:00Z'))).toBe(
      '2030-01-21',
    );
    expect(statisticsDayOf(new Date('2030-07-20T21:30:00Z'))).toBe(
      '2030-07-20',
    );
  });
});

describe('eventStatisticsOf', () => {
  it('fills the quiet days between the first open and today with 0', () => {
    const statistics = eventStatisticsOf(
      [
        { day: '2030-01-17', views: 4 },
        { day: '2030-01-19', views: 9 },
      ],
      seats,
      { endAt, now },
    );

    expect(statistics).toEqual({
      ...seats,
      views: 13,
      viewsSince: '2030-01-17',
      days: [
        { day: '2030-01-17', views: 4 },
        { day: '2030-01-18', views: 0 },
        { day: '2030-01-19', views: 9 },
        { day: '2030-01-20', views: 0 },
      ],
    });
  });

  it('shows the last days only, but counts every open', () => {
    const statistics = eventStatisticsOf(
      [
        { day: '2029-12-01', views: 100 },
        { day: '2030-01-20', views: 5 },
      ],
      seats,
      { endAt, now },
    );

    expect(statistics.views).toBe(105);
    expect(statistics.viewsSince).toBe('2029-12-01');
    expect(statistics.days).toHaveLength(STATISTICS_MAX_DAYS);
    expect(statistics.days[0]).toEqual({ day: '2030-01-07', views: 0 });
    expect(statistics.days[STATISTICS_MAX_DAYS - 1]).toEqual({
      day: '2030-01-20',
      views: 5,
    });
  });

  it('ends on the day the event ended', () => {
    const statistics = eventStatisticsOf(
      [{ day: '2030-01-09', views: 2 }],
      seats,
      { endAt: new Date('2030-01-10T20:00:00Z'), now },
    );

    expect(statistics.days).toEqual([
      { day: '2030-01-09', views: 2 },
      { day: '2030-01-10', views: 0 },
    ]);
  });

  it('has no days while nobody opened the event', () => {
    expect(eventStatisticsOf([], seats, { endAt, now })).toEqual({
      ...seats,
      views: 0,
      viewsSince: null,
      days: [],
    });
  });
});
