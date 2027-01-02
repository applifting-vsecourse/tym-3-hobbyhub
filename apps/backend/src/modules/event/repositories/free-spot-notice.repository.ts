import { PrismaService } from '@/core/prisma/prisma.service';
import { WaitingFreeSpotNotice } from '@/modules/event/domain/free-spot-notice';
import { Injectable } from '@nestjs/common';

// The notices about a freed seat that wait for the end of the head start.
// Decides nothing; `freeSpotAudience` and the service do.
@Injectable()
export class FreeSpotNoticeRepository {
  constructor(private readonly prisma: PrismaService) {}

  // At most one per event: a seat that was taken and freed again starts the
  // wait over, so nobody hears twice.
  async schedule(notice: WaitingFreeSpotNotice, dueAt: Date): Promise<void> {
    const { eventId, skippedUserIds } = notice;
    await this.prisma.freeSpotNotice.upsert({
      where: { eventId },
      create: { eventId, dueAt, skippedUserIds },
      update: { dueAt, skippedUserIds },
    });
  }

  async cancel(eventId: string): Promise<void> {
    await this.prisma.freeSpotNotice.deleteMany({ where: { eventId } });
  }

  async getWaiting(
    eventId: string,
  ): Promise<(WaitingFreeSpotNotice & { dueAt: Date }) | null> {
    return this.prisma.freeSpotNotice.findUnique({ where: { eventId } });
  }

  async getWaitingOf(
    eventIds: readonly string[],
  ): Promise<(WaitingFreeSpotNotice & { dueAt: Date })[]> {
    if (eventIds.length === 0) return [];
    return this.prisma.freeSpotNotice.findMany({
      where: { eventId: { in: [...eventIds] } },
    });
  }

  // Takes the oldest notice that is due, or null. Deleting the row is the claim:
  // a second pass or a second instance skips it. One at a time, so a restart in
  // the middle leaves the others for the next pass.
  async takeNextDue(now: Date): Promise<WaitingFreeSpotNotice | null> {
    const [notice] = await this.prisma.$queryRaw<WaitingFreeSpotNotice[]>`
      DELETE FROM "free_spot_notice"
      WHERE "eventId" = (
        SELECT "eventId" FROM "free_spot_notice"
        WHERE "dueAt" <= ${now}
        ORDER BY "dueAt", "eventId"
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      )
      RETURNING "eventId", "skippedUserIds"`;
    return notice ?? null;
  }
}
