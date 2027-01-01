import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import {
  NewNotification,
  Notification,
  NotificationFilter,
  NotificationKind,
  NotificationPage,
  NotificationPayload,
  NotificationType,
  notificationTypesOf,
  Page,
} from '@/modules/notification/domain/notification';
import { NotificationForEmail } from '@/modules/notification/domain/notification-email';
import { Injectable } from '@nestjs/common';

// The rows the text is made of, besides the notification itself. Only public
// names come along (visibility matrix).
const include = {
  actor: { select: { id: true, name: true } },
  event: { select: { id: true, title: true } },
  group: { select: { id: true, name: true } },
  friendRequest: { select: { id: true, status: true } },
} as const satisfies Prisma.NotificationInclude;

type NotificationRow = Prisma.NotificationGetPayload<{
  include: typeof include;
}>;

// ADR-0022: what people blocked from the recipient caused does not
// exist for them. A notification without an actor stays (`NOT IN` alone
// would drop it with the NULL).
const notCausedBy = (
  hiddenActorIds: string[],
): Prisma.NotificationWhereInput =>
  hiddenActorIds.length > 0
    ? { OR: [{ actorId: null }, { actorId: { notIn: hiddenActorIds } }] }
    : {};

// The column is JSON; anything that is not an object is treated as empty.
const payloadOf = (value: Prisma.JsonValue): NotificationPayload =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as NotificationPayload)
    : {};

const mapToDomain = (row: NotificationRow): Notification => ({
  id: row.id,
  type: row.type,
  payload: payloadOf(row.payload),
  createdAt: row.createdAt,
  readAt: row.readAt,
  recipientId: row.recipientId,
  actor: row.actor,
  event: row.event,
  group: row.group,
  friendRequest: row.friendRequest,
});

// A kind is the set of its types; without one, every type.
const whereKind = (kind?: NotificationKind): Prisma.NotificationWhereInput =>
  kind === undefined ? {} : { type: { in: [...notificationTypesOf(kind)] } };

@Injectable()
export class NotificationRepository {
  constructor(private readonly prisma: PrismaService) {}

  // One row per recipient, all in one write. Returns the ids of the rows, for
  // the e-mails made of them.
  async createForRecipients(data: NewNotification): Promise<string[]> {
    if (data.recipientIds.length === 0) return [];
    const rows = await this.prisma.notification.createManyAndReturn({
      data: data.recipientIds.map((recipientId) => ({
        recipientId,
        type: data.type,
        actorId: data.actorId,
        eventId: data.eventId ?? null,
        groupId: data.groupId ?? null,
        friendRequestId: data.friendRequestId ?? null,
        payload: (data.payload ?? {}) as Prisma.InputJsonObject,
      })),
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  // The notifications with what their e-mail needs besides the text:
  // the recipient's own address, and whether they have verified it.
  async findForEmail(ids: readonly string[]): Promise<NotificationForEmail[]> {
    if (ids.length === 0) return [];
    const rows = await this.prisma.notification.findMany({
      where: { id: { in: [...ids] } },
      include: {
        ...include,
        recipient: {
          select: {
            email: true,
            emailVerified: true,
            disabledNotifications: true,
          },
        },
      },
    });
    return rows.map((row) => ({
      ...mapToDomain(row),
      recipient: row.recipient,
    }));
  }

  // The types the user gets no e-mail about.
  async disabledTypesOf(userId: string): Promise<NotificationType[]> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { disabledNotifications: true },
    });
    return user.disabledNotifications;
  }

  // Everyone who gets no e-mail about any of these types.
  async userIdsWithDisabled(
    types: readonly NotificationType[],
  ): Promise<string[]> {
    const users = await this.prisma.user.findMany({
      where: { disabledNotifications: { hasEvery: [...types] } },
      select: { id: true },
    });
    return users.map((user) => user.id);
  }

  // One statement, so two links opened at once both count, and a type is never
  // kept twice. An account that is gone has nothing to switch off.
  async disableTypes(
    userId: string,
    types: readonly NotificationType[],
  ): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE "user"
      SET "disabledNotifications" = ARRAY(
        SELECT unnest("disabledNotifications")
        UNION
        SELECT unnest(${[...types]}::text[]::"notification_type"[]))
      WHERE "id" = ${userId}`;
  }

  // The notifications of these types whose e-mail still waits in the queue.
  async idsWithWaitingEmail(
    recipientId: string,
    types: readonly NotificationType[],
  ): Promise<string[]> {
    const rows = await this.prisma.notification.findMany({
      where: {
        recipientId,
        type: { in: [...types] },
        emailDelivery: { status: 'PENDING' },
      },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  async saveDisabledTypes(
    userId: string,
    types: NotificationType[],
  ): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { disabledNotifications: types, updatedAt: new Date() },
    });
  }

  // The recipient's notifications, newest first, a page at a time; `total`
  // counts the ones the filter lets through.
  async listOf(
    recipientId: string,
    page: Page,
    filter: NotificationFilter = {},
    hiddenActorIds: string[] = [],
  ): Promise<NotificationPage> {
    const where: Prisma.NotificationWhereInput = {
      recipientId,
      ...notCausedBy(hiddenActorIds),
      ...(filter.read === undefined
        ? {}
        : { readAt: filter.read ? { not: null } : null }),
      ...whereKind(filter.kind),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        include,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: page.offset,
        take: page.limit,
      }),
      this.prisma.notification.count({ where }),
    ]);
    return { items: rows.map(mapToDomain), total };
  }

  countUnread(
    recipientId: string,
    hiddenActorIds: string[] = [],
  ): Promise<number> {
    return this.prisma.notification.count({
      where: { recipientId, readAt: null, ...notCausedBy(hiddenActorIds) },
    });
  }

  // Null when the notification is not the recipient's (or does not exist);
  // one already read is returned as it is, so a second click changes nothing.
  async markRead(
    recipientId: string,
    id: string,
    at: Date,
  ): Promise<Notification | null> {
    await this.prisma.notification.updateMany({
      where: { id, recipientId, readAt: null },
      data: { readAt: at },
    });
    const row = await this.prisma.notification.findFirst({
      where: { id, recipientId },
      include,
    });
    return row ? mapToDomain(row) : null;
  }

  // The notifications of one type about an event, whoever got them.
  async findIdsOfEvent(
    eventId: string,
    type: NotificationType,
  ): Promise<string[]> {
    const rows = await this.prisma.notification.findMany({
      where: { eventId, type },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  async deleteByIds(ids: readonly string[]): Promise<void> {
    await this.prisma.notification.deleteMany({
      where: { id: { in: [...ids] } },
    });
  }

  // A withdrawn friend request takes its notifications away, read or
  // not. Returns how many went.
  async deleteOfFriendRequest(friendRequestId: string): Promise<number> {
    const { count } = await this.prisma.notification.deleteMany({
      where: { friendRequestId },
    });
    return count;
  }

  // The recipient decided the request elsewhere (the tab, the profile),
  // so its notification counts as seen.
  async markReadOfFriendRequest(
    recipientId: string,
    friendRequestId: string,
    at: Date,
  ): Promise<number> {
    const { count } = await this.prisma.notification.updateMany({
      where: { recipientId, friendRequestId, readAt: null },
      data: { readAt: at },
    });
    return count;
  }

  // Returns how many were unread until now.
  async markAllRead(
    recipientId: string,
    at: Date,
    kind?: NotificationKind,
  ): Promise<number> {
    const { count } = await this.prisma.notification.updateMany({
      where: { recipientId, readAt: null, ...whereKind(kind) },
      data: { readAt: at },
    });
    return count;
  }
}
