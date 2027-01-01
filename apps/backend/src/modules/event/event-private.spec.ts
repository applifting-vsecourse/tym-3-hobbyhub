// ADR-0035: a private event stays out of every list and number, and its
// invite token out of everything but the facts the service works with. Against
// a real PostgreSQL, because the lists are SQL. Like the schema specs it only
// runs on request:
//   DB_TESTS=1 pnpm backend test event-private
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import {
  ApprovalMode,
  EventStatus,
  VenueType,
} from '@/generated/prisma/client';
import { RatingPromptRepository } from '@/modules/rating/repositories/rating-prompt.repository';
import { EventAdministrationRepository } from './repositories/event-administration.repository';
import { EventDetailRepository } from './repositories/event-detail.repository';
import { EventLandingRepository } from './repositories/event-landing.repository';
import { EventListRepository } from './repositories/event-list.repository';
import { EventRepository } from './repositories/event.repository';
import { FriendEventsRepository } from './repositories/friend-events.repository';

const TOKEN = 'tajny-token-v-testu';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

describeDb('EventRepository: private events', () => {
  const prisma = new PrismaService();
  const repository = new EventRepository(prisma);
  const details = new EventDetailRepository(prisma);
  const lists = new EventListRepository(prisma);
  const landing = new EventLandingRepository(prisma);
  const administration = new EventAdministrationRepository(prisma);
  const friendEvents = new FriendEventsRepository(prisma);
  const now = new Date('2029-12-31T10:00:00Z');
  const created = {
    eventIds: [] as string[],
    userIds: [] as string[],
    categoryIds: [] as string[],
  };

  afterEach(async () => {
    await prisma.event.deleteMany({ where: { id: { in: created.eventIds } } });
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
    day: number,
    extra: Record<string, unknown> = {},
  ): Promise<string> => {
    const start = new Date(Date.UTC(2030, 0, day, 18));
    const event = await prisma.event.create({
      data: {
        title: `Test ${day}`,
        description: 'Test',
        status: EventStatus.PUBLISHED,
        approvalMode: ApprovalMode.MANUAL,
        venueType: VenueType.PLACE,
        startAt: start,
        endAt: new Date(start.getTime() + 2 * 3600 * 1000),
        minParticipants: 2,
        maxParticipants: 4,
        locationStreet: 'Ulice 1',
        locationCity: 'Praha',
        locationPostalCode: '11000',
        locationCountry: 'Česko',
        activityId,
        organizerId,
        ...extra,
      },
    });
    created.eventIds.push(event.id);
    return event.id;
  };

  const page = { limit: 10, offset: 0 };
  const privately = { visibility: 'PRIVATE', inviteToken: TOKEN } as const;

  // One public and one private event, alike in everything else.
  const aPair = async (): Promise<{
    organizer: string;
    participant: string;
    activityId: string;
    publicId: string;
    privateId: string;
  }> => {
    const [organizer, participant] = [await aUser(), await aUser()];
    const activityId = await anActivity();
    const seats = {
      participations: { create: { userId: participant, status: 'APPROVED' } },
    };
    return {
      organizer,
      participant,
      activityId,
      publicId: await anEvent(organizer, activityId, 5, seats),
      privateId: await anEvent(organizer, activityId, 5, {
        ...seats,
        ...privately,
      }),
    };
  };
  const ids = (result: { items: { id: string }[] }): string[] =>
    result.items.map((item) => item.id);

  it('is not in the public list nor in its total', async () => {
    const { activityId, publicId } = await aPair();

    const list = await lists.getUpcomingPublicEvents(now, page, {
      activityIds: [activityId],
    });

    expect(ids(list)).toEqual([publicId]);
    expect(list.total).toBe(1);
  });

  it("stays on its organizer's list, and alone when asked for the private ones", async () => {
    const { organizer, publicId, privateId } = await aPair();

    const all = await lists.getOrganizedBy(organizer, now, page);
    const onlyPrivate = await lists.getOrganizedBy(organizer, now, page, {
      activityIds: [],
      onlyPrivate: true,
    });

    expect(ids(all).sort()).toEqual([publicId, privateId].sort());
    expect(ids(onlyPrivate)).toEqual([privateId]);
    expect(onlyPrivate.total).toBe(1);
  });

  it('is not on the landing page', async () => {
    const { publicId, privateId } = await aPair();

    const found = await landing.getLandingEventIds(
      now,
      { order: 'soonest', limit: 100 },
      [],
    );

    expect(found).toContain(publicId);
    expect(found).not.toContain(privateId);
  });

  it('is not among similar events, and does offer the public ones itself', async () => {
    const { publicId, privateId } = await aPair();

    const ofPublic = await lists.getSimilarEvents(publicId, now);
    const ofPrivate = await lists.getSimilarEvents(privateId, now);

    expect(ofPublic.map((item) => item.id)).not.toContain(privateId);
    expect(ofPrivate.map((item) => item.id)).toEqual([publicId]);
  });

  it('is not shown through a friend on it', async () => {
    const { participant, publicId } = await aPair();

    const events = await friendEvents.getEventsWithPeople(
      [participant],
      {
        period: 'upcoming',
        now,
        viewer: { userId: 'anyone', groupIds: [], hiddenOrganizerIds: [] },
      },
      page,
    );

    expect(ids(events)).toEqual([publicId]);
    expect(events.total).toBe(1);
  });

  it('is never due for a call to rate it', async () => {
    const { publicId, privateId } = await aPair();
    const afterEnd = new Date(Date.UTC(2030, 0, 6, 10));

    const due = await new RatingPromptRepository(prisma).findCandidates(
      afterEnd,
    );

    const dueIds = due.map((event) => event.id);
    expect(dueIds).toContain(publicId);
    expect(dueIds).not.toContain(privateId);
  });

  it('keeps its invite token out of everything that is shown', async () => {
    const { organizer, participant, privateId } = await aPair();

    const shown = await Promise.all([
      details.getShowableEventById(privateId),
      details.getParticipantInfo(privateId),
      repository.getEventById(privateId),
      lists.getOrganizedBy(organizer, now, page),
      lists.getListItemsByIds([privateId]),
      administration.getAdministrationDetail(privateId),
      administration.getUserEventsForAdministration(participant),
      administration.listForAdministration({ search: 'Test 5', offset: 0 }),
    ]);

    for (const result of shown) {
      expect(result).not.toBeNull();
      expect(JSON.stringify(result)).not.toContain(TOKEN);
    }
    await expect(repository.getEventFacts(privateId)).resolves.toMatchObject({
      inviteToken: TOKEN,
    });
  });

  it('changes the link of a private event only, until it ends', async () => {
    const { publicId, privateId } = await aPair();
    const tokenOf = async (id: string): Promise<string | null | undefined> =>
      (await repository.getEventFacts(id))?.inviteToken;

    await expect(
      repository.setInviteToken(privateId, `${TOKEN}-2`, now),
    ).resolves.toBe(true);
    await expect(tokenOf(privateId)).resolves.toBe(`${TOKEN}-2`);
    await expect(repository.setInviteToken(privateId, null, now)).resolves.toBe(
      true,
    );
    await expect(tokenOf(privateId)).resolves.toBeNull();

    await expect(repository.setInviteToken(publicId, TOKEN, now)).resolves.toBe(
      false,
    );
    await expect(
      repository.setInviteToken(privateId, TOKEN, new Date('2031-01-01')),
    ).resolves.toBe(false);
  });
});
