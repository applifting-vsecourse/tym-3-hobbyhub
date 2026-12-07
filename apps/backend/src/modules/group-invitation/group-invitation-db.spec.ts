// #296, ADR-0045: the acceptance of a group invitation and the database's
// own rules for invitations, against a real PostgreSQL. Only on request:
//   DB_TESTS=1 pnpm backend test group-invitation-db
// The repository runs its own transactions, so the cases commit and the
// created users and group are deleted afterwards (invitations go with them).
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import { User } from '@/generated/prisma/client';
import { GroupInvitation } from './domain/group-invitation';
import { GroupInvitationRepository } from './repositories/group-invitation.repository';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

const unique = (): string => Math.random().toString(36).slice(2);
const DAY = 24 * 60 * 60 * 1000;

describeDb('group invitations in the database', () => {
  const prisma = new PrismaService();
  const repository = new GroupInvitationRepository(prisma);
  const userIds: string[] = [];
  const groupIds: string[] = [];
  const categoryIds: string[] = [];

  const createUser = async (): Promise<User> => {
    const now = new Date();
    const user = await prisma.user.create({
      data: {
        id: `test-${unique()}`,
        name: 'Test User',
        email: `test-${unique()}@example.com`,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
      },
    });
    userIds.push(user.id);
    return user;
  };

  const createGroup = async (ownerId: string): Promise<string> => {
    const category = await prisma.activityCategory.create({
      data: {
        name: `cat-${unique()}`,
        icon: `cat-${unique()}`,
        order: Math.floor(Math.random() * 2_000_000_000),
      },
    });
    categoryIds.push(category.id);
    const activity = await prisma.activity.create({
      data: {
        name: `act-${unique()}`,
        icon: 'florbal',
        categoryId: category.id,
        defaultMinParticipants: 2,
        defaultMaxParticipants: 10,
      },
    });
    const group = await prisma.group.create({
      data: {
        name: 'Test group',
        description: 'Test',
        activityId: activity.id,
        memberships: { create: { userId: ownerId, role: 'OWNER' } },
      },
    });
    groupIds.push(group.id);
    return group.id;
  };

  const invite = (
    groupId: string,
    email: string,
    at = new Date(),
  ): Promise<GroupInvitation | null> =>
    repository
      .replacePending({
        groupId,
        email,
        tokenHash: unique().padEnd(64, '0'),
        invitedById: userIds[0],
        at,
        expiresAt: new Date(at.getTime() + 7 * DAY),
      })
      .then((outcome) => (outcome.kind === 'SENT' ? outcome.invitation : null));

  afterAll(async () => {
    await prisma.group.deleteMany({ where: { id: { in: groupIds } } });
    await prisma.activity.deleteMany({
      where: { categoryId: { in: categoryIds } },
    });
    await prisma.activityCategory.deleteMany({
      where: { id: { in: categoryIds } },
    });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it('accepts once: a member, the waiting request approved, the link spent', async () => {
    const owner = await createUser();
    const guest = await createUser();
    const groupId = await createGroup(owner.id);
    await prisma.membershipRequest.create({
      data: {
        groupId,
        userId: guest.id,
        status: 'REJECTED',
        decidedAt: new Date(),
      },
    });
    await prisma.membershipRequest.create({
      data: { groupId, userId: guest.id },
    });
    const invitation = await invite(groupId, guest.email);

    const at = new Date();
    await expect(
      repository.accept({ invitationId: invitation!.id, userId: guest.id, at }),
    ).resolves.toBe('ACCEPTED');
    await expect(
      repository.accept({ invitationId: invitation!.id, userId: guest.id, at }),
    ).resolves.toBe('INVALID');

    const membership = await prisma.groupMembership.findUnique({
      where: { groupId_userId: { groupId, userId: guest.id } },
    });
    expect(membership?.role).toBe('MEMBER');
    const requests = await prisma.membershipRequest.findMany({
      where: { groupId, userId: guest.id },
      select: { status: true },
    });
    expect(requests.map((request) => request.status).sort()).toEqual([
      'APPROVED',
      'REJECTED',
    ]);
  });

  it('rolls the acceptance back for someone who is a member already', async () => {
    const owner = await createUser();
    const groupId = await createGroup(owner.id);
    const invitation = await invite(groupId, owner.email);

    await expect(
      repository.accept({
        invitationId: invitation!.id,
        userId: owner.id,
        at: new Date(),
      }),
    ).resolves.toBe('IS_MEMBER');
    const row = await prisma.groupInvitation.findUnique({
      where: { id: invitation!.id },
    });
    expect(row?.status).toBe('PENDING');
  });

  it('refuses an expired invitation', async () => {
    const owner = await createUser();
    const guest = await createUser();
    const groupId = await createGroup(owner.id);
    const sent = new Date(Date.now() - 8 * DAY);
    const invitation = await invite(groupId, guest.email, sent);

    await expect(
      repository.accept({
        invitationId: invitation!.id,
        userId: guest.id,
        at: new Date(),
      }),
    ).resolves.toBe('INVALID');
  });

  it('refuses an invitation to a group cancelled meanwhile', async () => {
    const owner = await createUser();
    const guest = await createUser();
    const groupId = await createGroup(owner.id);
    const invitation = await invite(groupId, guest.email);
    await prisma.group.update({
      where: { id: groupId },
      data: { status: 'CANCELLED' },
    });

    await expect(
      repository.accept({
        invitationId: invitation!.id,
        userId: guest.id,
        at: new Date(),
      }),
    ).resolves.toBe('INVALID');
    const membership = await prisma.groupMembership.findUnique({
      where: { groupId_userId: { groupId, userId: guest.id } },
    });
    expect(membership).toBeNull();
  });

  it('lets concurrent invitations of a group pass the daily limit only once', async () => {
    const owner = await createUser();
    const groupId = await createGroup(owner.id);
    const since = new Date(Date.now() - DAY);
    const at = new Date();
    // Room for exactly one more.
    const isUnder = (sent: number): boolean => sent < 1;

    const outcomes = await Promise.all(
      ['a@example.com', 'b@example.com', 'c@example.com'].map((email) =>
        repository.replacePending(
          {
            groupId,
            email,
            tokenHash: unique().padEnd(64, '0'),
            invitedById: owner.id,
            at,
            expiresAt: new Date(at.getTime() + 7 * DAY),
          },
          { dailyLimit: { since, isUnder } },
        ),
      ),
    );

    expect(outcomes.map((outcome) => outcome.kind).sort()).toEqual([
      'DAILY_LIMIT',
      'DAILY_LIMIT',
      'SENT',
    ]);
  });

  it('replaces the waiting invitation to the same address', async () => {
    const owner = await createUser();
    const groupId = await createGroup(owner.id);
    const first = await invite(groupId, 'nova@example.com');
    const second = await invite(groupId, 'nova@example.com');

    const rows = await prisma.groupInvitation.findMany({
      where: { groupId },
      select: { id: true, status: true },
    });
    expect(rows).toEqual(
      expect.arrayContaining([
        { id: first!.id, status: 'REVOKED' },
        { id: second!.id, status: 'PENDING' },
      ]),
    );
  });

  it('keeps the waiting invitation when what runs alongside fails', async () => {
    const owner = await createUser();
    const groupId = await createGroup(owner.id);
    const first = await invite(groupId, 'kept@example.com');

    await expect(
      repository.replacePending(
        {
          groupId,
          email: 'kept@example.com',
          tokenHash: unique().padEnd(64, '0'),
          invitedById: owner.id,
          at: new Date(),
          expiresAt: new Date(Date.now() + DAY),
        },
        { alongside: () => Promise.reject(new Error('queue down')) },
      ),
    ).rejects.toThrow('queue down');

    const rows = await prisma.groupInvitation.findMany({
      where: { groupId },
      select: { id: true, status: true },
    });
    expect(rows).toEqual([{ id: first!.id, status: 'PENDING' }]);
  });

  it('keeps one waiting invitation per address and lower-case addresses', async () => {
    const owner = await createUser();
    const groupId = await createGroup(owner.id);
    const expiresAt = new Date(Date.now() + DAY);
    const data = { groupId, expiresAt, email: 'dup@example.com' };
    await prisma.groupInvitation.create({
      data: { ...data, tokenHash: unique().padEnd(64, '1') },
    });
    await expect(
      prisma.groupInvitation.create({
        data: { ...data, tokenHash: unique().padEnd(64, '2') },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.groupInvitation.create({
        data: {
          ...data,
          email: 'Upper@example.com',
          tokenHash: unique().padEnd(64, '3'),
        },
      }),
    ).rejects.toThrow();
  });

  // Skipped, so the running poller never sends the test row.
  it('lets only a group invitation go to nobody', async () => {
    const email = {
      status: 'SKIPPED' as const,
      skipReason: 'WITHDRAWN' as const,
      critical: true,
      toAddress: 'nova@example.com',
      subject: 'Test',
      html: '<p>Test</p>',
    };
    const nobodys = await prisma.emailDelivery.create({
      data: { ...email, kind: 'GROUP_INVITATION' },
    });
    await prisma.emailDelivery.delete({ where: { id: nobodys.id } });
    await expect(
      prisma.emailDelivery.create({
        data: { ...email, kind: 'NOTIFICATION' },
      }),
    ).rejects.toThrow();
  });
});
