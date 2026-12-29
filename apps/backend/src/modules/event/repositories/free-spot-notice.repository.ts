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

  // Takes the notices that are due. Deleting the row is the claim: a second
  // pass or a second instance deletes nothing and gets nothing, and one that
  // was put off meanwhile (another `dueAt`) stays.
  async takeDue(now: Date): Promise<WaitingFreeSpotNotice[]> {
    const rows = await this.prisma.freeSpotNotice.findMany({
      where: { dueAt: { lte: now } },
      orderBy: { dueAt: 'asc' },
    });
    const taken: WaitingFreeSpotNotice[] = [];
    for (const { eventId, dueAt, skippedUserIds } of rows) {
      const { count } = await this.prisma.freeSpotNotice.deleteMany({
        where: { eventId, dueAt },
      });
      if (count === 1) taken.push({ eventId, skippedUserIds });
    }
    return taken;
  }
}
