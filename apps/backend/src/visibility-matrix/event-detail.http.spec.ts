// #367: the "Akce" table of docs/visibility-matrix/README.md over HTTP: what
// each role really gets from the event detail and the participant info,
// through BetterAuth, the guards, the controller and the response DTO.
// Personal data first: the exact address, the contact, the way in. On request:
//   DB_TESTS=1 pnpm backend test event-detail.http
import 'dotenv/config';
import { createHttpTestApp, HttpTestApp, TestUser } from '@/test/http-test-app';
import type { Test } from 'supertest';

// React Email imports dynamically, which jest cannot; the sign-up's e-mail is
// none of these tests' business.
jest.mock('@/core/email/render', () => ({
  renderEmail: (): Promise<string> => Promise.resolve(''),
}));

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

// What only organizers and the people with a seat may see (ADR-0029, #43,
// #318); the exact point too, as long as the address is not public (ADR-0033).
const SECRET = {
  street: 'Tajná 12',
  placeName: 'Tělocvična U Lípy',
  latitude: 50.087_451,
  longitude: 14.421_253,
  contact: '+420 777 123 456',
  accessNote: 'Zvonek Novák, druhé patro',
  externalChatUrl: 'https://chat.example.com/tajny-florbal',
};
// What everyone who sees the event gets (#6, #7).
const PUBLIC = { district: 'Staré Město', city: 'Praha' };

/** Every secret value that shows up anywhere in the body. */
const secretsIn = (body: unknown): string[] => {
  const text = JSON.stringify(body);
  return Object.entries(SECRET)
    .filter(([, value]) => text.includes(String(value)))
    .map(([key]) => key);
};

describeDb('visibility matrix over HTTP: the event detail (#367)', () => {
  let t: HttpTestApp;
  let categoryId: string;
  let organizer: TestUser;
  let participant: TestUser;
  let substitute: TestUser;
  let stranger: TestUser;
  let hiddenEventId: string;
  let publicEventId: string;

  const anEvent = async (isAddressPublic: boolean): Promise<string> => {
    const activity = await t.prisma.activity.create({
      data: {
        name: `http-${Math.random().toString(36).slice(2)}`,
        icon: 'florbal',
        categoryId,
        defaultMinParticipants: 2,
        defaultMaxParticipants: 10,
      },
    });
    const startAt = new Date(Date.now() + 7 * DAY);
    const event = await t.prisma.event.create({
      data: {
        title: 'Čtvrteční florbal',
        description: 'Hrajeme na malé branky.',
        status: 'PUBLISHED',
        publishedAt: new Date(),
        venueType: 'PLACE',
        isAddressPublic,
        startAt,
        endAt: new Date(startAt.getTime() + 2 * HOUR),
        minParticipants: 2,
        maxParticipants: 10,
        locationStreet: SECRET.street,
        locationPlaceName: SECRET.placeName,
        locationLatitude: SECRET.latitude,
        locationLongitude: SECRET.longitude,
        locationDistrict: PUBLIC.district,
        locationCity: PUBLIC.city,
        locationPostalCode: '11000',
        locationCountry: 'Česko',
        contact: SECRET.contact,
        accessNote: SECRET.accessNote,
        externalChatUrl: SECRET.externalChatUrl,
        activityId: activity.id,
        organizerId: organizer.id,
      },
    });
    await t.prisma.participation.createMany({
      data: [
        { eventId: event.id, userId: participant.id, status: 'APPROVED' },
        {
          eventId: event.id,
          userId: substitute.id,
          status: 'WAITLISTED',
          waitlistPosition: 1,
        },
      ],
    });
    return event.id;
  };

  beforeAll(async () => {
    t = await createHttpTestApp();
    const category = await t.prisma.activityCategory.create({
      data: {
        name: `http-${Math.random().toString(36).slice(2)}`,
        icon: `http-${Math.random().toString(36).slice(2)}`,
        order: Math.floor(Math.random() * 2_000_000_000),
      },
    });
    categoryId = category.id;
    organizer = await t.aSignedInUser('Organizator');
    participant = await t.aSignedInUser('Ucastnik');
    substitute = await t.aSignedInUser('Nahradnik');
    stranger = await t.aSignedInUser('Cizi');
    hiddenEventId = await anEvent(false);
    publicEventId = await anEvent(true);
  }, 60_000);

  afterAll(async () => {
    await t.prisma.event.deleteMany({
      where: { id: { in: [hiddenEventId, publicEventId] } },
    });
    await t.prisma.activity.deleteMany({ where: { categoryId } });
    await t.prisma.activityCategory.delete({ where: { id: categoryId } });
    await t.close();
  });

  const detail = (id: string, viewer?: TestUser): Test => {
    const call = t.http().get(`/api/events/${id}`);
    return viewer ? call.set('cookie', viewer.cookie) : call;
  };
  const participantInfo = (id: string, viewer?: TestUser): Test => {
    const call = t.http().get(`/api/events/${id}/participant-info`);
    return viewer ? call.set('cookie', viewer.cookie) : call;
  };

  describe('an event whose address only the people with a seat get', () => {
    it.each([
      ['a visitor', undefined],
      ['a signed-in stranger', (): TestUser => stranger],
      ['a substitute on the waiting list', (): TestUser => substitute],
      ['a participant', (): TestUser => participant],
      ['an organizer', (): TestUser => organizer],
    ])(
      '%s gets the detail with the district and the city, never the exact address, the contact or the way in',
      async (_role, viewer) => {
        const response = await detail(hiddenEventId, viewer?.());

        expect(response.status).toBe(200);
        expect(secretsIn(response.body)).toEqual([]);
        expect(response.body).toMatchObject({
          district: PUBLIC.district,
          city: PUBLIC.city,
          placeName: null,
          location: null,
        });
        // ADR-0033: the centre of a grid square with a radius, not the point.
        expect(response.body.approximateRadiusM).toBeGreaterThan(0);
        expect(response.body).not.toHaveProperty('contact');
        expect(response.body).not.toHaveProperty('accessNote');
        expect(response.body).not.toHaveProperty('externalChatUrl');
      },
    );

    it('a visitor gets no participant info at all', async () => {
      const response = await participantInfo(hiddenEventId);

      expect(response.status).toBe(401);
      expect(secretsIn(response.body)).toEqual([]);
    });

    it.each([
      ['a signed-in stranger', (): TestUser => stranger],
      ['a substitute on the waiting list', (): TestUser => substitute],
    ])('%s is refused the participant info', async (_role, viewer) => {
      const response = await participantInfo(hiddenEventId, viewer());

      expect(response.status).toBe(403);
      expect(secretsIn(response.body)).toEqual([]);
    });

    it.each([
      ['a participant', (): TestUser => participant],
      ['an organizer', (): TestUser => organizer],
    ])(
      '%s gets the exact address, the contact, the way in and the chat',
      async (_role, viewer) => {
        const response = await participantInfo(hiddenEventId, viewer());

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({
          location: {
            street: SECRET.street,
            placeName: SECRET.placeName,
            city: PUBLIC.city,
          },
          contact: SECRET.contact,
          accessNote: SECRET.accessNote,
          externalChatUrl: SECRET.externalChatUrl,
        });
      },
    );
  });

  // ADR-0051: everyone sees how many substitutes wait; who they are only
  // the organizers, and a substitute their own place.
  describe('the substitutes of an event', () => {
    const substitutes = (viewer: TestUser): Test =>
      t
        .http()
        .get(`/api/events/${hiddenEventId}/participations?status=WAITLISTED`)
        .set('cookie', viewer.cookie);

    it.each([
      ['a visitor', undefined],
      ['a signed-in stranger', (): TestUser => stranger],
      ['a participant', (): TestUser => participant],
    ])('%s sees how many wait, and no name', async (_role, viewer) => {
      const response = await detail(hiddenEventId, viewer?.());

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        substituteCount: 1,
        allowsSubstitutes: true,
      });
      expect(JSON.stringify(response.body)).not.toContain('Nahradnik');
    });

    it('an organizer gets the substitutes with their names and places', async () => {
      const response = await substitutes(organizer);

      expect(response.status).toBe(200);
      expect(response.body.items).toEqual([
        expect.objectContaining({
          userId: substitute.id,
          status: 'WAITLISTED',
          substitutePosition: 1,
          person: expect.objectContaining({
            name: expect.stringContaining('Nahradnik'),
          }),
        }),
      ]);
    });

    it.each([
      ['a signed-in stranger', (): TestUser => stranger],
      ['a participant', (): TestUser => participant],
      ['a substitute', (): TestUser => substitute],
    ])('%s is refused the list of substitutes', async (_role, viewer) => {
      const response = await substitutes(viewer());

      expect(response.status).toBe(404);
      expect(JSON.stringify(response.body)).not.toContain('Nahradnik');
    });

    it('a substitute sees their own place', async () => {
      const response = await t
        .http()
        .get(`/api/events/${hiddenEventId}/requests/mine`)
        .set('cookie', substitute.cookie);

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        seat: 'WAITLISTED',
        substitutePosition: 1,
        leaveViolations: [],
      });
    });
  });

  describe('an event whose organizer made the address public', () => {
    it.each([
      ['a visitor', undefined],
      ['a signed-in stranger', (): TestUser => stranger],
    ])(
      '%s gets the exact address and the place, still not the contact, the way in or the chat',
      async (_role, viewer) => {
        const response = await detail(publicEventId, viewer?.());

        expect(response.status).toBe(200);
        expect(secretsIn(response.body).sort()).toEqual(
          ['latitude', 'longitude', 'placeName', 'street'].sort(),
        );
        expect(response.body.location).toMatchObject({
          street: SECRET.street,
        });
      },
    );
  });
});
