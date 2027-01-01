import { PrismaService } from '@/core/prisma/prisma.service';
import { ParticipationStatus, Prisma } from '@/generated/prisma/client';
import {
  EventDetail,
  EventSeatFacts,
  MIN_STATS_PARTICIPANTS,
  ParticipantEventInfo,
} from '@/modules/event/domain/event';
import { computeParticipantStats } from '@/modules/event/domain/participant-stats';
import { Injectable } from '@nestjs/common';
import { LIST_TAKEN_STATUSES } from './event-list.sql';
import {
  eventFactsSelect,
  externalGroupsSelect,
  holdersOf,
  mapEventFacts,
  mapLocation,
  mapPrismaEventToListItem,
} from './event.mapper';

// What may be shown to someone, depending on who they are: never a
// draft or an event hidden by a moderator. Whether this person may see a
// group-only or a private one is the service's to decide (`canSeeEvent`).
const SHOWABLE_EVENT = {
  status: { not: 'DRAFT' },
  isHidden: false,
} as const satisfies Prisma.EventWhereInput;

@Injectable()
export class EventDetailRepository {
  constructor(private readonly prisma: PrismaService) {}

  // The detail, whoever may see it (the service checks who asks), and an
  // event that was cancelled or is over stays reachable, so a shared link
  // still explains what happened.
  async getShowableEventById(id: string): Promise<EventDetail | null> {
    return this.getDetailWhere({ id, ...SHOWABLE_EVENT });
  }

  // ADR-0022: the same detail of an event an administrator hid, with the
  // reason. Only for its organizers; the service checks who asks.
  async getHiddenEventDetail(id: string): Promise<EventDetail | null> {
    return this.getDetailWhere({
      id,
      ...SHOWABLE_EVENT,
      isHidden: true,
    });
  }

  private async getDetailWhere(
    where: Prisma.EventWhereInput,
  ): Promise<EventDetail | null> {
    const event = await this.prisma.event.findFirst({
      where,
      include: {
        activity: true,
        level: true,
        cancellationReason: true,
        organizer: { select: { id: true, name: true } },
        group: {
          select: { id: true, name: true, visibility: true, status: true },
        },
        topping: { select: { createdAt: true } },
        participations: {
          where: { status: { in: LIST_TAKEN_STATUSES } },
          select: { user: { select: { birthYear: true, gender: true } } },
        },
        externalGroups: externalGroupsSelect,
        promotion: { select: { id: true } },
      },
    });
    if (!event) return null;

    const participants = event.participations.map(({ user }) => user);
    const substituteCount = await this.prisma.participation.count({
      where: { eventId: event.id, status: ParticipationStatus.WAITLISTED },
    });
    const listItem = mapPrismaEventToListItem({
      ...event,
      _count: { participations: participants.length },
    });

    return {
      ...listItem,
      description: event.description,
      equipment: event.equipment,
      contributionNote: event.contributionNote,
      status: event.status as EventDetail['status'],
      approvalMode: event.approvalMode,
      allowsSubstitutes: event.allowsSubstitutes,
      maxSubstitutes: event.maxSubstitutes,
      substituteCount,
      organizerId: event.organizer.id,
      cancellationReason: event.cancellationReason?.name ?? null,
      cancellationNote: event.cancellationNote,
      visibility: event.visibility,
      stats: computeParticipantStats(
        participants,
        event.externalGroups,
        event.startAt,
        listItem.takenCount,
      ),
      // Who asks is the service's to know (`statsViewOf`).
      statsAccess: 'NOT_OFFERED',
      statsMinParticipants: MIN_STATS_PARTICIPANTS,
      hiddenReason: event.isHidden ? event.hiddenReason : null,
      rating: await this.getPublicRatingScore(event.id),
      // The exact address only when the organizer made it public.
      location: event.isAddressPublic ? mapLocation(event) : null,
    };
  }

  // ADR-0027: the event's score from the view `event_rating_score`,
  // which counts only revealed ratings. Others see it from three ratings on
  // (`publicAverage`); below that neither number, so none cannot be told from
  // two.
  private async getPublicRatingScore(
    eventId: string,
  ): Promise<EventDetail['rating']> {
    const rows = await this.prisma.$queryRaw<
      { count: number; publicAverage: number | null }[]
    >`
      SELECT "count", "publicAverage"
      FROM "event_rating_score"
      WHERE "eventId" = ${eventId}`;
    const row = rows[0];
    return row?.publicAverage != null
      ? { count: row.count, average: row.publicAverage }
      : { count: null, average: null };
  }

  // What the organizers and approved participants see on top of the
  // public detail. The caller has already checked who is asking.
  async getParticipantInfo(id: string): Promise<ParticipantEventInfo | null> {
    const event = await this.prisma.event.findFirst({
      where: { id, ...SHOWABLE_EVENT },
      include: { organizer: { select: { name: true } } },
    });
    if (!event) return null;
    return {
      venueType: event.venueType,
      location: mapLocation(event),
      organizerName: event.organizer.name,
      contact: event.contact,
      externalChatUrl: event.externalChatUrl,
      accessNote: event.accessNote,
    };
  }

  // The same events as the detail, seen by one person.
  async getShowableEventSeatFacts(
    id: string,
    userId: string,
  ): Promise<EventSeatFacts | null> {
    const event = await this.prisma.event.findFirst({
      where: { id, ...SHOWABLE_EVENT },
      select: eventFactsSelect,
    });
    if (!event) return null;
    return {
      ...mapEventFacts(event),
      hasSeat: holdersOf(event, ParticipationStatus.APPROVED).includes(userId),
      isSubstitute: holdersOf(event, ParticipationStatus.WAITLISTED).includes(
        userId,
      ),
    };
  }
}
