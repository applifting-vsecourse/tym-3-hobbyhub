// ADR-0036: the deletion of an account against a real PostgreSQL:
// nothing of the person is left, what others share goes to them, and the
// export holds the person's own rows. On request:
//   DB_TESTS=1 pnpm backend test account-db
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import {
  ApprovalMode,
  EventStatus,
  GroupRole,
  ParticipationStatus,
  VenueType,
} from '@/generated/prisma/client';
import { deletionBlockersOf, deletionPlanOf } from './domain/account';
import { AccountRepository } from './repositories/account.repository';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

describeDb('deleting an account in the database', () => {
  const prisma = new PrismaService();
  const repository = new AccountRepository(prisma);
  const now = new Date('2030-01-10T12:00:00Z');
  const created = {
    userIds: [] as string[],
    eventIds: [] as string[],
    groupIds: [] as string[],
    categoryIds: [] as string[],
  };

  afterEach(async () => {
    await prisma.rating.deleteMany({
      where: { eventId: { in: created.eventIds } },
    });
    await prisma.event.deleteMany({ where: { id: { in: created.eventIds } } });
    await prisma.group.deleteMany({ where: { id: { in: created.groupIds } } });
    await prisma.user.deleteMany({ where: { id: { in: created.userIds } } });
    await prisma.activity.deleteMany({
      where: { categoryId: { in: created.categoryIds } },
    });
    await prisma.activityCategory.deleteMany({
      where: { id: { in: created.categoryIds } },
    });
    for (const list of Object.values(created)) list.length = 0;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  const random = (): string => Math.random().toString(36).slice(2);

  const aUser = async (): Promise<string> => {
    const user = await prisma.user.create({
      data: {
        id: `test-${random()}`,
        name: `Test ${random()}`,
        email: `test-${random()}@example.com`,
        emailVerified: true,
        bio: 'Hraju florbal.',
        createdAt: now,
        updatedAt: now,
        sessions: {
          create: {
            id: `s-${random()}`,
            token: `t-${random()}`,
            expiresAt: new Date(now.getTime() + 3600_000),
            createdAt: now,
            updatedAt: now,
          },
        },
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
    extra: Record<string, unknown> = {},
  ): Promise<string> => {
    const start = new Date(Date.UTC(2030, 0, 1, 18));
    const event = await prisma.event.create({
      data: {
        title: `Test ${random()}`,
        description: 'Test',
        status: EventStatus.FINISHED,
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
        activityId: await anActivity(),
        organizerId,
        ...extra,
      },
    });
    created.eventIds.push(event.id);
    return event.id;
  };

  const aGroup = async (members: [string, GroupRole][]): Promise<string> => {
    const group = await prisma.group.create({
      data: {
        name: `Skupina ${random()}`,
        description: 'Test',
        activityId: await anActivity(),
        memberships: {
          create: members.map(([userId, role]) => ({ userId, role })),
        },
      },
    });
    created.groupIds.push(group.id);
    return group.id;
  };

  const deleteAccount = async (userId: string): Promise<void> => {
    const blockers = await repository.deleteAccount(
      userId,
      (facts) => {
        const found = deletionBlockersOf(
          facts.events,
          facts.groups,
          now,
          facts.openPayments,
        );
        return found.length > 0
          ? { blockers: found }
          : { plan: deletionPlanOf(facts.events, facts.groups) };
      },
      now,
    );
    expect(blockers).toEqual([]);
  };

  it('deletes the user with the sessions, ratings and own past events', async () => {
    const [jana, petr] = [await aUser(), await aUser()];
    // Jana organized an event Petr played; they rated each other.
    const own = await anEvent(jana);
    await prisma.participation.create({
      data: {
        eventId: own,
        userId: petr,
        status: ParticipationStatus.ATTENDED,
      },
    });
    // Petr organized one Jana played.
    const petrs = await anEvent(petr);
    await prisma.participation.create({
      data: {
        eventId: petrs,
        userId: jana,
        status: ParticipationStatus.ATTENDED,
      },
    });
    await prisma.rating.createMany({
      data: [
        {
          direction: 'TO_ORGANIZER',
          stars: 5,
          comment: 'Super akce.',
          eventId: own,
          participantId: petr,
          authorId: petr,
          ratedUserId: jana,
        },
        {
          direction: 'TO_ORGANIZER',
          stars: 4,
          comment: 'Díky.',
          eventId: petrs,
          participantId: jana,
          authorId: jana,
          ratedUserId: petr,
        },
      ],
    });

    await deleteAccount(jana);

    await expect(
      prisma.user.findUnique({ where: { id: jana } }),
    ).resolves.toBeNull();
    await expect(
      prisma.session.count({ where: { userId: jana } }),
    ).resolves.toBe(0);
    await expect(
      prisma.rating.count({
        where: { OR: [{ authorId: jana }, { ratedUserId: jana }] },
      }),
    ).resolves.toBe(0);
    await expect(
      prisma.event.findUnique({ where: { id: own } }),
    ).resolves.toBeNull();
    // Petr's event stays, without Jana.
    await expect(
      prisma.participation.count({ where: { eventId: petrs } }),
    ).resolves.toBe(0);
    await expect(prisma.event.count({ where: { id: petrs } })).resolves.toBe(1);
  });

  it('hands a shared event to the co-organizer and a group to the admin', async () => {
    const [jana, petr, eva] = [await aUser(), await aUser(), await aUser()];
    const shared = await anEvent(jana, {
      status: EventStatus.PUBLISHED,
      startAt: new Date(Date.UTC(2031, 0, 1, 18)),
      endAt: new Date(Date.UTC(2031, 0, 1, 20)),
      coOrganizers: { connect: { id: petr } },
    });
    const group = await aGroup([
      [jana, GroupRole.OWNER],
      [eva, GroupRole.ADMIN],
      [petr, GroupRole.MEMBER],
    ]);

    await deleteAccount(jana);

    const event = await prisma.event.findUniqueOrThrow({
      where: { id: shared },
      include: { coOrganizers: { select: { id: true } } },
    });
    expect(event.organizerId).toBe(petr);
    expect(event.coOrganizers).toEqual([]);
    const memberships = await prisma.groupMembership.findMany({
      where: { groupId: group },
      select: { userId: true, role: true },
    });
    expect(memberships).toEqual(
      expect.arrayContaining([
        { userId: eva, role: GroupRole.OWNER },
        { userId: petr, role: GroupRole.MEMBER },
      ]),
    );
    expect(memberships).toHaveLength(2);
  });

  it('deletes a group nobody else is in, and reports by and about the person', async () => {
    const [jana, petr] = [await aUser(), await aUser()];
    const group = await aGroup([[jana, GroupRole.OWNER]]);
    const reason = await prisma.reportReason.findFirstOrThrow();
    await prisma.report.createMany({
      data: [
        {
          reporterId: jana,
          targetUserId: petr,
          reasonId: reason.id,
          text: 'Nepřišel a nedal vědět.',
        },
        {
          reporterId: petr,
          targetUserId: jana,
          reasonId: reason.id,
          text: 'Nepřišla a nedala vědět.',
        },
      ],
    });

    await deleteAccount(jana);

    await expect(prisma.group.count({ where: { id: group } })).resolves.toBe(0);
    await expect(
      prisma.report.count({
        where: { OR: [{ reporterId: jana }, { targetUserId: jana }] },
      }),
    ).resolves.toBe(0);
  });

  // ADR-0036: the records of payments are accounting documents and stay, with
  // no user; the subscription goes (no renewal is charged any more); a payment
  // the gateway has not settled keeps the account.
  it('keeps the settled payments without a user, drops the subscription, and waits for an open payment', async () => {
    const jana = await aUser();
    const paidAt = new Date('2030-01-01T10:00:00Z');
    const paid = await prisma.payment.create({
      data: {
        userId: jana,
        type: 'INITIAL',
        status: 'SUCCEEDED',
        amount: 9900,
        currency: 'CZK',
        periodStart: paidAt,
        periodEnd: new Date('2030-02-01T10:00:00Z'),
        decidedAt: paidAt,
        cardLast4: '4242',
      },
    });
    await prisma.subscription.create({
      data: {
        userId: jana,
        status: 'ACTIVE',
        currentPeriodStart: paidAt,
        currentPeriodEnd: new Date('2030-02-01T10:00:00Z'),
      },
    });
    const open = await prisma.payment.create({
      data: {
        userId: jana,
        type: 'RENEWAL',
        status: 'PENDING',
        amount: 9900,
        currency: 'CZK',
        createdAt: new Date(now.getTime() - 30 * 60 * 1000),
      },
    });
    // A checkout abandoned hours ago never ends by itself: it does not block.
    const abandoned = await prisma.payment.create({
      data: {
        userId: jana,
        type: 'RENEWAL',
        status: 'PENDING',
        amount: 9900,
        currency: 'CZK',
        createdAt: new Date(now.getTime() - 3 * 60 * 60 * 1000),
      },
    });

    await expect(repository.openPayments(jana, now)).resolves.toEqual([
      { id: open.id },
    ]);
    await prisma.payment.update({
      where: { id: open.id },
      data: { status: 'FAILED', decidedAt: now },
    });
    await deleteAccount(jana);

    await expect(
      prisma.payment.findUniqueOrThrow({ where: { id: paid.id } }),
    ).resolves.toMatchObject({ userId: null, amount: 9900, cardLast4: null });
    await expect(
      prisma.subscription.count({ where: { userId: jana } }),
    ).resolves.toBe(0);
    // What is left of an abandoned checkout is cancelled, and has no user.
    await expect(
      prisma.payment.findUniqueOrThrow({ where: { id: abandoned.id } }),
    ).resolves.toMatchObject({ userId: null, status: 'CANCELLED' });
    await prisma.payment.deleteMany({
      where: { id: { in: [paid.id, open.id, abandoned.id] } },
    });
  });

  it('erases the messages, the answers to requests and what carries the e-mail', async () => {
    const [jana, petr, eva] = [await aUser(), await aUser(), await aUser()];
    // An underscore, which a case-insensitive filter would read as any sign.
    const email = `${jana}_x@example.com`;
    await prisma.user.update({ where: { id: jana }, data: { email } });
    // Jana co-organized Petr's event and answered Eva.
    const petrs = await anEvent(petr, {
      coOrganizers: { connect: { id: jana } },
    });
    await prisma.eventMessage.create({
      data: {
        eventId: petrs,
        senderId: jana,
        body: 'Sraz u zadního vchodu.',
        recipientCount: 1,
        isForEveryone: true,
      },
    });
    await prisma.participationRequest.create({
      data: {
        eventId: petrs,
        userId: eva,
        status: 'REJECTED',
        message: 'Můžu přijít?',
        decidedAt: now,
        decisionMessage: 'Už je plno.',
      },
    });
    await prisma.notification.create({
      data: {
        type: 'REQUEST_DECIDED',
        recipientId: eva,
        actorId: jana,
        eventId: petrs,
        payload: { decision: 'REJECTED', message: 'Už je plno.' },
      },
    });
    const group = await aGroup([[petr, GroupRole.OWNER]]);
    await prisma.groupInvitation.create({
      data: {
        groupId: group,
        email,
        tokenHash: random(),
        expiresAt: now,
      },
    });

    // An answer whose notification was never recorded.
    await prisma.participationRequest.create({
      data: {
        eventId: petrs,
        userId: petr,
        status: 'REJECTED',
        decidedAt: now,
        decisionMessage: 'Bez upozornění.',
        decidedById: jana,
      },
    });
    // A mail waiting for somebody whose address only looks like Jana's.
    const mail = (toAddress: string): Promise<{ id: string }> =>
      prisma.emailDelivery.create({
        data: {
          kind: 'GROUP_INVITATION',
          critical: true,
          toAddress,
          subject: 'Ověření',
          html: '<p></p>',
        },
      });
    const janas = await mail(email);
    const others = await mail(`${jana}.x@example.com`);

    await deleteAccount(jana);

    await expect(
      prisma.emailDelivery.findMany({
        where: { id: { in: [janas.id, others.id] } },
        select: { id: true },
      }),
    ).resolves.toEqual([{ id: others.id }]);
    await prisma.emailDelivery.delete({ where: { id: others.id } });
    await expect(
      prisma.participationRequest.count({
        where: { eventId: petrs, decisionMessage: { not: null } },
      }),
    ).resolves.toBe(0);
    await expect(
      prisma.eventMessage.count({ where: { eventId: petrs } }),
    ).resolves.toBe(0);
    // Eva keeps her request and her own words, without Jana's answer.
    await expect(
      prisma.participationRequest.findFirstOrThrow({
        where: { eventId: petrs, userId: eva },
        select: { message: true, decisionMessage: true },
      }),
    ).resolves.toEqual({ message: 'Můžu přijít?', decisionMessage: null });
    await expect(
      prisma.groupInvitation.count({ where: { groupId: group } }),
    ).resolves.toBe(0);
  });

  it('exports the own rows and no one else’s name', async () => {
    const [jana, petr] = [await aUser(), await aUser()];
    const petrName = (
      await prisma.user.findUniqueOrThrow({ where: { id: petr } })
    ).name;
    const petrs = await anEvent(petr);
    await prisma.participation.create({
      data: {
        eventId: petrs,
        userId: jana,
        status: ParticipationStatus.ATTENDED,
      },
    });

    const data = await repository.exportOf(jana);

    expect(data?.profile).toEqual(
      expect.arrayContaining([{ field: 'bio', value: 'Hraju florbal.' }]),
    );
    expect(data?.events).toEqual([
      expect.objectContaining({ kind: 'PARTICIPATION', state: 'ATTENDED' }),
    ]);
    expect(JSON.stringify(data)).not.toContain(petrName);
  });

  it("exports the direct messages the person wrote, not the friend's, and deletes the conversation for both", async () => {
    const [jana, petr] = [await aUser(), await aUser()];
    const [userAId, userBId] = [jana, petr].sort();
    const conversation = await prisma.conversation.create({
      data: { userAId: userAId!, userBId: userBId!, lastMessageAt: now },
    });
    await prisma.directMessage.createMany({
      data: [
        {
          conversationId: conversation.id,
          senderId: jana,
          body: 'Jdeš ve čtvrtek?',
          createdAt: now,
        },
        {
          conversationId: conversation.id,
          senderId: petr,
          body: 'Jasně, beru míček.',
          createdAt: now,
        },
      ],
    });

    const [own] = await prisma.directMessage.findMany({
      where: { senderId: jana },
    });
    await prisma.directMessageReaction.createMany({
      data: [
        { messageId: own!.id, userId: jana, reaction: 'LAUGH', createdAt: now },
        { messageId: own!.id, userId: petr, reaction: 'SAD', createdAt: now },
      ],
    });

    const data = await repository.exportOf(jana);

    expect(
      data?.texts.filter((text) => text.kind === 'DIRECT_MESSAGE_REACTION'),
    ).toEqual([
      {
        kind: 'DIRECT_MESSAGE_REACTION',
        about: null,
        date: now,
        text: 'LAUGH',
      },
    ]);
    expect(data?.texts).toEqual(
      expect.arrayContaining([
        {
          kind: 'DIRECT_MESSAGE',
          about: null,
          date: now,
          text: 'Jdeš ve čtvrtek?',
        },
      ]),
    );
    expect(JSON.stringify(data)).not.toContain('Jasně, beru míček.');

    await deleteAccount(jana);
    await expect(
      prisma.directMessage.count({
        where: { conversationId: conversation.id },
      }),
    ).resolves.toBe(0);
  });
});
