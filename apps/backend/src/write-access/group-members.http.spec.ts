// Who may change the members of a group, over HTTP against a real PostgreSQL:
// a stranger, or an id from another group, is refused and no row changes.
// On request: DB_TESTS=1 pnpm backend test group-members.http
import 'dotenv/config';
import { aGroup, buyPremium, done, refusal } from '@/test/http-scenes';
import {
  createHttpTestApp,
  HttpMethod,
  HttpTestApp,
  TestUser,
} from '@/test/http-test-app';
import type { Test } from 'supertest';

// React Email imports dynamically, which jest cannot. The secret of an
// invitation's link is only ever in its e-mail, so the props are kept.
const mockRenderEmail = jest.fn<Promise<string>, [unknown, { url?: string }]>(
  () => Promise.resolve(''),
);
jest.mock('@/core/email/render', () => ({
  renderEmail: (component: unknown, props: { url?: string }): Promise<string> =>
    mockRenderEmail(component, props),
}));

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

type Call = [method: HttpMethod, path: string, body?: object];

type Scene = { groupId: string; requestId: string; inviteToken: string };

describeDb('writes over HTTP: the members of a group', () => {
  let t: HttpTestApp;
  let activityId: string;
  let owner: TestUser;
  let otherOwner: TestUser;
  let admin: TestUser;
  let member: TestUser;
  let elsewhere: TestUser;
  let applicant: TestUser;
  let invited: TestUser;
  let stranger: TestUser;
  // The same people in the same roles in two groups of two owners, so a write
  // that forgets the group finds a row to hit. `elsewhere` is only in `other`.
  let mine: Scene;
  let other: Scene;

  const ask = async (person: TestUser, groupId: string): Promise<string> => {
    const response = await t.send(
      person,
      'post',
      `/groups/${groupId}/requests`,
      {},
    );
    return (done(response).body as { id: string }).id;
  };

  const invite = async (
    by: TestUser,
    groupId: string,
    person: TestUser,
  ): Promise<string> => {
    done(
      await t.send(by, 'post', `/groups/${groupId}/invitations`, {
        userId: person.id,
      }),
    );
    const links = mockRenderEmail.mock.calls
      .map(([, props]) => props.url ?? '')
      .filter((url) => url.includes(`/groups/${groupId}?invite=`));
    return new URL(links[links.length - 1]).searchParams.get('invite')!;
  };

  const roleIn = async (
    groupId: string,
    person: TestUser,
  ): Promise<string | null> => {
    const membership = await t.prisma.groupMembership.findUnique({
      where: { groupId_userId: { groupId, userId: person.id } },
    });
    return membership?.role ?? null;
  };

  const aScene = async (by: TestUser, members: TestUser[]): Promise<Scene> => {
    const groupId = await aGroup(t, by, activityId);
    for (const person of members) {
      const requestId = await ask(person, groupId);
      done(
        await t.send(
          by,
          'post',
          `/groups/${groupId}/requests/${requestId}/approve`,
          {},
        ),
      );
    }
    done(
      await t.send(by, 'patch', `/groups/${groupId}/members/${admin.id}`, {
        role: 'ADMIN',
      }),
    );
    return {
      groupId,
      requestId: await ask(applicant, groupId),
      inviteToken: await invite(by, groupId, invited),
    };
  };

  const peopleOf = async (...scenes: Scene[]): Promise<object> => {
    const where = { groupId: { in: scenes.map((scene) => scene.groupId) } };
    const orderBy = { id: 'asc' } as const;
    return {
      members: await t.prisma.groupMembership.findMany({ where, orderBy }),
      requests: await t.prisma.membershipRequest.findMany({ where, orderBy }),
      invitations: await t.prisma.groupInvitation.findMany({ where, orderBy }),
    };
  };

  const send = (
    person: TestUser | undefined,
    call: Call,
    token?: string,
  ): Test => {
    const request = t.send(person, ...call);
    return token ? request.set('x-group-invite', token) : request;
  };

  const expectRefused = async (
    person: TestUser | undefined,
    call: Call,
    [status, code]: [number, string],
    token?: string,
  ): Promise<void> => {
    const before = await peopleOf(mine, other);
    const response = await send(person, call, token);
    expect(response.body).toEqual(refusal(status, code));
    expect(response.status).toBe(status);
    expect(await peopleOf(mine, other)).toEqual(before);
  };

  // Done on `mine`; the other group must not notice.
  const expectDone = async (
    person: TestUser,
    call: Call,
    status: number,
    token?: string,
  ): Promise<void> => {
    const before = await peopleOf(other);
    await send(person, call, token).expect(status);
    expect(await peopleOf(other)).toEqual(before);
  };

  beforeAll(async () => {
    t = await createHttpTestApp();
    activityId = await t.anActivity();
    owner = await t.aSignedInUser('Vlastnik');
    otherOwner = await t.aSignedInUser('Jiny');
    admin = await t.aSignedInUser('Spravce');
    member = await t.aSignedInUser('Clen');
    elsewhere = await t.aSignedInUser('Odjinud');
    applicant = await t.aSignedInUser('Zadatel');
    invited = await t.aSignedInUser('Pozvany');
    stranger = await t.aSignedInUser('Cizi');
    // No limit of groups of their own.
    await buyPremium(t, owner);
    await buyPremium(t, otherOwner);
  }, 60_000);

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    mockRenderEmail.mockClear();
    mine = await aScene(owner, [admin, member]);
    other = await aScene(otherOwner, [admin, member, elsewhere]);
  }, 30_000);

  afterEach(async () => {
    await t.prisma.group.deleteMany({
      where: { memberships: { some: { userId: owner.id } } },
    });
    await t.prisma.group.deleteMany({
      where: { memberships: { some: { userId: otherOwner.id } } },
    });
  });

  const decide = (
    decision: 'approve' | 'reject',
    requestId = mine.requestId,
  ): Call => [
    'post',
    `/groups/${mine.groupId}/requests/${requestId}/${decision}`,
    {},
  ];
  const remove = (person: TestUser): Call => [
    'delete',
    `/groups/${mine.groupId}/members/${person.id}`,
  ];
  const setRole = (person: TestUser): Call => [
    'patch',
    `/groups/${mine.groupId}/members/${person.id}`,
    { role: 'ADMIN' },
  ];
  const handOver = (person: TestUser): Call => [
    'post',
    `/groups/${mine.groupId}/ownership`,
    { userId: person.id },
  ];
  const inviteToMine = (person: TestUser): Call => [
    'post',
    `/groups/${mine.groupId}/invitations`,
    { userId: person.id },
  ];

  describe('what only those who run the group do', () => {
    it.each([
      ['approve a request', (): Call => decide('approve')],
      ['reject a request', (): Call => decide('reject')],
      ['invite a person', (): Call => inviteToMine(stranger)],
    ])('%s: a member finds no such group either', async (_name, call) => {
      await expectRefused(undefined, call(), [401, 'UNAUTHORIZED']);
      for (const person of [stranger, otherOwner, member]) {
        await expectRefused(person, call(), [404, 'NOT_FOUND']);
      }
    });

    // A member knows the group and its people, so they hear it is not theirs
    // to do; anyone else finds no such group.
    it.each([
      ['remove a member', (): Call => remove(admin)],
      ['change a role', (): Call => setRole(admin)],
      ['hand the group over', (): Call => handOver(admin)],
    ])('%s: a stranger is not found, a member refused', async (_name, call) => {
      await expectRefused(undefined, call(), [401, 'UNAUTHORIZED']);
      for (const person of [stranger, otherOwner]) {
        await expectRefused(person, call(), [404, 'NOT_FOUND']);
      }
      await expectRefused(member, call(), [403, 'NOT_ALLOWED']);
    });

    it.each(['approve', 'reject'] as const)(
      'does not %s a request to another group',
      (decision) =>
        expectRefused(owner, decide(decision, other.requestId), [
          404,
          'NOT_FOUND',
        ]),
    );

    it.each([
      ['removes', remove],
      ['names an admin', setRole],
      ['hands the group over to', handOver],
    ])('%s nobody who is only in another group', (_name, call) =>
      expectRefused(owner, call(elsewhere), [404, 'NOT_FOUND']),
    );

    it('approves: the applicant is a member', async () => {
      await expectDone(admin, decide('approve'), 200);
      await expect(roleIn(mine.groupId, applicant)).resolves.toBe('MEMBER');
    });

    it('rejects: the applicant stays out', async () => {
      await expectDone(admin, decide('reject'), 200);
      await expect(roleIn(mine.groupId, applicant)).resolves.toBeNull();
      await expect(
        t.prisma.membershipRequest.findUnique({
          where: { id: mine.requestId },
        }),
      ).resolves.toMatchObject({ status: 'REJECTED', decidedById: admin.id });
    });

    it('removes a member from this group only', async () => {
      await expectDone(admin, remove(member), 204);
      await expect(roleIn(mine.groupId, member)).resolves.toBeNull();
    });

    it('names an admin of this group only', async () => {
      await expectDone(owner, setRole(member), 200);
      await expect(roleIn(mine.groupId, member)).resolves.toBe('ADMIN');
    });

    it('hands this group over, and stays its admin', async () => {
      await expectDone(owner, handOver(member), 204);
      await expect(roleIn(mine.groupId, member)).resolves.toBe('OWNER');
      await expect(roleIn(mine.groupId, owner)).resolves.toBe('ADMIN');
    });

    it('invites a person, who is no member until they accept', async () => {
      await expectDone(admin, inviteToMine(stranger), 204);
      await expect(roleIn(mine.groupId, stranger)).resolves.toBeNull();
      await expect(
        t.prisma.groupInvitation.findMany({
          where: { groupId: mine.groupId, email: stranger.email },
        }),
      ).resolves.toMatchObject([{ status: 'PENDING', invitedById: admin.id }]);
    });
  });

  describe('what a person does with their own membership', () => {
    const join = (groupId: string): Call => [
      'post',
      `/groups/${groupId}/requests/join`,
    ];
    const askToJoin = (): Call => [
      'post',
      `/groups/${mine.groupId}/requests`,
      {},
    ];
    const withdraw = (): Call => [
      'delete',
      `/groups/${mine.groupId}/requests/mine`,
    ];
    const leave = (): Call => ['delete', `/groups/${mine.groupId}/membership`];

    it('needs a sign-in', async () => {
      for (const call of [
        join(mine.groupId),
        askToJoin(),
        withdraw(),
        leave(),
      ]) {
        await expectRefused(undefined, call, [401, 'UNAUTHORIZED']);
      }
    });

    it('touches nobody else when they have none', async () => {
      await expectRefused(stranger, withdraw(), [404, 'NOT_FOUND']);
      await expectRefused(elsewhere, leave(), [404, 'NOT_FOUND']);
    });

    it('asks to join, and is no member yet', async () => {
      await expectDone(stranger, askToJoin(), 201);
      await expect(roleIn(mine.groupId, stranger)).resolves.toBeNull();
      await expect(
        t.prisma.membershipRequest.findMany({ where: { userId: stranger.id } }),
      ).resolves.toMatchObject([{ groupId: mine.groupId, status: 'PENDING' }]);
    });

    it('walks straight into an open group only', async () => {
      await expectRefused(stranger, join(mine.groupId), [
        400,
        'GROUP_NEEDS_APPROVAL',
      ]);
      const openGroupId = await aGroup(t, owner, activityId, 'OPEN');
      await expectDone(stranger, join(openGroupId), 204);
      await expect(roleIn(openGroupId, stranger)).resolves.toBe('MEMBER');
    });

    it('withdraws the request to this group only', async () => {
      await expectDone(applicant, withdraw(), 204);
      await expect(
        t.prisma.membershipRequest.findUnique({
          where: { id: mine.requestId },
        }),
      ).resolves.toMatchObject({ status: 'WITHDRAWN' });
    });

    it('leaves this group only', async () => {
      await expectDone(member, leave(), 204);
      await expect(roleIn(mine.groupId, member)).resolves.toBeNull();
    });
  });

  describe.each(['accept', 'decline'] as const)(
    'to %s an invitation',
    (answer) => {
      const call = (): Call => [
        'post',
        `/groups/${mine.groupId}/invitations/mine/${answer}`,
      ];

      it('needs a sign-in, even with the link', () =>
        expectRefused(
          undefined,
          call(),
          [401, 'UNAUTHORIZED'],
          mine.inviteToken,
        ));

      it('needs an invitation of their own', async () => {
        await expectRefused(stranger, call(), [400, 'NONE']);
        await expectRefused(
          stranger,
          call(),
          [400, 'NOT_FOR_YOU'],
          mine.inviteToken,
        );
      });

      it('takes no link of another group', () =>
        expectRefused(invited, call(), [400, 'INVALID'], other.inviteToken));

      it.each(['the link', 'their own address'])(
        'works with %s',
        async (by) => {
          await expectDone(
            invited,
            call(),
            204,
            by === 'the link' ? mine.inviteToken : undefined,
          );
          await expect(roleIn(mine.groupId, invited)).resolves.toBe(
            answer === 'accept' ? 'MEMBER' : null,
          );
          await expect(
            t.prisma.groupInvitation.findMany({
              where: { groupId: mine.groupId },
            }),
          ).resolves.toMatchObject([
            {
              status: answer === 'accept' ? 'ACCEPTED' : 'DECLINED',
              decidedById: invited.id,
            },
          ]);
        },
      );
    },
  );
});
