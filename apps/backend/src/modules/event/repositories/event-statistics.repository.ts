import { PrismaService } from '@/core/prisma/prisma.service';
import {
  ParticipationStatus,
  type Participation,
} from '@/generated/prisma/client';
import {
  DayViews,
  EventSeatCounts,
} from '@/modules/event/domain/event-statistics';
import { Injectable } from '@nestjs/common';

// Whoever has or had a seat; an invitation or a place among the substitutes
// is none.
const GOT_SEAT_STATUSES: Participation['status'][] = [
  ParticipationStatus.APPROVED,
  ParticipationStatus.ATTENDED,
  ParticipationStatus.NO_SHOW,
  ParticipationStatus.CANCELLED,
];

// The numbers behind the statistics of an event. Validates nothing: the
// service knows whose open counts and who may read them.
@Injectable()
export class EventStatisticsRepository {
  constructor(private readonly prisma: PrismaService) {}

  // One statement, so two opens at the same moment both count.
  async addView(eventId: string, day: string): Promise<void> {
    await this.prisma.$executeRaw`
      INSERT INTO "event_daily_views" ("eventId", "day", "views")
      VALUES (${eventId}, ${day}::date, 1)
      ON CONFLICT ("eventId", "day")
      DO UPDATE SET "views" = "event_daily_views"."views" + 1`;
  }

  async getDayViews(eventId: string): Promise<DayViews[]> {
    const rows = await this.prisma.eventDailyViews.findMany({
      where: { eventId },
      orderBy: { day: 'asc' },
      select: { day: true, views: true },
    });
    // A DATE comes back as its midnight in UTC.
    return rows.map(({ day, views }) => ({
      day: day.toISOString().slice(0, 10),
      views,
    }));
  }

  async getSeatCounts(eventId: string): Promise<EventSeatCounts> {
    const [requesters, approved, cancelled] = await Promise.all([
      // Someone who asked twice is one person.
      this.prisma.participationRequest.groupBy({
        by: ['userId'],
        where: { eventId },
      }),
      this.prisma.participation.count({
        where: { eventId, status: { in: GOT_SEAT_STATUSES } },
      }),
      this.prisma.participation.count({
        where: { eventId, status: ParticipationStatus.CANCELLED },
      }),
    ]);
    return { requested: requesters.length, approved, cancelled };
  }
}
