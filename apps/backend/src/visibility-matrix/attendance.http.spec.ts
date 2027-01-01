// The attendance row of docs/visibility-matrix/README.md over HTTP (ADR-0056):
// only organizers mark and list it, a participant learns only their own. On
// request: DB_TESTS=1 pnpm backend test attendance.http
import 'dotenv/config';
import { FriendEventsRepository } from '@/modules/event/repositories/friend-events.repository';
import { createHttpTestApp, HttpTestApp, TestUser } from '@/test/http-test-app';

// React Email imports dynamically, which jest cannot; the sign-up's e-mail is
// none of these tests' business.
jest.mock('@/core/email/render', () => ({
  renderEmail: (): Promise<string> => Promise.resolve(''),
}));

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

const HOUR = 60 * 60 * 1000;

describeDb('visibility matrix over HTTP: attendance', () => {
  let t: HttpTestApp;
  let categoryId: string;
  let organizer: TestUser;
  let participant: TestUser;
  let other: TestUser;
  let stranger: TestUser;
  let eventId: string;
  let participationId: string;

  beforeAll(async () => {
    t = await createHttpTestApp();
    const category = await t.prisma.activityCategory.create({
      data: {
        name: `att-${Math.random().toString(36).slice(2)}`,
        icon: `att-${Math.random().toString(36).slice(2)}`,
        order: Math.floor(Math.random() * 2_000_000_000),
      },
    });
    categoryId = category.id;
    organizer = await t.aSignedInUser('Organizator');
    participant = await t.aSignedInUser('Ucastnik');
    other = await t.aSignedInUser('Druhy');
    stranger = await t.aSignedInUser('Cizi');
    const activity = await t.prisma.activity.create({
      data: {
        name: `att-${Math.random().toString(36).slice(2)}`,
        icon: 'florbal',
        categoryId,
        defaultMinParticipants: 2,
        defaultMaxParticipants: 10,
      },
    });
    const startAt = new Date(Date.now() - HOUR);
    const event = await t.prisma.event.create({
      data: {
        title: 'Florbal',
        description: 'Hrajeme.',
        status: 'PUBLISHED',
        publishedAt: new Date(),
        venueType: 'PLACE',
        startAt,
        endAt: new Date(startAt.getTime() + 3 * HOUR),
        minParticipants: 2,
        maxParticipants: 10,
        locationStreet: 'Dlouhá 1',
        locationPlaceName: 'Tělocvična',
        locationLatitude: 50.08,
        locationLongitude: 14.42,
        locationDistrict: 'Staré Město',
        locationCity: 'Praha',
        locationPostalCode: '11000',
        locationCountry: 'Česko',
        activityId: activity.id,
        organizerId: organizer.id,
      },
    });
    eventId = event.id;
    const seat = await t.prisma.participation.create({
      data: { eventId, userId: participant.id, status: 'APPROVED' },
    });
    participationId = seat.id;
    await t.prisma.participation.create({
      data: { eventId, userId: other.id, status: 'APPROVED' },
    });
  }, 60_000);

  afterAll(async () => {
    await t.prisma.event.deleteMany({ where: { id: eventId } });
    await t.prisma.activity.deleteMany({ where: { categoryId } });
    await t.prisma.activityCategory.delete({ where: { id: categoryId } });
    await t.close();
  });

  const mark = (viewer: TestUser) =>
    t
      .http()
      .put(
        `/api/events/${eventId}/participations/${participationId}/attendance`,
      )
      .set('cookie', viewer.cookie)
      .send({ attended: false });
  const get = (path: string, viewer: TestUser) =>
    t.http().get(`/api/events/${eventId}/${path}`).set('cookie', viewer.cookie);

  it('lets only an organizer mark and list it', async () => {
    await mark(organizer).expect(204);
    for (const viewer of [participant, other, stranger]) {
      await mark(viewer).expect(404);
      await get('participations?status=APPROVED', viewer).expect(404);
    }
  });

  // Friends are told of the seats they went to, never of a no-show.
  it('leaves a no-show out of what friends see', async () => {
    const events = new FriendEventsRepository(t.prisma);
    const onEvent = async (): Promise<string[]> =>
      (
        (
          await events.getPeopleOnEvents([eventId], [participant.id, other.id])
        ).get(eventId) ?? []
      ).map((person) => person.id);

    // `participant` was marked above; `other` was not marked at all.
    await expect(onEvent()).resolves.toEqual([other.id]);
  });

  it('tells a participant their own only', async () => {
    const own = await get('requests/mine', participant).expect(200);
    expect(own.body).toMatchObject({ attended: false });
    for (const viewer of [other, stranger]) {
      const response = await get('requests/mine', viewer).expect(200);
      expect((response.body as { attended: unknown }).attended).toBeNull();
    }
  });
});
