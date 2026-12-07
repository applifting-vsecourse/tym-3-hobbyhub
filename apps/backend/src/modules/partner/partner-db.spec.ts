// #302, ADR-0044: the deck and the swipes against a real PostgreSQL: who is in
// the deck, in what order, a like back making friends, and the daily limit
// under concurrent requests. On request:
//   DB_TESTS=1 pnpm backend test partner-db
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import { friendPairOf } from '@/modules/friendship/domain/friendship';
import {
  PartnerDeckQuery,
  PartnerRepository,
  SwipeOutcome,
} from '@/modules/partner/repositories/partner.repository';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

const DAY = 24 * 60 * 60 * 1000;
// Prague; a degree of latitude is about 111 km.
const prague = { latitude: 50.08, longitude: 14.42 };

describeDb('Najdi parťáka in the database (#302)', () => {
  const prisma = new PrismaService();
  const repository = new PartnerRepository(prisma);
  const now = new Date('2030-01-15T12:00:00Z');
  const dayStart = new Date('2030-01-14T23:00:00Z');
  const userIds: string[] = [];
  let categoryId: string;
  let climbing: string;
  let running: string;

  const random = (): string => Math.random().toString(36).slice(2);

  beforeEach(async () => {
    const category = await prisma.activityCategory.create({
      data: {
        name: `cat-${random()}`,
        icon: `cat-${random()}`,
        order: Math.floor(Math.random() * 2_000_000_000),
      },
    });
    categoryId = category.id;
    const activity = (name: string): Promise<{ id: string }> =>
      prisma.activity.create({
        data: {
          name: `${name}-${random()}`,
          icon: 'lezeni',
          categoryId,
          defaultMinParticipants: 2,
          defaultMaxParticipants: 4,
        },
      });
    climbing = (await activity('lezeni')).id;
    running = (await activity('beh')).id;
  });

  afterEach(async () => {
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.activity.deleteMany({ where: { categoryId } });
    await prisma.activityCategory.delete({ where: { id: categoryId } });
    userIds.length = 0;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  // In the deck of others, `km` north of Prague, playing what is given.
  const aPerson = async (
    km: number,
    activities: string[],
    data: Partial<Prisma.UserCreateInput> = {},
  ): Promise<string> => {
    const user = await prisma.user.create({
      data: {
        id: `test-${random()}`,
        name: `p-${random()}`,
        email: `test-${random()}@example.com`,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
        homeStreet: 'Ulice 1',
        homeCity: 'Praha',
        homePostalCode: '11000',
        homeCountry: 'Česko',
        homeLatitude: prague.latitude + km / 111.2,
        homeLongitude: prague.longitude,
        travelRadiusKm: 20,
        partnerSearchEnabledAt: now,
        interests: {
          create: activities.map((activityId) => ({ activityId })),
        },
        ...data,
      },
    });
    userIds.push(user.id);
    return user.id;
  };

  // The person is still in the deck when the swipe looks again.
  const inDeck = (): Promise<boolean> => Promise.resolve(true);

  const deckOf = (
    viewerId: string,
    query: Partial<PartnerDeckQuery> = {},
  ): Promise<string[]> =>
    repository
      .findCandidates({
        viewerId,
        home: prague,
        radiusKm: 20,
        excludedUserIds: [],
        passesSince: new Date(now.getTime() - 30 * DAY),
        limit: 10,
        ...query,
      })
      .then((rows) => rows.map((row) => row.id));

  it('holds people with an activity in common within reach, most in common first, then the nearest band', async () => {
    const me = await aPerson(0, [climbing, running]);
    const farBoth = await aPerson(15, [climbing, running]);
    const nearOne = await aPerson(8, [climbing]);
    const nearerOne = await aPerson(1, [running]);
    await aPerson(1, []); // nothing in common
    await aPerson(25, [climbing]); // beyond the 20 km
    await aPerson(1, [climbing], { partnerSearchEnabledAt: null }); // off
    await aPerson(1, [climbing], { status: 'BLOCKED' });

    expect(await deckOf(me)).toEqual([farBoth, nearerOne, nearOne]);
  });

  // Review of #302: the order says no more of the distance than the card,
  // so inside one band it does not follow the km.
  it('orders people in the same band without regard to the exact distance', async () => {
    const me = await aPerson(0, [climbing]);
    const people = await Promise.all(
      [14, 6, 10, 7].map((km) => aPerson(km, [climbing])),
    );

    expect(await deckOf(me)).toEqual([...people].sort());
  });

  it('leaves out friends, blocks, reports, likes and recent passes', async () => {
    const me = await aPerson(0, [climbing]);
    const friend = await aPerson(1, [climbing]);
    const blocked = await aPerson(1, [climbing]);
    const reported = await aPerson(1, [climbing]);
    const liked = await aPerson(1, [climbing]);
    const passedLately = await aPerson(1, [climbing]);
    const passedLongAgo = await aPerson(1, [climbing]);

    await prisma.friendship.create({ data: friendPairOf(me, friend) });
    const reason = await prisma.reportReason.create({
      data: {
        name: `reason-${random()}`,
        order: Math.floor(Math.random() * 2_000_000_000),
      },
    });
    const report = await prisma.report.create({
      data: {
        reporterId: me,
        targetUserId: reported,
        reasonId: reason.id,
        text: 'Nevhodné chování na akci',
      },
    });
    await prisma.partnerSwipe.createMany({
      data: [
        {
          swiperId: me,
          targetId: liked,
          direction: 'LIKE',
          createdAt: new Date(now.getTime() - 90 * DAY),
        },
        {
          swiperId: me,
          targetId: passedLately,
          direction: 'PASS',
          createdAt: new Date(now.getTime() - 29 * DAY),
        },
        {
          swiperId: me,
          targetId: passedLongAgo,
          direction: 'PASS',
          createdAt: new Date(now.getTime() - 31 * DAY),
        },
      ],
    });

    const deck = await deckOf(me, { excludedUserIds: [blocked] });
    // A report keeps its reporter (Restrict), so it goes before the users.
    await prisma.report.delete({ where: { id: report.id } });
    await prisma.reportReason.delete({ where: { id: reason.id } });
    expect(deck).toEqual([passedLongAgo]);
  });

  it('filters by gender only among people who show it', async () => {
    const me = await aPerson(0, [climbing]);
    const shownWoman = await aPerson(1, [climbing], {
      gender: 'FEMALE',
      partnerShowsGender: true,
    });
    await aPerson(1, [climbing], { gender: 'FEMALE' }); // hidden
    await aPerson(1, [climbing], { gender: 'MALE', partnerShowsGender: true });

    expect(await deckOf(me, { gender: 'FEMALE' })).toEqual([shownWoman]);
    expect(await deckOf(me)).toHaveLength(3);
  });

  it('makes friends of a like back, once, and closes a pending request', async () => {
    const me = await aPerson(0, [climbing]);
    const tomas = await aPerson(1, [climbing]);
    await prisma.friendRequest.create({
      data: { senderId: tomas, recipientId: me },
    });
    const swipe = (swiperId: string, targetId: string): Promise<SwipeOutcome> =>
      repository.swipe({
        swiperId,
        targetId,
        direction: 'LIKE',
        likeLimit: 20,
        dayStart,
        now,
        isStillInDeck: inDeck,
      });

    expect(await swipe(me, tomas)).toEqual({ kind: 'LIKED' });
    expect(await swipe(tomas, me)).toEqual({ kind: 'MATCHED', isNew: true });

    expect(
      await prisma.friendship.count({ where: friendPairOf(me, tomas) }),
    ).toBe(1);
    expect(
      await prisma.friendRequest.findFirst({
        where: { senderId: tomas, recipientId: me },
        select: { status: true },
      }),
    ).toEqual({ status: 'ACCEPTED' });
  });

  // Review of #302: a block or a switch-off between the deck and the swipe.
  it('makes no friends when the person left the deck meanwhile', async () => {
    const me = await aPerson(0, [climbing]);
    const tomas = await aPerson(1, [climbing]);
    const swipe = (
      swiperId: string,
      targetId: string,
      isStillInDeck: () => Promise<boolean>,
    ): Promise<SwipeOutcome> =>
      repository.swipe({
        swiperId,
        targetId,
        direction: 'LIKE',
        likeLimit: 20,
        dayStart,
        now,
        isStillInDeck,
      });

    expect(await swipe(me, tomas, inDeck)).toEqual({ kind: 'LIKED' });
    expect(await swipe(tomas, me, () => Promise.resolve(false))).toEqual({
      kind: 'GONE',
    });

    expect(
      await prisma.friendship.count({ where: friendPairOf(me, tomas) }),
    ).toBe(0);
    expect(
      await prisma.partnerSwipe.count({ where: { swiperId: tomas } }),
    ).toBe(0);
  });

  it('makes exactly one friendship of two likes at once', async () => {
    const me = await aPerson(0, [climbing]);
    const tomas = await aPerson(1, [climbing]);
    const outcomes = await Promise.all(
      [
        [me, tomas],
        [tomas, me],
      ].map(([swiperId, targetId]) =>
        repository.swipe({
          swiperId,
          targetId,
          direction: 'LIKE',
          likeLimit: null,
          dayStart,
          now,
          isStillInDeck: inDeck,
        }),
      ),
    );
    expect(outcomes.filter((o) => o.kind === 'MATCHED')).toHaveLength(1);
    expect(
      await prisma.friendship.count({ where: friendPairOf(me, tomas) }),
    ).toBe(1);
  });

  it('does not go over the daily limit with requests at once', async () => {
    const me = await aPerson(0, [climbing]);
    const others = await Promise.all(
      Array.from({ length: 5 }, () => aPerson(1, [climbing])),
    );
    const outcomes = await Promise.all(
      others.map((targetId) =>
        repository.swipe({
          swiperId: me,
          targetId,
          direction: 'LIKE',
          likeLimit: 3,
          dayStart,
          now,
          isStillInDeck: inDeck,
        }),
      ),
    );
    expect(outcomes.filter((o) => o.kind === 'LIKED')).toHaveLength(3);
    expect(await repository.countLikesSince(me, dayStart)).toBe(3);
  });

  it('builds cards with the band and what is shared', async () => {
    const me = await aPerson(0, [climbing, running]);
    const tomas = await aPerson(12, [climbing], {
      gender: 'MALE',
      partnerShowsGender: true,
    });
    const [candidate] = await repository.findCandidates({
      viewerId: me,
      home: prague,
      radiusKm: 20,
      excludedUserIds: [],
      passesSince: new Date(now.getTime() - 30 * DAY),
      onlyUserId: tomas,
      limit: 1,
    });
    const [card] = await repository.loadCards(me, [candidate]);
    expect(card).toMatchObject({
      id: tomas,
      distance: 'UP_TO_15',
      sharedGroups: [],
      gender: 'MALE',
    });
    expect(card.sharedActivities.map((s) => s.activity.id)).toEqual([climbing]);
  });
});
