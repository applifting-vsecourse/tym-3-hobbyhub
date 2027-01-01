import { PrismaService } from '@/core/prisma/prisma.service';
import { EventStatus, Prisma } from '@/generated/prisma/client';
import {
  ADMIN_USER_EVENTS_LIMIT,
  AdminEventDetail,
  AdminEventListItem,
  AdminUserEvents,
  Event,
} from '@/modules/event/domain/event';
import { isToppedAt } from '@/modules/event/domain/event-topping';
import {
  ADMIN_PAGE_SIZE,
  AdminListQuery,
  AdminPage,
} from '@/shared/admin-auth/domain/administration';
import { recordAuditLogEntry } from '@/shared/audit-log/audit-log';
import { Injectable } from '@nestjs/common';
import { include, mapPrismaEventToDomain } from './event.mapper';

// An event row as the administration lists it.
const adminListSelect = {
  id: true,
  title: true,
  status: true,
  visibility: true,
  isHidden: true,
  startAt: true,
  createdAt: true,
  activity: { select: { name: true } },
  organizer: { select: { id: true, name: true } },
  group: { select: { id: true, name: true } },
} as const satisfies Prisma.EventSelect;

const mapAdminListItem = (
  row: Prisma.EventGetPayload<{ select: typeof adminListSelect }>,
): AdminEventListItem => ({
  id: row.id,
  title: row.title,
  status: row.status,
  visibility: row.visibility,
  isHidden: row.isHidden,
  startAt: row.startAt,
  createdAt: row.createdAt,
  activityName: row.activity.name,
  organizer: row.organizer,
  group: row.group,
});

@Injectable()
export class EventAdministrationRepository {
  constructor(private readonly prisma: PrismaService) {}

  // ADR-0022: an administrator hides an event, or brings it back, and
  // the audit log records it in the same transaction. Matches only an event
  // in the expected state, so two administrators at once cannot both act.
  async setHidden(
    id: string,
    change:
      | { kind: 'HIDE'; adminId: string; reason: string; at: Date }
      | { kind: 'RESTORE'; adminId: string },
  ): Promise<Event | null> {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.event.updateMany({
        where:
          change.kind === 'HIDE'
            ? { id, isHidden: false, status: { not: EventStatus.DRAFT } }
            : { id, isHidden: true },
        data:
          change.kind === 'HIDE'
            ? {
                isHidden: true,
                hiddenAt: change.at,
                hiddenReason: change.reason,
                hiddenById: change.adminId,
              }
            : {
                isHidden: false,
                hiddenAt: null,
                hiddenReason: null,
                hiddenById: null,
              },
      });
      if (count === 0) return null;
      await recordAuditLogEntry(tx, {
        adminId: change.adminId,
        action: change.kind === 'HIDE' ? 'EVENT_HIDDEN' : 'EVENT_RESTORED',
        targetType: 'EVENT',
        targetId: id,
        description: change.kind === 'HIDE' ? change.reason : undefined,
      });
      const event = await tx.event.findUniqueOrThrow({
        where: { id },
        include,
      });
      return mapPrismaEventToDomain(event);
    });
  }

  // The newest events a person organizes or holds a seat on.
  async getUserEventsForAdministration(
    userId: string,
  ): Promise<AdminUserEvents> {
    const [organized, participations] = await Promise.all([
      this.prisma.event.findMany({
        where: {
          OR: [
            { organizerId: userId },
            { coOrganizers: { some: { id: userId } } },
          ],
        },
        select: adminListSelect,
        orderBy: [{ startAt: 'desc' }, { id: 'asc' }],
        take: ADMIN_USER_EVENTS_LIMIT,
      }),
      this.prisma.participation.findMany({
        where: { userId },
        select: { status: true, event: { select: adminListSelect } },
        orderBy: [{ event: { startAt: 'desc' } }, { id: 'asc' }],
        take: ADMIN_USER_EVENTS_LIMIT,
      }),
    ]);
    return {
      organized: organized.map(mapAdminListItem),
      participations: participations.map((row) => ({
        ...mapAdminListItem(row.event),
        participationStatus: row.status,
      })),
    };
  }

  // Every event for the administration, newest first, by title.
  async listForAdministration(
    query: AdminListQuery,
  ): Promise<AdminPage<AdminEventListItem>> {
    const where: Prisma.EventWhereInput = query.search
      ? { title: { contains: query.search, mode: 'insensitive' } }
      : {};
    const [rows, total] = await Promise.all([
      this.prisma.event.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: query.offset,
        take: ADMIN_PAGE_SIZE,
        select: adminListSelect,
      }),
      this.prisma.event.count({ where }),
    ]);
    return { total, items: rows.map(mapAdminListItem) };
  }

  // The whole event with who runs it and who is on it, for the
  // administration. Hidden and draft events too.
  async getAdministrationDetail(
    id: string,
    now: Date = new Date(),
  ): Promise<AdminEventDetail | null> {
    const row = await this.prisma.event.findUnique({
      where: { id },
      include: {
        ...include,
        organizer: { select: { id: true, name: true, email: true } },
        group: { select: { id: true, name: true } },
        hiddenBy: { select: { id: true, name: true } },
        topping: {
          select: {
            createdAt: true,
            paymentId: true,
            user: { select: { id: true, name: true } },
          },
        },
        participations: {
          select: {
            userId: true,
            status: true,
            waitlistPosition: true,
            user: { select: { name: true } },
          },
          orderBy: [
            { status: 'asc' },
            { waitlistPosition: 'asc' },
            { id: 'asc' },
          ],
        },
      },
    });
    if (!row) return null;
    return {
      event: mapPrismaEventToDomain(row),
      isHidden: row.isHidden,
      hiddenAt: row.hiddenAt,
      hiddenBy: row.hiddenBy,
      organizer: row.organizer,
      group: row.group,
      topping: row.topping && {
        toppedAt: row.topping.createdAt,
        toppedBy: row.topping.user,
        isActive: isToppedAt(
          {
            status: row.status,
            startAt: row.startAt,
            toppedAt: row.topping.createdAt,
          },
          now,
        ),
        isPaid: row.topping.paymentId !== null,
      },
      participants: row.participations.map((participation) => ({
        userId: participation.userId,
        name: participation.user.name,
        status: participation.status,
        waitlistPosition: participation.waitlistPosition,
      })),
    };
  }
}
