// Who an edit or a cancellation of an event reaches against a
// real PostgreSQL. The notifications and their e-mails go to exactly these
// people, so a wrong row here is an e-mail to the wrong person, or none.
// Like the schema specs it only runs on request:
//   DB_TESTS=1 pnpm backend test event-audience
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import {
  ApprovalMode,
  EventStatus,
  ParticipationStatus,
  RequestStatus,
  VenueType,
} from '@/generated/prisma/client';
import { EventRepository } from './repositories/event.repository';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

describeDb('EventRepository: the audience of an event', () => {
  const prisma = new PrismaService();
  const repository = new EventRepository(prisma);
  const now = new Date('2029-12-31T10:00:00Z');
  const created = {
    eventIds: [] as string[],
    userIds: [] as string[],
    categoryIds: [] as string[],
    reasonIds: [] as string[],
  };

  afterEach(async () => {
    // Seats and requests go with their event, the event before its reason.
    await prisma.event.deleteMany({ where: { id: { in: created.eventIds } } });
    await prisma.cancellationReason.deleteMany({
      where: { id: { in: created.reasonIds } },
    });
    await prisma.user.deleteMany({ where: { id: { in: created.userIds } } });
    await prisma.activity.deleteMany({
      where: { categoryId: { in: created.categoryIds } },
    });
    await prisma.activityCategory.deleteMany({
      where: { id: { in: created.categoryIds } },
    });
    created.eventIds = [];
    created.userIds = [];
    created.categoryIds = [];
    created.reasonIds = [];
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  const random = (): string => Math.random().toString(36).slice(2);

  const aUser = async (): Promise<string> => {
    const user = await prisma.user.create({
      data: {
        id: `test-${random()}`,
        name: 'Test',
        email: `test-${random()}@example.com`,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
      },
    });
    created.userIds.push(user.id);
    return user.id;
  };

  const anActivity = async (): Promise<string> => {
    const category = await prisma.activityCategory.create({
      data: {
        name: `cat-${random()}`,
        icon: `cat-${random()}`,
        order: Math.floor(Math.random() * 2_000_000_000),
      },
    });
    created.categoryIds.push(category.id);
    const activity = await prisma.activity.create({
      data: {
        name: `act-${random()}`,
        icon: 'florbal',
        categoryId: category.id,
        defaultMinParticipants: 2,
        defaultMaxParticipants: 4,
      },
    });
    return activity.id;
  };

  const anEvent = async (
    organizerId: string,
    activityId: string,
  ): Promise<string> => {
    const start = new Date(Date.UTC(2030, 0, 10, 18));
    const event = await prisma.event.create({
      data: {
        title: 'Test',
        description: 'Test',
        status: EventStatus.PUBLISHED,
        approvalMode: ApprovalMode.MANUAL,
        venueType: VenueType.PLACE,
        startAt: start,
        endAt: new Date(start.getTime() + 2 * 3600 * 1000),
        minParticipants: 2,
        maxParticipants: 8,
        locationStreet: 'Ulice 1',
        locationCity: 'Praha',
        locationPostalCode: '11000',
        locationCountry: 'Česko',
        activityId,
        organizerId,
      },
    });
    created.eventIds.push(event.id);
    return event.id;
  };

  const aSeat = async (
    eventId: string,
    status: ParticipationStatus,
  ): Promise<string> => {
    const userId = await aUser();
    await prisma.participation.create({
      data: {
        eventId,
        userId,
        status,
        // The database ties a place to every substitute.
        ...(status === ParticipationStatus.WAITLISTED
          ? { waitlistPosition: 1 }
          : {}),
        ...(status === ParticipationStatus.CANCELLED
          ? {
              cancelledAt: now,
              cancellationMessage: 'Onemocněl jsem, promiňte.',
            }
          : {}),
      },
    });
    return userId;
  };

  const aRequest = async (
    eventId: string,
    status: RequestStatus,
  ): Promise<string> => {
    const userId = await aUser();
    await prisma.participationRequest.create({
      data: {
        eventId,
        userId,
        status,
        requestedAt: now,
        // The database ties the decision time to every state but waiting.
        decidedAt: status === RequestStatus.PENDING ? null : now,
      },
    });
    return userId;
  };

  // One event with a person in every state, and someone else's event next
  // to it. Only the seat holder and the waiting applicant are its audience.
  const anEventWithEveryone = async (): Promise<{
    eventId: string;
    approved: string;
    pending: string;
    substitute: string;
  }> => {
    const [organizer, activityId] = [await aUser(), await anActivity()];
    const eventId = await anEvent(organizer, activityId);
    const approved = await aSeat(eventId, ParticipationStatus.APPROVED);
    const substitute = await aSeat(eventId, ParticipationStatus.WAITLISTED);
    // Gave the seat back: an edit is none of their business now.
    await aSeat(eventId, ParticipationStatus.CANCELLED);
    const pending = await aRequest(eventId, RequestStatus.PENDING);
    await aRequest(eventId, RequestStatus.REJECTED);
    await aRequest(eventId, RequestStatus.WITHDRAWN);
    // The same states on another event stay with that event.
    const other = await anEvent(organizer, activityId);
    await aSeat(other, ParticipationStatus.APPROVED);
    await aRequest(other, RequestStatus.PENDING);
    return { eventId, approved, pending, substitute };
  };

  it('is the approved participants, the waiting applicants and the substitutes, nobody else', async () => {
    const { eventId, approved, pending, substitute } =
      await anEventWithEveryone();

    await expect(repository.getEventAudience(eventId)).resolves.toEqual({
      participantIds: [approved],
      applicantIds: [pending],
      waitlistedIds: [substitute],
    });
  });

  // EventsService.cancelEvent reads the audience after the cancellation is
  // saved. Should cancelling ever close the waiting requests, the applicants
  // would silently get no e-mail; this says so first.
  it('still holds the waiting applicants once the event is cancelled', async () => {
    const { eventId, approved, pending, substitute } =
      await anEventWithEveryone();
    const reason = await prisma.cancellationReason.create({
      data: { name: `reason-${random()}` },
    });
    created.reasonIds.push(reason.id);

    await expect(
      repository.cancelEvent(eventId, { cancellationReasonId: reason.id }, now),
    ).resolves.toMatchObject({ ok: true });

    await expect(repository.getEventAudience(eventId)).resolves.toEqual({
      participantIds: [approved],
      applicantIds: [pending],
      waitlistedIds: [substitute],
    });
  });

  // ADR-0051: the free seats go to the first substitutes, in their order.
  describe('promoteSubstitutes', () => {
    // A full event of eight seats, with substitutes at the given places.
    const aFullEventWith = async (
      places: number[],
    ): Promise<{ eventId: string; substitutes: string[] }> => {
      const [organizer, activityId] = [await aUser(), await anActivity()];
      const eventId = await anEvent(organizer, activityId);
      await prisma.event.update({
        where: { id: eventId },
        data: { externalOccupiedSpots: 8 },
      });
      const substitutes: string[] = [];
      for (const waitlistPosition of places) {
        const userId = await aUser();
        await prisma.participation.create({
          data: {
            eventId,
            userId,
            status: ParticipationStatus.WAITLISTED,
            waitlistPosition,
          },
        });
        substitutes.push(userId);
      }
      return { eventId, substitutes };
    };

    const freeSeats = (eventId: string, count: number): Promise<unknown> =>
      prisma.event.update({
        where: { id: eventId },
        data: { externalOccupiedSpots: 8 - count },
      });

    const statusesOf = async (
      eventId: string,
    ): Promise<Record<string, string>> =>
      Object.fromEntries(
        (
          await prisma.participation.findMany({
            where: { eventId },
            select: { userId: true, status: true },
          })
        ).map((row) => [row.userId, row.status]),
      );

    it('gives the free seats to the first substitutes by place', async () => {
      const {
        eventId,
        substitutes: [third, first, second],
      } = await aFullEventWith([3, 1, 2]);
      await freeSeats(eventId, 2);

      const promotion = await repository.promoteSubstitutes(eventId, now);

      expect(promotion).toEqual({
        promotedIds: [first, second],
        freeSpots: 0,
      });
      await expect(statusesOf(eventId)).resolves.toEqual({
        [first!]: ParticipationStatus.APPROVED,
        [second!]: ParticipationStatus.APPROVED,
        [third!]: ParticipationStatus.WAITLISTED,
      });
      await expect(
        prisma.participation.findMany({
          where: { eventId, status: ParticipationStatus.APPROVED },
          select: { waitlistPosition: true },
        }),
      ).resolves.toEqual([
        { waitlistPosition: null },
        { waitlistPosition: null },
      ]);
    });

    it('leaves the rest of the seats free when the substitutes run out', async () => {
      const {
        eventId,
        substitutes: [only],
      } = await aFullEventWith([1]);
      await freeSeats(eventId, 3);

      await expect(
        repository.promoteSubstitutes(eventId, now),
      ).resolves.toEqual({ promotedIds: [only], freeSpots: 2 });
    });

    it('stops the promoted substitute watching for a free seat', async () => {
      const {
        eventId,
        substitutes: [substitute],
      } = await aFullEventWith([1]);
      await prisma.eventInterest.create({
        data: { userId: substitute!, eventId, watchesFreeSpot: true },
      });
      await freeSeats(eventId, 1);

      await repository.promoteSubstitutes(eventId, now);

      await expect(
        prisma.eventInterest.findFirstOrThrow({ where: { eventId } }),
      ).resolves.toMatchObject({ watchesFreeSpot: false });
    });

    it('moves nobody up on a full event', async () => {
      const { eventId } = await aFullEventWith([1]);

      await expect(
        repository.promoteSubstitutes(eventId, now),
      ).resolves.toEqual({ promotedIds: [], freeSpots: 0 });
    });

    it.each([
      [
        'hidden',
        {
          isHidden: true,
          hiddenAt: now,
          hiddenReason: 'Skryto správcem v testu.',
        },
      ],
      ['cancelled', { status: EventStatus.CANCELLED }],
      ['started', { startAt: new Date(now.getTime() - 1000) }],
    ])('moves nobody up on an event that is %s', async (_, change) => {
      const { eventId, substitutes } = await aFullEventWith([1]);
      await freeSeats(eventId, 1);
      await prisma.event.update({ where: { id: eventId }, data: change });

      await expect(
        repository.promoteSubstitutes(eventId, now),
      ).resolves.toEqual({ promotedIds: [], freeSpots: 1 });
      await expect(statusesOf(eventId)).resolves.toEqual({
        [substitutes[0]!]: ParticipationStatus.WAITLISTED,
      });
    });

    it('gives one seat once when two changes promote at the same moment', async () => {
      const { eventId } = await aFullEventWith([1, 2]);
      await freeSeats(eventId, 1);

      const results = await Promise.all([
        repository.promoteSubstitutes(eventId, now),
        repository.promoteSubstitutes(eventId, now),
      ]);

      expect(results.flatMap((result) => result.promotedIds)).toHaveLength(1);
    });
  });
});
