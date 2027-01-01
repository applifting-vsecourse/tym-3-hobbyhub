// Who may move the seats of an event, over HTTP against a real PostgreSQL:
// a stranger, or an id from another event, is refused and no row changes. A
// `where` that loses the id of the event shows only here, never with a mocked
// repository. On request: DB_TESTS=1 pnpm backend test seats.http
import 'dotenv/config';
import { Participation } from '@/generated/prisma/client';
import { anEvent, buyPremium, done, refusal } from '@/test/http-scenes';
import {
  createHttpTestApp,
  HttpMethod,
  HttpTestApp,
  TestUser,
} from '@/test/http-test-app';

// React Email imports dynamically, which jest cannot; the e-mails are none of
// these tests' business.
jest.mock('@/core/email/render', () => ({
  renderEmail: (): Promise<string> => Promise.resolve(''),
}));

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

const HOUR = 60 * 60 * 1000;
const EXCUSE = { message: 'Onemocněl jsem, promiňte.' };

type Call = [method: HttpMethod, path: string, body?: object];

// One seat, taken, two substitutes and a request that waits.
type Scene = {
  eventId: string;
  seatId: string;
  secondId: string;
  requestId: string;
};

describeDb('writes over HTTP: the seats of an event', () => {
  let t: HttpTestApp;
  let activityId: string;
  let organizer: TestUser;
  let otherOrganizer: TestUser;
  let player: TestUser;
  let first: TestUser;
  let second: TestUser;
  let applicant: TestUser;
  let stranger: TestUser;
  // The same people in the same places at two events of two organizers, so a
  // write that forgets the event finds a row to hit.
  let mine: Scene;
  let other: Scene;

  const ask = async (person: TestUser, eventId: string): Promise<string> => {
    const response = await t.send(
      person,
      'post',
      `/events/${eventId}/requests`,
      {},
    );
    return (done(response).body as { id: string }).id;
  };

  const placeOf = (
    eventId: string,
    person: TestUser,
  ): Promise<Participation | null> =>
    t.prisma.participation.findUnique({
      where: { eventId_userId: { eventId, userId: person.id } },
    });

  const aScene = async (by: TestUser): Promise<Scene> => {
    const eventId = await anEvent(t, by, activityId, { maxParticipants: 1 });
    for (const person of [player, first, second]) {
      const requestId = await ask(person, eventId);
      done(
        await t.send(
          by,
          'post',
          `/events/${eventId}/requests/${requestId}/approve`,
          {},
        ),
      );
    }
    return {
      eventId,
      seatId: (await placeOf(eventId, player))!.id,
      secondId: (await placeOf(eventId, second))!.id,
      requestId: await ask(applicant, eventId),
    };
  };

  const rosterOf = async (...scenes: Scene[]): Promise<object> => {
    const where = { eventId: { in: scenes.map((scene) => scene.eventId) } };
    const orderBy = { id: 'asc' } as const;
    return {
      places: await t.prisma.participation.findMany({ where, orderBy }),
      requests: await t.prisma.participationRequest.findMany({
        where,
        orderBy,
      }),
    };
  };

  const expectRefused = async (
    person: TestUser | undefined,
    call: Call,
    ...[status, code]: [number, string]
  ): Promise<void> => {
    const before = await rosterOf(mine, other);
    const response = await t.send(person, ...call);
    expect(response.body).toEqual(refusal(status, code));
    expect(response.status).toBe(status);
    expect(await rosterOf(mine, other)).toEqual(before);
  };

  // Done on `mine`; the other event must not notice.
  const expectDone = async (
    person: TestUser,
    call: Call,
    status: number,
  ): Promise<void> => {
    const before = await rosterOf(other);
    await t.send(person, ...call).expect(status);
    expect(await rosterOf(other)).toEqual(before);
  };

  // Attendance is marked only once the event starts.
  const startBoth = (): Promise<unknown> =>
    t.prisma.event.updateMany({
      where: { id: { in: [mine.eventId, other.eventId] } },
      data: {
        startAt: new Date(Date.now() - HOUR),
        endAt: new Date(Date.now() + HOUR),
      },
    });

  beforeAll(async () => {
    t = await createHttpTestApp();
    activityId = await t.anActivity();
    organizer = await t.aSignedInUser('Organizator');
    otherOrganizer = await t.aSignedInUser('Jiny');
    player = await t.aSignedInUser('Hrac');
    first = await t.aSignedInUser('Prvni');
    second = await t.aSignedInUser('Druhy');
    applicant = await t.aSignedInUser('Zadatel');
    stranger = await t.aSignedInUser('Cizi');
    // No limit of events at once.
    await buyPremium(t, organizer);
    await buyPremium(t, otherOrganizer);
  }, 60_000);

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    mine = await aScene(organizer);
    other = await aScene(otherOrganizer);
  }, 30_000);

  afterEach(async () => {
    await t.prisma.event.deleteMany({
      where: { organizerId: { in: [organizer.id, otherOrganizer.id] } },
    });
  });

  describe('what only an organizer does', () => {
    type OrganizerWrite = {
      name: string;
      call: (eventId: string, ids: Scene) => Call;
      notInEvent: string;
    };
    const writes: OrganizerWrite[] = [
      {
        name: 'approve a request',
        call: (eventId, { requestId }) => [
          'post',
          `/events/${eventId}/requests/${requestId}/approve`,
          {},
        ],
        notInEvent: 'NOT_FOUND',
      },
      {
        name: 'reject a request',
        call: (eventId, { requestId }) => [
          'post',
          `/events/${eventId}/requests/${requestId}/reject`,
          {},
        ],
        notInEvent: 'NOT_FOUND',
      },
      {
        name: 'move a substitute',
        call: (eventId, { secondId }) => [
          'put',
          `/events/${eventId}/participations/${secondId}/position`,
          { position: 1 },
        ],
        notInEvent: 'NOT_SUBSTITUTE',
      },
      {
        name: 'mark attendance',
        call: (eventId, { seatId }) => [
          'put',
          `/events/${eventId}/participations/${seatId}/attendance`,
          { attended: false },
        ],
        notInEvent: 'NOT_FOUND',
      },
    ];

    describe.each(writes)('$name', ({ name, call, notInEvent }) => {
      beforeEach(async () => {
        if (name === 'mark attendance') await startBoth();
      });

      it('needs a sign-in', () =>
        expectRefused(
          undefined,
          call(mine.eventId, mine),
          401,
          'UNAUTHORIZED',
        ));

      it('is not found for anyone who does not organize the event', async () => {
        for (const person of [stranger, otherOrganizer, player]) {
          await expectRefused(
            person,
            call(mine.eventId, mine),
            404,
            'NOT_FOUND',
          );
        }
      });

      it('finds nothing of another event', () =>
        expectRefused(organizer, call(mine.eventId, other), 404, notInEvent));
    });

    it('approves: on a full event the applicant waits last', async () => {
      await expectDone(organizer, writes[0].call(mine.eventId, mine), 200);
      await expect(placeOf(mine.eventId, applicant)).resolves.toMatchObject({
        status: 'WAITLISTED',
        waitlistPosition: 3,
      });
    });

    it('rejects: the applicant gets no place', async () => {
      await expectDone(organizer, writes[1].call(mine.eventId, mine), 200);
      await expect(placeOf(mine.eventId, applicant)).resolves.toBeNull();
      await expect(
        t.prisma.participationRequest.findUnique({
          where: { id: mine.requestId },
        }),
      ).resolves.toMatchObject({
        status: 'REJECTED',
        decidedById: organizer.id,
      });
    });

    it('moves the second substitute to the first place', async () => {
      await expectDone(organizer, writes[2].call(mine.eventId, mine), 204);
      await expect(placeOf(mine.eventId, second)).resolves.toMatchObject({
        waitlistPosition: 1,
      });
      await expect(placeOf(mine.eventId, first)).resolves.toMatchObject({
        waitlistPosition: 2,
      });
    });

    it('marks who came', async () => {
      await startBoth();
      await expectDone(organizer, writes[3].call(mine.eventId, mine), 204);
      await expect(placeOf(mine.eventId, player)).resolves.toMatchObject({
        attended: false,
      });
    });
  });

  describe('what a person does with their own place', () => {
    const join = (eventId: string): Call => [
      'post',
      `/events/${eventId}/requests`,
      {},
    ];
    const withdraw = (): Call => [
      'delete',
      `/events/${mine.eventId}/requests/mine`,
    ];
    const giveUpSeat = (): Call => [
      'post',
      `/events/${mine.eventId}/participations/mine/cancel`,
      EXCUSE,
    ];
    const leaveSubstitutes = (): Call => [
      'post',
      `/events/${mine.eventId}/participations/mine/leave-substitutes`,
    ];

    it('needs a sign-in', async () => {
      for (const call of [
        join(mine.eventId),
        withdraw(),
        giveUpSeat(),
        leaveSubstitutes(),
      ]) {
        await expectRefused(undefined, call, 401, 'UNAUTHORIZED');
      }
    });

    it('touches nobody else when they have no such place', async () => {
      await expectRefused(stranger, withdraw(), 404, 'NOT_FOUND');
      await expectRefused(stranger, giveUpSeat(), 400, 'NO_SEAT');
      await expectRefused(stranger, leaveSubstitutes(), 400, 'NOT_SUBSTITUTE');
    });

    it('asks to join: the request waits and takes no place', async () => {
      await expectDone(stranger, join(mine.eventId), 201);
      await expect(
        t.prisma.participationRequest.findMany({
          where: { userId: stranger.id },
        }),
      ).resolves.toMatchObject([{ eventId: mine.eventId, status: 'PENDING' }]);
      await expect(placeOf(mine.eventId, stranger)).resolves.toBeNull();
    });

    it('takes a free seat at once where nobody decides', async () => {
      const eventId = await anEvent(t, organizer, activityId, {
        approvalMode: 'AUTOMATIC',
      });
      await expectDone(stranger, join(eventId), 201);
      await expect(placeOf(eventId, stranger)).resolves.toMatchObject({
        status: 'APPROVED',
      });
    });

    it('asks to join a private event only with its own invite link', async () => {
      const aPrivateEvent = async (): Promise<{
        eventId: string;
        token: string;
      }> => {
        const eventId = await anEvent(t, organizer, activityId, {
          visibility: 'PRIVATE',
        });
        const link = await t.send(
          organizer,
          'get',
          `/events/${eventId}/invite-link`,
        );
        return { eventId, token: (done(link).body as { token: string }).token };
      };
      const invited = await aPrivateEvent();
      const another = await aPrivateEvent();

      await expectRefused(stranger, join(invited.eventId), 404, 'NOT_FOUND');
      const withForeignLink = await t
        .send(stranger, ...join(invited.eventId))
        .set('x-event-invite', another.token);
      expect(withForeignLink.body).toEqual(refusal(404, 'NOT_FOUND'));
      await expect(
        t.prisma.participationRequest.count({ where: { userId: stranger.id } }),
      ).resolves.toBe(0);

      await t
        .send(stranger, ...join(invited.eventId))
        .set('x-event-invite', invited.token)
        .expect(201);
    });

    it('withdraws the request of this event only', async () => {
      await expectDone(applicant, withdraw(), 204);
      await expect(
        t.prisma.participationRequest.findUnique({
          where: { id: mine.requestId },
        }),
      ).resolves.toMatchObject({ status: 'WITHDRAWN' });
    });

    it('gives up the seat of this event only, to the first substitute', async () => {
      await expectDone(player, giveUpSeat(), 204);
      await expect(placeOf(mine.eventId, player)).resolves.toMatchObject({
        status: 'CANCELLED',
      });
      await expect(placeOf(mine.eventId, first)).resolves.toMatchObject({
        status: 'APPROVED',
      });
      await expect(placeOf(mine.eventId, second)).resolves.toMatchObject({
        status: 'WAITLISTED',
      });
    });

    it('leaves the substitutes of this event only', async () => {
      await expectDone(first, leaveSubstitutes(), 204);
      await expect(placeOf(mine.eventId, first)).resolves.toBeNull();
      await expect(placeOf(mine.eventId, player)).resolves.toMatchObject({
        status: 'APPROVED',
      });
    });
  });
});
